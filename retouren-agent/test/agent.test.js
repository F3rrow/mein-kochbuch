import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { Agent } from '../src/agent.js';
import { openStore } from '../src/db.js';

const OWNER = '491701234567';
const A = '302-1111111-1111111';
let store, agent, sent, now, nextDocument, nextText, sendError, messageCount;

const returnItem = (o = {}) => ({ gehoert_zu: null, bezeichnung: 'Kopfhörer', bestellnummer: A, betrag_euro: 49.99, zahlungsart: null, abgegeben_am: null, ...o });
const returnDoc = (...items) => ({ art: 'retoure', retouren: items, auszug: null });
const statementDoc = (von, bis, gutschriften = [], o = {}) => ({
  art: 'kontoauszug', retouren: [],
  auszug: { kontoart: 'giro', zeitraum_von: von, zeitraum_bis: bis, zeitraum_quelle: 'angegeben', gutschriften, ...o },
});
const booking = (datum, betrag_euro, bestellnummer = null) => ({ datum, betrag_euro, bestellnummer });
const action = (typ, o = {}) => ({ typ, retoure: null, bezeichnung: null, bestellnummer: null, betrag_euro: null, zahlungsart: null, datum: null, datum_bis: null, ...o });
const actions = (...aktionen) => ({ aktionen, rueckfrage: null });

const at = (iso) => { now = new Date(iso); };
const lastText = () => sent.at(-1).body;

async function send(type, content) {
  const id = `wamid.${++messageCount}`;
  agent.accept({ id, from: OWNER, timestamp: String(now.getTime() / 1000), type, [type]: content });
  await agent.work();
  return id;
}
const photo = (doc, caption = '') => { nextDocument = doc; return send('image', { id: 'm1', caption }); };
const text = (body, result) => { nextText = result; return send('text', { body }); };

beforeEach(() => {
  store = openStore(':memory:');
  sent = [];
  sendError = null;
  messageCount = 0;
  at('2027-01-01T18:00:00+01:00');
  store.setMeta('last_check', '2027-01-01');
  const deliver = (row) => {
    if (sendError) throw sendError;
    sent.push(row);
    return `out.${sent.length}`;
  };
  agent = new Agent({
    store, owner: OWNER, deadlineDays: 14, checkHour: 9, timeZone: 'Europe/Berlin',
    clock: () => now,
    log: { error() {}, warn() {} },
    extractor: {
      readDocument: async () => { if (nextDocument instanceof Error) throw nextDocument; return nextDocument; },
      readText: async () => nextText,
    },
    whatsapp: {
      acknowledge: async () => {},
      download: async () => ({ data: Buffer.from('x'), mime: 'image/jpeg' }),
      sendText: async (_to, body) => deliver({ kind: 'text', body }),
      sendTemplate: async (_to, t) => deliver({ kind: 'template', ...t }),
    },
  });
});

