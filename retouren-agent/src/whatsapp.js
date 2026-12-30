import { createHmac, timingSafeEqual } from 'node:crypto';

const MAX_TEXT = 4000; // Meta erlaubt 4096 Zeichen
const MAX_MEDIA_BYTES = 20 * 1024 * 1024;

export class WhatsAppError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export class WhatsApp {
  constructor({ token, phoneNumberId, graphVersion, fetch: fetchFn = fetch }) {
    this.token = token;
    this.phoneNumberId = phoneNumberId;
    this.base = `https://graph.facebook.com/${graphVersion}`;
    this.fetch = fetchFn;
  }

  sendText(to, body) {
    const text = body.length > MAX_TEXT ? `${body.slice(0, MAX_TEXT)}…` : body;
    return this.#send({ to, type: 'text', text: { body: text, preview_url: false } });
  }

  sendTemplate(to, { name, params }) {
    return this.#send({
      to,
      type: 'template',
      template: {
        name,
        language: { code: 'de' },
        components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text })) }],
      },
    });
  }

  /** Blaue Haken und „schreibt …", solange das Auslesen läuft. */
  async acknowledge(messageId) {
    await this.#post({ status: 'read', message_id: messageId, typing_indicator: { type: 'text' } });
  }

  async download(mediaId) {
    const meta = await this.#json(await this.#request(`${this.base}/${encodeURIComponent(mediaId)}`));
    if (meta.file_size > MAX_MEDIA_BYTES) throw new WhatsAppError('Datei zu groß', { code: 'too_large' });
    const response = await this.#request(meta.url);
    if (!response.ok) throw new WhatsAppError(`Download fehlgeschlagen (HTTP ${response.status})`, { status: response.status });
    return { data: Buffer.from(await response.arrayBuffer()), mime: (meta.mime_type ?? '').split(';')[0].trim() };
  }

  async #send(message) {
    const result = await this.#post({ recipient_type: 'individual', ...message });
    return result.messages?.[0]?.id ?? null;
  }

  async #post(payload) {
    const response = await this.#request(`${this.base}/${this.phoneNumberId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
    });
    return this.#json(response);
  }

  #request(url, options = {}) {
    return this.fetch(url, {
      ...options,
      headers: { ...options.headers, authorization: `Bearer ${this.token}`, 'user-agent': 'retouren-agent/1.0' },
      signal: AbortSignal.timeout(30_000),
    });
  }

  async #json(response) {
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const { message, code } = body.error ?? {};
      throw new WhatsAppError(`WhatsApp-API: ${message ?? `HTTP ${response.status}`}`, { status: response.status, code });
    }
    return body;
  }
}

/** Prüft, dass ein Webhook wirklich von Meta stammt (X-Hub-Signature-256). */
export function validSignature(rawBody, header, appSecret) {
  const expected = Buffer.from('sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex'));
  const actual = Buffer.from(String(header ?? ''));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Zieht Nachrichten und Zustellstatus aus einem Webhook-Aufruf. */
export function parseWebhook(body, phoneNumberId) {
  const messages = [];
  const statuses = [];
  for (const entry of body?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};
      if (change.field !== 'messages' || value.metadata?.phone_number_id !== phoneNumberId) continue;
      messages.push(...(value.messages ?? []));
      statuses.push(...(value.statuses ?? []));
    }
  }
  return { messages, statuses };
}
