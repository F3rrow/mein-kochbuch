/* Zutaten: Nährwerte je 100 g rohe bzw. abgetropfte Ware, Einheiten und Einkaufsform.
   usda(kcal, Eiweiß, Kohlenhydrate gesamt, Fett, Ballaststoffe): Werte aus USDA SR Legacy.
     Die USDA zählt Ballaststoffe zu den Kohlenhydraten, deutsche Packungen nicht. Deshalb werden sie hier abgezogen.
   label(kcal, Eiweiß, Kohlenhydrate, Fett, Ballaststoffe): typische Angaben deutscher Packungen, je nach Marke leicht anders. */
const usda = (kcal, p, c, f, b) => ({ kcal, p, c: Math.max(0, c - b), f, b });
const label = (kcal, p, c, f, b) => ({ kcal, p, c, f, b, typ: true });
const spice = label(300, 12, 30, 12, 28);

/* n: Name, pl: Mehrzahl, r: Regal, v: Nährwerte, u: Gramm je Einheit, kauf: Einheit auf dem Zettel (sonst Gramm) */
const FOODS = {
  // Hülsenfrüchte
  rlinsen:    { n: 'rote Linsen (trocken)', r: 'huelsen', v: usda(358, 23.9, 63.1, 2.2, 10.8) },
  glinsen:    { n: 'braune oder grüne Linsen, vorgegart', r: 'huelsen', v: usda(116, 9, 20.1, .4, 7.9), u: { beutel: 250 }, kauf: 'beutel' },
  kicher:     { n: 'Kichererbsen', r: 'huelsen', v: usda(139, 7.1, 22.5, 2.8, 6.4), u: { dose: 240 }, kauf: 'dose', tropf: true },
  wbohnen:    { n: 'weiße Bohnen', r: 'huelsen', v: usda(114, 7.3, 21.2, .3, 4.8), u: { dose: 250 }, kauf: 'dose', tropf: true },
  riesen:     { n: 'weiße Riesenbohnen (sonst weiße Bohnen)', r: 'huelsen', v: usda(114, 7.4, 21, .4, 4.9), u: { dose: 240 }, kauf: 'dose', tropf: true },
  kidney:     { n: 'Kidneybohnen', r: 'huelsen', v: usda(124, 8, 21.5, 1.1, 5.5), u: { dose: 250 }, kauf: 'dose', tropf: true },
  sbohnen:    { n: 'schwarze Bohnen', r: 'huelsen', v: usda(91, 6, 16.6, .3, 6.9), u: { dose: 250 }, kauf: 'dose', tropf: true },
  dtomaten:   { n: 'stückige Tomaten', r: 'huelsen', v: usda(32, 1.6, 7.3, .3, 1.9), u: { dose: 400 }, kauf: 'dose' },
  thunfisch:  { n: 'Thunfisch im eigenen Saft', r: 'huelsen', v: usda(86, 19.4, 0, 1, 0), u: { dose: 135 }, kauf: 'dose', tropf: true },
  oliven:     { n: 'schwarze Oliven, entsteint', r: 'huelsen', v: usda(116, .8, 6, 10.9, 1.6) },
  // Obst und Gemüse
  zwiebel:    { n: 'Zwiebel', pl: 'Zwiebeln', r: 'gemuese', v: usda(40, 1.1, 9.3, .1, 1.7), u: { st: 90 }, kauf: 'st' },
  rzwiebel:   { n: 'rote Zwiebel', pl: 'rote Zwiebeln', r: 'gemuese', v: usda(40, 1.1, 9.3, .1, 1.7), u: { st: 90 }, kauf: 'st' },
  knob:       { n: 'Knoblauch', r: 'gemuese', v: usda(149, 6.4, 33.1, .5, 2.1), u: { zehe: 4 }, kauf: 'zehe' },
  lauchzw:    { n: 'Frühlingszwiebeln', r: 'gemuese', v: usda(32, 1.8, 7.3, .2, 2.6), u: { bund: 100 }, kauf: 'bund' },
  lauch:      { n: 'Lauchstange', pl: 'Lauchstangen', r: 'gemuese', v: usda(61, 1.5, 14.2, .3, 1.8), u: { st: 180 }, kauf: 'st' },
  paprika:    { n: 'rote Paprika', pl: 'rote Paprika', r: 'gemuese', v: usda(26, 1, 6, .3, 2.1), u: { st: 160 }, kauf: 'st' },
  spitz:      { n: 'grüne Spitzpaprika (Sivri biber)', pl: 'grüne Spitzpaprika (Sivri biber)', r: 'gemuese', v: usda(20, .9, 4.6, .2, 1.7), u: { st: 50 }, kauf: 'st' },
  tomate:     { n: 'Tomate', pl: 'Tomaten', r: 'gemuese', v: usda(18, .9, 3.9, .2, 1.2), u: { st: 110 }, kauf: 'st' },
  kirsch:     { n: 'Kirschtomaten', r: 'gemuese', v: usda(18, .9, 3.9, .2, 1.2) },
  aubergine:  { n: 'Aubergine', pl: 'Auberginen', r: 'gemuese', v: usda(25, 1, 5.9, .2, 3), u: { st: 300 }, kauf: 'st' },
  zucchini:   { n: 'Zucchini', pl: 'Zucchini', r: 'gemuese', v: usda(17, 1.2, 3.1, .3, 1), u: { st: 220 }, kauf: 'st' },
  karotte:    { n: 'Karotte', pl: 'Karotten', r: 'gemuese', v: usda(41, .9, 9.6, .2, 2.8), u: { st: 80 }, kauf: 'st' },
  champ:      { n: 'Champignons', r: 'gemuese', v: usda(22, 2.5, 4.3, .1, .6) },
  spinat:     { n: 'frischer Babyspinat', r: 'gemuese', v: usda(23, 2.9, 3.6, .4, 2.2) },
  rotkohl:    { n: 'Rotkohl', r: 'gemuese', v: usda(31, 1.4, 7.4, .2, 2.1) },
  spitzkohl:  { n: 'Spitzkohl', r: 'gemuese', v: usda(25, 1.3, 5.8, .1, 2.5) },
  gurke:      { n: 'Salatgurke', pl: 'Salatgurken', r: 'gemuese', v: usda(15, .7, 3.6, .1, .5), u: { st: 350 }, kauf: 'st' },
  romana:     { n: 'Romanasalatherz', pl: 'Romanasalatherzen', r: 'gemuese', v: usda(17, 1.2, 3.3, .3, 2.1), u: { st: 130 }, kauf: 'st' },
  peter:      { n: 'glatte Petersilie', r: 'gemuese', v: usda(36, 3, 6.3, .8, 3.3), u: { bund: 40 }, kauf: 'bund' },
  dill:       { n: 'Dill', r: 'gemuese', v: usda(43, 3.5, 7, 1.1, 2.1), u: { bund: 25 }, kauf: 'bund' },
  minze:      { n: 'frische Minze', r: 'gemuese', v: usda(44, 3.3, 8.4, .7, 6.8), u: { bund: 25 }, kauf: 'bund' },
  zitrone:    { n: 'Zitrone', pl: 'Zitronen', r: 'gemuese', v: usda(22, .4, 6.9, .2, .3), u: { st: 45 }, kauf: 'st' },
  granat:     { n: 'Granatapfel', pl: 'Granatäpfel', r: 'gemuese', v: usda(83, 1.7, 18.7, 1.2, 4), u: { st: 150 }, kauf: 'st' },
  mango:      { n: 'reife Mango', pl: 'reife Mangos', r: 'gemuese', v: usda(60, .8, 15, .4, 1.6), u: { st: 200 }, kauf: 'st' },
  avocado:    { n: 'Avocado', pl: 'Avocados', r: 'gemuese', v: usda(160, 2, 8.5, 14.7, 6.7), u: { st: 140 }, kauf: 'st' },
  koriander:  { n: 'Koriander (sonst Petersilie)', r: 'gemuese', v: usda(23, 2.1, 3.7, .5, 2.8), u: { bund: 30 }, kauf: 'bund' },
  ingwer:     { n: 'Ingwer', r: 'gemuese', v: usda(80, 1.8, 17.8, .8, 2) },
  kartoffel:  { n: 'Kartoffeln', r: 'gemuese', v: usda(77, 2.1, 17.5, .1, 2.1) },
  // Fleisch und Fisch
  rhack:      { n: 'mageres Rinderhack (ca. 5 % Fett)', r: 'fleisch', v: usda(137, 21.4, 0, 5, 0) },
  brust:      { n: 'Hähnchenbrust', r: 'fleisch', v: usda(120, 22.5, 0, 2.6, 0) },
  schenkel:   { n: 'Hähnchenschenkel ohne Haut und Knochen', r: 'fleisch', v: usda(121, 19.7, 0, 4.1, 0) },
  sucuk:      { n: 'Geflügel-Sucuk', r: 'fleisch', v: label(255, 18, 2, 19.5, 0) },
  kabeljau:   { n: 'Kabeljaufilet', r: 'fleisch', v: usda(82, 17.8, 0, .7, 0) },
  lachs:      { n: 'Lachsfilet ohne Haut', r: 'fleisch', v: usda(208, 20.4, 0, 13.4, 0) },
  garnelen:   { n: 'Garnelen, geschält (auch TK)', r: 'fleisch', v: usda(85, 20.1, 0, .5, 0) },
  // Kühlregal
  ei:         { n: 'Ei', pl: 'Eier', r: 'kuehl', v: usda(143, 12.6, .7, 9.5, 0), u: { st: 55 }, kauf: 'st' },
  joghurt:    { n: 'griechischer Joghurt (0–0,4 % Fett)', r: 'kuehl', v: usda(59, 10.2, 3.6, .4, 0) },
  feta:       { n: 'Feta oder Beyaz peynir', r: 'kuehl', v: usda(265, 14.2, 3.9, 21.5, 0) },
  huette:     { n: 'Hüttenkäse light', r: 'kuehl', v: usda(72, 12.4, 2.7, 1, 0) },
  hellim:     { n: 'Hellim (Halloumi)', r: 'kuehl', v: label(320, 22, 2, 25, 0) },
  kasar:      { n: 'Kaşar, gerieben (sonst Gouda)', r: 'kuehl', v: label(350, 25, 1.5, 27, 0) },
  parmesan:   { n: 'Parmesan', r: 'kuehl', v: usda(392, 35.8, 3.2, 25, 0) },
  tofu:       { n: 'fester Naturtofu', r: 'kuehl', v: label(135, 14, 2, 8, 1) },
  butter:     { n: 'Butter', r: 'kuehl', v: usda(717, .9, .1, 81.1, 0), u: { el: 12, tl: 4 } },
  // Getreide und Brot
  bulgur:     { n: 'Bulgur', r: 'getreide', v: usda(342, 12.3, 75.9, 1.3, 12.5) },
  spaghetti:  { n: 'Vollkornspaghetti', r: 'getreide', v: usda(352, 13.9, 73.4, 2.9, 9.2) },
  nudeln:     { n: 'kurze Vollkornnudeln', r: 'getreide', v: usda(352, 13.9, 73.4, 2.9, 9.2) },
  reisgek:    { n: 'Vollkornreis, vorgegart', r: 'getreide', v: usda(123, 2.7, 25.6, 1, 1.6), u: { beutel: 250 }, kauf: 'beutel' },
  hafer:      { n: 'Haferflocken', r: 'getreide', v: usda(371, 13.7, 68.2, 6.9, 9.4) },
  tortilla:   { n: 'Vollkorn-Tortilla', pl: 'Vollkorn-Tortillas', r: 'getreide', v: usda(310, 9.8, 45.9, 9.8, 9.8), u: { st: 62 }, kauf: 'st' },
  pita:       { n: 'Vollkorn-Pita', pl: 'Vollkorn-Pitas', r: 'getreide', v: usda(262, 9.8, 55.9, 1.7, 6.1), u: { st: 65 }, kauf: 'st' },
  fladen:     { n: 'Fladenbrot', pl: 'Fladenbrote', r: 'getreide', v: label(255, 8.5, 50, 2, 2.7), u: { st: 400 }, kauf: 'st' },
  reis:       { n: 'Reis', r: 'getreide', v: label(350, 7.1, 78, .7, 1.3) },
  aprikose:   { n: 'getrocknete Aprikosen', r: 'getreide', v: usda(241, 3.4, 62.6, .5, 7.3) },
  walnuss:    { n: 'Walnusskerne', r: 'getreide', v: usda(654, 15.2, 13.7, 65.2, 6.7) },
  // Tiefkühl
  spinattk:   { n: 'TK-Blattspinat', r: 'tk', v: usda(29, 3.6, 4.2, .6, 2.9) },
  edamame:    { n: 'TK-Edamame, ohne Schote', r: 'tk', v: usda(109, 11.2, 7.6, 4.7, 4.8) },
  beeren:     { n: 'TK-Himbeeren', r: 'tk', v: usda(56, 1.2, 12.6, .8, 4.3) },
  // Vorrat: steht auf dem Zettel getrennt, weil meist schon im Haus
  oel:        { n: 'Olivenöl', r: 'vorrat', v: usda(884, 0, 0, 100, 0), u: { el: 10, tl: 4 } },
  sesamoel:   { n: 'geröstetes Sesamöl', r: 'vorrat', v: usda(884, 0, 0, 100, 0), u: { tl: 4 } },
  tmark:      { n: 'Tomatenmark', r: 'vorrat', v: usda(82, 4.3, 18.9, .5, 4.1), u: { el: 18, tl: 6 } },
  bsalca:     { n: 'Paprikamark (Biber salçası)', r: 'vorrat', v: label(90, 3.5, 14, 1, 4.5), u: { el: 18, tl: 6 } },
  harissa:    { n: 'Harissa', r: 'vorrat', v: label(95, 3, 11, 3.5, 5), u: { el: 15, tl: 5 } },
  soja:       { n: 'Sojasauce', r: 'vorrat', v: usda(53, 8.1, 4.9, .6, .8), u: { el: 16, tl: 5 } },
  miso:       { n: 'helle Misopaste', r: 'vorrat', v: usda(198, 12.8, 25.4, 6, 5.4), u: { el: 18, tl: 6 } },
  tahin:      { n: 'Tahin', r: 'vorrat', v: usda(595, 17, 21.2, 53.8, 9.3), u: { el: 15 } },
  erdnuss:    { n: 'Erdnussmus ohne Zucker', r: 'vorrat', v: usda(598, 22.2, 22.3, 51.4, 5), u: { el: 16 } },
  staerke:    { n: 'Speisestärke', r: 'vorrat', v: usda(381, .3, 91.3, .1, .9), u: { el: 8 } },
  pekmez:     { n: 'Traubenpekmez', r: 'vorrat', v: label(290, 1, 71, 0, .5), u: { el: 20, tl: 7 } },
  gsirup:     { n: 'Granatapfelsirup (Nar ekşisi)', r: 'vorrat', v: label(280, .5, 68, .2, .5), u: { el: 18 } },
  honig:      { n: 'Honig', r: 'vorrat', v: usda(304, .3, 82.4, 0, .2), u: { tl: 7 } },
  essig:      { n: 'Weißweinessig', r: 'vorrat', v: usda(19, 0, .3, 0, 0), u: { el: 15 } },
  senf:       { n: 'Senf', r: 'vorrat', v: label(100, 6, 5, 5, 3), u: { tl: 5 } },
  bruehe:     { n: 'Gemüsebrühe (Pulver)', r: 'vorrat', v: label(200, 8, 30, 5, 2), u: { tl: 4 } },
  sesam:      { n: 'Sesam', r: 'vorrat', v: usda(573, 17.7, 23.5, 49.7, 11.8), u: { el: 9 } },
  leinsamen:  { n: 'geschrotete Leinsamen', r: 'vorrat', v: usda(534, 18.3, 28.9, 42.2, 27.3), u: { el: 9 } },
  kreuz:      { n: 'Kreuzkümmel', r: 'vorrat', v: spice, u: { tl: 2 } },
  pulbiber:   { n: 'Pul biber', r: 'vorrat', v: spice, u: { tl: 2 } },
  pappul:     { n: 'edelsüßes Paprikapulver', r: 'vorrat', v: spice, u: { tl: 2.5 } },
  minzetr:    { n: 'getrocknete Minze', r: 'vorrat', v: spice, u: { tl: 1 } },
  oregano:    { n: 'Oregano', r: 'vorrat', v: spice, u: { tl: 1 } },
  sumach:     { n: 'Sumach', r: 'vorrat', v: spice, u: { tl: 2.5 } },
  zimt:       { n: 'Zimt', r: 'vorrat', v: spice, u: { tl: 2.5 } },
  salz:       { n: 'Salz und Pfeffer', r: 'vorrat', v: label(0, 0, 0, 0, 0) },
  wasser:     { n: 'Wasser', r: null, v: label(0, 0, 0, 0, 0) },
};

const REGALE = [
  ['gemuese', 'Obst und Gemüse'], ['fleisch', 'Fleisch und Fisch'], ['kuehl', 'Kühlregal und Eier'],
  ['huelsen', 'Hülsenfrüchte und Dosen'], ['getreide', 'Getreide, Brot, Nüsse'], ['tk', 'Tiefkühl'], ['vorrat', 'Vorrat prüfen'],
];
const EINHEIT = {
  g: ['g', 'g'], ml: ['ml', 'ml'], st: ['', ''], el: ['EL', 'EL'], tl: ['TL', 'TL'], dose: ['Dose', 'Dosen'],
  bund: ['Bund', 'Bund'], beutel: ['Beutel', 'Beutel'], zehe: ['Zehe', 'Zehen'],
};
if (typeof module !== 'undefined') module.exports = { FOODS, REGALE, EINHEIT };
