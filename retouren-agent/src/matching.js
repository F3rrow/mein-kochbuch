// Reine Abgleichlogik: keine Datenbank, kein Netzwerk, kein Sprachmodell.
import { addDays } from './util.js';

// Ein Treffer über die Bestellnummer ist eindeutig, darf also früher liegen
// (Amazon erstattet manchmal schon vor Eingang der Ware).
const ORDER_MATCH_DAYS_BEFORE = 14;
// Ein Treffer nur über den Betrag ist schwächer, deshalb das engere Fenster.
const AMOUNT_MATCH_DAYS_BEFORE = 3;
const AMOUNT_MATCH_DAYS_AFTER = 45;
// Lücken bis zu dieser Länge gelten als abgedeckt (Wochenende, Tage ohne Buchung).
const GAP_TOLERANCE_DAYS = 3;

/**
 * @typedef {{id:number, item:string, order_number:string|null, amount_cents:number|null,
 *            channel:'giro'|'karte'|'guthaben'|null, sent_on:string}} Return
 * @typedef {{id:number, kind:'giro'|'karte'|null, booked_on:string, amount_cents:number, order_number:string|null}} Credit
 * @typedef {{kind:'giro'|'karte'|null, period_from:string, period_to:string}} Statement
 */

/**
 * Bewertet alle offenen Retouren gegen die noch nicht zugeordneten Gutschriften.
 *
 * Zustände:
 *  erstattet       Geld ist da
 *  teilweise       Gutschrift zur Bestellnummer gefunden, aber zu niedrig
 *  unklar          weniger Gutschriften als gleich teure Retouren, Zuordnung offen
 *  angaben_fehlen  weder Betrag noch Bestellnummer bekannt, Abgleich unmöglich
 *  guthaben        Erstattung als Amazon-Guthaben, taucht auf keinem Auszug auf
 *  fehlt           Auszug deckt den Zeitraum ab und enthält keine passende Gutschrift
 *  auszug_noetig   Frist vorbei, aber der Zeitraum ist nicht durch Auszüge belegt
 *  wartet          Frist läuft noch
 */
export function evaluate({ returns, credits, statements, today, deadlineDays }) {
  const { matched, partial, ambiguous } = matchCredits(returns, credits);
  return returns.map((ret) => {
    const dueOn = addDays(ret.sent_on, deadlineDays);
    const due = today >= dueOn;
    const coveredTo = coveredThrough(ret, statements);
    const covered = coveredTo >= dueOn;
    const base = { ret, dueOn, due, coveredTo, covered, credits: [] };

    if (matched.has(ret.id)) return { ...base, state: 'erstattet', credits: matched.get(ret.id) };
    if (partial.has(ret.id)) return { ...base, state: 'teilweise', credits: partial.get(ret.id) };
    if (ambiguous.has(ret.id)) return { ...base, state: 'unklar', credits: ambiguous.get(ret.id) };
    if (ret.channel === 'guthaben') return { ...base, state: 'guthaben' };
    if (ret.amount_cents == null && !ret.order_number) return { ...base, state: 'angaben_fehlen' };
    if (!due) return { ...base, state: 'wartet' };
    return { ...base, state: covered ? 'fehlt' : 'auszug_noetig' };
  });
}

/** Letzter Tag, bis zu dem Auszüge ab dem Versanddatum lückenlos vorliegen. */
export function coveredThrough(ret, statements) {
  // Ist die Zahlungsart unbekannt, reicht ein Konto, das den Zeitraum allein abdeckt.
  // Giro- und Kartenauszüge dürfen sich nicht gegenseitig die Lücken füllen.
  const kinds = ret.channel === 'giro' || ret.channel === 'karte' ? [ret.channel] : ['giro', 'karte'];
  const ends = kinds.map((kind) => {
    let end = addDays(ret.sent_on, -1);
    const periods = statements
      .filter((s) => s.kind === kind || s.kind == null)
      .sort((a, b) => a.period_from.localeCompare(b.period_from));
    for (const { period_from, period_to } of periods) {
      if (period_from > addDays(end, 1 + GAP_TOLERANCE_DAYS)) break;
      if (period_to > end) end = period_to;
    }
    return end;
  });
  return ends.sort().at(-1);
}

