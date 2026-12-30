function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Umgebungsvariable ${name} fehlt (siehe .env.example)`);
  return value;
}

function integer(name, fallback, min, max) {
  const value = process.env[name]?.trim() ? Number(process.env[name]) : fallback;
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} muss eine ganze Zahl von ${min} bis ${max} sein`);
  }
  return value;
}

function ownerNumber() {
  const digits = required('OWNER_NUMBER').replace(/\D/g, '').replace(/^00/, '');
  if (!/^[1-9]\d{7,14}$/.test(digits)) {
    throw new Error('OWNER_NUMBER muss die Ländervorwahl enthalten, z. B. 491701234567');
  }
  return digits;
}

export function loadConfig() {
  required('ANTHROPIC_API_KEY'); // liest das SDK selbst, soll aber beim Start auffallen
  return {
    whatsapp: {
      token: required('WHATSAPP_TOKEN'),
      phoneNumberId: required('WHATSAPP_PHONE_NUMBER_ID'),
      appSecret: required('WHATSAPP_APP_SECRET'),
      verifyToken: required('WHATSAPP_VERIFY_TOKEN'),
      graphVersion: process.env.GRAPH_VERSION?.trim() || 'v27.0',
    },
    owner: ownerNumber(),
    model: process.env.CLAUDE_MODEL?.trim() || 'claude-opus-5-6',
    deadlineDays: integer('FRIST_TAGE', 14, 1, 90),
    checkHour: integer('PRUEF_STUNDE', 9, 0, 23),
    timeZone: process.env.ZEITZONE?.trim() || 'Europe/Berlin',
    dbPath: process.env.DB_PATH?.trim() || './data/retouren.db',
    port: integer('PORT', 3000, 1, 65535),
  };
}
