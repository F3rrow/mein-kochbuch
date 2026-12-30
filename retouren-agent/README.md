# Retouren-Agent

Ein WhatsApp-Agent, der deine Amazon-Retouren überwacht. Du schickst ein Foto oder einen Screenshot der Rücksendung und ab und zu einen Kontoauszug. Der Agent gleicht beides ab und meldet sich, wenn Geld fehlt.

## Was er macht

| Du schickst | Der Agent |
|---|---|
| Foto oder Screenshot der Rücksendung, gern mit Bezeichnung | legt die Retoure an und fragt nach, falls der Betrag fehlt |
| Kontoauszug oder Kreditkartenabrechnung (PDF, CSV, Screenshot) | bestätigt ✅, warnt ⚠️ oder meldet ⏳ „Frist läuft noch" |
| „Status", „#3 Betrag 49,99", „#3 erledigt", „#3 löschen" | zeigt die Übersicht oder ändert die Retoure |

Von sich aus schreibt er einmal täglich um 9 Uhr, aber nur bei Bedarf:

- **Frist vorbei, Auszug fehlt:** Er fordert einen Auszug mit genauem Zeitraum an (Wiederholung alle 3 Tage).
- **Erstattung ungeklärt:** Er erinnert dich wöchentlich, bis das Geld da ist oder du „erledigt" schreibst.

**Tipp:** Ein reines Paketfoto enthält meist weder Betrag noch Bestellnummer. Am besten funktioniert ein Screenshot der Amazon-Rückgabeseite.

## Wie er entscheidet

Claude liest nur Bilder, Auszüge und Texte aus. Ob Geld fehlt, rechnet normaler Code in `src/matching.js`:

1. Zuerst zählt die **Bestellnummer** im Verwendungszweck, danach der **exakte Betrag** in einem plausiblen Zeitraum.
2. „Fehlt" meldet er nur, wenn Auszüge den Zeitraum von der Abgabe bis zur Frist **lückenlos** abdecken. Sonst fordert er einen Auszug an.
3. Konkurrieren zwei gleich teure Retouren um eine Gutschrift, meldet er das als unklar, statt zu raten.

Grenzen:

- Ein Treffer nur über den Betrag kann im Einzelfall falsch sein. Solche Treffer sind in der Antwort gekennzeichnet.
- Erstattungen auf **Amazon-Guthaben** stehen auf keinem Kontoauszug. Diese musst du selbst bestätigen.
- Hast du mehrere Girokonten, unterscheidet er sie nicht.
- 14 Tage ab Abgabe sind knapp: Amazon nennt bis zu 10 Werktage für Versand und Bearbeitung, dazu kommt die Banklaufzeit. Kommen zu viele frühe Warnungen, setze `FRIST_TAGE=21`.

## Einrichtung

Du brauchst einen Anthropic-API-Schlüssel, ein Meta-Entwicklerkonto und einen Ort, an dem der Agent dauerhaft läuft.

### 1. WhatsApp bei Meta

1. Auf [developers.facebook.com](https://developers.facebook.com) eine App mit dem Anwendungsfall WhatsApp anlegen. Meta stellt dazu eine kostenlose **Testnummer** bereit, die an bis zu 5 hinterlegte Nummern schreiben darf. Für dich allein reicht das.
2. Unter „API-Einrichtung" deine eigene Nummer als Empfänger hinzufügen. Dort stehen auch die **Phone Number ID** und die **WhatsApp Business Account ID**.
3. Dauerhaften Token erzeugen, denn der angezeigte Token läuft nach kurzer Zeit ab: Unter [business.facebook.com](https://business.facebook.com) in den Einstellungen einen **Systemnutzer** anlegen, ihm App und WhatsApp-Konto zuweisen und einen Token mit `whatsapp_business_messaging` und `whatsapp_business_management` erstellen.
4. In den App-Einstellungen unter „Allgemein" den **App-Geheimcode** kopieren.

### 2. Claude

Unter [console.anthropic.com](https://console.anthropic.com) einen API-Schlüssel anlegen und Guthaben aufladen.

### 3. Agent starten

Der Agent braucht einen Server, der **rund um die Uhr** läuft, per **HTTPS** erreichbar ist und einen **dauerhaften Speicher** unter `/data` hat. Geeignet sind Container-Hoster mit Volume (z. B. Railway oder Fly.io) oder ein eigener Server mit Docker. Gratis-Tarife, die bei Inaktivität einschlafen, sind ungeeignet, weil dann die tägliche Prüfung ausfällt.

Die Werte aus `.env.example` trägst du als Umgebungsvariablen beim Hoster ein. Auf einem eigenen Server:

```bash
cp .env.example .env   # Werte eintragen
docker build -t retouren-agent .
docker run -d --restart unless-stopped --env-file .env -p 3000:3000 -v retouren:/data retouren-agent
```

Ohne Docker, mit Node.js ab 22.13: `npm ci && npm start`

### 4. Verbinden

1. In der Meta-App unter WhatsApp → Konfiguration den Webhook eintragen: Adresse `https://DEINE-ADRESSE/webhook`, dazu dein `WHATSAPP_VERIFY_TOKEN`. Danach das Feld `messages` abonnieren.
2. Einmalig ausführen (abonniert den Webhook und reicht zwei Nachrichtenvorlagen ein):
   ```bash
   npm run setup:whatsapp
   ```
   Die Vorlagen sind nötig, weil Meta freie Nachrichten nur bis 24 Stunden nach deiner letzten Nachricht erlaubt. Bis sie genehmigt sind, kommen Erinnerungen nicht durch.
3. Schreib der Testnummer „Hilfe". Kommt keine Antwort, sieh ins Server-Protokoll und prüfe, ob die Meta-App veröffentlicht ist. Unveröffentlichte Apps erhalten unter Umständen nur Test-Webhooks.

## Datenschutz

- Fotos und Auszüge laufen über **Meta** (WhatsApp Business API) und **Anthropic** (Claude API). Das Standardmodell setzt bei Anthropic eine Aufbewahrung von 30 Tagen voraus.
- **Schick möglichst nicht den ganzen Auszug.** Filtere in der Banking-App nach „Amazon" und schick einen Screenshot. Nenne den Zeitraum in der Bildunterschrift, z. B. „01.12. bis heute", denn eine gefilterte Liste belegt ihn nicht.
- Der Agent speichert nur Retouren, Zeiträume und Amazon-Gutschriften, aber keine Bilder oder Auszüge. Nachrichtentexte löscht er nach 30 Tagen.
- Er antwortet nur `OWNER_NUMBER` und prüft bei jedem Aufruf die Signatur von Meta.
- `.env` und `data/` gehören nie in ein Repository. Beide stehen in `.gitignore`.

## Entwicklung

```bash
npm test
```

| Datei | Aufgabe |
|---|---|
| `src/matching.js` | Abgleich von Retouren und Gutschriften |
| `src/agent.js` | Ablauf: Eingang, tägliche Prüfung, Versand |
| `src/extract.js` | Anweisungen und Schemas für Claude |
| `src/whatsapp.js` | WhatsApp Cloud API |
| `src/texts.js` | alle Nachrichtentexte |
| `src/db.js` | SQLite-Speicher |
| `scripts/setup-whatsapp.js` | einmalige Einrichtung bei Meta |
