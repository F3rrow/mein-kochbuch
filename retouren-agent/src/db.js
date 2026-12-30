import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { daysBetween } from './util.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS returns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item TEXT NOT NULL,
  order_number TEXT,
  amount_cents INTEGER,
  channel TEXT CHECK (channel IN ('giro','karte','guthaben')),
  sent_on TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'offen' CHECK (status IN ('offen','erstattet','erledigt','geloescht')),
  reminded_on TEXT,
  created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS statements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT CHECK (kind IN ('giro','karte')),
  period_from TEXT,
  period_to TEXT,
  received_on TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS credits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  statement_id INTEGER NOT NULL REFERENCES statements(id),
  kind TEXT CHECK (kind IN ('giro','karte')),
  booked_on TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  order_number TEXT
) STRICT;
CREATE TABLE IF NOT EXISTS matches (
  return_id INTEGER NOT NULL REFERENCES returns(id),
  credit_id INTEGER NOT NULL REFERENCES credits(id),
  PRIMARY KEY (return_id, credit_id)
) STRICT;
CREATE TABLE IF NOT EXISTS inbox (
  wa_id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_try_at INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  body TEXT NOT NULL,
  template TEXT,
  created_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_try_at INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'offen' CHECK (state IN ('offen','gesendet','aufgegeben')),
  wa_id TEXT
) STRICT;
CREATE TABLE IF NOT EXISTS chat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  who TEXT NOT NULL CHECK (who IN ('nutzer','agent')),
  text TEXT NOT NULL,
  at INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