function matchCredits(returns, credits) {
  const matched = new Map();
  const partial = new Map();
  const ambiguous = new Map();
  const free = new Set(credits);

  matchByOrder(returns, free, matched, partial, ambiguous);
  const rest = returns.filter((r) => !matched.has(r.id) && !partial.has(r.id) && !ambiguous.has(r.id));
  matchByAmount(rest, free, matched, ambiguous);
  return { matched, partial, ambiguous };
}

function matchByOrder(returns, free, matched, partial, ambiguous) {
  const groups = Map.groupBy(returns.filter((r) => r.order_number), (r) => r.order_number);
  for (const [order, group] of groups) {
    const earliest = addDays(group.map((r) => r.sent_on).sort()[0], -ORDER_MATCH_DAYS_BEFORE);
    const pool = [...free].filter((c) => c.order_number === order && c.booked_on >= earliest);
    if (!pool.length) continue;
    const take = (credit) => { pool.splice(pool.indexOf(credit), 1); free.delete(credit); };

    // 1. Einzelne Gutschrift mit exakt passendem Betrag.
    let open = group.filter((ret) => {
      const hit = ret.amount_cents != null && pool.find((c) => c.amount_cents === ret.amount_cents);
      if (hit) { matched.set(ret.id, [hit]); take(hit); }
      return !hit;
    });
    if (!open.length || !pool.length) continue;

    // 2. Übrige Gutschriften gemeinsam gegen die übrigen Retouren derselben Bestellung
    //    (Sammelgutschrift oder in Raten gebuchte Erstattung).
    const paid = sum(pool);
    const amountsKnown = open.every((r) => r.amount_cents != null);
    const target = amountsKnown ? sum(open) : null;
    if ((amountsKnown && paid >= target) || (!amountsKnown && open.length === 1)) {
      for (const ret of open) matched.set(ret.id, [...pool]);
    } else if (open.length === 1) {
      partial.set(open[0].id, [...pool]);
    } else {
      for (const ret of open) ambiguous.set(ret.id, [...pool]);
    }
    for (const credit of [...pool]) free.delete(credit);
  }
}

function matchByAmount(returns, free, matched, ambiguous) {
  const fits = (ret, credit) =>
    ret.amount_cents === credit.amount_cents &&
    !(ret.order_number && credit.order_number) && // beide bekannt und (nach Schritt 1) verschieden
    !(ret.channel && credit.kind && ret.channel !== credit.kind) &&
    credit.booked_on >= addDays(ret.sent_on, -AMOUNT_MATCH_DAYS_BEFORE) &&
    credit.booked_on <= addDays(ret.sent_on, AMOUNT_MATCH_DAYS_AFTER);

  const edges = new Map();
  for (const ret of returns) {
    if (ret.amount_cents == null || ret.channel === 'guthaben') continue;
    const options = [...free].filter((c) => fits(ret, c)).sort((a, b) => a.booked_on.localeCompare(b.booked_on));
    if (options.length) edges.set(ret, options);
  }

  // Zusammenhängende Gruppen von Retouren, die um dieselben Gutschriften konkurrieren.
  const seen = new Set();
  for (const start of edges.keys()) {
    if (seen.has(start)) continue;
    const group = [start];
    seen.add(start);
    for (const ret of group) {
      for (const other of edges.keys()) {
        if (!seen.has(other) && edges.get(other).some((c) => edges.get(ret).includes(c))) {
          seen.add(other);
          group.push(other);
        }
      }
    }
    const owner = assign(group, edges);
    if (owner.size === group.length) {
      for (const [credit, ret] of owner) matched.set(ret.id, [credit]);
    } else {
      // Es fehlt mindestens eine Gutschrift, aber nicht feststellbar, welche.
      for (const ret of group) ambiguous.set(ret.id, edges.get(ret));
    }
  }
}

/** Größtmögliche 1:1-Zuordnung (augmentierende Pfade). */
function assign(group, edges) {
  const owner = new Map();
  const place = (ret, visited) => {
    for (const credit of edges.get(ret)) {
      if (visited.has(credit)) continue;
      visited.add(credit);
      if (!owner.has(credit) || place(owner.get(credit), visited)) {
        owner.set(credit, ret);
        return true;
      }
    }
    return false;
  };
  for (const ret of [...group].sort((a, b) => a.sent_on.localeCompare(b.sent_on))) place(ret, new Set());
  return owner;
}

const sum = (rows) => rows.reduce((total, row) => total + row.amount_cents, 0);
