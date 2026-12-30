/* Schritte: Tageswert, Ziel und Woche. Webseiten dürfen Apple Health nicht lesen, deshalb übergibt ein
   Kurzbefehl den Wert beim Öffnen in der Adresse: #schritte-6700 (oder mit Datum #schritte-20261230-6700). */
const SCHRITT_LINK = window.claude ? 'https://claude.ai/artifact/AASjVLCzKi2Txj5aTJ93ph' : location.origin + location.pathname;
const tagKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const schritteAusAdresse = h => {
  const x = decodeURIComponent(h).match(/^schritte-(?:(\d{4})(\d\d)(\d\d)-)?(\d[\d.,']*)$/); if (!x) return null;
  const n = +x[4].replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''), tag = x[1] ? `${x[1]}-${x[2]}-${x[3]}` : tagKey();
  return n <= 200000 && tag <= tagKey() ? { tag, n } : null;
};
const Schritte = ({ zustand, setze, save, toast, neu }) => {
  const $ = s => document.querySelector(s), z = n => Math.round(n).toLocaleString('de-DE');
  const sch = () => zustand().sch, heute = () => sch().tage[tagKey()];
  const fehlt = () => { const r = sch().ziel - (heute() || 0); return r <= 0 ? 'Ziel erreicht' : `Noch ${z(r)}, etwa ${Math.max(5, Math.round(r / 500) * 5)} Minuten Gehen`; };
  const stand = () => heute() == null ? 'Heute noch kein Wert' : `Stand ${new Date(sch().um).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
  const balken = () => `<div class="weg-balken" role="img" aria-label="${z(heute() || 0)} von ${z(sch().ziel)} Schritten"><i style="width:${Math.min(100, (heute() || 0) / sch().ziel * 100)}%"></i></div>`;
  const streifen = () => `<a class="schritt" href="#schritte"><span class="oben"><span><b>${heute() == null ? '–' : z(heute())}</b> von ${z(sch().ziel)} Schritten</span><span class="aendern">${heute() == null ? 'Einrichten' : 'Öffnen'}</span></span>${balken()}<small>${heute() == null ? 'Heute noch kein Wert' : fehlt()}</small></a>`;
  const seite = () => {
    const T = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { d, n: sch().tage[tagKey(d)] }; });
    const max = Math.max(sch().ziel * 1.15, ...T.map(t => t.n || 0)), W = T.filter(t => t.n != null);
    $('#m').innerHTML = `<div class="w seite schritte-seite"><a class="zurueck" href="#training">← Training</a><h1>Schritte heute</h1>
      <p class="kcal"><b>${heute() == null ? '–' : z(heute())}</b> von ${z(sch().ziel)}</p>${balken()}<p><b>${heute() == null ? 'Heute noch kein Wert' : fehlt()}</b></p>${heute() == null ? '' : `<p class="leise">${stand()}</p>`}
      <div class="schritt-felder"><div class="stell"><label for="ziel">Tagesziel</label><div><button data-z="-500" aria-label="Ziel senken">−</button><input id="ziel" inputmode="numeric" autocomplete="off" value="${z(sch().ziel)}"><button data-z="500" aria-label="Ziel erhöhen">+</button></div></div>
        <form class="stell" id="hand"><label for="wert">Schritte von Hand eintragen</label><div><input id="wert" inputmode="numeric" autocomplete="off" placeholder="6700"><button class="k">Eintragen</button></div></form></div>
      <section class="block"><h2>Letzte 7 Tage</h2><p class="leise">${W.length ? `Im Schnitt ${z(W.reduce((s, t) => s + t.n, 0) / W.length)} Schritte, Ziel an ${W.filter(t => t.n >= sch().ziel).length} von ${W.length} erfassten Tagen erreicht.` : 'Hier entsteht deine Woche, sobald Werte da sind.'}</p>
        <div class="woche"><div class="ziellinie" style="bottom:${sch().ziel / max * 100}%"><span>Ziel</span></div>${T.map(t => `<div class="saeule"><i style="height:${(t.n || 0) / max * 100}%"></i></div>`).join('')}</div>
        <div class="tage">${T.map(t => `<span><b>${t.d.toLocaleDateString('de-DE', { weekday: 'short' })}</b>${t.n == null ? '–' : z(t.n)}</span>`).join('')}</div></section>
      <section class="block anleitung"><h2>Mit Apple Health verbinden</h2><p>Apple lässt nur iPhone-Apps direkt an Health. Ein Kurzbefehl überbrückt das: Du öffnest die App künftig über sein Symbol, und die aktuelle Schrittzahl kommt mit. Einmal einrichten, etwa fünf Minuten:</p>
        <ol class="punkte"><li>Öffne auf dem iPhone die App <b>Kurzbefehle</b> und tippe auf das Plus.</li>
          <li>Füge <b>Health-Messungen suchen</b> hinzu. Typ: <b>Schritte</b>, Filter: <b>Startdatum ist heute</b>. Trägst du eine Apple Watch, wähle zusätzlich als <b>Quelle</b> die Watch, sonst zählen Uhr und iPhone doppelt.</li>
          <li>Füge <b>Statistik berechnen</b> hinzu und wähle <b>Summe</b>.</li><li>Füge <b>Zahl runden</b> hinzu.</li>
          <li>Füge <b>URLs öffnen</b> hinzu. Setze die Adresse unten ein und hänge direkt dahinter die <b>gerundete Zahl</b> an.<div class="adresse"><code>${SCHRITT_LINK}#schritte-</code><button class="k" id="adr">Kopieren</button></div></li>
          <li>Nenne ihn „Hafif“ und wähle beim Teilen <b>Zum Home-Bildschirm</b>. Beim ersten Start erlaubst du den Zugriff auf Schritte.</li></ol>
        <p class="leise">Die Namen können je nach iOS-Version leicht abweichen. Vergleiche den ersten Wert mit der Health-App. Der Wert aktualisiert sich bei jedem Öffnen über das Symbol, nicht von allein.</p></section>
      <section class="block"><h2>Welches Ziel ist sinnvoll?</h2><p>10.000 ist eine runde Zahl, keine magische. Schon etwa 7.000 Schritte hingen in einer großen Auswertung mit einem um 47 % geringeren Sterberisiko zusammen als 2.000. Mehr hilft beim Abnehmen, weil du mehr Energie verbrauchst. <a class="quelle" href="https://pubmed.ncbi.nlm.nih.gov/40713949/" target="_blank" rel="noopener">Lancet Public Health 2025</a></p></section></div>`;
    const zahl = s => +s.replace(/\D/g, ''), ziel = n => { sch().ziel = Math.min(50000, Math.max(1000, n || 10000)); save(); neu(true); };
    document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { ziel(sch().ziel + +b.dataset.z); $(`[data-z="${b.dataset.z}"]`).focus({ preventScroll: true }); });
    $('#ziel').onchange = e => ziel(zahl(e.target.value));
    $('#hand').onsubmit = e => { e.preventDefault(); const n = zahl($('#wert').value); if (!/\d/.test($('#wert').value) || n > 200000) return toast('Bitte eine Zahl bis 200.000 eingeben'); setze(tagKey(), n); neu(true); toast('Schritte eingetragen'); };
    $('#adr').onclick = async () => { try { await navigator.clipboard.writeText(SCHRITT_LINK + '#schritte-'); toast('Adresse kopiert'); } catch { toast('Kopieren wurde vom Browser blockiert'); } };
  };
  return { streifen, seite, heute, ziel: () => sch().ziel };
};
