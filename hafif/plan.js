/* Baut aus Partie, Geräten und Dauer einen Trainingsplan. Reine Rechenlogik, von App und check.js genutzt.
   Regeln: Verbundübungen zuerst; Paare ohne gemeinsame Muskeln sparen Zeit; 75 bis 90 s Pause;
   höchstens 10 gewichtete Sätze je Partie und Einheit. Die Quellen stehen in training.js. */
const PAUSE_PAAR = 75, PAUSE_EINZEL = 90, WECHSEL = 15, UMBAU = 45, MAX_SAETZE = 10;
const MUSTER = { beine: ['knie', 'huefte', 'einbein', 'huefte', 'waden'], brust: ['druck', 'fly', 'druck'], ruecken: ['zug', 'lat', 'zug'], schultern: ['ueber', 'seit', 'hinten'], arme: ['biz', 'tri', 'biz', 'tri'], rumpf: ['stab', 'anti', 'trag'] };
const GANZ = [['beine', 'knie'], ['ruecken', 'zug'], ['brust', 'druck'], ['beine', 'huefte'], ['beine', 'einbein'], ['schultern', 'ueber'], ['arme', 'biz'], ['rumpf', 'stab'], ['arme', 'tri'], ['rumpf', 'trag']];
const ORDNUNG = ['beine', 'ruecken', 'brust', 'schultern', 'arme', 'rumpf'];
const wuerfel = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const satzDauer = u => u.dauer ? u.dauer : (u.sek ? (u.sek[0] + u.sek[1]) / 2 : (u.w[0] + u.w[1]) / 2 * 3.5) * (u.seite ? 2 : 1);
const pauseVon = b => b.pause || (b.ue.length > 1 ? PAUSE_PAAR : PAUSE_EINZEL);
const rundenDauer = b => satzDauer(b.ue[0]) + (b.ue[1] ? WECHSEL + satzDauer(b.ue[1]) : 0) + pauseVon(b);
/* Sätze je Partie: Zielmuskel zählt 1, mitarbeitender Muskel 0,5 */
const satzWert = (u, teilVon) => { const o = {}; for (const m of u.s) o[teilVon[m]] = .5; for (const m of u.p) o[teilVon[m]] = 1; return o; };
const passen = (a, b) => !(a.bank && b.bank) && !(a.g[0] === 'kz' && b.g[0] === 'kz') && !a.p.some(m => b.p.includes(m) || b.s.includes(m)) && !b.p.some(m => a.s.includes(m));

const verfuegbar = (u, g, stufe) => u.stufe <= stufe && (!u.bank || g.includes('bank')) && u.g.some(x => g.includes(x));
const kandidaten = (alle, t, m, g, stufe, weg) => {
  const f = (ger, muster) => alle.filter(u => u.t === t && (!muster || u.m === m) && !weg.has(u.id) && verfuegbar(u, ger, stufe));
  const mitKg = [...g, 'kg'];
  // erst gewünschtes Gerät und Muster, dann Lockerung; eigenes Körpergewicht springt nur ein, wenn sonst nichts passt
  for (const [ger, mu] of t === 'rumpf' ? [[mitKg, 1], [mitKg, 0]] : [[g, 1], [g, 0], [mitKg, 1], [mitKg, 0]]) { const L = f(ger, mu); if (L.length) return L; }
  return [];
};
const waehle = (L, g, stufe, rnd, frueh) => {
  const punkte = u => (u.grund && frueh ? 2 : 0) + (u.stufe === stufe ? .6 : 0) - (u.boden && g.includes('bank') ? 4 : 0) + (u.t === 'ruecken' && u.g[0] === 'kz' ? 4 : 0) + rnd() * 1.6;
  const u = L.map(u => [punkte(u), u]).sort((a, b) => b[0] - a[0])[0][1];
  const G = u.g.filter(x => g.includes(x)), last = G.filter(x => x !== 'kg'), W = last.length ? last : G.length ? G : ['kg'];
  return { ...u, geraet: W[Math.floor(rnd() * W.length)] };
};

