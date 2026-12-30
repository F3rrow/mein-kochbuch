import { addDays, deDate, euro } from './util.js';

const CHANNEL = { giro: 'Girokonto', karte: 'Kreditkarte', guthaben: 'Amazon-Guthaben' };

export const HELP = `So funktioniert's:
📦 Schick mir ein Foto der Rücksendung mit Bezeichnung. Am besten einen Screenshot der Amazon-Rückgabe, dann habe ich Bestellnummer und Betrag gleich dabei.
📄 Schick mir Kontoauszüge als PDF, CSV oder Screenshot. Ich gleiche sie mit den offenen Retouren ab.
💬 Oder schreib mir, z. B. „Status", „#3 Betrag 49,99", „#3 erledigt" oder „#3 löschen".`;

export const UNSUPPORTED = 'Damit kann ich nichts anfangen. Ich verarbeite Text, Fotos (JPG, PNG), PDF- und CSV-Dateien.';
export const UNREADABLE = 'Diese Datei konnte ich nicht lesen. Ist sie passwortgeschützt, beschädigt oder größer als 20 MB? Ein Screenshot geht auch.';
export const FAILED = 'Deine letzte Nachricht konnte ich nach mehreren Versuchen nicht verarbeiten. Bitte schick sie noch einmal.';
export const UNKNOWN_DOCUMENT = 'Ich erkenne darauf weder eine Retoure noch einen Kontoauszug. Falls es eine Retoure ist, schreib mir bitte Bezeichnung und Betrag.';
export const ASK_PERIOD = '❓ Welchen Zeitraum deckt der Auszug ab? Antworte z. B. „01.12. bis heute". Ohne diese Angabe kann ich zwar Eingänge bestätigen, aber nicht feststellen, dass etwas fehlt.';

export function label(ret) {
  return `#${ret.id} ${ret.item}${ret.amount_cents == null ? '' : ` (${euro(ret.amount_cents)})`}`;
}

export function saved(ret, deadlineDays, isNew) {
  const lines = [
    `${isNew ? '📦 Erfasst' : '✏️ Aktualisiert'}: ${label(ret)}`,
    `Abgegeben am ${deDate(ret.sent_on)}, Prüfung ab ${deDate(addDays(ret.sent_on, deadlineDays))}`,
  ];
  if (ret.order_number) lines.push(`Bestellnummer ${ret.order_number}`);
  if (ret.channel) lines.push(`Erstattung auf: ${CHANNEL[ret.channel]}`);
  if (ret.amount_cents == null) {
    lines.push(`❓ Wie hoch ist die Erstattung? ${ret.order_number
      ? 'Kreditkartenabrechnungen enthalten oft keine Bestellnummer, dann finde ich sie nur über den Betrag.'
      : 'Ohne Betrag oder Bestellnummer kann ich nichts abgleichen.'}`);
  }
  return lines.join('\n');
}

/** Eine Zeile je bewerteter Retoure. */
export function verdict({ ret, state, credits, dueOn, coveredTo }) {
  const paid = credits.reduce((total, c) => total + c.amount_cents, 0);
  switch (state) {
    case 'erstattet':
      return `✅ ${label(ret)}: ${credits.map((c) => `${euro(c.amount_cents)} am ${deDate(c.booked_on)}`).join(' + ')} eingegangen${
        credits.some((c) => c.order_number) ? '' : ' (nur über den Betrag zugeordnet, ohne Bestellnummer im Auszug)'}`;
    case 'teilweise':
      return `⚠️ ${label(ret)}: bisher nur ${euro(paid)} eingegangen, es fehlen ${euro(ret.amount_cents - paid)}`;
    case 'unklar':
      return `⚠️ ${label(ret)}: weniger Gutschriften als passende Retouren, Zuordnung unklar. Bitte in Amazon prüfen und mit „#${ret.id} erledigt" bestätigen`;
    case 'fehlt':
      return `⚠️ ${label(ret)}: keine Erstattung im Auszug bis ${deDate(coveredTo)}${missingHint(ret)}`;
    case 'guthaben':
      return `🎁 ${label(ret)}: geht auf dein Amazon-Guthaben und steht auf keinem Kontoauszug. Bitte in Amazon prüfen und mit „#${ret.id} erledigt" bestätigen`;
    case 'angaben_fehlen':
      return `❓ ${label(ret)}: Betrag oder Bestellnummer fehlt, ich kann nicht abgleichen`;
    case 'auszug_noetig':
      return `📄 ${label(ret)}: Prüfung seit ${deDate(dueOn)} fällig, dafür fehlt mir ein Auszug${coveredTo >= ret.sent_on ? ` ab ${deDate(addDays(coveredTo, 1))}` : ''}`;
    default:
      return `⏳ ${label(ret)}: Frist läuft noch, Prüfung ab ${deDate(dueOn)}`;
  }
}

