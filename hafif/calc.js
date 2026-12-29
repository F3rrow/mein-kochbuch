/* Rechnet Mengen in Gramm und Nährwerte um. Von App und Prüfskript gemeinsam genutzt. */
const BASIS = 4; // Portionen, für die recipes.js geschrieben ist
const gramm = ([key, menge, einheit], foods) => {
  if (!menge) return 0;
  if (einheit === 'g' || einheit === 'ml') return menge;
  const u = foods[key].u?.[einheit];
  if (!u) throw new Error(`Einheit ${einheit} fehlt bei ${key}`);
  return menge * u;
};
const NULL = () => ({ kcal: 0, p: 0, c: 0, f: 0, b: 0 });
const add = (a, v, g) => { for (const k in a) a[k] += v[k] * g / 100; return a; };
/* Nährwerte einer Portion; liste: r.z oder r.fam */
const naehrwerte = (liste, foods) =>
  liste.filter(Array.isArray).reduce((s, z) => add(s, foods[z[0]].v, gramm(z, foods) / BASIS), NULL());
if (typeof module !== 'undefined') module.exports = { BASIS, gramm, naehrwerte, add, NULL };
