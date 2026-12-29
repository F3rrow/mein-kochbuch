// Prüft Daten und Nährwerte: node hafif/check.js
const { FOODS } = require('./foods.js'), { RECIPES } = require('./recipes.js'), { gramm, naehrwerte } = require('./calc.js');
let fehler = 0; const err = m => { fehler++; console.log('FEHLER', m); };
for (const [k, f] of Object.entries(FOODS)) {
  const v = f.v, soll = 4 * v.p + 4 * v.c + 9 * v.f + 2 * v.b;
  if (k !== 'essig' /* Essigsäure liefert Energie ohne Makros */ && Math.abs(soll - v.kcal) > Math.max(12, v.kcal * .16)) err(`${k}: ${v.kcal} kcal, aus Makros ${soll.toFixed(0)}`);
}
const ids = new Set(), genutzt = new Set();
for (const r of RECIPES) {
  if (ids.has(r.id)) err('doppelte id ' + r.id); ids.add(r.id);
  for (const z of [...r.z, ...r.fam].filter(Array.isArray)) { if (!FOODS[z[0]]) { err(r.id + ': ' + z[0]); continue; } genutzt.add(z[0]); gramm(z, FOODS); }
  const n = naehrwerte(r.z, FOODS), x = naehrwerte(r.fam, FOODS);
  const ab = 4 * n.p + 4 * n.c + 9 * n.f + 2 * n.b;
  if (n.kcal > 560) err(`${r.id}: ${n.kcal.toFixed(0)} kcal`);
  if (n.b < 10) err(`${r.id}: nur ${n.b.toFixed(1)} g Ballaststoffe`);
  if (n.p < 25) err(`${r.id}: nur ${n.p.toFixed(0)} g Eiweiß`);
  if (Math.abs(ab - n.kcal) / n.kcal > .1) err(`${r.id}: Energie passt nicht zu Makros (${ab.toFixed(0)} / ${n.kcal.toFixed(0)})`);
  if (process.argv[2]) console.log(r.id.padEnd(15), ...['kcal', 'p', 'c', 'f', 'b'].map(k => k + ' ' + n[k].toFixed(0).padStart(3)), r.min + ' min', '| Familie +' + x.kcal.toFixed(0));
}
for (const k in FOODS) if (!genutzt.has(k)) console.log('unbenutzt:', k);
console.log(`${RECIPES.length} Rezepte, ${Object.keys(FOODS).length} Zutaten, ${fehler} Fehler`); process.exit(fehler ? 1 : 0);