const kraftGeraete = L => L.filter(x => x !== 'rud' && x !== 'box');
const RUNDEN = ['nur gerade Schläge', 'Gerade und Haken', 'Kopf und Körper im Wechsel', 'freie Kombinationen'];
/* Ausdauer als Phasen: [Name, Sekunden, 1 = anstrengend, 0 = locker, -1 = Pause] */
const ruderPhasen = (min, stil) => {
  const P = [];
  if (stil === 'gehen') return [['Zügig gehen', min * 60, 0]];
  if (stil === 'box') { // höchstens 10 Runden, unter 6 Minuten kurze Runden
    const [an, aus] = min < 6 ? [60, 30] : [120, 60], n = Math.min(10, Math.floor((min * 60 + aus) / (an + aus)));
    for (let i = 0; i < n; i++) { P.push([`Runde ${i + 1} von ${n}: ${RUNDEN[i % 4]}`, an, 1]); if (i < n - 1) P.push(['Rundenpause', aus, -1]); }
    return P;
  }
  if (stil === 'intervall') {
    if (min >= 24) { const n = Math.floor((min + 3) / 7); for (let i = 0; i < n; i++) { P.push([`Intervall ${i + 1} von ${n}: hart`, 240, 1]); if (i < n - 1) P.push(['Locker weiterrudern', 180, 0]); } }
    else if (min >= 10) { const n = Math.floor(min / 2); for (let i = 0; i < n; i++) P.push([`Intervall ${i + 1} von ${n}: hart`, 60, 1], ['Locker weiterrudern', 60, 0]); }
    else for (let i = 0; i < min; i++) P.push([`Intervall ${i + 1} von ${min}: zügig`, 30, 1], ['Locker weiterrudern', 30, 0]);
    return P;
  }
  // Nie länger als 20 Minuten am Stück: lange Einheiten ohne Pause belasten den unteren Rücken
  const n = Math.ceil(min / 20);
  for (let i = 0; i < n; i++) { P.push([n > 1 ? `Ruhig rudern, Teil ${i + 1} von ${n}` : 'Ruhig rudern', Math.round((min - (n - 1) * 2) / n * 60), 0]); if (i < n - 1) P.push(['Absteigen und strecken', 120, -1]); }
  return P;
};

const planMin = p => Math.round((p.warm * 60 + p.bloecke.reduce((s, b) => s + UMBAU + rundenDauer(b) * b.runden, 0) + p.rudern.reduce((s, x) => s + x[1], 0)) / 60);

