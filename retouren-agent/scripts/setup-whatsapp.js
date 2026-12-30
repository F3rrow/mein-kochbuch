// Einmalig ausführen: abonniert den Webhook und reicht die beiden Nachrichtenvorlagen bei Meta ein.
// Vorlagen sind nötig, weil der Agent sonst nur 24 h nach deiner letzten Nachricht schreiben darf.
const { WHATSAPP_TOKEN, WHATSAPP_BUSINESS_ACCOUNT_ID, GRAPH_VERSION } = process.env;
if (!WHATSAPP_TOKEN || !WHATSAPP_BUSINESS_ACCOUNT_ID) {
  console.error('WHATSAPP_TOKEN und WHATSAPP_BUSINESS_ACCOUNT_ID müssen gesetzt sein (siehe .env.example).');
  process.exit(1);
}
const base = `https://graph.facebook.com/${GRAPH_VERSION?.trim() || 'v27.0'}/${WHATSAPP_BUSINESS_ACCOUNT_ID.trim()}`;

// Name und Reihenfolge der Variablen müssen zu src/texts.js passen.
const TEMPLATES = [
  {
    name: 'retoure_auszug_noetig',
    text: 'Retouren-Check: Bei {{1}} deiner Rücksendungen ist die Prüfung der Erstattung fällig: {{2}}. Bitte sende einen Kontoauszug für den Zeitraum {{3}}, damit der Abgleich möglich ist.',
    example: ['2', '#3 Kopfhörer (49,99 €), #4 Lampe (29,90 €)', '30.12.2026 bis 13.01.2027'],
  },
  {
    name: 'retoure_erstattung_offen',
    text: 'Retouren-Check: Bei {{1}} deiner Rücksendungen ist die Erstattung noch nicht geklärt: {{2}}. Antworte mit „Status", um die Einzelheiten zu sehen.',
    example: ['1', '#3 Kopfhörer (49,99 €)'],
  },
];

async function call(path, body) {
  const response = await fetch(`${base}/${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${WHATSAPP_TOKEN.trim()}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.error_user_msg ?? result.error?.message ?? `HTTP ${response.status}`);
  return result;
}

const steps = [
  ['Webhook-Abonnement', () => call('subscribed_apps', {})],
  ...TEMPLATES.map(({ name, text, example }) => [`Vorlage ${name}`, () => call('message_templates', {
    name,
    language: 'de',
    category: 'UTILITY',
    components: [{ type: 'BODY', text, example: { body_text: [example] } }],
  })]),
];

for (const [name, run] of steps) {
  try {
    const result = await run();
    console.log(`OK      ${name}${result.status ? ` (${result.status})` : ''}`);
  } catch (error) {
    console.error(`FEHLER  ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}
