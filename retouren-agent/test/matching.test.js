import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../src/matching.js';
import { normalizeOrder, toCents, validDate } from '../src/util.js';

const A = '302-1111111-1111111';
const B = '302-2222222-2222222';
let id = 0;
const ret = (o = {}) => ({ id: ++id, item: 'X', order_number: null, amount_cents: 4999, channel: null, sent_on: '2027-01-01', ...o });
const credit = (o = {}) => ({ id: ++id, kind: 'giro', booked_on: '2027-01-08', amount_cents: 4999, order_number: null, ...o });
const period = (from, to, kind = 'giro') => ({ kind, period_from: from, period_to: to });
const states = (returns, credits, statements = [], today = '2027-01-15') =>
  evaluate({ returns, credits, statements, today, deadlineDays: 14 }).map((e) => e.state);

test('Bestellnummer und Betrag passen', () => {
  assert.deepEqual(states([ret({ order_number: A })], [credit({ order_number: A })]), ['erstattet']);
});

test('nur der Betrag passt, z. B. Kreditkarte ohne Bestellnummer', () => {
  assert.deepEqual(states([ret({ order_number: A })], [credit()]), ['erstattet']);
});

test('gleicher Betrag, aber fremde Bestellnummer zählt nicht', () => {
  const s = [period('2027-01-01', '2027-01-15')];
  assert.deepEqual(states([ret({ order_number: A })], [credit({ order_number: B })], s), ['fehlt']);
});

test('zu niedrige Erstattung wird gemeldet', () => {
  assert.deepEqual(states([ret({ order_number: A })], [credit({ order_number: A, amount_cents: 3999 })]), ['teilweise']);
});

test('in zwei Raten gebuchte Erstattung zählt als vollständig', () => {
  const parts = [credit({ order_number: A, amount_cents: 3000 }), credit({ order_number: A, amount_cents: 1999 })];
  assert.deepEqual(states([ret({ order_number: A })], parts), ['erstattet']);
});

test('Sammelgutschrift für zwei Artikel derselben Bestellung', () => {
  const returns = [ret({ order_number: A, amount_cents: 1000 }), ret({ order_number: A, amount_cents: 2000 })];
  assert.deepEqual(states(returns, [credit({ order_number: A, amount_cents: 3000 })]), ['erstattet', 'erstattet']);
});

test('von zwei Artikeln einer Bestellung ist nur einer erstattet', () => {
  const returns = [ret({ order_number: A, amount_cents: 1000 }), ret({ order_number: A, amount_cents: 2000 })];
  const s = [period('2027-01-01', '2027-01-15')];
  assert.deepEqual(states(returns, [credit({ order_number: A, amount_cents: 2000 })], s), ['fehlt', 'erstattet']);
});

test('zwei gleich teure Retouren, eine Gutschrift: keine falsche Entwarnung', () => {
  assert.deepEqual(states([ret(), ret()], [credit()]), ['unklar', 'unklar']);
  assert.deepEqual(states([ret(), ret()], [credit(), credit()]), ['erstattet', 'erstattet']);
});

test('gleich teure Retouren werden über das Datum getrennt', () => {
  const returns = [ret(), ret({ sent_on: '2027-01-12' })];
  assert.deepEqual(states(returns, [credit()]), ['erstattet', 'wartet']);
});

test('Gutschrift vor der Rücksendung gehört nicht dazu', () => {
  assert.deepEqual(states([ret()], [credit({ booked_on: '2026-12-20' })], [period('2027-01-01', '2027-01-15')]), ['fehlt']);
});

test('„fehlt" nur, wenn der Auszug bis zur Frist reicht', () => {
  assert.deepEqual(states([ret()], [], []), ['auszug_noetig']);
  assert.deepEqual(states([ret()], [], [period('2026-12-01', '2027-01-10')]), ['auszug_noetig']);
  assert.deepEqual(states([ret()], [], [period('2026-12-01', '2027-01-15')]), ['fehlt']);
  assert.deepEqual(states([ret()], [], [period('2026-12-01', '2027-01-15')], '2027-01-14'), ['wartet']);
});

test('Lücke zwischen zwei Auszügen verhindert „fehlt"', () => {
  assert.deepEqual(states([ret()], [], [period('2026-12-01', '2027-01-03'), period('2027-01-10', '2027-01-15')]), ['auszug_noetig']);
  assert.deepEqual(states([ret()], [], [period('2026-12-01', '2027-01-08'), period('2027-01-09', '2027-01-15')]), ['fehlt']);
});

test('Girokonto belegt nichts über eine Kreditkartenzahlung', () => {
  const giro = period('2026-12-01', '2027-01-15');
  assert.deepEqual(states([ret({ channel: 'karte' })], [], [giro]), ['auszug_noetig']);
  assert.deepEqual(states([ret()], [], [period('2026-12-01', '2027-01-07'), period('2027-01-08', '2027-01-15', 'karte')]), ['auszug_noetig']);
});

test('Amazon-Guthaben und fehlende Angaben', () => {
  assert.deepEqual(states([ret({ channel: 'guthaben' }), ret({ amount_cents: null })], [credit()]), ['guthaben', 'angaben_fehlen']);
});

test('Hilfsfunktionen', () => {
  assert.equal(normalizeOrder('SVWZ 302-1234567- 1234567 AMZN Mktp'), '302-1234567-1234567');
  assert.equal(normalizeOrder('am 5 30212345671234567'), '302-1234567-1234567');
  assert.equal(normalizeOrder('d01-1234567-1234567'), 'D01-1234567-1234567');
  assert.equal(normalizeOrder('00340434161094042557'), null);
  assert.equal(toCents(19.99), 1999);
  assert.equal(toCents(-5), null);
  assert.equal(validDate('2027-02-30'), null);
});
