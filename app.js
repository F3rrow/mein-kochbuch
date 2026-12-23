
const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let store={};try{store=JSON.parse(localStorage.k5030||'{}')}catch(e){}
store.cart=store.cart||{};store.done=store.done||{};
const save=()=>{try{localStorage.k5030=JSON.stringify(store)}catch(e){}};
const go=h=>{if(location.hash.slice(1)==h)route();else location.hash=h};
const num=x=>(Math.round(x*100)/100).toLocaleString('de-DE');
const val=t=>t.split(/\s+/).reduce((n,p)=>{const [x,d]=p.split('/');return n+(d?x/d:+x)},0);
const isQty=a=>/^[\d\s.\/]+$/.test(a);
const scale=(a,f)=>{a=String(a??'').trim();if(!a)return a;return /^[\d\s.\/–-]+$/.test(a)?a.split(/[–-]/).map(t=>num(val(t.trim())*f)).join('–'):a+(f==1?'':' (×'+num(f)+')')};
const amount=(i,f)=>[scale(i.a,f),i.u||''].join(' ').trim();
const line=(i,f)=>`<b>${esc(amount(i,f))}</b> ${esc(i.n)}${i.note?', '+esc(i.note):''}`;
let q='',tag='',sort='n',y=0,cur='';
const cats=[...new Set(D.map(r=>r.main)),...new Set(D.flatMap(r=>r.tags))];
function list(favs){const title=favs?'Deine Favoriten':'Was kochst du heute?';
$('#m').innerHTML=`<div class="wrap"><h1>${title}</h1><input class="field" type="search" id="q" aria-label="Suchen" placeholder="Gericht oder Zutat suchen" value="${esc(q)}"><div class="rail">${cats.map(c=>`<button class="${c==tag?'on':''}" data-t="${esc(c)}">${esc(c)}</button>`).join('')}</div><div class="sub"><span id="n"></span><select id="s" aria-label="Sortieren"><option value="n">Name</option><option value="p">Meiste Proteine</option><option value="c">Wenigste Kalorien</option><option value="t">Schnellste</option></select></div><div class="grid" id="g"></div></div>`;
$('#s').value=sort;$('#s').onchange=e=>{sort=e.target.value;grid(favs)};$('#q').oninput=e=>{q=e.target.value;grid(favs)};
$$('[data-t]').forEach(b=>b.onclick=()=>{tag=tag==b.dataset.t?'':b.dataset.t;const x=$('.rail').scrollLeft;list(favs);$('.rail').scrollLeft=x});grid(favs)}
function grid(favs){const w=q.toLowerCase().split(/\s+/);
const L=D.filter(r=>{const h=(r.name+' '+r.en+' '+r.ing.map(i=>i.n).join(' ')).toLowerCase();return w.every(x=>h.includes(x))&&(!favs||store['f'+r.id])&&(!tag||r.main==tag||r.tags.includes(tag))});
L.sort((a,b)=>sort=='p'?b.p-a.p:sort=='c'?a.kcal-b.kcal:sort=='t'?a.prep+a.cook-b.prep-b.cook:a.name.localeCompare(b.name,'de'));
$('#n').textContent=L.length+' Gerichte';
$('#g').innerHTML=L.map(r=>`<button class="card" data-id="${r.id}"><img loading="lazy" decoding="async" src="${r.img}" alt=""><span class="pill">${r.p} g Protein</span><span class="t"><b>${store['f'+r.id]?'♥ ':''}${esc(r.name)}</b><small>${r.prep+r.cook} Min · ${r.kcal} kcal</small></span></button>`).join('')||`<p class="empty">${favs?'Tippe bei einem Rezept auf das Herz, dann erscheint es hier.':'Nichts gefunden. Ändere Suche oder Filter.'}</p>`;
$$('.card').forEach(c=>c.onclick=()=>{y=scrollY;go('r-'+c.dataset.id)})}
const pics=r=>[r.img,...((window.X||{})[r.id]||[])];
let timer;function slides(){clearInterval(timer);const s=$('#sl'),d=$$('#dots i'),n=d.length;if(!s)return;
const at=()=>Math.round(s.scrollLeft/s.clientWidth),mark=()=>d.forEach((x,i)=>x.classList.toggle('on',i==at()));s.onscroll=mark;mark();
const move=i=>s.scrollTo({left:i*s.clientWidth,behavior:'smooth'}),stop=()=>clearInterval(timer);
s.ontouchstart=s.onpointerdown=stop;s.onkeydown=e=>{stop();if(e.key=='ArrowRight')move(at()+1);if(e.key=='ArrowLeft')move(at()-1)};d.forEach((x,i)=>x.onclick=()=>{stop();move(i)});
if(n>1&&!matchMedia('(prefers-reduced-motion:reduce)').matches)timer=setInterval(()=>{if(!s.isConnected)return stop();if($('#cook').style.display!='flex')move((at()+1)%n)},3500)}
function detail(r,por){const f=por/r.por,M=(k,l)=>{const m=r.macros.find(x=>x.endsWith(k));return m?`<div><b>${esc(m.split(' ')[0])}</b>${l}</div>`:''};
$('#m').innerHTML=`<div class="hero"><div class="slides" id="sl" tabindex="0" aria-label="Bilder">${pics(r).map((u,i)=>`<img src="${u}" alt="${esc(r.name)}, Bild ${i+1}">`).join('')}</div><div class="dots" id="dots">${pics(r).map(()=>'<i></i>').join('')}</div><button class="round back" id="back" aria-label="Zurück">←</button><button class="round fav" id="fav" aria-label="Favorit" aria-pressed="${!!store['f'+r.id]}">${store['f'+r.id]?'♥':'♡'}</button></div>
<div class="sheet"><div class="wrap"><h2>${esc(r.name)}</h2><p class="en">${esc(r.en)} · Vorbereiten ${r.prep} Min · Kochen ${r.cook} Min</p>
<div class="macros">${M('kcal','kcal')}${M('Protein','Protein (g)')}${M('Kohlenhydrate','Kohlenh. (g)')}${M('Fett','Fett (g)')}</div>${r.intro?`<p>${esc(r.intro)}</p>`:''}${r.v?'<div id="vid"><button class="cta alt" id="play">▶ Video ansehen</button></div>':''}
<h3>Zutaten</h3><div class="step"><button id="less" aria-label="Weniger Portionen">−</button><b>${por} Portionen</b><button id="more" aria-label="Mehr Portionen">+</button></div>${r.ing.map((i,k)=>!i.n?'':!i.a&&!i.u&&i.n.startsWith('Für ')?`<p class="d" style="margin:14px 0 0"><b>${esc(i.n)}</b></p>`:`<label class="row"><input type="checkbox" id="z${k}"><span>${line(i,f)}</span></label>`).join('')}
<button class="cta alt" id="add">${store.cart[r.id]?'✓ Auf der Einkaufsliste':'Auf die Einkaufsliste'}</button>
<h3>Zubereitung</h3><button class="cta" id="start">Jetzt kochen</button><ol>${r.steps.map(s=>s.sec!==undefined?`<li class="s">${esc(s.sec)}</li>`:`<li><i>${s.no}</i><span>${esc(s.t)}</span></li>`).join('')}</ol>
${r.tip?`<h3>Tipp</h3><p style="white-space:pre-line">${esc(r.tip)}</p>`:''}<h3>Meine Notizen</h3><textarea id="note" rows="4" aria-label="Meine Notizen">${esc(store['n'+r.id]||'')}</textarea></div></div>`;
slides();const re=()=>{const t=scrollY,v=$('#vid video');detail(r,cur);if(v)$('#vid').replaceChildren(v);scrollTo(0,t)};
if($('#play'))$('#play').onclick=()=>{const box=$('#vid'),hint=t=>{let p=box.querySelector('p');if(!p){p=document.createElement('p');p.className='d';p.setAttribute('role','status');box.append(p)}p.textContent=t};
if(!navigator.onLine)return hint('Videos brauchen Internet.');
const v=document.createElement('video');v.controls=true;v.playsInline=true;v.src='https://stream.mux.com/'+r.v+'.m3u8';v.poster=r.img;v.style.cssText='display:block;width:100%;max-height:75vh;border-radius:18px;background:#000;margin:8px 0';
v.onerror=()=>hint('Das Video lässt sich gerade nicht abspielen. Prüfe dein Internet.');box.replaceChildren(v);v.play().catch(()=>{})};cur=por;
$('#back').onclick=()=>go('');$('#fav').onclick=()=>{store['f'+r.id]=!store['f'+r.id];save();re()};
$('#less').onclick=()=>{cur=Math.max(1,por-1);if(store.cart[r.id]){store.cart[r.id]=cur;save()}re()};$('#more').onclick=()=>{cur=por+1;if(store.cart[r.id]){store.cart[r.id]=cur;save()}re()};
$('#add').onclick=()=>{if(store.cart[r.id])delete store.cart[r.id];else store.cart[r.id]=por;save();re()};
$('#note').oninput=e=>{store['n'+r.id]=e.target.value;save()};$('#start').onclick=()=>{$('#vid video')?.pause();cook(r,f,0)}}
function cook(r,f,k){const S=r.steps.filter(s=>s.sec===undefined),s=S[k],c=$('#cook');c.style.display='flex';
c.innerHTML=`<div class="sub"><span>Schritt ${k+1} von ${S.length}${s.part?' · '+esc(s.part):''}</span><button id="x">Schließen ✕</button></div><div class="bar">${S.map((_,i)=>`<i class="${i<=k?'on':''}"></i>`).join('')}</div><div class="body"><h3 style="margin:0">${esc(r.name)}</h3><p class="big">${esc(s.t)}</p>${s.ids.map(id=>r.ing.find(i=>i.id==id)).filter(Boolean).map(i=>`<div class="row"><span>${line(i,f)}</span></div>`).join('')}</div><div class="nav"><button class="cta alt" id="a" ${k?'':'disabled'}>Zurück</button><button class="cta" id="b">${k<S.length-1?'Weiter':'Fertig'}</button></div>`;
const close=()=>c.style.display='none',next=()=>k<S.length-1?cook(r,f,k+1):close(),prev=()=>k&&cook(r,f,k-1);
$('#x').onclick=close;$('#a').onclick=prev;$('#b').onclick=next;
let x0,y0;c.ontouchstart=e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY};c.ontouchend=e=>{const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy))dx<0?k<S.length-1&&next():prev()};
c.onkeydown=e=>{if(e.key=='ArrowRight')next();if(e.key=='ArrowLeft')prev();if(e.key=='Escape')close()};$('#b').focus()}
function shop(){const items={},R=D.filter(r=>store.cart[r.id]);
R.forEach(r=>r.ing.forEach(i=>{if(!i.n||!i.a&&!i.u&&i.n.startsWith('Für '))return;const k=i.n+'|'+(i.u||''),a=String(i.a??'').trim(),f=store.cart[r.id]/r.por,o=items[k]||(items[k]={n:i.n,u:i.u||'',sum:0,other:[]});if(a&&isQty(a))o.sum+=val(a)*f;else if(a)o.other.push(scale(a,f))}));
const L=Object.entries(items).sort((a,b)=>a[1].n.localeCompare(b[1].n,'de'));
$('#m').innerHTML=`<div class="wrap"><h1>Einkaufsliste</h1>${R.length?`<div class="rail">${R.map(r=>`<button data-r="${r.id}">${esc(r.name)} · ${store.cart[r.id]} P.</button>`).join('')}</div>${L.map(([k,o],n)=>`<label class="row"><input type="checkbox" id="e${n}" data-k="${esc(k)}" ${store.done[k]?'checked':''}><span><b>${esc([[o.sum?num(o.sum):'',...o.other].filter(Boolean).join(' + '),o.u].join(' ').trim())}</b> ${esc(o.n)}</span></label>`).join('')}<button class="cta alt" id="clear">Liste leeren</button>`:'<p class="empty">Noch leer. Öffne ein Rezept und tippe auf „Auf die Einkaufsliste“.</p>'}</div>`;
$$('[data-r]').forEach(b=>b.onclick=()=>go('r-'+b.dataset.r));$$('[data-k]').forEach(c=>c.onchange=()=>{store.done[c.dataset.k]=c.checked;save()});
if(R.length)$('#clear').onclick=e=>{if(e.target.dataset.sure){store.cart={};store.done={};save();shop()}else{e.target.dataset.sure=1;e.target.textContent='Wirklich leeren? Nochmal tippen'}}}
function route(){$('#cook').style.display='none';const h=location.hash.slice(1),r=D.find(r=>'r-'+r.id==h);
$$('nav button').forEach(b=>b.classList.toggle('on',!r&&b.dataset.go==h));
if(r){detail(r,store.cart[r.id]||r.por);scrollTo(0,0)}else if(h=='liste'){shop();scrollTo(0,0)}else{list(h=='favoriten');scrollTo(0,y)}}
$$('nav button').forEach(b=>b.onclick=()=>{y=0;go(b.dataset.go)});
addEventListener('hashchange',route);route();
addEventListener('extras',()=>{if(location.hash.startsWith('#r-')&&$('#cook').style.display!='flex'){const t=scrollY;route();scrollTo(0,t)}});
