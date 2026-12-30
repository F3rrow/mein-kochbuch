// Prüft den Trainingsplaner über alle sinnvollen Kombinationen: node hafif/check-training.js
const { GERAETE, TEILE, MUSKEL_TEIL, UEBUNGEN } = require('./uebungen.js'), { bauePlan, tausche, passen, MAX_SAETZE } = require('./plan.js');
let n = 0, fehler = {}, kurz = 0, ohneKz = 0; const err = (m, x) => { (fehler[m] ??= []).push(x); };
const ids = new Set(); for (const u of UEBUNGEN) { if (ids.has(u.id)) err('doppelt', u.id); ids.add(u.id); if (!u.w === !u.sek) err('Umfang', u.id); if ([...u.p, ...u.s].some(m => !MUSKEL_TEIL[m]) || u.g.some(g => !GERAETE[g]) || u.wie.length !== 3) err('Daten', u.id); }
const teilm = (L, i) => L.filter((_, j) => i >> j & 1), T = Object.keys(TEILE).slice(1), G = Object.keys(GERAETE);
const wahl = [['ganz'], ...Array.from({ length: 63 }, (_, i) => teilm(T, i + 1))];
for (let lauf = 0; lauf < 1; lauf++) for (let gi = 1; gi < 256; gi++) for (const teile of wahl) for (const dauer of [15, 20, 30, 45, 60]) for (const stufe of [1, 2]) {
  const geraete = teilm(G, gi); if (geraete.length === 1 && geraete[0] === 'bank') continue;
  const seed = n++, p = bauePlan({ teile, geraete, dauer, stufe, seed }, UEBUNGEN, MUSKEL_TEIL), wo = [teile, geraete, dauer, stufe, seed, p.min].join('|'), ue = p.bloecke.flatMap(b => b.ue);
  if (p.min > dauer + 1) err('zu lang', wo);
  if (p.min < dauer - 4) kurz++;
  if (!ue.length && !p.rudern.length) err('leer', wo);
  if (new Set(ue.map(u => u.id)).size !== ue.length) err('Übung doppelt', wo);
  const da = teile[0] === 'ganz' ? T : teile;
  for (const u of ue) { if (!da.includes(u.t)) err('falsche Partie', wo); if (u.stufe > stufe) err('zu schwer', wo); if (u.geraet !== 'kg' && !geraete.includes(u.geraet)) err('Gerät fehlt', wo + u.id); if (u.bank && !geraete.includes('bank')) err('Bank fehlt', wo); }
  for (const b of p.bloecke) { if (b.runden < 2 || b.runden > 4) err('Runden', wo); if (b.ue[1] && !passen(...b.ue)) err('Paar überlappt', wo); if (geraete.includes('kz') && teile[0] === 'ganz' && dauer >= 45 && ue.length && !ue.some(u => u.g[0] === 'kz')) ohneKz++; if (b.ue[1] && b.ue.every(u => u.geraet === 'lh')) err('Zwei Langhantelübungen im Paar', wo); }
  for (const t of da) if (p.saetze[t] > MAX_SAETZE) err('zu viele Sätze', wo);
  if (teile[0] === 'ganz' && dauer >= 30 && ue.length) for (const t of ['beine', 'ruecken', 'brust']) if (!ue.some(u => u.t === t)) err('Ganzkörper unvollständig', wo);
  if (da.length <= 3 && dauer >= 30 && ue.length) for (const t of da) if (!ue.some(u => u.t === t)) err('Partie fehlt', wo);
  if (p.rudern.length && !geraete.includes(p.stil === 'box' ? 'box' : 'rud')) err('Ausdauergerät fehlt', wo);
  if (p.rudern.some(x => x[1] > 1205)) err('Rudern zu lang am Stück', wo);
  if (ue.length && n % 7 === 0) { for (let i = 0; i < 6; i++) tausche(p, 0, i % p.bloecke[0].ue.length, UEBUNGEN); const b0 = p.bloecke[0].ue; if (b0[1] && geraete.some(x => 'kb kh'.includes(x)) && b0.every(u => u.geraet === 'lh')) err('Tausch: zwei Langhantelübungen', wo); const e2 = p.bloecke.flatMap(b => b.ue.map(u => u.id)); if (new Set(e2).size !== e2.length) err('Tausch doppelt', wo); }
}
for (const [m, L] of Object.entries(fehler)) console.log('FEHLER', m, L.length, '\n  ' + L.slice(0, 4).join('\n  '));
console.log(`${UEBUNGEN.length} Übungen, ${n} Pläne geprüft, ${kurz} bewusst kürzer, ${ohneKz} Blöcke in langen Ganzkörperplänen ohne Klimmzugstange, ${Object.keys(fehler).length} Fehlerarten`);
if (process.argv[2]) for (const x of [[['ganz'], ['kb', 'kh', 'rud'], 30], [['ganz'], ['kb', 'kh', 'lh', 'bank', 'kz', 'rud'], 45], [['brust', 'arme'], ['kb', 'kh', 'lh', 'bank', 'kz', 'rud'], 45], [['ganz'], ['lh', 'kz'], 45], [['ruecken'], ['kh', 'kz'], 30], [['ganz'], ['box'], 30], [['ganz'], ['kb', 'kh', 'lh', 'bank', 'kz', 'rud', 'box'], 60], [['arme', 'brust'], ['kh', 'box'], 20], [['ganz'], ['lh'], 30], [['ganz'], ['kb'], 15], [['beine', 'ruecken'], ['kb', 'kh', 'rud'], 45], [['brust'], ['kh', 'kb'], 45], [['arme'], ['kh', 'kb', 'rud'], 20], [['ganz'], ['rud'], 30], [['brust', 'arme'], ['rud'], 30]]) {
  const p = bauePlan({ teile: x[0], geraete: x[1], dauer: x[2], seed: 5 }, UEBUNGEN, MUSKEL_TEIL);
  console.log('\n' + x.join(' / '), '→', p.min, 'min', JSON.stringify(p.saetze)); for (const b of p.bloecke) console.log('  ', b.runden + '×', b.ue.map(u => u.n + ' (' + u.geraet + ')').join(' + ')); console.log('  ', p.rudern.map(r => r[0] + ' ' + r[1]).slice(0, 3).join(', '), p.hinweise.join(' '));
}
process.exit(Object.keys(fehler).length ? 1 : 0);