test('Ablauf ohne Auszug: anfordern, nachreichen, bestätigen', async () => {
  await photo(returnDoc(returnItem()), 'Kopfhörer');
  assert.match(lastText(), /📦 Erfasst: #1 Kopfhörer \(49,99 €\)/);
  assert.match(lastText(), /Prüfung ab 15\.01\.2027/);

  at('2027-01-14T10:00:00+01:00');
  await agent.work();
  assert.equal(sent.length, 1, 'vor Ablauf der Frist keine Nachricht');

  at('2027-01-15T08:59:00+01:00');
  await agent.work();
  assert.equal(sent.length, 1, 'nicht vor der eingestellten Uhrzeit');

  at('2027-01-15T09:01:00+01:00');
  await agent.work();
  assert.equal(sent[1].kind, 'template', 'außerhalb von 24 h nur als Vorlage');
  assert.deepEqual(sent[1], { kind: 'template', name: 'retoure_auszug_noetig', params: ['1', '#1 Kopfhörer (49,99 €)', '01.01.2027 bis 15.01.2027'] });

  await agent.work();
  assert.equal(sent.length, 2, 'am selben Tag nicht doppelt');

  await photo(statementDoc('2026-12-15', '2027-01-15', [booking('2027-01-12', 49.99, A)]));
  assert.match(lastText(), /✅ #1 Kopfhörer \(49,99 €\): 49,99 € am 12\.01\.2027 eingegangen/);
  assert.match(lastText(), /Alles in Ordnung/);
  assert.equal(store.getReturn(1).status, 'erstattet');

  at('2027-02-20T10:00:00+01:00');
  await agent.work();
  assert.equal(sent.length, 3, 'nach der Bestätigung ist Ruhe');
});

test('fehlende Erstattung wird gemeldet und wöchentlich erinnert, bis sie geklärt ist', async () => {
  await photo(returnDoc(returnItem()));
  at('2027-01-16T10:00:00+01:00');
  store.setMeta('last_check', '2027-01-16');
  await photo(statementDoc('2027-01-01', '2027-01-16', [booking('2027-01-10', 12.5)]));
  assert.match(lastText(), /⚠️ #1 Kopfhörer \(49,99 €\): keine Erstattung im Auszug bis 16\.01\.2027/);
  assert.match(lastText(), /Nicht zugeordnete Amazon-Gutschriften: 12,50 € am 10\.01\.2027/);

  at('2027-01-17T10:00:00+01:00');
  await agent.work();
  assert.equal(sent.length, 2, 'nicht gleich am nächsten Morgen wiederholen');

  at('2027-01-23T10:00:00+01:00');
  await agent.work();
  assert.equal(sent[2].name, 'retoure_erstattung_offen');

  await text('#1 erledigt', actions(action('erledigt', { retoure: 1 })));
  at('2027-02-23T10:00:00+01:00');
  await agent.work();
  assert.equal(sent.length, 4);
});

test('verspätete Erstattung wird nachträglich erkannt', async () => {
  await photo(returnDoc(returnItem()));
  at('2027-01-16T10:00:00+01:00');
  await photo(statementDoc('2027-01-01', '2027-01-16'));
  at('2027-01-25T10:00:00+01:00');
  await photo(statementDoc('2027-01-16', '2027-01-25', [booking('2027-01-20', 49.99, A)]));
  assert.equal(store.getReturn(1).status, 'erstattet');
});

test('Auszug vor Ablauf der Frist: kein Fehlalarm', async () => {
  await photo(returnDoc(returnItem()));
  at('2027-01-05T10:00:00+01:00');
  await photo(statementDoc('2027-01-01', '2027-01-05'));
  assert.match(lastText(), /⏳ #1/);
  assert.match(lastText(), /Soweit alles in Ordnung/);
});

test('überlappende Auszüge zählen dieselbe Gutschrift nur einmal', async () => {
  await photo(returnDoc(returnItem({ bestellnummer: null }), returnItem({ bezeichnung: 'Hülle', bestellnummer: null })));
  at('2027-01-15T12:00:00+01:00');
  await photo(statementDoc('2027-01-01', '2027-01-15', [booking('2027-01-10', 49.99)]));
  await photo(statementDoc('2027-01-05', '2027-01-15', [booking('2027-01-10', 49.99)]));
  assert.equal(store.freeCredits().length, 1);
  assert.equal(store.openReturns().length, 2, 'eine Gutschrift darf nicht zwei Retouren bestätigen');
  assert.match(lastText(), /Zuordnung unklar/);
});

test('„erledigt" bei unklarer Zuordnung entwarnt nicht die andere Retoure', async () => {
  await photo(returnDoc(returnItem({ bestellnummer: null }), returnItem({ bezeichnung: 'Hülle', bestellnummer: null })));
  at('2027-01-15T12:00:00+01:00');
  await photo(statementDoc('2027-01-01', '2027-01-15', [booking('2027-01-10', 49.99)]));
  await text('#2 erledigt', actions(action('erledigt', { retoure: 2 })));
  assert.equal(store.getReturn(2).status, 'erledigt');
  assert.equal(store.getReturn(1).status, 'offen');
  await text('Status');
  assert.match(lastText(), /⚠️ #1 Kopfhörer \(49,99 €\): keine Erstattung/);
});

test('gefilterter Auszug ohne Zeitraum: bestätigt Eingänge, fragt sonst nach', async () => {
  await photo(returnDoc(returnItem(), returnItem({ bezeichnung: 'Lampe', bestellnummer: '302-2222222-2222222', betrag_euro: 29.9 })));
  at('2027-01-16T12:00:00+01:00');
  store.setMeta('last_check', '2027-01-16');
  await photo(statementDoc(null, null, [booking('2027-01-10', 49.99, A)], { zeitraum_quelle: 'unbekannt' }));
  assert.match(lastText(), /✅ #1/);
  assert.match(lastText(), /Welchen Zeitraum deckt der Auszug ab/);
  assert.doesNotMatch(lastText(), /#2.*keine Erstattung/);

  await text('ab 1.1. bis heute', actions(action('auszug_zeitraum', { datum: '2027-01-01', datum_bis: '2027-01-16' })));
  assert.match(lastText(), /⚠️ #2 Lampe \(29,90 €\): keine Erstattung im Auszug bis 16\.01\.2027/);
});

test('Auszugszeitraum in der Zukunft belegt nichts', async () => {
  await photo(returnDoc(returnItem()));
  at('2027-01-10T12:00:00+01:00');
  await photo(statementDoc('2027-01-01', '2027-01-31'));
  assert.equal(store.coveringStatements()[0].period_to, '2027-01-10');
});

test('fehlender Betrag wird erfragt und mit vorhandener Gutschrift abgeglichen', async () => {
  await photo(statementDoc('2026-12-01', '2027-01-01', [booking('2027-01-01', 19.99)]));
  await photo(returnDoc(returnItem({ bestellnummer: null, betrag_euro: null })));
  assert.match(lastText(), /Wie hoch ist die Erstattung\?/);
  await text('19,99', actions(action('aendern', { retoure: 1, betrag_euro: 19.99 })));
  assert.match(lastText(), /✏️ Aktualisiert: #1 Kopfhörer \(19,99 €\)/);
  assert.match(lastText(), /✅ #1/);
});

test('zweites Bild ergänzt die Retoure, statt sie doppelt anzulegen', async () => {
  await photo(returnDoc(returnItem({ bestellnummer: null, betrag_euro: null })), 'Kopfhörer');
  await photo(returnDoc(returnItem({ gehoert_zu: 1, bezeichnung: 'Sony WH-1000' })));
  assert.equal(store.openReturns().length, 1);
  assert.equal(store.getReturn(1).amount_cents, 4999);
  assert.equal(store.getReturn(1).item, 'Kopfhörer');
});

test('gelöschte Retoure lässt sich wiederherstellen, unbekannte Nummern werden abgelehnt', async () => {
  await photo(returnDoc(returnItem()));
  await text('lösch #1', actions(action('loeschen', { retoure: 1 })));
  assert.equal(store.openReturns().length, 0);
  await text('#1 wieder öffnen', actions(action('wieder_oeffnen', { retoure: 1 })));
  assert.equal(store.openReturns().length, 1);
  await text('#9 erledigt', actions(action('erledigt', { retoure: 9 })));
  assert.match(lastText(), /#9 kenne ich nicht/);
});

test('fremde Absender und doppelte Zustellungen werden ignoriert', async () => {
  const message = { id: 'wamid.x', from: OWNER, timestamp: String(now.getTime() / 1000), type: 'text', text: { body: 'Hilfe' } };
  agent.accept({ ...message, id: 'wamid.y', from: '4915100000000' });
  agent.accept(message);
  agent.accept(message);
  await agent.work();
  agent.accept(message);
  await agent.work();
  assert.equal(sent.length, 1);
});

test('vorübergehender Fehler wird wiederholt, ohne doppelt anzulegen', async () => {
  await photo(new Error('Netzwerk weg'));
  assert.equal(sent.length, 0);
  nextDocument = returnDoc(returnItem());
  await agent.work();
  assert.equal(store.openReturns().length, 0, 'erst nach der Wartezeit');
  at('2027-01-01T18:03:00+01:00');
  await agent.work();
  assert.equal(store.openReturns().length, 1);
  assert.equal(sent.length, 1);
});

test('unlesbare Datei führt sofort zu einer verständlichen Antwort', async () => {
  await photo(new Anthropic.BadRequestError(400, {}, 'bad pdf', new Headers()));
  assert.match(lastText(), /passwortgeschützt/);
});

test('fehlgeschlagener Versand wird nachgeholt, auch bei später Fehlermeldung von Meta', async () => {
  sendError = new Error('Template nicht genehmigt');
  await photo(returnDoc(returnItem()));
  assert.equal(sent.length, 0);
  sendError = null;
  at('2027-01-01T18:03:00+01:00');
  await agent.work();
  assert.equal(sent.length, 1);

  agent.deliveryStatus({ id: 'out.1', status: 'failed', errors: [{ code: 131026, title: 'undeliverable' }] });
  at('2027-01-01T18:10:00+01:00');
  await agent.work();
  assert.equal(sent.length, 2);
  assert.equal(sent[1].body, sent[0].body);
});
