/* Zeichnet jedes Gericht als Aufsicht auf einen İznik-Teller. Reines SVG, keine Bilddateien. */
const Plate = (() => {
  const TISCH = { cobalt: '#1d3f94', turq: '#12838a', coral: '#c93f28' };
  const GRUND = { red: ['#b5341c', '#cf4a28'], orange: ['#cc6a1c', '#e2872f'], brown: ['#6d4326', '#875634'], cream: ['#e3cfa4', '#f0e1bf'], yog: ['#e6e4dc', '#fbfaf5'],
    eggy: ['#e29a2c', '#f3bb4c'], spinach: ['#2f5a2a', '#43743a'], bulgur: ['#c99a52', '#deb673'], bulgurred: ['#bd6428', '#d57f3b'], salad: ['#7fa653', '#9cc06c'], hummus: ['#d3b27c', '#e8cd9d'], green: ['#8fb964', '#abd082'] };
  const e = (x, y, rx, ry, f, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`;
  const p = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
  const l = (d, s, w, o = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
  const kidney = (a, b, s = 1) => p(`M${-5 * s} 0C${-5 * s} ${-5 * s} ${5 * s} ${-5 * s} ${5 * s} 0C${5 * s} ${4 * s} ${2 * s} ${3 * s} 0 ${1.6 * s}C${-2 * s} ${3 * s} ${-5 * s} ${4 * s} ${-5 * s} 0Z`, a) + l(`M${-2.6 * s} ${-1.8 * s}Q0 ${-3.2 * s} ${2.4 * s} ${-2 * s}`, b, 1.1 * s);
  const blatt = (a, b) => p('M0 -6C5 -3 4 3 0 6C-4 3 -5 -3 0 -6Z', a) + l('M0 -4L0 5', b, .7);
  // Form: [Radius für den Abstand, Zeichnung(r => Zufall 0..1)]
  const F = {
    bean: [4.6, () => kidney('#f3e6c8', '#fffaf0')], giant: [6.6, () => kidney('#f4e8cd', '#fffbf2', 1.45)], kidney: [4.6, () => kidney('#7a1f22', '#b2494a')], edam: [4.6, () => e(0, 0, 5, 3.6, '#74ab3c') + e(-1.2, -1, 2.4, 1.2, '#a8d46c')],
    chick: [4.6, () => e(0, 0, 4.7, 4.4, '#dca95a') + e(-1.2, -1.3, 2.2, 1.8, '#f2cd8a') + l('M2.4 1.2L4 2.6', '#b27f35', 1)],
    glentil: [2.6, r => e(0, 0, 3, 2.6, r() > .5 ? '#6e6a2e' : '#8a7a3c') + e(-.8, -.8, 1.2, .8, '#b3a45f')],
    crumb: [3.4, r => p('M-4 0L-2 -3.4L2 -3L4.2 0L2 3.4L-2.4 3Z', r() > .5 ? '#6a3a22' : '#7d482b') + p('M-2 -2.4L1.6 -2L1 0L-2.4 .2Z', '#a0683f')],
    bulgur: [2, r => e(0, 0, 1.9, 1.3, r() > .5 ? '#f3d59a' : '#e8bd73')], sesame: [1.6, () => e(0, 0, 2, 1, '#fbeecb')], oat: [3.4, r => e(0, 0, 4.2, 3, r() > .5 ? '#d8ab68' : '#e6c189') + l('M-2.6 0L2.6 0', '#b98a48', .7)],
    leaf: [0, () => p('M0 6L0 1C-5 3 -7 0 -5 -2C-6 -5 -2 -6 0 -4C2 -6 6 -5 5 -2C7 0 5 3 0 1Z', '#3d8a37') + l('M0 6L0 -2', '#2a6727', .8)],
    mint: [0, () => blatt('#4c9c54', '#2f7039')], spin: [6, () => `<g transform="scale(1.7)">${blatt('#38742f', '#6da35c')}</g>`],
    dill: [0, () => l('M0 7L0 -6M0 4L-4 0M0 4L4 0M0 1L-4 -3M0 1L4 -3M0 -2L-3 -6M0 -2L3 -6', '#4f9a3c', 1.1)],
    lemon: [9, () => p('M-11 0A11 11 0 0 1 11 0Z', '#f2c21c') + p('M-9 -1A9 9 0 0 1 9 -1Z', '#fdee9a') + l('M0 -1L0 -8M0 -1L-6 -6M0 -1L6 -6', '#f2c21c', 1)],
    cuke: [7, () => e(0, 0, 7.6, 7.6, '#3f8440') + e(0, 0, 6.4, 6.4, '#d5ecae') + e(0, 0, 3.6, 3.6, '#bfe08e') + [0, 72, 144, 216, 288].map(a => `<g transform="rotate(${a})">${e(0, -2.5, .6, 1.3, '#f4fbdc')}</g>`).join('')],
    zuc: [7, () => e(0, 0, 7.4, 7, '#4b7d33') + e(0, 0, 6, 5.7, '#e6e3a0') + l('M-4 -2L4 -2M-4.4 1.6L4.4 1.6', '#9a6a2c', 1.1)],
    tom: [7.6, () => e(0, 0, 8.2, 7.8, '#c42a1c') + e(0, 0, 6.8, 6.4, '#e85a41') + [0, 120, 240].map(a => `<g transform="rotate(${a})">${p('M0 -1.4C3 -2 3.4 -5 0 -5.4C-3.4 -5 -3 -2 0 -1.4Z', '#f7b27d')}</g>`).join('')],
    cherry: [5.4, () => e(0, 0, 5.8, 5.6, '#d02f1d') + e(-1.8, -1.9, 1.9, 1.4, '#f58a70')],
    onion: [6, () => l('M-6 2A6.4 6.4 0 1 1 5 4', '#a9447f', 1.8) + l('M-3.6 1.4A3.8 3.8 0 1 1 3 2.4', '#e6b3d0', 1.3)],
    pep: [5.4, () => l('M-4 3A5 5 0 1 1 4 3Z', '#5c9f35', 2.4) + e(0, 0, 1, 1, '#eef5cf')], rpep: [6, () => p('M-7 -2.6Q0 -6 7 -2.6Q8 0 6.4 2.4Q0 -1 -6.4 2.4Q-8 0 -7 -2.6Z', '#c9281e') + l('M-5 -2.8Q0 -5 4.6 -2.8', '#f07b60', 1)],
    carrot: [4.6, () => e(0, 0, 4.4, 4.2, '#ec7c1d') + e(0, 0, 2.2, 2, '#f8a54e')],
    mush: [7, () => p('M-8 0C-8 -8 8 -8 8 0C8 2 3 1.6 2.4 1L2.6 6Q0 7.6 -2.6 6L-2.4 1C-3 1.6 -8 2 -8 0Z', '#a37a50') + p('M-6.4 -.6C-6 -6 6 -6 6.4 -.6C4 .2 2 -.4 1.2 -.4L1.4 5Q0 6 -1.4 5L-1.2 -.4C-2 -.4 -4 .2 -6.4 -.6Z', '#f1e1c5') + l('M-4 -1.6Q0 -3.6 4 -1.6', '#b08a60', .9)],
    aub: [9, () => e(0, 0, 9.4, 8.4, '#43254d') + e(0, 0, 7.6, 6.7, '#d2a865') + l('M-4 -2L3 -3.4M-4.4 1.4L4 .4M-2 4L3 3.2', '#9a6b33', 1.2)],
    chicken: [8, r => p('M-9 -2Q-7 -7 0 -6.4Q8 -7 9 -1Q9.4 5 2 6Q-8 7 -9 -2Z', '#a85a20') + p('M-7 -2.4Q-5 -5.4 0 -5Q6.4 -5.4 7 -1.4Q6 2 0 2Q-6 2 -7 -2.4Z', '#dc9242') + l('M-4 -3.4L-2.4 .8M.4 -4L1.6 .6M4.6 -3.4L5.4 0', '#7b3c14', 1.3)],
    kofte: [10, () => `<rect x="-12" y="-5.6" width="24" height="11.6" rx="5.8" fill="#6c3519"/><rect x="-10.6" y="-5" width="21" height="7" rx="3.5" fill="#96502a"/>` + l('M-6 -4L-4 3M0 -4.4L2 3M6 -4L8 2', '#4f2410', 1.4)],
    sucuk: [8, () => e(0, 0, 8.6, 8.2, '#7c1d12') + e(0, -.4, 7.2, 6.8, '#b0341f') + e(-2, -2, 1, .8, '#eaa88a') + e(2.4, 1, 1.2, .9, '#eaa88a') + e(-1.4, 3, .9, .7, '#eaa88a') + e(2.6, -3, .8, .6, '#eaa88a')],
    tuna: [7, () => p('M-8 1L-4 -5L4 -5.4L8 0L4 5L-5 5Z', '#c98f7d') + l('M-5 0L4 -3M-4 2.6L6 0M-2 4L4 3', '#f0cdbf', 1.4)],
    shrimp: [8.4, () => l('M6 -5.6C-5 -9 -9 3 0 6.4', '#e8754d', 6.6) + l('M5.6 -5.8C-4 -8 -7.4 2.6 0 6', '#f9ae8c', 2.6) + l('M-4.6 -5.6L-1.8 -2.6M-7.6 -.4L-3.4 -.2M-5 4.6L-2 1.8', '#fbe0d0', 1.1) + p('M0 6L5 4L4.4 9.4Z', '#d9572f')],
    salmon: [15, () => p('M-19 -6Q-14 -11 6 -10Q20 -9 19 0Q18 9 0 10Q-20 10 -19 -6Z', '#c85a28') + p('M-17 -6Q-12 -9.4 6 -8.6Q17.4 -8 17 -.6Q14 5 0 6Q-17 6 -17 -6Z', '#f08c55') + l('M-11 -7Q-7 -1 -11 5M-3 -8Q1 -1 -3 6M6 -8Q10 -1 6 5', '#fbd0ae', 1.5)],
    cod: [15, () => p('M-19 -6Q-14 -11 6 -10Q20 -9 19 0Q18 9 0 10Q-20 10 -19 -6Z', '#d9c7a4') + p('M-17 -6Q-12 -9.4 6 -8.6Q17.4 -8 17 -.6Q14 5 0 6Q-17 6 -17 -6Z', '#fdf8ea') + l('M-10 -7Q-6 -1 -10 5M-1 -8Q3 -1 -1 6M8 -7Q12 -1 8 4', '#e2d3b2', 1.4)],
    egg: [16, () => p('M-17 2C-20 -12 -6 -19 6 -15C20 -13 20 6 12 13C2 20 -15 16 -17 2Z', '#dedbd0') + p('M-16 1C-18 -12 -5 -17 6 -14C18 -12 18 5 11 11C2 18 -14 14 -16 1Z', '#fffef9') + e(1, -1, 7.6, 7.4, '#ef9a14') + e(-1, -3, 3.4, 2.4, '#ffd163')],
    feta: [5, () => p('M-5 -3L3 -5L6 2L-2 5Z', '#d9d6cb') + p('M-5 -3L3 -5L4.6 -.6L-3.4 1.6Z', '#fffefa')], cheese: [8, () => p('M-9 0Q-7 -7 0 -5Q8 -7 9 1Q6 7 0 5Q-8 7 -9 0Z', '#f1b843') + p('M-6 -1Q-3 -4.6 1 -3Q6 -4 6 0Q2 2 -6 -1Z', '#fbdc88')],
    black: [4.6, () => kidney('#2a2029', '#6b5a6c')], mango: [5, () => p('M-5.4 -3L2.6 -5.4L6 1.6L-2 5.6Z', '#ee9a12') + p('M-5.4 -3L2.6 -5.4L3.8 -.8L-4 1.8Z', '#ffc44a')],
    avo: [8, () => p('M-9 3C-9 -8 9 -8 9 3C6 -1.6 -6 -1.6 -9 3Z', '#4d7a2a') + p('M-7.8 1.6C-7.4 -6 7.4 -6 7.8 1.6C5 -2 -5 -2 -7.8 1.6Z', '#c9dc7a') + l('M-5 -2.4Q0 -4.6 5 -2.4', '#eef3b4', 1.2)],
    crisp: [2.6, r => e(0, 0, 3.4, 1.8, r() > .5 ? '#d98a34' : '#b9642a') + e(-.8, -.5, 1.5, .6, '#f6c97e')],
    tofu: [8, () => p('M-8 -4L-1 -7.4L8 -4.4L7 4.6L0 7L-8 3.6Z', '#a9651f') + p('M-6.6 -4L-1 -6.4L6.6 -4L5.6 1.4L-.4 3L-6.6 1Z', '#eebd6a') + l('M-3.4 -3.4L-1.6 -.6M2.4 -3.6L3.4 -.8', '#c98232', 1.1)],
    parm: [2.4, () => p('M-4 -1L4 -1.6L3.4 1L-3.6 1.4Z', '#fbeec4')], hellim: [12, () => `<rect x="-13" y="-8" width="26" height="16" rx="3" fill="#c98a35"/><rect x="-12" y="-7.6" width="24" height="12.6" rx="2.4" fill="#f6dc9c"/>` + l('M-8 -6L-8 4M-2.6 -6L-2.6 4M2.8 -6L2.8 4M8 -6L8 4', '#a86420', 1.8)],
    olive: [4.4, () => e(0, 0, 4.8, 4.2, '#2c2233') + e(0, 0, 1.6, 1.4, '#6c5a48') + e(-1.8, -1.8, 1.2, .8, '#7d6f8a')],
    pom: [2.4, () => e(0, 0, 2.7, 2.2, '#b3112f') + e(-.7, -.7, .9, .6, '#f27a8c')], berry: [5, () => e(0, 0, 5.6, 5.4, '#c21d4a') + [[-2, -2], [2, -2], [0, 1], [-3, 1.6], [3, 1.6]].map(q => e(q[0], q[1], 1.5, 1.4, '#e9628a')).join('')],
    apri: [4, () => p('M-4 -3L3 -4L5 2L-2 4Z', '#e98a1c') + p('M-3 -2.4L2.4 -3L3 -.4L-2.4 .4Z', '#f9b659')], redc: [3, r => l(r() > .5 ? 'M-7 2Q-2 -5 7 0' : 'M-6 -2Q1 5 7 -2', r() > .4 ? '#7c2c7a' : '#b362ab', 2.6)], cabbage: [6, r => p('M-9 0Q-5 -7 2 -5Q10 -5 9 1Q4 6 -3 4Q-9 5 -9 0Z', r() > .5 ? '#b9d77c' : '#d5e8a4') + l('M-7 0Q0 -2 7 0M-1 -1L-3 -4M2 -1L4 -4', '#f2f8d8', 1.1) + l('M-8 2Q-3 5 4 4', '#8f6a2c', 1)],
    penne: [6, () => `<rect x="-8" y="-3.4" width="16" height="6.8" rx="2" fill="#c08a45"/><rect x="-7.6" y="-3" width="15" height="4" rx="1.6" fill="#e4b877"/>`],
    butter: [4, r => `<g transform="scale(${(.7 + r() * .7).toFixed(2)})">${p('M-6 0C-7 -5 2 -6 5 -3C8 0 4 5 0 4C-3 5 -6 3 -6 0Z', '#c5371a') + e(-1, -1.4, 2, 1, '#f08a55')}</g>`],
    yog: [17, () => e(0, 0, 18, 17, '#dcd8cc') + e(-.6, -1, 16.6, 15.4, '#fffefa') + l('M-9 1C-8 -9 8 -10 9 0C9 7 -3 8 -3 1C-3 -3 3 -3 3 0', '#e2ded2', 2.2)],
  };
  const GROSS = { // füllt den Teller mittig
    tortilla: () => e(0, 1, 60, 58, '#a8703a') + e(0, 0, 59, 56.6, '#e2b678') + e(0, 0, 53, 50.6, '#8f3a1e') + e(-3, -4, 46, 42, '#a84a28') + Array.from({ length: 16 }, (_, i) => e(+(44 * Math.cos(i * 2.4) * Math.sqrt(i / 16)).toFixed(1), +(42 * Math.sin(i * 2.4) * Math.sqrt(i / 16)).toFixed(1), 5, 3.6, i % 2 ? '#6e2a16' : '#c4633a')).join(''),
    gozleme: () => ['rotate(-24) translate(-3 -4)', 'rotate(20) translate(5 20)'].map(t => `<g transform="${t}">${p('M-46 12A46 42 0 0 1 46 12Z', '#a9713a') + p('M-45 10A45 40 0 0 1 45 10Z', '#eac58a') + l('M-44 12L44 12', '#3f7a37', 4) + l('M-44 12L44 12', '#f7f2e0', 1.4) + [[-22, -4], [-6, -16], [12, -8], [26, 0], [0, 0], [-32, 3], [20, -20]].map(q => e(q[0], q[1], 5.4, 3.6, '#b87a3c')).join('')}</g>`).join(''),
    spag: () => e(0, 0, 57, 55, '#c4924c') + Array.from({ length: 13 }, (_, i) => `<g transform="rotate(${i * 27.7})">${l(`M${-52 + i * 2} ${i % 3 * 4}C-30 ${-34 + i} 24 ${-40 + i * 2} ${50 - i * 2} 6`, i % 2 ? '#e8c083' : '#d6a660', 3)}</g>`).join(''),
    ragu: () => p('M-32 -4C-34 -26 -10 -36 8 -31C30 -30 38 -8 31 10C24 32 -4 36 -18 27C-30 22 -33 10 -32 -4Z', '#8f2a14') + p('M-28 -6C-29 -23 -8 -31 8 -27C26 -26 32 -8 26 6C18 24 -4 28 -16 20C-26 16 -28 8 -28 -6Z', '#b8432268'),
    pekmez: () => l('M-46 -14C-30 -30 -18 6 -2 -12C12 -28 22 8 46 -10M-44 16C-26 2 -14 32 2 16C16 0 28 30 44 14', '#e2c08a', 4) + l('M-45 -10C-29 -26 -17 10 -1 -8C13 -24 23 12 45 -6M-43 20C-25 6 -13 36 3 20C17 4 29 34 43 18', '#4a2414', 2.6),
  };
  const zufall = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
  // Rand: Tulpen in Kobalt und Bolusrot, dazwischen türkise Blätter
  const rand = Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30}) translate(0 -78) scale(.8)">${i % 2
    ? p('M0 7C-7 4 -7 -4 -4.6 -7L-1.8 -2.6L0 -8L1.8 -2.6L4.6 -7C7 -4 7 4 0 7Z', '#1d3f94') + p('M0 4.6C-2.4 2.6 -2 -.6 0 -2.6C2 -.6 2.4 2.6 0 4.6Z', '#d9472f')
    : e(0, 0, 3, 3, '#d9472f') + e(0, 0, 1.2, 1.2, '#fff') + [-1, 1].map(k => p(`M${k * 5} 4C${k * 5} -3 ${k * 9} -6 ${k * 13} -5C${k * 12} 1 ${k * 9} 4 ${k * 5} 4Z`, '#1b9aa0')).join('')}</g>`).join('');

  function draw(r) {
    const [tisch, grund, belag] = r.bild, rnd = zufall(r.id), da = [];
    let top = '';
    for (const teil of belag.split(' ')) {
      const [, name, zahl, von, bis] = teil.match(/^(\w+):(\d+)(?:@(\d+)-(\d+))?$/);
      if (GROSS[name]) { top += GROSS[name](); continue; }
      const [rad, form] = F[name], gross = rad > 9;
      for (let i = 0; i < +zahl; i++) {
        let x = 0, y = 0, best = -1;
        for (let t = 0; t < 40; t++) { // bester von 40 Versuchen: möglichst viel Abstand
          const a = von ? (+von + rnd() * (bis - von)) * Math.PI / 180 : rnd() * 6.283, d = Math.sqrt(rnd()) * (57 - Math.max(rad, 4)) * (gross && +zahl === 1 && name !== 'lemon' ? .55 : 1);
          const px = Math.sin(a) * (von ? Math.max(d, 16) : d), py = -Math.cos(a) * (von ? Math.max(d, 16) : d);
          const nah = da.length ? Math.min(...da.filter(q => rad || q[2] === 0 || q[2] > 12).map(q => Math.hypot(px - q[0], py - q[1]) - q[2] - (rad || 5)), 40) : 40;
          if (nah > best || best === -1) { best = nah; x = px; y = py; }
        }
        da.push([x, y, rad]);
        const rot = gross ? rnd() * 50 - 25 : rnd() * 360;
        top += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)})">${form(rnd)}</g>`;
      }
    }
    const g = GRUND[grund];
    return `<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><rect width="200" height="200" fill="${TISCH[tisch]}"/>`
      + e(104, 108, 88, 87, '#000', 'opacity=".2"') + `<g transform="translate(100 100)">` + e(0, 0, 88, 88, '#e9ecef') + e(-.8, -1, 86.6, 86.4, '#fff')
      + `<circle r="85" fill="none" stroke="#1d3f94" stroke-width="1.6"/>${rand}<circle r="71" fill="none" stroke="#1d3f94" stroke-width="1.6"/>`
      + e(0, 0, 69, 69, '#dfe4e8') + '<g transform="scale(1.1)">' + (g ? e(0, 0, 61, 61, g[0]) + e(-1.6, -2, 57.6, 57, g[1]) : e(0, 0, 61, 61, '#f7f8f8')) + top + '</g></g></svg>';
  }
  const mem = {};
  return { svg: r => mem[r.id] ??= draw(r), TISCH };
})();
