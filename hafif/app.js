{
const $ = s => document.querySelector(s), m = $('#m');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const byId = Object.fromEntries(RECIPES.map(r => [r.id, r]));
for (const r of RECIPES) { r.nw = naehrwerte(r.z, FOODS); r.fw = naehrwerte(r.fam, FOODS); }
const rund = x => Math.round(x);

/* ---------- Speicher: sofort im Browser, dazu im privaten Datenspeicher des Artifacts, falls vorhanden ---------- */
const LEER = () => ({ korb: {}, fertig: {}, fav: {}, eigen: [], por: 4, tr: { wahl: {}, log: [], gew: {} }, sch: { ziel: 10000, tage: {}, um: 0 }, t: 0 });
let st = LEER(), warten = null, doc = null, bereit = false, laeuft = false, offen = false;
try { st = { ...st, ...JSON.parse(localStorage.hafif || '{}') }; } catch {}
const lokal = () => { try { localStorage.hafif = JSON.stringify(st); } catch {} };
const sync = async () => {
  if (!doc || !bereit) return;
  if (laeuft) { offen = true; return; }
  laeuft = true;
  try { await doc.set(JSON.parse(JSON.stringify(st))); } catch {}
  laeuft = false;
  if (offen) { offen = false; sync(); }
};
const save = () => { st.t = Date.now(); lokal(); badge(); sync(); };
(async () => {
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = await user?.id(); if (!db || !id) return;
    doc = db.doc(`data/users/${id}/zettel`);
    doc.onSnapshot(s => {
      if (s.metadata.fromCache || s.metadata.hasPendingWrites) return;
      const fern = s.exists ? s.data() : null; bereit = true;
      if (fern && fern.t > st.t) { st = { ...LEER(), ...JSON.parse(JSON.stringify(fern)) }; lokal(); badge(); if (!/INPUT|SELECT/.test(document.activeElement?.tagName) || document.activeElement.type === 'checkbox') route(true); }
      else if (st.t > (fern?.t || 0)) sync();
      if (warten) { const x = warten; warten = null; schritte.eintragen(x.tag, x.n); if (['#schritte', '#training'].includes(location.hash)) route(true); }
    }, () => { doc = null; });
  } catch {}
})();

/* ---------- Mengen ---------- */
const BRUCH = { 25: '¼', 50: '½', 75: '¾' };
const zahl = x => { const v = Math.round(x * 4) / 4 || .25, g = Math.floor(v), b = BRUCH[Math.round((v - g) * 100)] || ''; return (g || !b ? g : '') + b; };
const gramText = (g, e = 'g') => g >= 1000 ? (Math.round(g / 50) / 20).toLocaleString('de-DE') + (e === 'ml' ? ' l' : ' kg') : (g < 20 ? Math.round(g) : Math.round(g / 5) * 5) + ' ' + e;
const mengeText = ([k, a, e], f) => {
  if (!a) return '';
  if (e === 'g' || e === 'ml') return gramText(a * f, e);
  const n = a * f; return (zahl(n) + ' ' + EINHEIT[e][Math.round(n * 4) / 4 > 1 ? 1 : 0]).trim();
};
const nameText = ([k, a, e, zusatz], f) => {
  const x = FOODS[k], n = e === 'st' && Math.round(a * f * 4) / 4 > 1 ? x.pl || x.n : x.n;
  return n + (x.tropf ? ` (${gramText(gramm([k, a * f, e], FOODS))} abgetropft)` : '') + (zusatz ? `, ${zusatz}` : '');
};
/* Einkauf: in Packungen aufrunden, damit es sicher reicht */
const kaufText = (k, g) => {
  const x = FOODS[k];
  if (x.r === 'vorrat') { if (!g) return ''; const e = x.u?.el && g >= x.u.el ? 'el' : 'tl'; return `etwa ${zahl(Math.ceil(g / x.u[e] * 2) / 2)} ${EINHEIT[e][0]}`; }
  if (k === 'butter') return `etwa ${Math.ceil(g / 5) * 5} g`;
  if (!x.kauf) { const s = g >= 1000 ? 50 : 10; return gramText(Math.ceil(g / s - .001) * s); }
  const n = Math.ceil(g / x.u[x.kauf] - .01); return `${n} ${EINHEIT[x.kauf][n > 1 ? 1 : 0]}`.trim();
};
const kaufName = (k, g) => { const x = FOODS[k]; return x.kauf === 'st' && Math.ceil(g / x.u.st - .01) > 1 ? x.pl || x.n : x.n; };
const korbIds = () => Object.keys(st.korb).filter(id => byId[id]);
const zettel = () => {
  const o = {};
  for (const id of korbIds()) {
    const { por, fam } = st.korb[id], r = byId[id];
    for (const z of [...r.z, ...(fam ? r.fam : [])].filter(Array.isArray)) {
      if (!FOODS[z[0]].r) continue;
      const p = o[z[0]] ??= { k: z[0], g: 0, von: new Set() };
      p.g += gramm(z, FOODS) * por / BASIS; p.von.add(r.n);
    }
  }
  return o;
};
const istFertig = p => p.k in st.fertig && st.fertig[p.k] >= p.g - .5;