function missingHint(ret) {
  if (ret.amount_cents == null) return '. Der Betrag ist mir nicht bekannt, ich habe nur nach der Bestellnummer gesucht';
  if (!ret.channel) return '. Falls die Zahlung über ein anderes Konto oder eine Kreditkarte lief, schick mir bitte auch diesen Auszug';
  return '';
}

export function unassigned(credits) {
  return `ℹ️ Nicht zugeordnete Amazon-Gutschriften: ${credits.map((c) => `${euro(c.amount_cents)} am ${deDate(c.booked_on)}`).join(', ')}`;
}

export function statementHeader({ kind, period_from, period_to }, credits, skipped) {
  const name = kind === 'karte' ? 'Kreditkartenabrechnung' : 'Kontoauszug';
  const period = period_to ? ` ${deDate(period_from)} bis ${deDate(period_to)}` : '';
  const found = credits.length
    ? `${credits.length} Amazon-Gutschrift${credits.length > 1 ? 'en' : ''}: ${credits.map((c) => `${euro(c.amount_cents)} am ${deDate(c.booked_on)}`).join(', ')}`
    : 'keine Amazon-Gutschriften';
  const warning = skipped ? `\n⚠️ ${skipped} Buchung(en) waren nicht eindeutig lesbar.` : '';
  return `📄 ${name}${period} gelesen, ${found}.${warning}`;
}

export function overview(evaluations, free) {
  if (!evaluations.length) return 'Keine offenen Retouren. Alles erledigt. 👍';
  const known = evaluations.filter((e) => e.ret.amount_cents != null);
  const total = known.reduce((sum, e) => sum + e.ret.amount_cents, 0);
  const unknown = evaluations.length - known.length;
  const lines = [
    `Offene Retouren: ${evaluations.length}, zusammen ${euro(total)}${unknown ? ` (plus ${unknown} ohne bekannten Betrag)` : ''}`,
    ...evaluations.map(verdict),
  ];
  if (free.length) lines.push(unassigned(free));
  return lines.join('\n');
}

export function problemReminder(evaluations, free) {
  const body = ['🔔 Retouren-Check: Hier ist die Erstattung noch nicht geklärt.', ...evaluations.map(verdict)];
  if (free.length) body.push(unassigned(free));
  body.push('Schau bitte in Amazon unter „Meine Bestellungen" nach dem Erstattungsstatus. Ist es geklärt, schreib z. B. „#' + evaluations[0].ret.id + ' erledigt".');
  return {
    body: body.join('\n'),
    template: { name: 'retoure_erstattung_offen', params: [String(evaluations.length), names(evaluations)] },
  };
}

export function statementRequest(evaluations, today) {
  const from = evaluations
    .map(({ ret, coveredTo }) => (coveredTo >= ret.sent_on ? addDays(coveredTo, 1) : ret.sent_on))
    .sort()[0];
  const period = `${deDate(from)} bis ${deDate(today)}`;
  const body = [
    `🔔 Ich brauche einen neuen Kontoauszug für ${period}, um diese Retouren zu prüfen:`,
    ...evaluations.map(({ ret }) => `• ${label(ret)}${ret.channel ? `, ${CHANNEL[ret.channel]}` : ''}`),
    'PDF, CSV oder Screenshot reicht.',
  ].join('\n');
  return { body, template: { name: 'retoure_auszug_noetig', params: [String(evaluations.length), names(evaluations), period] } };
}

/** Vorlagenvariablen dürfen keine Zeilenumbrüche enthalten und sollten kurz bleiben. */
function names(evaluations) {
  const text = evaluations.map(({ ret }) => label(ret)).join(', ').replace(/\s+/g, ' ');
  return text.length > 300 ? `${text.slice(0, 299)}…` : text;
}
