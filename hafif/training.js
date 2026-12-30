/* Reiter Training: drei Fragen, Plan, geführtes Training, Verlauf. Der Planer selbst steht in plan.js.
   Gespeichert wird in st.tr, ohne verschachtelte Listen (der Datenspeicher des Artifacts nimmt keine an). */
const Training = ({ zustand, save, esc, toast, neu, wachHalten, wachEnde, schritte }) => {
  const $ = s => document.querySelector(s), m = $('#m');
  const UE = Object.fromEntries(UEBUNGEN.map(u => [u.id, u])), PARTIEN = Object.keys(TEILE).slice(1), TAG = 864e5;
  const DAUERN = [15, 20, 30, 45, 60];
  const tr = () => { const s = zustand(); s.tr = { wahl: {}, log: [], gew: {}, ...s.tr }; return s.tr; };
  const und = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' und ' + L.at(-1);
  const uhr = s => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
  let frage = 0, w = null;

  /* ---------- Zeichnungen ---------- */
  const figur = an => {
    const z = (t, d, b, extra = '') => `<path class="${an.includes('ganz') || an.includes(t) ? 'an' : ''}" d="${d}" stroke-width="${b}" ${extra}/>`;
    const seite = (x, hinten) => `<g transform="translate(${x} 0)"><circle cx="60" cy="20" r="13"/><path d="M60 33v10" stroke-width="13"/>
      ${z('arme', 'M27 74L20 104M93 74L100 104', 13)}${z('arme', 'M18 113L14 140M102 113L106 140', 10)}
      ${z('beine', 'M47 140L44 178M73 140L76 178', 20)}${z('beine', 'M43 196L42 230M77 196L78 230', 14)}
      ${hinten ? z('ruecken', 'M46 56L74 56L68 104L52 104Z', 10, 'fill="currentColor"') + z('beine', 'M50 124H70', 18) : z('brust', 'M48 62H54M66 62H72', 19) + z('rumpf', 'M54 86V116M66 86V116', 13)}
      ${z('schultern', 'M33 54L31 57M87 54L89 57', 17)}</g>`;
    return `<svg class="figur" viewBox="0 0 250 244" aria-hidden="true">${seite(0)}${seite(130, 1)}</svg>`;
  };
  const ICON = {
    kb: '<path d="M16 21c-3-13 0-15 8-15s11 2 8 15"/><path d="M15 21h18c5 5 6 9 6 12 0 5-3 9-6 9H15c-3 0-6-4-6-9 0-3 1-7 6-12Z" fill="currentColor"/>',
    kh: '<path d="M17 24h14"/><path d="M12 15v18M36 15v18" stroke-width="8"/><path d="M5 20v8M43 20v8"/>',
    lh: '<path d="M2 24h44"/><path d="M10 11v26M38 11v26" stroke-width="6"/><path d="M17 17v14M31 17v14"/>',
    bank: '<path d="M5 20h38" stroke-width="7"/><path d="M12 24v16M36 24v16M7 40h10M31 40h10"/>',
    kz: '<path d="M4 8h40M8 8v34M40 8v34"/><circle cx="24" cy="17" r="3.5" fill="currentColor"/><path d="M16 8l2 14 6 3 6-3 2-14M24 25v9M24 34l-4 8M24 34l4 8"/>',
    box: '<path d="M24 3v7M15 14l9-4 9 4"/><rect x="14" y="15" width="20" height="29" rx="6" fill="currentColor"/>',
    rud: '<circle cx="11" cy="22" r="8"/><path d="M11 38l32-5M11 30v10M43 33v8M11 22l18-2"/><path d="M29 30h8" stroke-width="6"/>',
    kg: '<circle cx="24" cy="9" r="5"/><path d="M10 19h28M24 19v13M24 32l-7 12M24 32l7 12"/>',
  };
  const icon = g => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${ICON[g]}</svg>`;

  /* ---------- Plan speichern und lesen ---------- */
  const packen = p => ({ teile: p.teile, geraete: p.geraete, dauer: p.dauer, stufe: p.stufe, stil: p.stil, seed: p.seed, warm: p.warm, hinweise: p.hinweise, rmin: p.rmin, ...(p.ki ? { ki: p.ki, eigene: p.eigene } : {}), bl: p.bloecke.map(b => ({ runden: b.runden, pause: b.pause, ue: b.ue.map(u => u.id + ':' + u.geraet) })) });
  const lesen = x => { try { const p = { ...x, rudern: x.rmin ? ruderPhasen(x.rmin, x.stil) : [], bloecke: x.bl.map(b => ({ ...b, ue: b.ue.map(s => { const [id, geraet] = s.split(':'); const u = UE[id] || x.eigene?.[id]; if (!u) throw 0; return { ...u, geraet }; }) })) }; p.min = planMin(p); return p; } catch { return null; } };
  const plan = () => tr().plan ? lesen(tr().plan) : null;
  const setze = p => { tr().plan = packen(p); save(); };
  const erzeuge = stil => setze(bauePlan({ ...w, stil, seed: Date.now() % 1e9 }, UEBUNGEN, MUSKEL_TEIL));

  const ziel = u => u.sek ? `${u.sek[0]} bis ${u.sek[1]} s` : `${u.w[0]} bis ${u.w[1]}`;
  const zielText = u => ziel(u) + (u.sek ? ' halten' : ' Wiederholungen') + (u.seite ? ' je Seite' : '');
  const schl = u => u.id + '-' + u.geraet, zuletzt = u => tr().gew[schl(u)];
  const kgText = k => String(k).replace('.', ',') + ' kg';
  const rat = u => {
    const z = zuletzt(u), kz = u.geraet === 'kz'; if (!z) return '';
    const oben = (u.sek || u.w)[1], alle = z.w.every(x => x >= oben), was = `Zuletzt ${z.kg ? 'mit ' + kgText(z.kg) + ': ' : ''}${z.w.join(', ')} ${u.sek ? 'Sekunden' : 'Wiederholungen'}`;
    return was + (alle ? z.kg ? '. Alles am oberen Ende: Nimm heute das nächstschwerere Gewicht.' : kz ? '. Alles am oberen Ende: Nimm heute etwas Zusatzgewicht oder die schwerere Variante.' : '. Alles am oberen Ende: Arbeite heute langsamer oder tausche gegen eine schwerere Übung.' : z.kg ? '. Heute gleiches Gewicht und eine Wiederholung mehr.' : '. Versuche heute etwas mehr.');
  };

  /* ---------- Verlauf ---------- */
  const woche = () => { const o = { rud: 0, box: 0 }; for (const e of tr().log) if (Date.now() - e.d < 7 * TAG) { for (const [t, n] of Object.entries(e.s)) o[t] = (o[t] || 0) + n; o.rud += e.r || 0; o.box += e.x || 0; } return o; };
  const verlauf = () => {
    const L = tr().log; if (!L.length) return '';
    const o = woche(), tage = new Set(L.filter(e => Date.now() - e.d < 7 * TAG && Object.keys(e.s).length).map(e => new Date(e.d).toDateString())).size;
    return `<section class="w verlauf"><div><h2>Letzte 7 Tage</h2><p class="leise">Sätze je Partie. Ziel sind etwa 10, mitarbeitende Muskeln zählen halb.</p>
      <dl class="saetze">${PARTIEN.map(t => { const n = o[t] || 0; return `<div><dt>${TEILE[t]}</dt><dd><i style="width:${Math.min(100, n * 10)}%"></i></dd><dd>${String(n).replace('.', ',')}</dd></div>`; }).join('')}</dl>
      <p>${tage} ${tage === 1 ? 'Krafttag' : 'Krafttage'}, ${Math.round(o.rud / 60)} Minuten Rudern${o.box ? `, ${Math.round(o.box / 60)} Minuten Boxsack` : ''}</p></div>
      <div><h2>Letzte Einheiten</h2><ul class="einheiten">${L.slice(-6).reverse().map(e => `<li><span><b>${esc(e.ti || und(e.teile.map(t => TEILE[t])))}</b><small>${new Date(e.d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}: ${e.n} ${e.n === 1 ? 'Satz' : 'Sätze'}${e.r >= 60 ? `, ${Math.round(e.r / 60)} Min Rudern` : ''}${e.x >= 60 ? `, ${Math.round(e.x / 60)} Min Boxsack` : ''}${e.g >= 60 ? `, ${Math.round(e.g / 60)} Min Gehen` : ''}</small></span><button class="weg" data-logweg="${e.d}" aria-label="Einheit löschen">×</button></li>`).join('')}</ul></div></section>`;
  };

  /* ---------- Wunsch an Claude ---------- */
  let sample = null, suche = false, wunsch = '', offen = false, ki = null, meldung = '';
  (async () => { try { sample = await window.claude?.use?.('sample'); if (!sample) return; suche = !!(await sample.limits().catch(() => null))?.webSearch; if (location.hash === '#training' && !$('#koch').open) neu(true); } catch {} })();
  const FEHLER = { not_granted: 'Ohne deine Zustimmung kann die App Claude nicht fragen. Lade die Seite neu, wenn du es doch erlauben willst.', rate_limited: 'Dein Claude-Kontingent ist gerade ausgeschöpft. Versuche es später noch einmal.', session_expired: 'Bitte melde dich neu bei Claude an.', refused: 'Dazu gibt Claude keinen Plan. Formuliere den Wunsch anders.', web_search_unavailable: 'Die Websuche ist gerade nicht verfügbar. Versuche es noch einmal.' };
  const kiBox = p => !sample ? '' : `<section class="ki">${!offen && !ki ? `<button class="ki-auf" id="kiauf"><span><b>${p ? 'Etwas ändern?' : 'Heute etwas Bestimmtes?'}</b><small>${p ? 'Sag Claude, was an diesem Plan anders sein soll' : 'Beschreibe es, Claude baut dir den Plan'}</small></span><span class="aendern">Schreiben</span></button>`
    : `<label for="wunsch"><b>${p ? 'Was soll anders sein?' : 'Was möchtest du heute?'}</b></label><textarea id="wunsch" rows="3" maxlength="1500" ${ki ? 'disabled' : ''} placeholder="${p ? 'Zum Beispiel: ohne Klimmzüge und zehn Minuten kürzer' : 'Zum Beispiel: Meine Beine tun etwas weh. Nur Oberarme und eine kleine Ausdauereinheit.'}">${esc(wunsch)}</textarea>
      <div class="reihe">${ki ? '<button class="k zwei" id="kistopp">Stopp</button>' : '<button class="k" id="kilos">Plan bauen lassen</button><button class="k zwei" id="kizu">Schließen</button>'}</div>`}
      <p role="status" id="kistand">${ki ? `Claude ${suche ? 'sucht im Netz und ' : ''}stellt deinen Plan zusammen. Das dauert meist ein bis zwei Minuten.` : esc(meldung)}</p>${offen && !ki ? `<p class="leise">${suche ? 'Claude sucht dafür im Netz.' : 'Die Websuche ist hier nicht verfügbar, Claude antwortet aus seinem Wissen.'} Es zählt auf dein Claude-Kontingent. Das ersetzt keinen ärztlichen Rat.</p>` : ''}</section>`;
  const kiKnoepfe = p => {
    if ($('#kiauf')) $('#kiauf').onclick = () => { offen = true; meldung = ''; neu(true); $('#wunsch').focus({ preventScroll: true }); };
    if ($('#wunsch')) $('#wunsch').oninput = e => { wunsch = e.target.value; };
    if ($('#kizu')) $('#kizu').onclick = () => { offen = false; meldung = ''; neu(true); };
    if ($('#kistopp')) $('#kistopp').onclick = () => ki?.abort();
    if ($('#kilos')) $('#kilos').onclick = async () => {
      if (!wunsch.trim()) { meldung = 'Schreib kurz, was du heute trainieren möchtest.'; neu(true); return $('#wunsch').focus({ preventScroll: true }); }
      const ctl = ki = new AbortController(), wahl = { ...(p ? { geraete: p.geraete, dauer: p.dauer, stufe: p.stufe } : { geraete: w.geraete, dauer: w.dauer, stufe: w.stufe }) }, text = wunsch.trim(), s = schritte();
      const alt = p && { titel: p.ki?.titel || und(p.teile.map(t => TEILE[t])), bloecke: p.bloecke.map(b => ({ runden: b.runden, uebungen: b.ue.map(u => ({ id: u.id, name: u.n, geraet: u.geraet })) })), ausdauer: { stil: p.stil, minuten: p.rmin } };
      meldung = ''; neu(true);
      try {
        const r = await sample(kiFrage({ wunsch: text, w: wahl, woche: woche(), schritte: s.heute() == null ? 'unbekannt' : `${s.heute()} von ${s.ziel()}`, alt }), { signal: ctl.signal, cache: false, ...(suche ? { webSearch: true } : {}) });
        const d = kiLesen(r.text), stopp = d && kiText(d.stopp, 500), q = d && !stopp && kiPlan(d, { wunsch: text, w: wahl, quellen: r.sources });
        if (stopp) meldung = stopp;
        else if (!q) meldung = 'Aus der Antwort ließ sich kein Plan bauen. Versuche es noch einmal oder beschreibe es genauer.';
        else if (tr().lauf) meldung = 'Du trainierst gerade. Schließe die Einheit ab und frage dann noch einmal.';
        else { setze(q); offen = false; wunsch = ''; toast('Dein Plan ist fertig'); }
      } catch (e) { if (e?.code !== 'cancelled') meldung = FEHLER[e?.code] || 'Das hat nicht geklappt. Versuche es gleich noch einmal.'; if (['sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(e?.code)) sample = null; }
      ki = null; if (location.hash === '#training' && !$('#koch').open) neu(!!meldung || offen);
    };
  };

  /* ---------- Drei Fragen ---------- */
  const FRAGEN = ['Was willst du heute trainieren?', 'Womit willst du trainieren?', 'Wie viel Zeit hast du?'];
  const antwort = i => i === 0 ? und(w.teile.map(t => TEILE[t])) : i === 1 ? und(w.geraete.map(g => GERAETE[g])) : w.dauer + ' Minuten';
  const tippTeil = () => {
    const o = woche(); if (!tr().log.length) return 'Bei zwei bis drei Einheiten pro Woche ist Ganzkörper die einfachste Wahl: Jede Partie kommt oft genug dran.';
    const L = PARTIEN.slice(0, 5).sort((a, b) => (o[a] || 0) - (o[b] || 0)).filter(t => (o[t] || 0) < 10).slice(0, 2);
    return L.length ? `Am wenigsten dran waren in den letzten 7 Tagen: ${und(L.map(t => TEILE[t]))}.` : 'Alle Partien haben ihre 10 Sätze in den letzten 7 Tagen. Ein Ruhetag oder lockeres Rudern reicht.';
  };
  const fragen = () => {
    // v: Nummer der Geräteliste. Ältere Auswahlen bekommen einmal das ganze Home-Gym.
    w ??= { teile: [], dauer: 30, stufe: 1, ...tr().wahl, ...(tr().wahl.v === 2 ? {} : { v: 2, geraete: ['kb', 'kh', 'lh', 'bank', 'kz', 'rud', 'box'] }) };
    const knopf = (art, k, an, inhalt) => `<button data-${art}="${k}" aria-pressed="${an}">${inhalt}</button>`;
    const inhalt = [
      () => `<div class="partie"><div class="wahl">${Object.entries(TEILE).map(([k, n]) => knopf('teil', k, w.teile.includes(k), n)).join('')}</div>${figur(w.teile)}</div>`,
      () => `<div class="wahl geraete">${Object.entries(GERAETE).map(([k, n]) => knopf('geraet', k, w.geraete.includes(k), icon(k) + n.replace('zugstange', 'zug&shy;stange'))).join('')}</div><p class="leise">Mehrere sind möglich. Der Plan nutzt nur, was du hier auswählst${w.teile.some(t => t === 'rumpf' || t === 'ganz') ? ', für den Rumpf auch Übungen ohne Gerät' : ''}.</p>`,
      () => `<div class="wahl zeit">${DAUERN.map(d => knopf('dauer', d, w.dauer === d, `<b>${d}</b> Min`)).join('')}</div><label class="haken"><input type="checkbox" id="stufe" ${w.stufe > 1 ? 'checked' : ''}><span>Auch schwierige Übungen, zum Beispiel ganze Klimmzüge oder Kettlebell Swing</span></label>`,
    ];
    const ok = frage === 0 ? w.teile.length : frage === 1 ? w.geraete.some(g => g !== 'bank') : 1;
    m.innerHTML = `<div class="w seite training"><h1>Training</h1>${schritte().streifen()}${kiBox()}
      ${FRAGEN.slice(0, frage + 1).map((f, i) => i < frage ? `<button class="antwort" data-frage="${i}"><span><small>${f}</small><b>${esc(antwort(i))}</b></span><span class="aendern">Ändern</span></button>`
        : `<section class="frage"><h2 id="fragetext" tabindex="-1">${f}</h2>${inhalt[i]()}<button class="k" id="weiter" ${ok ? '' : 'disabled'}>${i < 2 ? 'Weiter' : 'Plan erstellen'}</button>${i ? '' : `<p class="leise">${tippTeil()}</p>`}</section>`).join('')}</div>${verlauf()}${wissen()}`;
    const merke = sel => { fragen(); $(sel)?.focus({ preventScroll: true }); };
    m.querySelectorAll('[data-teil]').forEach(b => b.onclick = () => { const t = b.dataset.teil, an = w.teile.includes(t); w.teile = t === 'ganz' ? an ? [] : ['ganz'] : an ? w.teile.filter(x => x !== t) : [...w.teile.filter(x => x !== 'ganz'), t]; merke(`[data-teil=${t}]`); });
    m.querySelectorAll('[data-geraet]').forEach(b => b.onclick = () => { const g = b.dataset.geraet; w.geraete = w.geraete.includes(g) ? w.geraete.filter(x => x !== g) : [...w.geraete, g]; merke(`[data-geraet=${g}]`); });
    m.querySelectorAll('[data-dauer]').forEach(b => b.onclick = () => { w.dauer = +b.dataset.dauer; merke(`[data-dauer="${w.dauer}"]`); });
    m.querySelectorAll('[data-frage]').forEach(b => b.onclick = () => { frage = +b.dataset.frage; merke('#fragetext'); });
    if ($('#stufe')) $('#stufe').onchange = e => { w.stufe = e.target.checked ? 2 : 1; };
    $('#weiter').onclick = () => { if (frage < 2) { frage++; merke('#fragetext'); scrollTo(0, 0); return; } tr().wahl = { ...w }; delete tr().lauf; erzeuge(''); frage = 0; neu(); $('#los').focus({ preventScroll: true }); };
    logKnoepfe(); kiKnoepfe();
  };
  const logKnoepfe = () => m.querySelectorAll('[data-logweg]').forEach(b => b.onclick = () => { const alt = tr().log; tr().log = alt.filter(e => e.d !== +b.dataset.logweg); save(); neu(true); toast('Einheit gelöscht', () => { tr().log = alt; save(); neu(true); }); });

  /* ---------- Plan ---------- */
  const aufwaermen = p => p.ki?.warm ? `${p.warm} Minuten: ${esc(p.ki.warm)}` : `${p.warm} Minuten ${p.geraete.includes('rud') ? 'locker rudern' : p.geraete.includes('box') ? 'Schulterkreisen, Hüftkreisen und lockeres Schattenboxen' : 'Hüftkreisen, Armkreisen, Kniebeugen ohne Gewicht und Marschieren'}.${p.bloecke.length ? ' Danach von den ersten beiden Übungen je einen leichten Satz mit etwa halbem Gewicht.' : ''}`;
  const planSeite = p => {
    const lauf = tr().lauf, erledigt = lauf?.saetze.length;
    const ueb = (u, bi, ui) => `<li><div class="ueb"><span>${icon(u.geraet)}</span><div><h3>${esc(u.n)}</h3><p>${zielText(u)}${u.geraet === 'kg' ? '' : ', ' + GERAETE[u.geraet]}</p>${zuletzt(u) ? `<p class="leise">${esc(rat(u))}</p>` : ''}</div>${lauf ? '' : `<button class="tausch" data-b="${bi}" data-u="${ui}" aria-label="${esc(u.n)} tauschen">Tauschen</button>`}</div>
      <details><summary>So geht es</summary><ol class="punkte">${u.wie.map(x => `<li>${esc(x)}</li>`).join('')}</ol><a class="quelle" href="https://www.youtube.com/results?search_query=${encodeURIComponent(u.n + ' ' + (u.geraet === 'kg' ? '' : GERAETE[u.geraet]) + ' Technik')}" target="_blank" rel="noopener">Videos zur Technik suchen</a></details></li>`;
    const rmin = Math.round(p.rudern.reduce((s, x) => s + x[1], 0) / 60), pausen = p.rudern.filter(x => x[2] < 0).length, hart = p.rudern.filter(x => x[2] > 0);
    const box = p.stil === 'box', aus = box ? 'Boxsack' : p.stil === 'gehen' ? 'Gehen' : 'Rudern', hat = g => p.geraete.includes(g), runden = hart.length + ' ' + (hart.length > 1 ? 'Runden' : 'Runde');
    const rudern = !rmin ? '' : `<section class="block"><h2>${aus}, ${rmin} Minuten</h2>${rmin >= 4 && !lauf && !p.ki && hat('rud') ? `<div class="filter stil"><button data-stil="intervall" aria-pressed="${p.stil === 'intervall'}">${hat('box') ? 'Rudern: Intervalle' : 'Intervalle'}</button><button data-stil="ruhig" aria-pressed="${p.stil === 'ruhig'}">${hat('box') ? 'Rudern: ruhig' : 'Ruhig und gleichmäßig'}</button>${hat('box') ? `<button data-stil="box" aria-pressed="${box}">Boxsack</button>` : ''}</div>` : ''}
      <p>${box ? `${runden} zu ${hart[0][1] / 60} ${hart[0][1] > 60 ? 'Minuten' : 'Minute'}, dazwischen ${p.rudern[1]?.[1] || 0} Sekunden Pause. Bandagen und Boxhandschuhe anziehen, Handgelenk beim Treffer gerade halten, Kraft aus Beinen und Hüfte holen. Lieber schnell und sauber als hart.` : p.stil === 'gehen' ? 'Zügig, aber so, dass du dich noch unterhalten kannst. Das zählt auch auf dein Schrittziel ein.' : hart.length ? `${hart.length}-mal ${hart[0][1] < 90 ? hart[0][1] + ' Sekunden' : hart[0][1] / 60 + ' Minuten'} kräftig, dazwischen locker weiterrudern. Kräftig heißt: Du kannst nur noch einzelne Wörter sagen.` : `Gleichmäßig in einem Tempo, bei dem du noch in ganzen Sätzen sprechen kannst.${pausen ? ' Nach jedem Teil kurz absteigen, das entlastet den unteren Rücken.' : ''}`}${box || p.stil === 'gehen' ? '' : ' Reihenfolge beim Zug: Beine, Oberkörper, Arme. Zurück umgekehrt.'}</p></section>`;
    m.innerHTML = `<div class="kopf tr"><div class="w"><div class="text"><h1>${esc(p.ki?.titel || und(p.teile.map(t => TEILE[t])))}</h1><p>Etwa ${p.min} Minuten${p.bloecke.length ? `, ${p.bloecke.reduce((s, b) => s + b.runden * b.ue.length, 0)} Sätze` : ''}${rmin && p.bloecke.length ? `, ${rmin} Minuten ${aus}` : ''}</p>
        <div class="reihe"><button class="k" id="los">${lauf ? 'Weiter trainieren' : 'Training starten'}</button>${lauf ? `<button class="k zwei" id="ab">${erledigt || lauf.rud >= 60 ? 'Abschließen und speichern' : 'Abbrechen'}</button>` : (p.ki ? '' : '<button class="k zwei" id="misch">Neu mischen</button>') + '<button class="k zwei" id="andere">Andere Auswahl</button>'}</div></div>${figur(p.teile)}</div></div>
      <div class="w planung"><div>${schritte().streifen()}${lauf ? '' : kiBox(p)}
        ${p.ki ? `<section class="block ki-text"><h2>Warum dieser Plan?</h2><p>${esc(p.ki.text)}</p>${p.ki.quellen.length ? `<p class="leise">Bei der Suche gefunden: ${p.ki.quellen.map(q => `<a class="quelle" href="${esc(q.u)}" target="_blank" rel="noopener nofollow">${esc(q.t)}</a>`).join(', ')}</p>` : ''}<p class="leise">Von Claude zusammengestellt und nicht ärztlich geprüft. Hör auf, wenn etwas schmerzt.</p></section>` : ''}
        ${p.hinweise.map(h => `<p class="hinweis">${esc(h)}</p>`).join('')}
        <section class="block"><h2>Aufwärmen</h2><p>${aufwaermen(p)}</p></section>
        ${p.bloecke.map((b, i) => `<section class="block"><h2>Block ${i + 1}: ${b.runden} ${b.ue.length > 1 ? 'Runden' : 'Sätze'}</h2><p class="leise">${b.ue.length > 1 ? `Erst die eine, dann direkt die andere Übung, danach ${b.pause} Sekunden Pause.` : `Nach jedem Satz ${b.pause} Sekunden Pause.`}</p><ul class="uebungen">${b.ue.map((u, j) => ueb(u, i, j)).join('')}</ul></section>`).join('')}
        ${rudern}</div>
        <aside><h2>Beim Training</h2><h3>Wie schwer?</h3><p>Wähle das Gewicht so, dass am Ende des Satzes noch eine bis drei saubere Wiederholungen möglich wären.</p>
          <h3>Wann steigern?</h3><p>Schaffst du in allen Sätzen die obere Zahl, nimmst du beim nächsten Mal mehr Gewicht. Die App merkt sich deine Werte und erinnert dich.</p>
          <h3>Wann aufhören?</h3><p>Bei stechendem Schmerz, Druck in der Brust, Schwindel oder ungewohnter Atemnot. Mit Herzproblemen, Bandscheibenvorfall oder anderer Vorerkrankung vorher ärztlich abklären.</p></aside></div>${verlauf()}${wissen()}`;
    $('#los').onclick = () => { ton(0); if (!tr().lauf) { tr().lauf = { i: 0, saetze: [], rud: 0 }; save(); } fuehren(p); };
    if (lauf) $('#ab').onclick = abschluss;
    else {
      if ($('#misch')) $('#misch').onclick = () => { w = { ...tr().wahl }; erzeuge(p.stil); neu(true); $('#misch').focus({ preventScroll: true }); };
      $('#andere').onclick = () => { delete tr().plan; save(); w = null; frage = 0; neu(); };
      m.querySelectorAll('[data-stil]').forEach(b => b.onclick = () => { tr().plan.stil = b.dataset.stil; save(); neu(true); $(`[data-stil=${b.dataset.stil}]`).focus({ preventScroll: true }); });
      m.querySelectorAll('.tausch').forEach(b => b.onclick = () => { const q = plan(), n = tausche(q, +b.dataset.b, +b.dataset.u, UEBUNGEN); if (!n) return toast('Mit diesen Geräten gibt es hier keine Alternative'); tr().plan.bl = packen(q).bl; save(); neu(true); $(`[data-b="${b.dataset.b}"][data-u="${b.dataset.u}"]`).focus({ preventScroll: true }); });
    }
    logKnoepfe(); kiKnoepfe(p);
  };

  /* ---------- Geführtes Training ---------- */
  const ablauf = p => {
    const S = [{ a: 'warm', s: p.warm * 60 }];
    p.bloecke.forEach((b, bi) => { for (let r = 0; r < b.runden; r++) { b.ue.forEach((u, ui) => S.push({ a: 'satz', u, r, von: b.runden, bi, ui })); S.push({ a: 'pause', s: b.pause }); } });
    if (S.at(-1).a === 'pause' && !p.rudern.length) S.pop();
    for (const [n, s, h] of p.rudern) S.push({ a: 'rud', n, s, h });
    return S;
  };
  let ac = null, takt = 0;
  const ton = n => { try { ac ??= new AudioContext(); ac.resume(); for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .25; o.frequency.value = 880; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .2); } } catch {} if (n) try { navigator.vibrate?.(n > 1 ? [150, 80, 150] : 120); } catch {} };
  const naechster = (S, i) => { const x = S[i + 1]; return !x ? '' : x.a === 'satz' ? `${x.u.n}, Satz ${x.r + 1} von ${x.von}` : x.a === 'rud' ? x.n : ''; };
  const fuehren = p => {
    const d = $('#koch'), S = ablauf(p), l = tr().lauf; clearInterval(takt); d.setAttribute('aria-label', 'Geführtes Training');
    if (l.i >= S.length) { d.close(); return abschluss(); }
    const x = S[l.i], ruht = x.a !== 'satz';
    const gehe = n => { l.i = Math.max(0, n); save(); fuehren(p); };
    let mitte, vorText = 'Weiter';
    if (ruht) {
      const text = x.a === 'warm' ? aufwaermen(p) : x.a === 'pause' ? 'Durchatmen, etwas trinken, Gewicht bereitlegen.' : p.stil === 'box' ? x.h < 0 ? 'Arme ausschütteln, ruhig durchatmen.' : 'Handgelenk gerade, Deckung oben, nach jedem Schlag zurück zum Kinn.' : x.h < 0 ? 'Kurz aufstehen, Rücken aufrichten, Hüfte strecken.' : x.h ? 'Druck aus den Beinen, Rücken lang, am Ende die Arme.' : p.stil === 'gehen' ? 'Zügig gehen, Arme mitschwingen lassen.' : 'Lange, ruhige Züge.';
      mitte = `<h2>${x.a === 'warm' ? 'Aufwärmen' : x.a === 'pause' ? 'Pause' : esc(x.n)}</h2><div class="uhr" id="uhr" role="timer">${uhr(x.s)}</div><div class="reihe mittig"><button class="k zwei" id="halt">Anhalten</button>${x.a === 'pause' ? '<button class="k zwei" id="mehr">30 s länger</button>' : ''}</div><p>${text}</p>${naechster(S, l.i) ? `<p class="leise">Danach: ${esc(naechster(S, l.i))}</p>` : ''}`;
      if (x.a === 'pause') vorText = 'Pause beenden';
    } else {
      const u = x.u, z = zuletzt(u), vorher = l.saetze.filter(s => s.k === schl(u)).at(-1), schon = l.saetze.find(s => s.i === l.i);
      const kg = schon?.kg ?? vorher?.kg ?? z?.kg ?? 0, n = schon?.w ?? vorher?.w ?? z?.w[Math.min(x.r, z.w.length - 1)] ?? (u.sek || u.w)[0];
      const stell = (id, wert, name, schritt) => `<div class="stell"><label for="${id}">${name}</label><div><button data-s="${id}" data-d="-${schritt}" aria-label="${name} weniger">−</button><input id="${id}" inputmode="decimal" autocomplete="off" value="${wert}"><button data-s="${id}" data-d="${schritt}" aria-label="${name} mehr">+</button></div></div>`;
      mitte = `<h2>${esc(u.n)}</h2><p><b>Satz ${x.r + 1} von ${x.von}</b>, ${zielText(u)}</p>${z ? `<p class="leise">${esc(rat(u))}</p>` : u.geraet !== 'kg' && u.geraet !== 'kz' && !x.r ? '<p class="leise">Nimm ein Gewicht, bei dem am Ende noch eine bis drei Wiederholungen gingen.</p>' : ''}
        ${u.sek ? `<div class="uhr" id="uhr" role="timer">0:00</div><p class="mitte" id="seite" role="status"></p><div class="reihe mittig"><button class="k zwei" id="stopp">Zeit starten</button></div>` : ''}
        <div class="stellen">${u.geraet === 'kg' ? '' : stell('kg', String(kg || '').replace('.', ','), u.geraet === 'kz' ? 'Zusatzgewicht in kg' : u.geraet === 'kh' && !u.seite ? 'kg je Hantel' : 'kg', 1)}${stell('wdh', n, (u.sek ? 'Sekunden' : 'Wiederholungen') + (u.seite ? ' je Seite' : ''), u.sek ? 5 : 1)}</div>
        <ol class="punkte">${u.wie.map(t => `<li>${esc(t)}</li>`).join('')}</ol>`;
      vorText = 'Satz fertig';
    }
    d.innerHTML = `<div class="kochen tr"><header><span>${x.a === 'satz' ? `Block ${x.bi + 1} von ${p.bloecke.length}` : x.a === 'rud' ? 'Ausdauer' : `Noch ${S.slice(l.i).filter(y => y.a === 'satz').length} Sätze`}</span><button class="k zwei" id="zu">Unterbrechen</button></header>
      <div class="fort">${S.map((y, j) => y.a === 'pause' ? '' : `<i class="${j <= l.i ? 'an' : ''}"></i>`).join('')}</div><div class="gross">${mitte}</div>
      <footer><button class="k zwei" id="rueck" ${l.i ? '' : 'disabled'}>Zurück</button><button class="k" id="vor">${l.i === S.length - 1 && ruht ? 'Fertig' : vorText}</button></footer></div>`;
    const lies = id => Math.max(0, parseFloat(($(id)?.value || '').replace(',', '.')) || 0);
    let laeuft = ruht, ende = Date.now() + (x.s || 0) * 1000, rest = x.s || 0, start = 0, gemeldet = 0;
    const weiter = () => {
      clearInterval(takt);
      if (x.a === 'satz') { const e = { i: l.i, k: schl(x.u), id: x.u.id, kg: lies('#kg'), w: Math.round(lies('#wdh')) }; l.saetze = l.saetze.filter(s => s.i !== l.i); if (e.w) l.saetze.push(e); }
      if (x.a === 'rud' && x.h >= 0) { const alt = l.phasen?.[l.i] || 0; l.phasen = { ...l.phasen, [l.i]: Math.max(alt, Math.round(x.s - Math.max(0, rest))) }; l.rud = Object.values(l.phasen).reduce((a, b) => a + b, 0); }
      gehe(l.i + 1);
    };
    if (ruht) {
      takt = setInterval(() => { if (!laeuft || !$('#uhr')) return; const vor = Math.ceil(rest); rest = (ende - Date.now()) / 1000; const j = Math.ceil(rest); if (j !== vor && j <= 3 && j > 0) ton(1); if (rest <= 0) { ton(2); rest = 0; if (x.a === 'warm') { $('#uhr').textContent = '0:00'; clearInterval(takt); } else weiter(); return; } $('#uhr').textContent = uhr(Math.max(0, j)); }, 200);
      $('#halt').onclick = e => { laeuft = !laeuft; if (laeuft) ende = Date.now() + rest * 1000; else rest = (ende - Date.now()) / 1000; e.target.textContent = laeuft ? 'Anhalten' : 'Fortsetzen'; };
      if ($('#mehr')) $('#mehr').onclick = () => { rest += 30; ende += 30000; $('#uhr').textContent = uhr(Math.ceil(rest)); };
    } else {
      d.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const f = $('#' + b.dataset.s); f.value = String(Math.max(0, lies('#' + b.dataset.s) + +b.dataset.d)).replace('.', ','); });
      if (x.u.sek) $('#stopp').onclick = e => {
        if (laeuft) { laeuft = false; clearInterval(takt); e.target.textContent = 'Zeit neu starten'; if (!x.u.seite) $('#wdh').value = Math.round((Date.now() - start) / 1000); return; }
        laeuft = true; start = Date.now(); gemeldet = 0; e.target.textContent = 'Stopp';
        takt = setInterval(() => { const s = (Date.now() - start) / 1000, zl = lies('#wdh') || x.u.sek[0]; if (!$('#uhr')) return; $('#uhr').textContent = uhr(Math.floor(s)); $('#seite').textContent = x.u.seite ? s < zl ? 'Erste Seite' : s < 2 * zl ? 'Jetzt die andere Seite' : 'Beide Seiten fertig' : ''; const n = Math.floor(s / zl); if (n > gemeldet && n <= (x.u.seite ? 2 : 1)) { gemeldet = n; ton(n === (x.u.seite ? 2 : 1) ? 2 : 1); } }, 250);
      };
    }
    $('#vor').onclick = weiter; $('#rueck').onclick = () => { clearInterval(takt); gehe(S[l.i - 1]?.a === 'pause' ? l.i - 2 : l.i - 1); }; $('#zu').onclick = () => d.close();
    d.onkeydown = null; d.onclose = () => { clearInterval(takt); wachEnde(); neu(true); };
    if (!d.open) d.showModal(); $('#vor').focus({ preventScroll: true }); wachHalten();
  };
  const abschluss = () => {
    const t = tr(), l = t.lauf, p = t.plan, alt = structuredClone(t);
    if (!l) return;
    delete t.lauf;
    if (!l.saetze.length && l.rud < 60) { save(); neu(true); return toast('Training abgebrochen, nichts gespeichert'); }
    const s = {}, je = {};
    for (const x of l.saetze) { for (const [k, v] of Object.entries(satzWert(UE[x.id] || p.eigene[x.id], MUSKEL_TEIL))) s[k] = (s[k] || 0) + v; (je[x.k] ??= []).push(x); }
    for (const [k, L] of Object.entries(je)) t.gew[k] = { kg: Math.max(...L.map(x => x.kg)), w: L.map(x => x.w), d: Date.now() };
    t.log = [...t.log, { d: Date.now(), teile: p.teile, s, n: l.saetze.length, ...(p.ki ? { ti: p.ki.titel } : {}), r: 0, x: 0, g: 0, [{ box: 'x', gehen: 'g' }[p.stil] || 'r']: l.rud }].slice(-200);
    delete t.plan; w = null; frage = 0; save(); neu();
    toast(`Gespeichert: ${l.saetze.length} ${l.saetze.length === 1 ? 'Satz' : 'Sätze'}${l.rud >= 60 ? ` und ${Math.round(l.rud / 60)} Minuten ${{ box: 'Boxsack', gehen: 'Gehen' }[p.stil] || 'Rudern'}` : ''}`, () => { zustand().tr = alt; save(); neu(); });
  };

  /* ---------- Grundlagen ---------- */
  const Q = (u, t) => `<a class="quelle" href="${u}" target="_blank" rel="noopener">${t}</a>`;
  const wissen = () => `<section class="info"><div class="w"><h2>Worauf die Pläne beruhen</h2>
    <div><h3>Regelmäßig schlägt perfekt</h3><p>Die neue Leitlinie der US-Sportmediziner wertet 137 Übersichtsarbeiten aus: Progressives Krafttraining wirkt, das Gerät ist zweitrangig. Für Kraft mindestens zwei Tage pro Woche. ${Q('https://pubmed.ncbi.nlm.nih.gov/41843416/', 'ACSM 2026')}</p></div>
    <div><h3>Etwa 10 Sätze je Partie und Woche</h3><p>Mehr Sätze bringen mehr Muskeln, aber jeder weitere bringt weniger. Wie du sie auf die Woche verteilst, ist für das Muskelwachstum fast egal. ${Q('https://link.springer.com/article/10.1007/s40279-025-02344-w', 'Pelland u. a. 2026')}</p></div>
    <div><h3>Fast bis zur Erschöpfung</h3><p>Muskeln wachsen eher besser, je näher ein Satz ans Limit geht. Für Kraft spielt es kaum eine Rolle, und ganz bis zum Versagen musst du nicht: Einen durchgehenden Vorteil fand die ACSM dafür nicht. ${Q('https://pubmed.ncbi.nlm.nih.gov/38393985/', 'Refalo u. a. 2024')}, ${Q('https://www.fau.edu/newsdesk/articles/muscle-growth-strength-study', 'Robinson u. a. 2024')}</p></div>
    <div><h3>Übungspaare sparen Zeit</h3><p>Zwei Übungen im Wechsel bringen in kürzerer Zeit ähnlich viel, strengen aber mehr an. Mehr als 90 Sekunden Pause bringen für Muskeln kaum etwas. ${Q('https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12011898/', 'Zhang u. a. 2025')}, ${Q('https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11349676/', 'Singer u. a. 2024')}</p></div>
    <div><h3>Abnehmen: Defizit plus Kraft</h3><p>Das Kaloriendefizit nimmt das Fett, Krafttraining schützt dabei die Muskeln. Beim Muskelerhalt lag die Mischung aus Kraft und Ausdauer vorn. ${Q('https://dom-pubs.pericles-prod.literatumonline.com/doi/10.1111/dom.70873', 'Deller u. a. 2026')} Gezielt am Bauch abnehmen klappt höchstwahrscheinlich nicht. ${Q('https://doi.org/10.5114/HM.2022.110373', 'Metaanalyse 2022')}</p></div>
    <div><h3>Rudern: Intervalle oder ruhig</h3><p>Intervalle sind beim Fettabbau höchstens leicht im Vorteil. Nimm, was du gern machst. ${Q('https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10048683/', 'Übersicht 2023')} Kraft und Ausdauer in einer Einheit bremsen das Muskelwachstum nicht. ${Q('https://link.springer.com/article/10.1007/s40279-021-01587-7', 'Schumann u. a. 2022')}</p></div>
    <div><h3>Boxsack: gutes Ausdauertraining</h3><p>In einer kleinen Pilotstudie senkten 12 Wochen Boxtraining am Sack bei Menschen mit Bauchfett den Körperfettanteil und verbesserten die Ausdauer. Größere Studien fehlen. ${Q('https://link.springer.com/article/10.1186/2052-1847-7-3', 'Cheema u. a. 2015')}</p></div>
    <div><h3>Rücken schonen</h3><p>Bei Leistungsruderern hängen Einheiten über 30 Minuten ohne Pause mit mehr Rückenschmerzen zusammen. Der Plan teilt deshalb nach spätestens 20 Minuten. ${Q('https://spiral.imperial.ac.uk/handle/10044/1/88234', 'Konsens 2021')}</p></div>
    <div><h3>Was unsicher ist</h3><p>Speziell zu Kettlebells gibt es nur wenige und schwache Studien. ${Q('https://bmcsportsscimedrehabil.biomedcentral.com/articles/10.1186/s13102-019-0130-z', 'Übersicht 2019')} Die Zeitangaben im Plan sind geschätzt. Stand Dezember 2026, gestützt auf die Kurzfassungen der Studien.</p></div></div></section>`;

  return () => { const p = plan(); p ? planSeite(p) : fragen(); };
};
