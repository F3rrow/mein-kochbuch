/* Trainingswunsch an Claude: Anfrage schreiben und die Antwort streng geprüft in einen Plan übersetzen.
   Nichts aus der Antwort wird ungeprüft übernommen: Geräte, Mengen und Texte sind begrenzt, angezeigt wird alles als Text. */
const KI_AUSDAUER = { rudern_ruhig: 'ruhig', rudern_intervall: 'intervall', boxsack: 'box', gehen: 'gehen' };
const kiFrage = ({ wunsch, w, woche, schritte, alt }) => `Du planst eine Trainingseinheit für ein Home-Gym. Antworte auf Deutsch, duze.

WUNSCH: ${JSON.stringify(wunsch.slice(0, 1500))}
${alt ? `BISHERIGER PLAN, den der Wunsch verändern soll: ${JSON.stringify(alt)}\n` : ''}Vorhandene Geräte: ${w.geraete.map(g => `${g} (${GERAETE[g]})`).join(', ')}, kg (ohne Gerät). Die Langhantel hat ein Rack, die Bank ist verstellbar.
Dauer, falls der Wunsch nichts anderes sagt: ${w.dauer} Minuten. Erfahrung: ${w.stufe > 1 ? 'fortgeschritten' : 'eher am Anfang'}. Ziel: abnehmen und Muskeln erhalten.
Sätze je Partie in den letzten 7 Tagen: ${JSON.stringify(woche)}. Schritte heute: ${schritte}.

ÜBUNGEN DER APP (id: Name, Geräte, Muskeln):
${UEBUNGEN.map(u => `${u.id}: ${u.n}, ${u.g.join('/')}${u.bank ? ' + bank' : ''}, ${u.p.join('/')}${u.stufe > 1 ? ', schwierig' : ''}`).join('\n')}

REGELN
- Suche, falls möglich, im Netz nach passenden, seriösen Trainingsempfehlungen (Leitlinien, Studien, Fachverbände, Physiotherapie). Verwende dabei nur allgemeine Suchbegriffe und keine persönlichen Angaben aus dem Wunsch.
- Halte dich genau an den Wunsch. Ausgeschlossene oder schmerzende Bereiche belastest du nicht, auch nicht nebenbei. Rudern belastet die Beine deutlich, Stehen am Boxsack etwas.
- Bei Warnzeichen (Brustschmerz, Atemnot, Ohnmacht, einseitig geschwollenes oder heißes Bein, starker oder ausstrahlender Schmerz, frische Verletzung) baust du keinen Plan, sondern füllst nur "stopp" mit einem kurzen Rat, das ärztlich abklären zu lassen.
- Stelle keine Diagnosen. Je Muskelgruppe höchstens etwa 10 Sätze, 1 bis 3 Wiederholungen vor dem Versagen aufhören.
- Bevorzuge Übungen der App über ihre id. Eigene Übungen nur, wenn keine passt.
- Ein Block hat 1 oder 2 Übungen (2 im Wechsel, nicht dieselben Muskeln, höchstens eine mit Langhantel und eine mit Bank).

FORMAT: Am Ende genau ein JSON-Objekt in einem \`\`\`json-Block:
{"titel":"höchstens 40 Zeichen","text":"2 bis 3 kurze Sätze: warum dieser Plan passt und worauf zu achten ist","aufwaermen":"ein Satz","aufwaermen_minuten":4,
"bloecke":[{"runden":3,"pause":75,"uebungen":[{"id":"curl","geraet":"kh"},{"name":"Eigene Übung","geraet":"kh","muskeln":["tri"],"wdh":[8,12],"je_seite":false,"anleitung":["kurz","kurz","kurz"]}]}],
"ausdauer":{"art":"rudern_ruhig | rudern_intervall | boxsack | gehen | keine","minuten":10}}
Statt "wdh" geht "sekunden":[20,40]. Muskeln: ${Object.keys(MUSKEL_TEIL).join(', ')}. Oder nur {"stopp":"..."}.`;