`;

export function openStore(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return new Store(db);
}

export class Store {
  constructor(db) {
    this.db = db;
  }

  close() {
    this.db.close();
  }

  all(sql, ...args) {
    return this.db.prepare(sql).all(...args);
  }

  get(sql, ...args) {
    return this.db.prepare(sql).get(...args);
  }

  run(sql, ...args) {
    return this.db.prepare(sql).run(...args);
  }

  /** Führt eine synchrone Funktion ganz oder gar nicht aus. */
  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  getMeta(key) {
    return this.get('SELECT value FROM meta WHERE key = ?', key)?.value ?? null;
  }

  setMeta(key, value) {
    this.run('INSERT INTO meta VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, String(value));
  }

  // --- Retouren ---

  addReturn({ item, order_number, amount_cents, channel, sent_on }, now) {
    const { lastInsertRowid } = this.run(
      'INSERT INTO returns (item, order_number, amount_cents, channel, sent_on, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      item, order_number, amount_cents, channel, sent_on, now,
    );
    return this.getReturn(Number(lastInsertRowid));
  }

  getReturn(id) {
    return this.get('SELECT * FROM returns WHERE id = ?', id);
  }

  openReturns() {
    return this.all("SELECT * FROM returns WHERE status = 'offen' ORDER BY sent_on, id");
  }

  /** Ändert Angaben und löst eine frühere Zuordnung, damit neu abgeglichen wird. */
  updateReturn(id, changes) {
    const next = { ...this.getReturn(id), ...changes };
    this.run(
      'UPDATE returns SET item = ?, order_number = ?, amount_cents = ?, channel = ?, sent_on = ? WHERE id = ?',
      next.item, next.order_number, next.amount_cents, next.channel, next.sent_on, id,
    );
    if (next.status === 'erstattet') this.setStatus(id, 'offen');
    return this.getReturn(id);
  }

  /** Setzt den Status und ersetzt die zugeordneten Gutschriften. */
  setStatus(id, status, credits = []) {
    this.run('DELETE FROM matches WHERE return_id = ?', id);
    for (const credit of credits) this.run('INSERT INTO matches VALUES (?, ?)', id, credit.id);
    this.run('UPDATE returns SET status = ?, reminded_on = NULL WHERE id = ?', status, id);
  }

  // --- Auszüge und Gutschriften ---

  addStatement({ kind, period_from, period_to }, receivedOn) {
    const { lastInsertRowid } = this.run(
      'INSERT INTO statements (kind, period_from, period_to, received_on) VALUES (?, ?, ?, ?)',
      kind, period_from, period_to, receivedOn,
    );
    return Number(lastInsertRowid);
  }

  coveringStatements() {
    return this.all('SELECT * FROM statements WHERE period_from IS NOT NULL AND period_to IS NOT NULL');
  }

  /** Jüngster Auszug, dessen Zeitraum noch erfragt werden muss. */
  statementWithoutPeriod() {
    return this.get('SELECT * FROM statements WHERE period_to IS NULL ORDER BY id DESC LIMIT 1');
  }

  /**
   * Speichert Gutschriften und überspringt solche, die schon aus einem
   * überlappenden Auszug bekannt sind. Jede bekannte Buchung kann nur eine neue
   * verdecken, damit zwei echte gleich hohe Gutschriften am selben Tag bleiben.
   */
  addCredits(statementId, kind, credits) {
    const known = this.all('SELECT * FROM credits WHERE statement_id <> ?', statementId);
    for (const credit of credits) {
      const index = known.findIndex((old) => sameBooking(old, { ...credit, kind }));
      if (index >= 0) {
        const [old] = known.splice(index, 1);
        if (!old.order_number && credit.order_number) {
          this.run('UPDATE credits SET order_number = ? WHERE id = ?', credit.order_number, old.id);
        }
        continue;
      }
      this.run(
        'INSERT INTO credits (statement_id, kind, booked_on, amount_cents, order_number) VALUES (?, ?, ?, ?, ?)',
        statementId, kind, credit.booked_on, credit.amount_cents, credit.order_number,
      );
    }
  }

  freeCredits() {
    return this.all('SELECT * FROM credits WHERE id NOT IN (SELECT credit_id FROM matches) ORDER BY booked_on, id');
  }

  // --- Nachrichten ---

  /** Legt eine eingehende Nachricht ab. Doppelte Zustellungen durch Meta werden verworfen. */
  receive(message, receivedAt) {
    this.run('INSERT OR IGNORE INTO inbox (wa_id, payload, received_at) VALUES (?, ?, ?)', message.id, JSON.stringify(message), receivedAt);
  }

  nextInbox(now) {
    return this.get('SELECT * FROM inbox WHERE done = 0 AND next_try_at <= ? ORDER BY received_at, rowid LIMIT 1', now);
  }

  lastInboundAt() {
    return this.get('SELECT max(received_at) AS at FROM inbox').at ?? 0;
  }

  queue(body, now, template = null) {
    this.run('INSERT INTO outbox (body, template, created_at) VALUES (?, ?, ?)', body, template && JSON.stringify(template), now);
  }

  remember(who, text, at) {
    this.run('INSERT INTO chat (who, text, at) VALUES (?, ?, ?)', who, text, at);
  }

  recentChat(limit) {
    return this.all('SELECT who, text, at FROM chat ORDER BY id DESC LIMIT ?', limit).reverse();
  }

  /** Verarbeitete Nachrichten nicht länger aufheben als nötig. */
  prune(before) {
    this.run('DELETE FROM chat WHERE at < ?', before);
    this.run("DELETE FROM outbox WHERE state <> 'offen' AND created_at < ?", before);
    this.run('DELETE FROM inbox WHERE done = 1 AND received_at < ?', before);
  }
}

function sameBooking(old, next) {
  if (old.amount_cents !== next.amount_cents) return false;
  if (old.kind && next.kind && old.kind !== next.kind) return false;
  if (old.order_number && next.order_number) {
    // Buchungs- und Wertstellungstag weichen je nach Exportformat leicht ab.
    return old.order_number === next.order_number && Math.abs(daysBetween(old.booked_on, next.booked_on)) <= 3;
  }
  return old.booked_on === next.booked_on;
}
