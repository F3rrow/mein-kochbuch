import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { Agent } from '../src/agent.js';
import { openStore } from '../src/db.js';
import { Extractor } from '../src/extract.js';
import { createWebhookServer } from '../src/server.js';
import { WhatsApp } from '../src/whatsapp.js';

const SECRET = 'app-geheimnis';
const graph = [];
const claude = [];
const claudeAnswer = {
  art: 'retoure', auszug: null,
  retouren: [{ gehoert_zu: null, bezeichnung: 'Kopfhörer', bestellnummer: '302-1234567-1234567', betrag_euro: 49.99, zahlungsart: 'giro', abgegeben_am: null }],
};
const json = (body) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

async function fakeGraph(url, { method = 'GET', body, headers }) {
  graph.push({ url, method, body: body && JSON.parse(body), auth: headers.authorization });
  if (url === 'https://graph.facebook.com/v27.0/media-1') return json({ url: 'https://media.example/datei', mime_type: 'image/jpeg', file_size: 3 });
  if (url === 'https://media.example/datei') return new Response(Buffer.from('jpg'));
  return json({ messages: [{ id: 'wamid.out' }] });
}

async function fakeClaude(url, { body, headers }) {
  claude.push({ url: String(url), body: JSON.parse(body), beta: new Headers(headers).get('anthropic-beta') });
  return json({
    id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason: 'end_turn',
    content: [{ type: 'text', text: JSON.stringify(claudeAnswer) }], usage: { input_tokens: 1, output_tokens: 1 },
  });
}

let server, base, agent, store;

before(async () => {
  store = openStore(':memory:');
  agent = new Agent({
    store,
    extractor: new Extractor({ model: 'claude-opus-5-6', client: new Anthropic({ apiKey: 'test', fetch: fakeClaude }) }),
    whatsapp: new WhatsApp({ token: 'tok', phoneNumberId: '111', graphVersion: 'v27.0', fetch: fakeGraph }),
    owner: '491701234567', deadlineDays: 14, checkHour: 9, timeZone: 'Europe/Berlin', log: { error: console.error, warn() {} },
  });
  server = createWebhookServer({ agent, verifyToken: 'wort', appSecret: SECRET, phoneNumberId: '111', log: { error() {} } });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://localhost:${server.address().port}`;
});
after(() => { server.close(); store.close(); });

const post = (body, signature) => {
  const raw = JSON.stringify(body);
  return fetch(`${base}/webhook`, {
    method: 'POST', body: raw,
    headers: { 'x-hub-signature-256': signature ?? 'sha256=' + createHmac('sha256', SECRET).update(raw).digest('hex') },
  });
};
const webhook = (message, phoneNumberId = '111') => ({
  entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: phoneNumberId }, messages: [message] } }] }],
});

test('Webhook-Verifizierung', async () => {
  const query = (token) => `${base}/webhook?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=42`;
  const good = await fetch(query('wort'));
  assert.equal(good.status, 200);
  assert.equal(await good.text(), '42');
  assert.equal((await fetch(query('falsch'))).status, 403);
});

test('ohne gültige Signatur wird nichts angenommen', async () => {
  const message = { id: 'w0', from: '491701234567', timestamp: '1', type: 'text', text: { body: 'Hilfe' } };
  assert.equal((await post(webhook(message), 'sha256=00')).status, 401);
  assert.equal(store.get('SELECT count(*) AS n FROM inbox').n, 0);
});

test('Foto läuft vom Webhook über Claude bis zur Antwort durch', async () => {
  const message = {
    id: 'w1', from: '491701234567', timestamp: String(Math.floor(Date.now() / 1000)),
    type: 'image', image: { id: 'media-1', mime_type: 'image/jpeg', caption: 'Kopfhörer' },
  };
  assert.equal((await post(webhook(message))).status, 200);
  await agent.work();

  const [{ body, beta }] = claude;
  assert.equal(body.model, 'claude-opus-5-6');
  assert.equal(body.fallbacks, 'default');
  assert.match(beta, /server-side-fallback-2026-07-01/);
  assert.equal(body.messages[0].content[0].source.data, Buffer.from('jpg').toString('base64'));
  assert.match(body.messages[0].content[1].text, /Bildunterschrift: Kopfhörer/);
  assert.equal(body.output_config.format.type, 'json_schema');
  assert.equal(body.output_config.format.schema.additionalProperties, false);

  const reply = graph.findLast((call) => call.body?.type === 'text');
  assert.equal(reply.url, 'https://graph.facebook.com/v27.0/111/messages');
  assert.equal(reply.auth, 'Bearer tok');
  assert.equal(reply.body.to, '491701234567');
  assert.match(reply.body.text.body, /📦 Erfasst: #1 Kopfhörer \(49,99 €\)/);
});

test('Nachrichten an eine andere Telefonnummer werden ignoriert', async () => {
  await post(webhook({ id: 'w2', from: '491701234567', timestamp: '1', type: 'text', text: { body: 'Hilfe' } }, '999'));
  assert.equal(store.get("SELECT count(*) AS n FROM inbox WHERE wa_id = 'w2'").n, 0);
});