const kiLesen = text => {
  const F = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map(x => x[1]);
  for (const s of [...F.reverse(), text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)]) try { const d = JSON.parse(s); if (d && typeof d === 'object' && !Array.isArray(d)) return d; } catch {}
  return null;
};
const kiText = (x, n) => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '';
const kiZahl = (x, min, max, sonst) => Number.isFinite(+x) && x !== null && x !== '' ? Math.min(max, Math.max(min, Math.round(+x))) : sonst;
const kiPlan = (d, { wunsch, w, quellen = [] }) => {
  const da = new Set([...w.geraete, 'kg']), drin = new Set(), eigene = {}, liste = x => Array.isArray(x) ? x : [];
  const paar = (x, min, max) => Array.isArray(x) && x.length === 2 ? [kiZahl(x[0], min, max, min), kiZahl(x[1], min, max, max)].sort((a, b) => a - b) : null;
  const uebung = x => {
    if (!x || typeof x !== 'object') return null;
    const k = UEBUNGEN.find(u => u.id === x.id);
    if (k) { const g = k.g.filter(y => da.has(y)); if (!g.length || k.bank && !da.has('bank') || drin.has(k.id)) return null; drin.add(k.id); return { ...k, geraet: g.includes(x.geraet) ? x.geraet : g[0] }; }
    const n = kiText(x.name, 60), p = [...new Set(liste(x.muskeln).filter(m => Object.hasOwn(MUSKEL_TEIL, m)))].slice(0, 4), sek = paar(x.sekunden, 5, 180), wdh = paar(x.wdh, 1, 50);
    const id = 'x-' + n.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    if (!n || !p.length || drin.has(id) || ['kb', 'kh', 'lh', 'kz'].includes(x.geraet) && !da.has(x.geraet)) return null;
    drin.add(id);
    const geraet = ['kb', 'kh', 'lh', 'kz'].includes(x.geraet) ? x.geraet : 'kg';
    eigene[id] = { id, n, t: MUSKEL_TEIL[p[0]], m: '', g: [geraet], p, s: [], stufe: 1, wie: liste(x.anleitung).map(t => kiText(t, 160)).filter(Boolean).slice(0, 4), ...(sek ? { sek } : { w: wdh || [8, 12] }), ...(x.je_seite === true ? { seite: 1 } : {}) };
    return { ...eigene[id], geraet };
  };
  const bloecke = liste(d.bloecke).slice(0, 8).map(b => ({ runden: kiZahl(b?.runden, 1, 5, 3), pause: kiZahl(b?.pause, 30, 180, 75), ue: liste(b?.uebungen).slice(0, 2).map(uebung).filter(Boolean) })).filter(b => b.ue.length);
  const art = d.ausdauer?.art, stil = Object.hasOwn(KI_AUSDAUER, art || '') ? KI_AUSDAUER[art] : '', geht = stil === 'gehen' || stil === 'box' && da.has('box') || ['ruhig', 'intervall'].includes(stil) && da.has('rud');
  const rmin = geht ? kiZahl(d.ausdauer.minuten, 0, 60, 10) : 0, rudern = rmin ? ruderPhasen(rmin, stil) : [];
  if (!bloecke.length && !rudern.length) return null;
  const teile = [...new Set(bloecke.flatMap(b => b.ue.flatMap(u => u.p.map(m => MUSKEL_TEIL[m]))))], warm = kiZahl(d.aufwaermen_minuten, 2, 10, 4);
  const ki = { wunsch: wunsch.slice(0, 500), titel: kiText(d.titel, 50) || 'Dein Wunschtraining', text: kiText(d.text, 600), warm: kiText(d.aufwaermen, 240), quellen: quellen.filter(q => /^https?:\/\//.test(q?.url || '')).slice(0, 5).map(q => ({ t: kiText(q.title, 90) || new URL(q.url).hostname, u: q.url })) };
  return { teile, geraete: w.geraete, dauer: w.dauer, stufe: w.stufe, stil: stil || 'ruhig', seed: 0, warm, rmin: rudern.length ? rmin : 0, bloecke, rudern, hinweise: [], ki, eigene };
};
if (typeof module !== 'undefined') module.exports = { kiLesen, kiPlan };
