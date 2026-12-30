import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { Agent } from './agent.js';
import { loadConfig } from './config.js';
import { openStore } from './db.js';
import { Extractor } from './extract.js';
import { parseWebhook, validSignature, WhatsApp } from './whatsapp.js';

const MAX_BODY = 1024 * 1024;

export function createWebhookServer({ agent, verifyToken, appSecret, phoneNumberId, log = console }) {
  return createServer(async (req, res) => {
    const reply = (status, body = '') => res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' }).end(body);
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/health') return reply(200, 'ok');
      if (url.pathname !== '/webhook') return reply(404);

      if (req.method === 'GET') {
        const q = url.searchParams;
        return q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === verifyToken
          ? reply(200, q.get('hub.challenge') ?? '')
          : reply(403);
      }
      if (req.method !== 'POST') return reply(405);

      const raw = await readBody(req);
      if (!raw) return reply(413);
      if (!validSignature(raw, req.headers['x-hub-signature-256'], appSecret)) return reply(401);

      const { messages, statuses } = parseWebhook(JSON.parse(raw), phoneNumberId);
      messages.forEach((message) => agent.accept(message));
      statuses.forEach((status) => agent.deliveryStatus(status));
      // Alles Eingegangene ist gespeichert. Meta erwartet eine schnelle Antwort, gearbeitet wird danach.
      reply(200);
      if (messages.length) agent.work();
    } catch (error) {
      log.error('Webhook-Fehler:', error.message);
      if (!res.headersSent) reply(500);
    }
  });
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function main() {
  const config = loadConfig();
  const store = openStore(config.dbPath);
  const agent = new Agent({
    store,
    extractor: new Extractor({ model: config.model }),
    whatsapp: new WhatsApp(config.whatsapp),
    owner: config.owner,
    deadlineDays: config.deadlineDays,
    checkHour: config.checkHour,
    timeZone: config.timeZone,
  });
  const server = createWebhookServer({ agent, ...config.whatsapp });
  server.listen(config.port, () => console.log(`Retouren-Agent läuft auf Port ${config.port}`));

  agent.work();
  const timer = setInterval(() => agent.work(), 60_000);

  const stop = async () => {
    clearInterval(timer);
    server.close();
    await agent.work();
    store.close();
    process.exit(0);
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