const bauePlan = ({ teile, geraete, dauer, stufe = 1, stil = '', seed = 1 }, UEB, teilVon) => {
  const rnd = wuerfel(seed), ganz = teile.includes('ganz'), rud = geraete.includes('rud'), box = geraete.includes('box'), aus = rud || box, gewicht = kraftGeraete(geraete).filter(x => x !== 'bank');
  const ziel = ganz ? ORDNUNG : ORDNUNG.filter(t => teile.includes(t)), nurRudern = rud && !box && !gewicht.length && (ganz || ziel.every(t => t === 'beine' || t === 'ruecken'));
  const warm = dauer <= 15 ? 3 : dauer <= 30 ? 4 : 5, hinweise = [];
  let rmin = !aus ? 0 : nurRudern ? dauer - warm : { 15: 0, 20: 4, 30: 6, 45: 10, 60: 15 }[dauer];
  if (aus && !gewicht.length && !nurRudern) { hinweise.push((box ? 'Der Boxsack ist vor allem Ausdauer und ersetzt kein Krafttraining.' : 'Rudern trainiert diese Partien kaum.') + ' Deshalb sind Übungen mit dem eigenen Körpergewicht dabei.'); rmin = Math.round(dauer * .4); }
  let rest = nurRudern ? 0 : (dauer - warm - rmin) * 60;
  const g = gewicht.length ? [...gewicht, ...(geraete.includes('bank') ? ['bank'] : [])] : ['kg'], bloecke = [], weg = new Set(), summe = {};
  const zaehle = (ue, n) => { for (const u of ue) for (const [t, w] of Object.entries(satzWert(u, teilVon))) summe[t] = (summe[t] || 0) + w * n; };
  const frei = (ue, n) => { const o = { ...summe }; for (const u of ue) for (const [t, w] of Object.entries(satzWert(u, teilVon))) o[t] = (o[t] || 0) + w * n; return ziel.every(t => (o[t] || 0) <= MAX_SAETZE); };

  // Reihenfolge der Plätze: Ganzkörper nach Vorlage, sonst reihum durch die gewählten Partien
  // Mit Klimmzugstange wechseln sich im Ganzkörperplan waagerechtes und senkrechtes Ziehen ab
  const zug = g.includes('kz') ? rnd() < .5 ? ['zug', 'lat'] : ['lat', 'zug'] : null;
  const plaetze = ganz ? GANZ.flatMap(x => !zug ? [x] : x[0] === 'ruecken' ? [['ruecken', zug[0]]] : x[0] === 'schultern' ? [x, ['ruecken', zug[1]]] : [x]) : Array.from({ length: 5 }, (_, i) => ziel.map(t => [t, MUSTER[t][i % MUSTER[t].length]])).flat();
  // Partner einer Langhantelübung bekommt ein anderes Gerät, sonst müsste jede Runde umgebaut werden
  const hole = ([t, m], g) => { const L = kandidaten(UEB, t, m, g, stufe, weg); if (!L.length) return null; return { ...waehle(L, g, stufe, rnd, !bloecke.some(b => b.ue.some(u => u.t === t))), platz: [t, m] }; };
  const basis = dauer >= 30 ? 3 : 2, pflicht = ganz ? ['beine', 'ruecken', 'brust'] : ziel, fehlt = t => !bloecke.some(x => x.ue.some(u => u.t === t));
  while (plaetze.length && !nurRudern) {
    const a = hole(plaetze.shift(), g), gb = a?.geraet === 'lh' ? g.filter(x => x !== 'lh') : g; if (!a) continue; weg.add(a.id);
    let b = null, platzB = null;
    for (let i = 0; i < Math.min(4, plaetze.length) && !b; i++) { const x = hole(plaetze[i], gb); if (x && passen(a, x) && (a.geraet !== 'lh' || x.geraet !== 'kg' || x.t === 'rumpf' || g.includes('kg'))) { b = x; platzB = plaetze[i]; plaetze.splice(i, 1); weg.add(x.id); } }
    let fertig = false;
    for (const ue of b ? [[a, b], [a]] : [[a]]) {
      const bl = { ue, runden: basis, pause: ue.length < 2 ? PAUSE_EINZEL : dauer <= 15 ? 60 : PAUSE_PAAR };
      // Fehlt noch eine Partie und die Zeit ist knapp, geben frühere Blöcke Runden ab, notfalls das Rudern Minuten
      if (pflicht.includes(a.t) && fehlt(a.t)) {
        const knapp = () => UMBAU + rundenDauer(bl) * 2 > rest;
        for (const x of [...bloecke].reverse()) if (knapp() && x.runden > 2) { x.runden--; rest += rundenDauer(x); zaehle(x.ue, -1); }
        while (ue.length < 2 && knapp() && rmin > 4) { rmin--; rest += 60; }
      }
      while (bl.runden > 1 && (UMBAU + rundenDauer(bl) * bl.runden > rest || !frei(ue, bl.runden))) bl.runden--;
      if (bl.runden > 1) { bloecke.push(bl); rest -= UMBAU + rundenDauer(bl) * bl.runden; zaehle(ue, bl.runden); fertig = true; if (b && ue.length < 2) { weg.delete(b.id); plaetze.unshift(platzB); } break; }
    }
    if (!fertig) { weg.delete(a.id); if (b) weg.delete(b.id); if (rest < 240 && !pflicht.some(fehlt)) break; }
  }
  for (let r = 0; r < 2; r++) for (const bl of bloecke) if (bl.runden < 4 && rundenDauer(bl) <= rest && frei(bl.ue, 1)) { bl.runden++; rest -= rundenDauer(bl); zaehle(bl.ue, 1); }
  if (aus && !nurRudern && rest >= 60) { const plus = Math.floor(rest / 60); if (rmin + plus >= 4) { rmin += plus; rest -= plus * 60; } }
  // Wer beides hat, bekommt bei neuen Plänen mal Rudern, mal Boxsack. Lange Ausdauerteile laufen auf dem Rudergerät.
  const st = stil || (box && (!rud || rmin <= 29 && rnd() < .5) ? 'box' : rmin < 10 ? 'intervall' : 'ruhig'), phasen = rmin ? ruderPhasen(rmin, st) : [];
  const min = planMin({ warm, bloecke, rudern: phasen });
  if (min < dauer - 4) hinweise.push(`Der Plan ist mit etwa ${min} Minuten kürzer als gewünscht. Mehr Sätze für dieselbe Partie bringen in einer Einheit kaum noch etwas. Nimm lieber eine Partie dazu.`);
  return { teile, geraete, dauer, stufe, stil: st, seed, warm, rmin, bloecke, rudern: phasen, min, hinweise, saetze: summe };
};
/* Eine Übung gegen eine andere für denselben Platz tauschen */
const tausche = (plan, bi, ui, UEB) => {
  const bl = plan.bloecke[bi], alt = bl.ue[ui], partner = bl.ue[1 - ui], drin = new Set(plan.bloecke.flatMap(b => b.ue.map(u => u.id)));
  const kraft = kraftGeraete(plan.geraete); let g = kraft.some(x => x !== 'bank') ? kraft : ['kg'];
  if (partner?.geraet === 'lh' && g.some(x => x !== 'lh' && x !== 'bank')) g = g.filter(x => x !== 'lh');
  const suche = ger => UEB.filter(u => u.t === alt.t && (u.t !== 'arme' || u.m === alt.m) && !drin.has(u.id) && verfuegbar(u, ger, plan.stufe) && (!partner || passen(u, partner)));
  let L = suche(alt.t === 'rumpf' ? [...g, 'kg'] : g); if (!L.length) L = suche([...g, 'kg']); // ohne Gerät nur, wenn sonst nichts passt
  if (!L.length) return null;
  const alle = UEB.filter(u => u.t === alt.t).map(u => u.id), nach = u => (alle.indexOf(u.id) - alle.indexOf(alt.id) + alle.length) % alle.length;
  const u = L.sort((a, b) => nach(a) - nach(b))[0], G = u.g.filter(x => g.includes(x));
  return bl.ue[ui] = { ...u, geraet: G.find(x => x !== 'kg') || 'kg', platz: alt.platz };
};
if (typeof module !== 'undefined') module.exports = { bauePlan, tausche, satzWert, passen, satzDauer, rundenDauer, pauseVon, ruderPhasen, planMin, MAX_SAETZE };
