import Anthropic from '@anthropic-ai/sdk';
import { evaluate } from './matching.js';
import * as texts from './texts.js';
import { addDays, daysBetween, localDate, localHour, normalizeOrder, toCents, validDate } from './util.js';

const HOUR = 3_600_000;
const MINUTE = 60_000;
const REPLY_WINDOW = 24 * HOUR - 5 * MINUTE; // Meta: freie Antworten nur 24 h nach der letzten Nutzernachricht
const PROBLEM_REMINDER_DAYS = 7;
const STATEMENT_REMINDER_DAYS = 3;
const MAX_INBOX_ATTEMPTS = 4;
const MAX_OUTBOX_ATTEMPTS = 10;
const KEEP_MESSAGES = 30 * 24 * HOUR;
const REPLY_EXPIRY = 3 * 24 * HOUR;

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export class Agent {
  #chain = Promise.resolve();

  constructor({ store, extractor, whatsapp, owner, deadlineDays, checkHour, timeZone, clock = () => new Date(), log = console }) {
    Object.assign(this, { store, extractor, whatsapp, owner, deadlineDays, checkHour, timeZone, clock, log });
  }

  get now() {
    return this.clock().getTime();
  }

  get today() {
    return localDate(this.clock(), this.timeZone);
  }

  /** Nimmt eine Nachricht dauerhaft an. Fremde Absender werden ignoriert. */
  accept(message) {
    if (message.from !== this.owner) {
      this.log.warn('Nachricht von unbekannter Nummer ignoriert');
      return;
    }
    this.store.receive(message, Number(message.timestamp) * 1000 || this.now);
  }

  /** Ein Arbeitsdurchlauf. Aufrufe laufen immer nacheinander, nie parallel. */
  work() {
    this.#chain = this.#chain
      .then(async () => {
        await this.#processInbox();
        this.#dailyCheckIfDue();
        await this.#flushOutbox();
      })
      .catch((error) => this.log.error('Arbeitsdurchlauf fehlgeschlagen:', error));
    return this.#chain;
  }

  // --- Eingang ---

  async #processInbox() {
    for (let row; (row = this.store.nextInbox(this.now)); ) {
      const message = JSON.parse(row.payload);
      try {
        // Erst alles Langsame (Download, Claude), dann Datenbankänderung und Antwort in einem
        // Schritt. So kann ein Abbruch dazwischen keine Retoure doppelt anlegen.
        const apply = await this.#prepare(message);
        this.store.transaction(() => {
          const reply = apply();
          if (reply) this.store.queue(reply, this.now);
          this.store.run('UPDATE inbox SET done = 1 WHERE wa_id = ?', row.wa_id);
        });
      } catch (error) {
        this.#inboxFailure(row, error);
      }
    }
  }

  #inboxFailure(row, error) {
    // Kaputte, gesperrte oder zu große Dateien werden durch Wiederholen nicht besser.
    const unreadable = JSON.parse(row.payload).type !== 'text' &&
      (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.ContentTooLargeError || error.code === 'too_large');
    const attempts = row.attempts + 1;
    const giveUp = unreadable || attempts >= MAX_INBOX_ATTEMPTS;
    this.log.error(`Nachricht nicht verarbeitet (Versuch ${attempts}):`, error.message);
    this.store.transaction(() => {
      this.store.run('UPDATE inbox SET attempts = ?, next_try_at = ?, done = ? WHERE wa_id = ?',
        attempts, this.now + 2 ** attempts * MINUTE, giveUp ? 1 : 0, row.wa_id);
      if (giveUp) this.store.queue(unreadable ? texts.UNREADABLE : texts.FAILED, this.now);
    });
  }

  /** Liefert eine Funktion, die die Änderungen vornimmt und den Antworttext zurückgibt. */
  async #prepare(message) {
    if (message.type === 'reaction') return () => null;
    this.whatsapp.acknowledge(message.id).catch(() => {}); // rein kosmetisch

    if (message.type === 'text') return this.#prepareText(message.text.body.trim());
    if (message.type === 'image' || message.type === 'document') return this.#prepareFile(message);
    return () => texts.UNSUPPORTED;
  }

  async #prepareText(text) {
    if (/^(hilfe|help|\?)$/i.test(text)) return () => texts.HELP;
    if (/^(status|übersicht|stand|liste)[?!.]?$/i.test(text)) return () => this.#overview();

    const returns = this.store.all("SELECT * FROM returns WHERE status = 'offen' OR id > (SELECT max(id) FROM returns) - 30 ORDER BY id");
    const result = await this.extractor.readText(text, {
      today: this.today,
      returns,
      chat: this.store.recentChat(8),
      awaitingPeriod: Boolean(this.store.statementWithoutPeriod()),
    });
    return () => {
      this.store.remember('nutzer', text, this.now);
      const replies = result.aktionen.map((action) => this.#applyAction(action));
      // Neue Angaben können zu schon bekannten Gutschriften passen.
      if (result.aktionen.length) replies.push(...this.#reconcile().refunded.map(texts.verdict));
      if (result.rueckfrage) replies.push(result.rueckfrage);
      return [...new Set(replies)].filter(Boolean).join('\n\n') || null;
    };
  }

  #applyAction(action) {
    if (action.typ === 'status') return this.#overview();
    if (action.typ === 'auszug_zeitraum') return this.#applyPeriod(action);
    if (action.typ === 'neue_retoure') {
      return texts.saved(this.#addReturn(action, action.datum, this.today), this.deadlineDays, true);
    }

    const ret = action.retoure == null ? null : this.store.getReturn(action.retoure);
    if (!ret) return `Eine Retoure #${action.retoure ?? '?'} kenne ich nicht. Mit „Status" siehst du alle offenen.`;
    switch (action.typ) {
      case 'aendern':
        return texts.saved(this.store.updateReturn(ret.id, this.#changes(action, action.datum)), this.deadlineDays, false);
      case 'erledigt':
        return this.#settle(ret);
      case 'loeschen':
        this.store.setStatus(ret.id, 'geloescht');
        return `🗑️ ${texts.label(ret)} ist gelöscht. Rückgängig mit „#${ret.id} wieder öffnen".`;
      case 'wieder_oeffnen':
        this.store.setStatus(ret.id, 'offen');
        return `↩️ ${texts.label(ret)} wird wieder überwacht.`;
    }
  }

  #settle(ret) {
    if (ret.status === 'erstattet') return `✅ ${texts.label(ret)} hatte ich schon als erstattet verbucht.`;
    // Konkurrieren mehrere Retouren um eine Gutschrift, gehört sie jetzt zu dieser. Bliebe sie
    // frei, würde sie einer anderen Retoure zugeordnet, deren Geld in Wahrheit noch fehlt.
    const candidates = this.#evaluate().find((e) => e.ret.id === ret.id)?.credits ?? [];
    const exact = candidates.find((c) => c.amount_cents === ret.amount_cents);
    this.store.setStatus(ret.id, 'erledigt', exact ? [exact] : candidates);
    return `✅ ${texts.label(ret)} ist als erledigt markiert.`;
  }

  async #prepareFile(message) {
    const media = message[message.type];
    const caption = media.caption?.trim() ?? '';
    const file = toFile(await this.whatsapp.download(media.id), media);
    if (!file) return () => texts.UNSUPPORTED;

    const sentOn = localDate(new Date(Number(message.timestamp) * 1000 || this.now), this.timeZone);
    const result = await this.extractor.readDocument(file, { today: this.today, caption, returns: this.store.openReturns() });
    return () => {
      this.store.remember('nutzer', `[${result.art === 'sonstiges' ? 'Datei' : result.art}] ${caption}`.trim(), this.now);
      if (result.art === 'kontoauszug' && result.auszug) return this.#applyStatement(result.auszug);
      if (result.art === 'retoure' && result.retouren.length) return this.#applyReturns(result.retouren, caption, sentOn);
      return texts.UNKNOWN_DOCUMENT;
    };
  }

  #applyReturns(items, caption, sentOn) {
    const open = new Map(this.store.openReturns().map((r) => [r.id, r]));
    const replies = items.map((item) => {
      const existing = open.get(item.gehoert_zu);
      if (!existing) {
        const named = { ...item, bezeichnung: item.bezeichnung ?? (caption || null) };
        return texts.saved(this.#addReturn(named, item.abgegeben_am, sentOn), this.deadlineDays, true);
      }
      // Die Bezeichnung der Person bleibt, das Bild ergänzt nur Fakten.
      const { item: _, ...facts } = this.#changes(item, item.abgegeben_am);
      return texts.saved(this.store.updateReturn(existing.id, facts), this.deadlineDays, false);
    });
    return [...replies, ...this.#reconcile().refunded.map(texts.verdict)].join('\n\n');
  }

  #addReturn(fields, date, fallbackDate) {
    return this.store.addReturn({
      item: 'Amazon-Retoure', order_number: null, amount_cents: null, channel: null, sent_on: fallbackDate,
      ...this.#changes(fields, date),
    }, this.now);
  }

  /** Übernimmt nur Felder, die vorhanden und plausibel sind. */
  #changes(fields, date) {
    const sentOn = validDate(date);
    const candidates = {
      item: fields.bezeichnung?.replace(/\s+/g, ' ').trim().slice(0, 60),
      order_number: normalizeOrder(fields.bestellnummer),
      amount_cents: toCents(fields.betrag_euro),
      channel: fields.zahlungsart,
      sent_on: sentOn && sentOn <= this.today && daysBetween(sentOn, this.today) <= 365 ? sentOn : null,
    };
    return Object.fromEntries(Object.entries(candidates).filter(([, value]) => value));
  }

  // --- Auszüge ---

  #applyStatement(auszug) {
    const credits = auszug.gutschriften
      .map((g) => ({ booked_on: validDate(g.datum), amount_cents: toCents(g.betrag_euro), order_number: normalizeOrder(g.bestellnummer) }))
      .filter((c) => c.booked_on && c.booked_on <= addDays(this.today, 3) && c.amount_cents);
    const statement = { kind: auszug.kontoart, ...this.#period(auszug) };
    const id = this.store.addStatement(statement, this.today);
    this.store.addCredits(id, statement.kind, credits);
    const header = texts.statementHeader(statement, credits, auszug.gutschriften.length - credits.length);
    return this.#statementReport(header, statement.period_to != null);
  }

  #period({ zeitraum_von, zeitraum_bis, zeitraum_quelle }) {
    const none = { period_from: null, period_to: null };
    const from = validDate(zeitraum_von);
    let to = validDate(zeitraum_bis);
    if (!from || !to || zeitraum_quelle === 'unbekannt') return none;
    // Nach der jüngsten Buchung einer Umsatzliste können buchungsfreie Tage liegen.
    if (zeitraum_quelle === 'aus_buchungen') to = addDays(to, 3);
    // Ein Auszug kann nichts über die Zukunft belegen, auch wenn „bis 31." draufsteht.
    if (to > this.today) to = this.today;
    return from <= to ? { period_from: from, period_to: to } : none;
  }

  #applyPeriod(action) {
    const statement = this.store.statementWithoutPeriod();
    if (!statement) return 'Mir liegt kein Auszug vor, bei dem der Zeitraum fehlt.';
    const period = this.#period({ zeitraum_von: action.datum, zeitraum_bis: action.datum_bis, zeitraum_quelle: 'angegeben' });
    if (!period.period_to) return texts.ASK_PERIOD;
    this.store.run('UPDATE statements SET period_from = ?, period_to = ? WHERE id = ?', period.period_from, period.period_to, statement.id);
    const credits = this.store.all('SELECT * FROM credits WHERE statement_id = ?', statement.id);
    return this.#statementReport(texts.statementHeader({ ...statement, ...period }, credits, 0), true);
  }

  #statementReport(header, periodKnown) {
    const { refunded, open } = this.#reconcile();
    const lines = [header, ...[...refunded, ...open].map(texts.verdict)];
    const problems = open.filter((e) => e.state !== 'wartet');
    const free = this.#relevantCredits(open);
    if (problems.length && free.length) lines.push(texts.unassigned(free));
    if (!periodKnown) lines.push(texts.ASK_PERIOD);
    else if (!problems.length) lines.push(open.length ? '👍 Soweit alles in Ordnung.' : '👍 Alles in Ordnung, keine Retoure mehr offen.');

    // Gerade gemeldet, also nicht morgen früh gleich noch einmal erinnern.
    for (const e of problems) this.store.run('UPDATE returns SET reminded_on = ? WHERE id = ?', this.today, e.ret.id);
    if (open.some(needsStatement)) this.store.setMeta('statement_asked_on', this.today);
    return lines.join('\n');
  }

  // --- Abgleich ---

  #evaluate() {
    return evaluate({
      returns: this.store.openReturns(),
      credits: this.store.freeCredits(),
      statements: this.store.coveringStatements(),
      today: this.today,
      deadlineDays: this.deadlineDays,
    });
  }

  /** Bewertet alle offenen Retouren und schreibt gefundene Erstattungen fest. */
  #reconcile() {
    const evaluations = this.#evaluate();
    const refunded = evaluations.filter((e) => e.state === 'erstattet');
    for (const e of refunded) this.store.setStatus(e.ret.id, 'erstattet', e.credits);
    return { refunded, open: evaluations.filter((e) => e.state !== 'erstattet') };
  }

  #relevantCredits(open) {
    if (!open.length) return [];
    const since = addDays(open.map((e) => e.ret.sent_on).sort()[0], -3);
    const used = new Set(open.flatMap((e) => e.credits.map((c) => c.id)));
    return this.store.freeCredits().filter((c) => c.booked_on >= since && !used.has(c.id));
  }

  #overview() {
    const { refunded, open } = this.#reconcile();
    return [...refunded.map(texts.verdict), texts.overview(open, this.#relevantCredits(open))].join('\n');
  }

  // --- Tägliche Prüfung ---

  #dailyCheckIfDue() {
    if (localHour(this.clock(), this.timeZone) < this.checkHour || this.store.getMeta('last_check') === this.today) return;
    this.store.transaction(() => {
      this.#dailyCheck();
      this.store.prune(this.now - KEEP_MESSAGES);
      this.store.setMeta('last_check', this.today);
    });
  }

  #dailyCheck() {
    const today = this.today;
    const { refunded, open } = this.#reconcile();
    if (refunded.length) this.store.queue(refunded.map(texts.verdict).join('\n'), this.now);

    const askedOn = this.store.getMeta('statement_asked_on');
    const waiting = open.filter(needsStatement);
    if (waiting.length && (!askedOn || daysBetween(askedOn, today) >= STATEMENT_REMINDER_DAYS)) {
      const { body, template } = texts.statementRequest(waiting, today);
      this.store.queue(body, this.now, template);
      this.store.setMeta('statement_asked_on', today);
    }

    const problems = open.filter((e) => e.due && !needsStatement(e) &&
      (!e.ret.reminded_on || daysBetween(e.ret.reminded_on, today) >= PROBLEM_REMINDER_DAYS));
    if (problems.length) {
      const { body, template } = texts.problemReminder(problems, this.#relevantCredits(open));
      this.store.queue(body, this.now, template);
      for (const e of problems) this.store.run('UPDATE returns SET reminded_on = ? WHERE id = ?', today, e.ret.id);
    }
  }

  // --- Ausgang ---

  async #flushOutbox() {
    const windowOpen = this.now - this.store.lastInboundAt() < REPLY_WINDOW;
    const rows = this.store.all("SELECT * FROM outbox WHERE state = 'offen' AND next_try_at <= ? ORDER BY id", this.now);
    for (const row of rows) {
      if (!windowOpen && !row.template) {
        // Ohne Vorlage erst wieder zustellbar, wenn die Person schreibt.
        if (this.now - row.created_at > REPLY_EXPIRY) this.store.run("UPDATE outbox SET state = 'aufgegeben' WHERE id = ?", row.id);
        continue;
      }
      try {
        const waId = windowOpen
          ? await this.whatsapp.sendText(this.owner, row.body)
          : await this.whatsapp.sendTemplate(this.owner, JSON.parse(row.template));
        this.store.run("UPDATE outbox SET state = 'gesendet', wa_id = ? WHERE id = ?", waId, row.id);
        this.store.remember('agent', row.body, this.now);
      } catch (error) {
        this.#outboxFailure(row, error.message);
        return; // Reihenfolge erhalten, Rest beim nächsten Durchlauf
      }
    }
  }

  /** Meta meldet manche Fehler erst nachträglich per Webhook, dann erneut einplanen. */
  deliveryStatus({ id, status, errors }) {
    if (status !== 'failed') return;
    const row = this.store.get("SELECT * FROM outbox WHERE wa_id = ? AND state = 'gesendet'", id);
    if (row) this.#outboxFailure(row, errors?.map((e) => `${e.code} ${e.title}`).join(', ') ?? 'unbekannt');
  }

  #outboxFailure(row, reason) {
    const attempts = row.attempts + 1;
    this.log.error(`Senden fehlgeschlagen (Versuch ${attempts}): ${reason}`);
    this.store.run('UPDATE outbox SET state = ?, attempts = ?, next_try_at = ?, wa_id = NULL WHERE id = ?',
      attempts >= MAX_OUTBOX_ATTEMPTS ? 'aufgegeben' : 'offen', attempts, this.now + Math.min(2 ** attempts, 360) * MINUTE, row.id);
  }
}

/** Frist vorbei, aber kein Auszug, der eine Aussage erlaubt. */
function needsStatement(e) {
  return e.due && !e.covered && ['auszug_noetig', 'teilweise', 'unklar'].includes(e.state);
}

function toFile({ data, mime }, { filename = '' }) {
  if (IMAGE_TYPES.has(mime)) return { type: 'image', mime, data };
  if (mime === 'application/pdf') return { type: 'pdf', data };
  if (mime.startsWith('text/') || /\.(csv|txt)$/i.test(filename)) return { type: 'text', data: decodeText(data) };
  return null;
}

/** Deutsche Banken exportieren CSV teils als UTF-8, teils als Windows-1252. */
function decodeText(data) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    return new TextDecoder('windows-1252').decode(data);
  }
}
