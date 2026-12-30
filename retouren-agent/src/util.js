// Datum als 'YYYY-MM-DD', Geld als ganze Cent.

const DAY = 86_400_000;

export function localDate(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function localHour(date, timeZone) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(date));
}

export function addDays(iso, days) {
  return new Date(Date.parse(iso + 'T00:00:00Z') + days * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / DAY);
}

/** Gibt das Datum zurück, wenn es ein echter Kalendertag ist, sonst null. */
export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value ? null : value;
}

export function toCents(euro) {
  return typeof euro === 'number' && Number.isFinite(euro) && euro > 0 ? Math.round(euro * 100) : null;
}

/** Amazon-Bestellnummer in der Form 302-1234567-1234567 (digital: D01-…), sonst null. */
export function normalizeOrder(value) {
  const match = /(?<![0-9A-Z])(D\d{2}|\d{3})\s?-?\s?(\d{7})\s?-?\s?(\d{7})(?!\d)/.exec(String(value ?? '').toUpperCase());
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

export function euro(cents) {
  return (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

export function deDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}