/* ---------- Bausteine ---------- */
const HERZ = v => `<svg viewBox="0 0 24 24" style="width:22px" aria-hidden="true"><path d="M12 20.5C4 15 2.5 11 2.5 8.3A4.9 4.9 0 0 1 12 6.6a4.9 4.9 0 0 1 9.5 1.7c0 2.7-1.5 6.7-9.5 12.2Z" fill="${v ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
const PLUS = an => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${an ? 'M4 12.5l5.5 5.5L20 6.5' : 'M12 4v16M4 12h16'}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
let toastUhr;
const toast = (text, zurueck) => {
  const t = $('#toast'); t.textContent = text; clearTimeout(toastUhr);
  if (zurueck) { const b = document.createElement('button'); b.textContent = 'Rückgängig'; b.onclick = () => { zurueck(); t.textContent = ''; }; t.append(b); }
  toastUhr = setTimeout(() => t.textContent = '', zurueck ? 7000 : 3000);
};
const badge = () => { const n = korbIds().length, z = $('#zahl'); z.hidden = !n; z.textContent = n; };
const aufraeumen = () => { const o = zettel(); for (const k in st.fertig) if (!o[k]) delete st.fertig[k]; };
const umschalten = (id, fam = true) => {
  if (st.korb[id]) { const alt = structuredClone(st); delete st.korb[id]; aufraeumen(); save(); toast('Vom Einkaufszettel genommen', () => { st = alt; save(); route(true); }); }
  else { st.korb[id] = { por: st.por, fam }; save(); toast(`Zutaten für ${st.por} ${st.por === 1 ? 'Portion' : 'Portionen'} stehen auf dem Zettel`); }
};

/* ---------- Übersicht ---------- */
const FILTER = { 'Aus deinen Reels': r => r.tags.includes('Aus deinen Reels'), 'Bis 20 Minuten': r => r.min <= 20, 'Kinder-Liebling': r => r.tags.includes('Kinder-Liebling'), 'Vegetarisch': r => r.tags.includes('Vegetarisch'), 'Ein Topf': r => r.tags.includes('Ein Topf'), 'Meal-Prep': r => r.tags.includes('Meal-Prep') };
for (const a of new Set(RECIPES.map(r => r.art))) FILTER[a] = r => r.art === a;
const SORT = { b: ['Meiste Ballaststoffe', (a, b) => b.nw.b - a.nw.b], k: ['Wenigste Kalorien', (a, b) => a.nw.kcal - b.nw.kcal], p: ['Meistes Eiweiß', (a, b) => b.nw.p - a.nw.p], t: ['Am schnellsten', (a, b) => a.min - b.min], n: ['Name', (a, b) => a.n.localeCompare(b.n, 'de')] };
let q = '', filter = '', sort = 'b', scrollY0 = 0;
const heute = new Date(); let tipp = (heute.getFullYear() * 372 + heute.getMonth() * 31 + heute.getDate()) * 11 % RECIPES.length;
const suchtext = r => (r.n + ' ' + r.tr + ' ' + r.art + ' ' + r.tags.join(' ') + ' ' + r.z.filter(Array.isArray).map(z => FOODS[z[0]].n).join(' ')).toLocaleLowerCase('de');

const karte = r => `<article class="karte"><a href="#r-${r.id}"><div class="bild">${Plate.svg(r)}</div><h3>${esc(r.n)}</h3></a>
  <p class="leise">${r.min} Min, <b>${rund(r.nw.kcal)} kcal</b><br>${rund(r.nw.b)} g Ballaststoffe, ${rund(r.nw.p)} g Eiweiß</p>
  <button class="plus" data-plus="${r.id}" aria-pressed="${!!st.korb[r.id]}" aria-label="${esc(r.n)} auf den Einkaufszettel">${PLUS(st.korb[r.id])}</button></article>`;
const vorschlag = () => {
  const r = RECIPES[tipp];
  return `<div class="kopf" style="background:${Plate.TISCH[r.bild[0]]}"><div class="w"><div class="text"><h1>Vorschlag für heute</h1><h2>${esc(r.n)}</h2>
    <p>${r.min} Minuten, ${rund(r.nw.kcal)} kcal und ${rund(r.nw.b)} g Ballaststoffe pro Portion</p>
    <div class="reihe"><a class="k" href="#r-${r.id}">Rezept ansehen</a><button class="k zwei" id="anders">Anderer Vorschlag</button></div></div><div class="teller">${Plate.svg(r)}</div></div></div>`;
};
const gitter = favs => {
  const w = q.toLocaleLowerCase('de').split(/\s+/).filter(Boolean);
  const L = RECIPES.filter(r => (!favs || st.fav[r.id]) && (!filter || FILTER[filter](r)) && w.every(x => suchtext(r).includes(x))).sort(SORT[sort][1]);
  $('#anzahl').textContent = L.length === 1 ? '1 Gericht' : L.length + ' Gerichte';
  $('#gitter').innerHTML = L.map(karte).join('');
  $('#leer').textContent = L.length ? '' : favs && !Object.values(st.fav).some(Boolean) ? 'Noch keine Favoriten. Öffne ein Rezept und tippe auf das Herz.' : 'Kein Gericht passt. Lösche den Suchbegriff oder den Filter.';
  $('#leer').hidden = !!L.length;
};
const liste = favs => {
  const lo = Math.min(...RECIPES.map(r => r.nw.kcal)), hi = Math.max(...RECIPES.map(r => r.nw.kcal)), bmin = Math.min(...RECIPES.map(r => r.nw.b));
  m.innerHTML = `${favs ? '' : `<div id="tipp">${vorschlag()}</div>`}<div class="w ${favs ? 'seite' : ''}">${favs ? '<h1>Favoriten</h1>' : ''}
    <div class="suche"><input type="search" id="q" placeholder="Gericht oder Zutat" aria-label="Gericht oder Zutat suchen" value="${esc(q)}"><select id="sort" aria-label="Sortieren">${Object.entries(SORT).map(([k, v]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></div>
    <div class="filter">${Object.keys(FILTER).map(f => `<button data-f="${esc(f)}" aria-pressed="${f === filter}">${esc(f)}</button>`).join('')}</div>
    <p class="anzahl leise" id="anzahl" role="status"></p><div class="gitter" id="gitter"></div><p class="leer leise" id="leer"></p></div>
    ${favs ? '' : `<section class="info"><div class="w"><h2>So sind die Rezepte gebaut</h2>
      <div><h3>Satt bei ${Math.floor(lo / 10) * 10} bis ${Math.ceil(hi / 10) * 10} kcal</h3><p>Abnehmen hängt am Kaloriendefizit. Hülsenfrüchte, Gemüse und mindestens 25 g Eiweiß machen es leichter, weil du satt bleibst.</p></div>
      <div><h3>Mindestens ${Math.floor(bmin)} g Ballaststoffe</h3><p>Die DGE empfiehlt mindestens 30 g am Tag. Steigere dich über zwei bis drei Wochen und trink genug, sonst drohen Blähungen.</p></div>
      <div><h3>Ein Topf für alle</h3><p>Unter jedem Rezept steht eine Beilage für die Familie. Sie zählt nicht in deine Werte. Kinder essen meist etwa eine halbe Portion.</p></div>
      <div><h3>Woher die Werte kommen</h3><p>Berechnet aus rohen Zutaten nach USDA SR Legacy (Aufbereitung: TempoLife, CC BY 4.0), einige Produkte nach typischen Packungsangaben. Marken weichen ab.</p></div></div></section>`}`;
  $('#q').oninput = e => { q = e.target.value; gitter(favs); };
  $('#sort').onchange = e => { sort = e.target.value; gitter(favs); };
  gitter(favs);
};

/* ---------- Rezept ---------- */
const zutaten = (z, f) => z.map(x => Array.isArray(x) ? `<li><b>${esc(mengeText(x, f))}</b><span>${esc(nameText(x, f))}</span></li>` : `<li class="t">${esc(x)}</li>`).join('');
const rezept = r => {
  const n = r.nw, im = st.korb[r.id], por = im?.por ?? st.por, f = por / BASIS, fam = im ? im.fam : r.famAn ?? true;
  const e = [['Eiweiß', n.p * 4, 'p'], ['Fett', n.f * 9, 'f'], ['Kohlenhydrate', n.c * 4 + n.b * 2, 'c']], sum = e.reduce((s, x) => s + x[1], 0), proz = e.map(x => rund(x[1] / sum * 100)); proz[2] = 100 - proz[0] - proz[1];
  const teile = {}; for (const z of r.z.filter(Array.isArray)) { const g = gramm(z, FOODS) / BASIS; if (g && FOODS[z[0]].r) add(teile[z[0]] ??= NULL(), FOODS[z[0]].v, g); }
  const zeilen = Object.entries(teile).sort((a, b) => b[1].kcal - a[1].kcal), gross = zeilen.filter(z => z[1].kcal >= 5), rest = zeilen.filter(z => z[1].kcal < 5).reduce((s, z) => add(s, z[1], 100), NULL());
  const zeile = (name, v) => `<td>${name}</td><td>${rund(v.kcal)}</td><td>${rund(v.p)}</td><td>${rund(v.f)}</td><td>${rund(v.c)}</td><td>${rund(v.b)}</td>`;
  m.innerHTML = `<div class="kopf rezept" style="background:${Plate.TISCH[r.bild[0]]}"><div class="w"><div class="text"><a class="zurueck" href="#rezepte">← Alle Rezepte</a><h1>${esc(r.n)}</h1>${r.tr ? `<p lang="tr">${esc(r.tr)}</p>` : ''}<p>${r.min} Minuten${r.aktiv ? `, davon ${r.aktiv} am Herd` : ''}</p>
    <div class="reihe"><button class="k" id="fav" aria-pressed="${!!st.fav[r.id]}">${HERZ(st.fav[r.id])} ${st.fav[r.id] ? 'Gemerkt' : 'Merken'}</button></div></div><div class="teller">${Plate.svg(r)}</div></div></div>
  <div class="w spalten"><div>
    <h2>Nährwerte pro Portion</h2>
    <div class="werte"><div class="kcal"><b>${rund(n.kcal)}</b> kcal</div><div><b>${rund(n.p)} g</b>Eiweiß</div><div><b>${rund(n.f)} g</b>Fett</div><div><b>${rund(n.c)} g</b>Kohlen&shy;hydrate</div><div><b>${rund(n.b)} g</b>Ballast&shy;stoffe</div></div>
    <div class="balken" aria-hidden="true">${e.map((x, i) => `<i style="width:${x[1] / sum * 100}%;background:var(--${x[2]})" title="${x[0]}: ${proz[i]} % der Energie"></i>`).join('')}</div>
    <p class="legende"><b>Energie aus</b>${e.map((x, i) => `<span style="--x:var(--${x[2]})">${x[0]} ${proz[i]} %</span>`).join('')}</p>
    <div class="meter">Deckt ${rund(n.b / 30 * 100)} % der empfohlenen 30 g Ballaststoffe am Tag<div><i style="width:${Math.min(100, n.b / 30 * 100)}%"></i></div></div>
    <details><summary>Aufschlüsselung nach Zutat</summary><table><thead><tr><th>pro Portion</th><th>kcal</th><th>Eiw.</th><th>Fett</th><th>KH</th><th>Ballast.</th></tr></thead><tbody>${gross.map(([k, v]) => `<tr>${zeile(esc(FOODS[k].n.replace(/ \(.*/, '')), v)}</tr>`).join('')}${rest.kcal >= .5 ? `<tr>${zeile('Übrige Zutaten', rest)}</tr>` : ''}</tbody><tfoot><tr>${zeile('Summe', n)}</tr></tfoot></table><p class="leise" style="font-size:15px;margin-top:6px">Gramm, gerundet. Kohlenhydrate ohne Ballaststoffe.</p></details>
    <div class="reihe" style="justify-content:space-between;margin-top:34px"><h2>Zutaten</h2><div class="zahl"><button data-por="-1" aria-label="Weniger Portionen">−</button><b>${por} ${por === 1 ? 'Portion' : 'Portionen'}</b><button data-por="1" aria-label="Mehr Portionen">+</button></div></div>
    <ul class="zutaten">${zutaten(r.z, f)}</ul>
    <section class="fam"><h3>Beilage für die Familie</h3><ul class="zutaten">${zutaten(r.fam, f)}</ul><p>Nicht in deinen Werten enthalten. Isst du mit, kommen etwa ${Math.round(r.fw.kcal / 10) * 10} kcal dazu.</p>
      <label class="haken"><input type="checkbox" id="fam" ${fam ? 'checked' : ''}>Mit auf den Einkaufszettel</label></section>
    <button class="k ${im ? 'zwei' : ''}" id="korb" style="width:100%;margin-top:18px">${im ? 'Vom Einkaufszettel nehmen' : 'Zutaten auf den Einkaufszettel'}</button>
    ${im ? '<a class="k" href="#einkauf" style="width:100%;margin-top:10px">Zum Einkaufszettel</a>' : ''}
  </div><div>
    <div class="reihe" style="justify-content:space-between;margin-top:0"><h2>Zubereitung</h2><button class="k" id="start">Kochmodus starten</button></div>
    <ol class="schritte">${r.s.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <section class="tipp"><h3>Für mehr Umami</h3><p>${esc(r.umami)}</p></section>
    <section class="tipp"><h3>Mit Kindern</h3><p>${esc(r.kind)}</p></section>
    ${r.quelle ? `<p class="tipp leise">${esc(r.quelle[2])} <a class="quelle" href="${esc(r.quelle[1])}" target="_blank" rel="noopener">@${esc(r.quelle[0])}</a> auf Instagram</p>` : ''}
  </div></div>`;
  $('#fav').onclick = () => { if (st.fav[r.id]) delete st.fav[r.id]; else st.fav[r.id] = true; save(); route(true); $('#fav').focus(); };
  $('#korb').onclick = () => { umschalten(r.id, $('#fam').checked); route(true); $('#korb').focus(); };
  $('#fam').onchange = ev => { r.famAn = ev.target.checked; if (st.korb[r.id]) { st.korb[r.id].fam = r.famAn; aufraeumen(); save(); } };
  $('#start').onclick = () => kochen(r, 0);
  m.querySelectorAll('[data-por]').forEach(b => b.onclick = () => {
    const neu = Math.min(20, Math.max(1, por + +b.dataset.por)); st.por = neu; if (st.korb[r.id]) st.korb[r.id].por = neu;
    save(); route(true); $(`[data-por="${b.dataset.por}"]`).focus();
  });
};

/* ---------- Kochmodus ---------- */
let wach = null;
const wachHalten = async () => { try { if ($('#koch').open && !wach) { wach = await navigator.wakeLock.request('screen'); wach.onrelease = () => wach = null; } } catch {} };
const kochen = (r, i) => {
  const d = $('#koch'), ende = i === r.s.length - 1;
  d.setAttribute('aria-label', 'Kochmodus');
  d.innerHTML = `<div class="kochen"><header><span>Schritt ${i + 1} von ${r.s.length}</span><button class="k zwei" id="zu">Beenden</button></header><div class="fort">${r.s.map((_, j) => `<i class="${j <= i ? 'an' : ''}"></i>`).join('')}</div>
    <div class="gross" tabindex="0" aria-live="polite">${esc(r.s[i])}</div><footer><button class="k zwei" id="rueck" ${i ? '' : 'disabled'}>Zurück</button><button class="k" id="vor">${ende ? 'Fertig' : 'Weiter'}</button></footer></div>`;
  const zu = () => d.close(), vor = () => ende ? zu() : kochen(r, i + 1), rueck = () => i && kochen(r, i - 1);
  $('#zu').onclick = zu; $('#vor').onclick = vor; $('#rueck').onclick = rueck;
  d.onkeydown = ev => { if (ev.key === 'ArrowRight' && !ende) vor(); if (ev.key === 'ArrowLeft') rueck(); };
  d.onclose = () => { wach?.release(); };
  if (!d.open) d.showModal(); $('#vor').focus(); wachHalten();
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) wachHalten(); });

/* ---------- Einkaufszettel ---------- */
const einkauf = () => {
  const ids = korbIds(), alle = Object.values(zettel());
  const posten = p => `<label class="posten"><input type="checkbox" data-k="${p.k}" ${istFertig(p) ? 'checked' : ''}><span><b>${esc(kaufText(p.k, p.g))}</b> ${esc(kaufName(p.k, p.g))}${ids.length > 1 ? `<small>${esc([...p.von].join(', '))}</small>` : ''}</span></label>`;
  m.innerHTML = `<div class="w seite"><h1>Einkaufszettel</h1>
    ${ids.length ? `<ul class="plan">${ids.map(id => { const r = byId[id]; return `<li><a class="bild" href="#r-${id}" tabindex="-1" aria-hidden="true">${Plate.svg(r)}</a><a href="#r-${id}">${esc(r.n)}</a><div class="zahl eng"><button data-weniger="${id}" aria-label="Weniger Portionen ${esc(r.n)}">−</button><b aria-label="${st.korb[id].por} Portionen">${st.korb[id].por} P.</b><button data-mehr="${id}" aria-label="Mehr Portionen ${esc(r.n)}">+</button></div><button class="weg" data-weg="${id}" aria-label="${esc(r.n)} entfernen">×</button></li>`; }).join('')}</ul>` : '<p class="leer leise">Noch kein Gericht ausgewählt. Tippe bei einem Rezept auf das Plus, dann stehen die Zutaten hier, sortiert nach Regal.</p>'}
    <div class="reihe" ${ids.length || st.eigen.length ? '' : 'hidden'}><b id="stand" role="status" style="flex:1 0 150px"></b><button class="k zwei" id="kopie">Liste kopieren</button><button class="k zwei" id="leeren">Zettel leeren</button></div>
    <div class="regale">${REGALE.map(([k, t]) => { const L = alle.filter(p => FOODS[p.k].r === k).sort((a, b) => FOODS[a.k].n.localeCompare(FOODS[b.k].n, 'de')); return L.length ? `<section class="regal"><h2>${t}</h2>${L.map(posten).join('')}</section>` : ''; }).join('')}
      <section class="regal"><h2>Eigene Einträge</h2><form class="dazu" id="dazu"><input type="text" id="neu" maxlength="80" placeholder="Zum Beispiel Milch" aria-label="Eigener Eintrag" autocomplete="off"><button class="k">Hinzufügen</button></form>
        ${st.eigen.map(x => `<div class="posten"><input type="checkbox" id="e${esc(x.id)}" data-e="${esc(x.id)}" ${x.ok ? 'checked' : ''}><span><label for="e${esc(x.id)}">${esc(x.n)}</label></span><button class="weg" data-ew="${esc(x.id)}" aria-label="${esc(x.n)} löschen">×</button></div>`).join('')}</section></div></div>`;
  const stand = () => { const b = [...m.querySelectorAll('.posten input')]; $('#stand').textContent = `${b.filter(x => x.checked).length} von ${b.length} erledigt`; }; stand();
  m.querySelectorAll('[data-k]').forEach(c => c.onchange = () => { const p = alle.find(p => p.k === c.dataset.k); if (c.checked) st.fertig[p.k] = p.g; else delete st.fertig[p.k]; save(); stand(); });
  m.querySelectorAll('[data-e]').forEach(c => c.onchange = () => { st.eigen.find(x => x.id === c.dataset.e).ok = c.checked; save(); stand(); });
  m.querySelectorAll('[data-ew]').forEach(b => b.onclick = () => { st.eigen = st.eigen.filter(x => x.id !== b.dataset.ew); save(); einkauf(); });
  for (const [a, d] of [['weniger', -1], ['mehr', 1]]) m.querySelectorAll(`[data-${a}]`).forEach(b => b.onclick = () => { const k = st.korb[b.dataset[a]]; k.por = Math.min(20, Math.max(1, k.por + d)); save(); einkauf(); $(`[data-${a}="${b.dataset[a]}"]`).focus(); });
  m.querySelectorAll('[data-weg]').forEach(b => b.onclick = () => { umschalten(b.dataset.weg); einkauf(); });
  $('#dazu').onsubmit = ev => { ev.preventDefault(); const n = $('#neu').value.trim(); if (!n) return; st.eigen.push({ id: Date.now().toString(36), n, ok: false }); save(); einkauf(); $('#neu').focus(); };
  $('#leeren').onclick = () => { const alt = structuredClone(st); st.korb = {}; st.fertig = {}; st.eigen = []; save(); einkauf(); toast('Zettel geleert', () => { st = alt; save(); route(true); }); };
  $('#kopie').onclick = async () => {
    const T = REGALE.map(([k, t]) => { const L = alle.filter(p => FOODS[p.k].r === k && !istFertig(p)); return L.length ? t.toUpperCase() + '\n' + L.map(p => '- ' + (kaufText(p.k, p.g) + ' ' + kaufName(p.k, p.g)).trim()).join('\n') : ''; });
    const E = st.eigen.filter(x => !x.ok); if (E.length) T.push('SONSTIGES\n' + E.map(x => '- ' + x.n).join('\n'));
    try { await navigator.clipboard.writeText(T.filter(Boolean).join('\n\n')); toast('Offene Posten kopiert'); } catch { toast('Kopieren wurde vom Browser blockiert'); }
  };
};

const training = Training({ zustand: () => st, save, esc, toast, neu: b => route(b), wachHalten, wachEnde: () => wach?.release(), schritte: () => schritte });

/* Schritte vom Kurzbefehl kommen direkt beim Start. Bis der Datenspeicher geantwortet hat, nur lokal merken,
   sonst würde ein frisch geöffneter Browser den gespeicherten Stand mit seinem leeren überschreiben. */
const schritte = Schritte({ zustand: () => st, save, toast, neu: b => route(b), setze: (tag, n) => schritte.eintragen(tag, n) });
schritte.eintragen = (tag, n) => {
  st.sch.tage[tag] = n; if (tag === tagKey()) st.sch.um = Date.now();
  for (const k of Object.keys(st.sch.tage).sort().slice(0, -90)) delete st.sch.tage[k];
  if (window.claude?.use && !bereit) { warten = { tag, n }; lokal(); } else save();
};

/* ---------- Navigation ---------- */
let war = '';
const route = bleib => {
  const neuS = schritteAusAdresse(location.hash.slice(1));
  if (neuS) { schritte.eintragen(neuS.tag, neuS.n); location.replace('#schritte'); return; }
  const h = location.hash.slice(1) || 'rezepte', r = h.startsWith('r-') && byId[h.slice(2)], y = scrollY;
  const seite = r ? '' : ['einkauf', 'favoriten', 'training', 'schritte'].includes(h) ? h : 'rezepte';
  if (!bleib && $('#koch').open) $('#koch').close();
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + (seite === 'schritte' ? 'training' : seite || 'x') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (r) rezept(r); else if (seite === 'einkauf') einkauf(); else if (seite === 'training') training(); else if (seite === 'schritte') schritte.seite(); else liste(seite === 'favoriten');
  scrollTo(0, bleib === true ? y : seite === 'rezepte' && war.startsWith('r-') ? scrollY0 : 0);
  war = h;
};
m.addEventListener('click', ev => {
  if (ev.target.closest('a[href^="#r-"]') && $('#gitter')) scrollY0 = scrollY;
  const p = ev.target.closest('[data-plus]'), f = ev.target.closest('[data-f]');
  if (p) { const id = p.dataset.plus; umschalten(id); p.setAttribute('aria-pressed', !!st.korb[id]); p.innerHTML = PLUS(st.korb[id]); }
  if (f) { filter = filter === f.dataset.f ? '' : f.dataset.f; m.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === filter)); gitter(location.hash === '#favoriten'); }
  if (ev.target.closest('#anders')) { tipp = (tipp + 1 + Math.floor(Math.random() * (RECIPES.length - 1))) % RECIPES.length; $('#tipp').innerHTML = vorschlag(); $('#anders').focus(); }
});
addEventListener('hashchange', () => route());
badge(); route();
if ('serviceWorker' in navigator && isSecureContext && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => {});
}
