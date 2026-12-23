'use strict';
{
/* ---------- Helfer ---------- */
const STEP=[['Start','Start'],['A1','A1'],['A2','A2'],['B1','B1'],['B2','B2'],['C1','C1'],['C2','C2'],['Uni','🏛️ Uni & Büro']];
/* Zusätzlicher Lerninhalt aus content.js; gleiche Wortpaare teilen sich über alle Kapitel einen Lernstand */
CHAPTERS.forEach(c=>{c.l='Start';c.no=c.id;c.r1=`Unit ${c.id[0]}`;c.r2=`Part ${c.id[1]}`});
const byId=new Map();
const hash=s=>{let a=7;for(const c of s)a=(Math.imul(a,31)+c.codePointAt(0))>>>0;return 'e'+a.toString(36)};
for(const m of EXTRA)MORE.push({...m,w:m.w.trim().split('\n').map(l=>{const[en,ipa,de]=l.split('|');return[hash(en+'|'+de),en,de,ipa]})});
for(const m of MORE)CHAPTERS.push({hear:m.hear,pair:m.pair,id:m.id,l:m.l,no:m.e,title:m.t,topic:m.s,r1:m.t,r2:m.s,words:m.w.map(x=>{let w=byId.get(x[0]);if(!w){w={id:x[0],en:x[1],de:x[2],ipa:x[3],xe:x[4],xd:x[5],ok:x[6],ch:m.id};byId.set(x[0],w);WORDS.push(w)}return w})});
GRAMMAR.forEach(g=>{g.l='Start';g.c=g.c.map(x=>{const[f,b]=x.split('=>');return[f,'',b]})});
GRAMMAR.push(...MOREG,...TALKS);
MORETHEMES.forEach(([name,icon,hue,start,items])=>THEMES.push({i:THEMES.length,name,icon,hue,start,items:items.split(';').map(x=>{const[e,w,ipa]=x.split('|');const a=(w.match(/^(an?|the) /)||[])[1];return{e,w,ipa:({a:'ə ',an:'ən ',the:'ðə '}[a]||'')+ipa}})}));
const CH=new Map(CHAPTERS.map(c=>[c.id,c]));
const $=s=>document.querySelector(s), app=$('#app');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[Math.random()*a.length|0], sum=a=>a.reduce((x,y)=>x+y,0);
const dkey=(o=0)=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+o);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const week=()=>dkey(-((new Date().getDay()+6)%7)); // Montag dieser Woche
const P={book:'M12 6v14M12 6C10 4 7 4 3 4v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2',bulb:'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3',target:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 11.5v1',timer:'M12 6a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 14l3-3M10 2h4',ear:'M6 9a6 6 0 1 1 12 0c0 5-5 5-5 9a3 3 0 0 1-6 1M9 9a3 3 0 1 1 6 0c0 2-2 2-3 4',shuf:'M3 6h4l10 12h4M3 18h4l3-4M14 9l3-3h4M18 3l3 3-3 3M18 15l3 3-3 3',lang:'M3 5h10M8 3v2M5 13c4-2 5-5 5-8M5 8c1 3 3 4 6 5M12 21l5-11 5 11M14 17h6',vol:'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',check:'M5 13l4 4L19 7',pen:'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',down:'M4 6l0 12M1 15l3 3 3-3M11 6h4M11 11h7M11 16h10',up:'M4 18V6M1 9l3-3 3 3M11 6h4M11 11h7M11 16h10',r:'M9 5l7 7-7 7',l:'M15 5l-7 7 7 7',arr:'M5 12h14M13 6l6 6-6 6',x:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9 9l6 6M15 9l-6 6',sync:'M20 11a8 8 0 0 0-14-5L4 8M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4'};
const I=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
let tt;const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2200)};
/* Zeitgeber gehören zur Ansicht: beim Wechsel werden alle beendet */
let timers=[];const later=(f,ms)=>{const t=setTimeout(f,ms);timers.push(()=>clearTimeout(t))},every=(f,ms)=>{const t=setInterval(f,ms);timers.push(()=>clearInterval(t));return()=>clearInterval(t)};
const spoken=t=>t.replace(/\([^)]*\)/g,'').replace(/\bsb\b/g,'somebody').replace(/\bsth\b/g,'something').replace(/\s*[–\/]\s*/g,', ').replace(/✗/g,'').trim();
const say=t=>{t=spoken(t);try{if(!window.speechSynthesis)return toast('Dieser Browser kann nicht vorlesen.');speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='en-GB';u.rate=.9;const v=speechSynthesis.getVoices();u.voice=v.find(x=>x.lang.replace('_','-')=='en-GB')||v.find(x=>x.lang.startsWith('en'))||null;speechSynthesis.speak(u)}catch(e){}};

/* ---------- Tiere und Aussehen ---------- */
const ANIMALS={hamster:'🐹',dog:'🐶',cat:'🐱',mouse:'🐭',rabbit:'🐰',fox:'🦊',bear:'🐻','polar bear':'🐻‍❄️',panda:'🐼',koala:'🐨',tiger:'🐯',lion:'🦁',monkey:'🐵',wolf:'🐺',owl:'🦉',horse:'🐴',unicorn:'🦄',dragon:'🐲',frog:'🐸',penguin:'🐧',hen:'🐔',chick:'🐤',octopus:'🐙',jellyfish:'🪼',pufferfish:'🐡',crab:'🦀',ladybird:'🐞',bee:'🐝',snail:'🐌',tortoise:'🐢'};
const BGS=[['Fußballplatz','repeating-linear-gradient(90deg,#2d8a43 0 14%,#37a051 14% 28%)'],['Nachthimmel','radial-gradient(circle at 30% 25%,#fff 0 2%,#0000 4%),radial-gradient(circle at 75% 40%,#fff 0 2%,#0000 4%),#1a2460'],['Sonne','repeating-conic-gradient(#f7b71d 0 15deg,#e8592c 15deg 30deg)'],['Regenbogen','conic-gradient(#f55,#fb3,#7d5,#3bd,#86f,#f5a,#f55)'],['Gold','radial-gradient(#fff3b0,#e0a010)'],['Rosa','radial-gradient(#ffe3f1,#e868a8)'],['Meer','linear-gradient(#8fe0f5,#1468b8)'],['Lila','radial-gradient(#e7dcff,#7b52d0)']];
const NS=['Normal','Western','Neon','Klassik'];
const STK=['🍪','⚽','🍎','🚕','🎩','💂','🫖','🏰','🌈','🎡','🚌','☂️','🍰','🎸','🚀','🦋','🌻','🍓','🎧','🛹'], GOLDSTK=['👑','💎','🏆','🐉','🦄','🌟','🪐','🔮'];
const nm=a=>'the '+a;
const avatar=(l,cls='')=>`<span class="av ${cls}"><span class="c" style="background:${BGS[l.bg|0]?.[1]||BGS[0][1]}">${ANIMALS[l.a]||'🐹'}</span><span class="o">${(Array.isArray(l.st)?l.st:[]).filter(s=>STK.includes(s)||GOLDSTK.includes(s)).slice(0,10).map((s,i,a)=>`<i style="--r:${i*360/a.length}deg"><span>${s}</span></i>`).join('')}</span></span>`;

/* ---------- Spielstand ---------- */
const KEY='english1-v1';
const fresh=()=>({w:{},earned:0,spent:0,days:{},weeks:{},wb:{},pk:{},med:{g:0,s:0,b:0},own:{},stk:{'🍪':1,'⚽':1,'🍎':1,'🚕':1,'🫖':1,'💂':1},look:{t:0,a:'hamster',bg:0,ns:0,st:['🍪','⚽','🍎','🚕','🫖','💂']},c:{muffin:0,donut:0,silver:0,gold:0,silverUsed:0,goldUsed:0,duel:0,bag:0,speed:0},ticket:0,last:'1A'});
const merge=(a,b)=>{ // zwei Geräte zusammenführen, nichts geht verloren
  if(a==null)return b;if(b==null)return a;
  if(typeof a=='number'&&typeof b=='number')return Math.max(a,b);
  if(typeof a!='object'||typeof b!='object'||Array.isArray(a))return a;
  if('t'in a||'t'in b)return(b.t||0)>(a.t||0)?b:a;
  const o={...a};for(const k in b)o[k]=merge(a[k],b[k]);return o};
const parse=s=>{try{return JSON.parse(s)}catch(e){return null}};
let S=fresh();try{S=merge(parse(localStorage.getItem(KEY)),S)}catch(e){}
let db=null,uid=null,cloud=false,saveT,board=[],saving=false,again=false;
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));return true}catch(e){return false}};
const save=()=>{store();if(cloud){clearTimeout(saveT);saveT=setTimeout(push,1500)}};
/* Der Wortstand liegt in 16 Teilen, weil ein Dokument höchstens 256 KB groß sein darf. Geschrieben wird nur, was sich geändert hat. */
const part=id=>{let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;return h%16},sent={};
async function push(){
  if(!cloud)return;if(saving){again=true;return}saving=true;
  const put=async(k,body)=>{const j=JSON.stringify(body);if(sent[k]===j)return;await db.doc('data/users/'+uid+'/'+k).set({json:j});sent[k]=j};
  try{const ps=Array.from({length:16},()=>({}));for(const k in S.w)ps[part(k)][k]=S.w[k];
    for(let i=0;i<16;i++)if(Object.keys(ps[i]).length)await put('w'+i,ps[i]);
    await put('state',{...S,w:{}});
    if(S.earned)await db.doc('board/'+uid).set({a:S.look.a,bg:S.look.bg,ns:S.look.ns,st:S.look.st,g:S.med.g,s:S.med.s,b:S.med.b,earned:S.earned,streak:streak(),known:known()})}catch(e){}
  saving=false;if(again){again=false;push()}}
async function pull(){
  const q=await db.collection('data/users/'+uid).get();if(q.metadata?.fromCache)return false;
  for(const d of q.docs){const j=d.data()?.json,v=parse(j);if(!v)continue;S=merge(S,d.id=='state'?v:{w:v});sent[d.id]=j}
  store();return true}
async function connect(){
  try{const c=window.claude;if(!c?.use)return;const[d,u]=await Promise.all([c.use('db'),c.use('user')]);if(!d||!u)return;
    db=d;uid=await u.id();if(!uid)return;cloud=await pull();if(cloud)save();
    db.collection('board').onSnapshot(s=>{board=s.docs.filter(x=>x.id!=uid).map(x=>x.data());if(view=='board')show()},()=>{});
    if(!run)show()}catch(e){}}

const day=()=>S.days[dkey()]??={c:0};
const chOf=id=>CH.get(id);
let lvl='Start';try{lvl=localStorage.getItem(KEY+'-stufe')||lvl}catch(e){}if(!STEP.some(s=>s[0]==lvl))lvl='Start';
const steps=()=>`<div class="row steps">${STEP.map(s=>chip('step',s[0],lvl==s[0],'',s[1])).join('')}</div>`;
const dailyCh=()=>day().ch??=S.last;
const cookies=()=>S.earned-S.spent;
function earn(n){S.earned+=n;day().c+=n;S.weeks[week()]=(S.weeks[week()]||0)+n;save()}
function task(k){const d=day();if(d[k])return;d[k]=1;earn(10);toast('Tagesaufgabe geschafft: +10 🍪')}
const streak=()=>{let n=0,o=S.days[dkey()]?.chal?0:-1;while(S.days[dkey(o)]?.chal){n++;o--}return n};
const flames=()=>Array.from({length:30},(_,i)=>S.days[dkey(-i)]?.c>0).filter(Boolean).length;
const W=w=>S.w[w.id], phase=w=>W(w)?.p||1, GAP=[0,0,1,3,7,14,30];
const open_=w=>!W(w)?.seen||W(w).x, due=w=>W(w)?.seen&&W(w).d<=dkey();
const known=()=>WORDS.filter(w=>phase(w)>=3).length;
const pct=c=>Math.round(sum(c.words.map(w=>phase(w)-1))/c.words.length/5*100);
function grade(w,ok){if(!w)return;const o=W(w)||{p:1,d:dkey()};let p=o.p;
  if(!ok)p=1;else if(!o.seen||o.d<=dkey())p=Math.min(6,p+1);
  S.w[w.id]={...o,seen:1,p,x:ok?0:1,d:ok&&p==o.p&&o.seen?o.d:dkey(ok?GAP[p]:0),t:Date.now()};if(ok)earn(1);else save()}
const star=w=>{const o=W(w)||{p:1,d:dkey()};S.w[w.id]={...o,s:o.s?0:1,t:Date.now()};save()};

/* ---------- Navigation ---------- */
let view='home',arg='',run=null;
const VIEWS={},PARENT={gram:()=>'home',u:()=>'home',pack:()=>'home',g:()=>'gram',day:()=>'home',board:()=>'home',profile:()=>'home',look:()=>'profile',trophies:()=>'profile',backup:()=>'profile',certs:()=>'profile',bag:()=>'home',jackpot:()=>'home'};
const stop=()=>{timers.forEach(f=>f());timers=[];run=null;try{window.speechSynthesis?.cancel()}catch(e){}};
function go(h){stop();if(location.hash=='#'+h)show();else location.hash=h}
function show(){stop();let h=location.hash.slice(1)||'home';[view,arg='']=h.split('_');if(!VIEWS[view]){view='home';arg=''}
  frame(VIEWS[view](arg)||'')}
function head(t){$('#htitle').textContent=t||'';$('#htitle').className=(t||'').length>14?'long':'';$('#hav').innerHTML=avatar(S.look);$('#hav').style.visibility=['profile','look'].includes(view)?'hidden':'';$('#hav').firstChild.style.setProperty('--s','66px');$('#back').style.visibility=view=='home'&&!run?'hidden':''}
let title='';
function frame(html,top=true){document.body.classList.toggle('valise',view=='bag');app.innerHTML=html;head(title);title='';if(top)scrollTo(0,0)}
addEventListener('hashchange',show);
const about=()=>`<details><summary>Über diese App</summary><p>${WORDS.length.toLocaleString('de-DE')} Karten in ${CHAPTERS.length} Kapiteln von A1 bis C2, ${GRAMMAR.length} Grammatikthemen und das Kofferspiel. Die Kapitel A1 bis Uni stammen aus deinem VokabelTrainer. Richtig gewusste Wörter steigen von Phase 1 bis 6 auf und kommen nach 1, 3, 7, 14 und 30 Tagen wieder. Britisches Englisch, vorgelesen von der Stimme deines Geräts. Lautschrift der neuen Kapitel aus dem freien Wörterbuch ipa-dict (MIT-Lizenz), automatisch zusammengesetzt. Dein Spielstand wird gespeichert; ${cloud?'andere Mitspieler sehen in der Bestenliste nur dein Tier und deine Punkte, nie deinen Namen.':'er liegt nur auf diesem Gerät.'}</p></details>`;
const item=(a,v,e,t,s,cls='',extra='')=>`<button class="item ${cls}" data-a="${a}" data-v="${v}"><span class="e">${e}</span><span class="t"><h3>${t}</h3><p>${s}</p>${extra}</span>${I('r')}</button>`;
const chip=(a,v,on,ic,t)=>`<button class="chip ${on?'on':''}" data-a="${a}" data-v="${v}" aria-pressed="${!!on}">${ic?(P[ic]?I(ic):`<span>${ic}</span>`):''}${t}</button>`;
const lab=t=>`<h2 class="lab">${t}</h2>`;
const flameCard=()=>`<button class="flames" data-a="go" data-v="day"><span class="e">🔥</span><span class="n">${flames()}</span><span><b>${flames()==1?'Flamme brennt':'Flammen brennen'}</b><small>von den letzten 30 Tagen · How many flames are burning?</small></span></button>`;
const TASKS=[['chal','🔥','Tagesherausforderung bestehen','go','home'],['cards','📇','10 Karteikarten wissen','u',''],['test','🎯','Einen Test ab 10 Fragen beenden','u',''],['bag','🧳','Eine Runde „I pack my bag“ spielen','go','bag']];

/* ---------- Startseite ---------- */
function home(g){const d=day(),ch=chOf(dailyCh()),openT=TASKS.filter(t=>!d[t[0]]).length,dueN=WORDS.filter(due).length,jp=d.jp!=null;
  return `<div class="hero"><h1>Vokabeltrainer<span>English 1</span></h1><div class="dash"></div></div>
  <div class="row">${chip('go','home',!g,'book','Vokabeln')}${chip('go','gram',g,'bulb','Grammatik')}</div>${flameCard()}
  ${item('go','day','📅','My day',`Heute ${d.c} von 100 🍪 · ${openT?openT+(openT==1?' Aufgabe':' Aufgaben')+' offen':'alles geschafft'}`,'',`<div class="meter"><i style="width:${Math.min(100,d.c)}%"></i></div>`)}
  ${item('daily','',`<span class="${d.chal?'':'grey'}">🔥</span><b>${streak()}</b>`,'Tagesherausforderung',d.chal?'Heute geschafft – bis morgen!':`${ch.title} · 20× Ankreuzen · 75 % nötig`)}
  ${item('go','board','🏆','Bestenliste','Wo stehe ich, wo führe ich?')}
  ${item('jackpot','','✨','🏺 The Jackpot',jp?`vorbei · du: +${d.jp} 🍪`:'einmal am Tag · 10 Fragen',jp?'off':'')}
  ${item('go','bag','🧳','I pack my bag',`🎤 👆 · ${THEMES.length} topics`)}
  ${g?lab('Grammatik')+steps()+grams():lab('Kapitel')+item('due','','🔁','Alles, was fällig ist',dueN?`${dueN} ${dueN==1?'Wort ist':'Wörter sind'} heute dran — aus allen Kapiteln`:'Heute ist nichts fällig. Lerne neue Wörter!','chap hot')+steps()+CHAPTERS.filter(c=>c.l==lvl).map((c,i,all)=>{
    const seen=c.words.some(w=>W(w)?.seen),n=c.words.filter(w=>W(w)?.x).length,r=c.words.filter(due).length;
    return `<button class="item chap ${r?'hot':''}" data-a="go" data-v="u_${c.id}"><span class="no">${c.no}</span><span class="t"><h3>${c.title}</h3><p>${c.topic} · ${c.words.length} Karten${seen&&n?` · ${n} noch nicht gewusst`:''}</p>${r?`<span class="tag">🔁 ${r} wiederholen</span>`:''}</span><span class="pc">${pct(c)}%</span>${I('r')}</button>`+(lvl=='Start'?(i%2?pack(c.id[0]):''):i==all.length-1?pack(lvl):'')}).join('')}${about()}`}
const packWords=u=>{if(/^\d$/.test(u))return[...chOf(u+'A').words,...chOf(u+'B').words];const l=[...new Set(CHAPTERS.filter(c=>c.l==u).flatMap(c=>c.words))].filter(w=>w.en.length<30&&w.ipa);return Array.from({length:50},(_,i)=>l[Math.floor(i*l.length/50)])};
const PAGES=10,pages=u=>S.pk[u]||{};
const pack=u=>{const n=Object.keys(pages(u)).length;return `<button class="item pack" data-a="go" data-v="pack_${u}"><span class="e">🧁</span><span class="t"><small>End of ${/^\d$/.test(u)?'unit ':'level '}${u}</small><h3>The big packet</h3><p>${n*100/PAGES} % · ${PAGES} pages</p></span>${I('r')}</button>`};
const gno=g=>g.u?g.id:g.l;
const grams=()=>[...new Set(GRAMMAR.filter(g=>g.l==lvl).map(g=>g.g))].map(k=>lab(k)+GRAMMAR.filter(g=>g.l==lvl&&g.g==k).map(g=>`<button class="item chap" data-a="go" data-v="g_${g.id}"><span class="no">${gno(g)}</span><span class="t"><h3>${g.t}</h3>${g.s?`<p class="gt">${g.s}</p>`:''}</span><span class="pc">${g.u?'Unit '+g.u:(g.seq?g.c.length:Math.min(20,g.c.length))+' Karten'}</span></button>`).join('')).join('');
VIEWS.home=()=>home(false);VIEWS.gram=()=>home(true);
VIEWS.day=()=>{title='My day';const d=day();return `<div class="stat"><span class="e">🍪</span><b>${d.c}</b><span>von 100 Cookies heute<div class="meter"><i style="width:${Math.min(100,d.c)}%;background:#a86a00"></i></div></span></div>${lab('Aufgaben · je +10 🍪')}${TASKS.map(t=>item(t[0]=='chal'?'daily':'go',t[3]=='u'?'u_'+S.last:t[4],d[t[0]]?'✅':t[1],t[2],d[t[0]]?'geschafft':'noch offen')).join('')}${lab('Die letzten 30 Tage')}<p style="font-size:24px;letter-spacing:4px;line-height:1.5">${Array.from({length:30},(_,i)=>`<span class="${S.days[dkey(i-29)]?.c>0?'':'grey'}" style="opacity:${S.days[dkey(i-29)]?.c>0?1:.3}">🔥</span>`).join('')}</p>`};

/* ---------- Kapitel ---------- */
const O={mode:'cards',ask:'mean',kind:'mc',dir:0,ord:'book',set:'all'};
const needIpa=()=>O.mode=='ipa'||O.mode=='test'&&O.ask=='ipa';
const filt=c=>c.words.filter(w=>(!needIpa()||w.ipa)&&(O.set=='all'||(O.set=='open'?open_(w):O.set=='rep'?due(w):W(w)?.s)));
/* Hörkapitel stellen beim Öffnen den Hörtest ein; danach gilt wieder die vorherige Wahl (O0) */
let lastU='',O0=null;
VIEWS.u=id=>{const c=chOf(id);if(!c)return home(false);if(lastU!=id){lastU=id;if(c.hear){O0=O0||{...O};Object.assign(O,{mode:'test',ask:'hear',kind:c.hear,ord:'rand'})}else if(O0){Object.assign(O,O0);O0=null}}title=c.title;const ws=filt(c),m=O.mode,s=(k,v,ic,t)=>chip('set',k+':'+v,O[k]==v,ic,t);
  return `<div class="top"><span class="no">${c.no}</span><div><h2>${c.title}</h2><p>${c.topic} · ${c.words.length} Karten</p></div></div>
  ${lab('Modus')}<div class="row">${s('mode','cards','book','Karteikarten')}${s('mode','test','target','Test')}${s('mode','speed','timer','Speed')}${s('mode','ipa','ear','Lautschrift')}${s('mode','match','shuf','Zuordnen')}${s('mode','blitz','bulb','Blitz')}</div>
  ${{speed:'<p class="info">So viele Wörter wie möglich in 60 Sekunden.</p>',ipa:`<p class="info"><b>${ws.length}</b> von ${c.words.length} Karten mit Lautschrift</p>`,match:'<p class="info">Finde die Paare: Englisch und Deutsch.</p>',blitz:'<p class="info">Das Wort blitzt kurz auf. Schreib es aus dem Kopf.</p>'}[m]||''}
  ${m=='test'?lab('Abgefragt wird')+`<div class="row">${s('ask','mean','lang','Bedeutung')}${s('ask','ipa','ear','Lautschrift')}${s('ask','hear','vol','Hören')}</div>`+lab('Testart')+`<div class="row">${s('kind','mc','check','Ankreuzen')}${s('kind','wr','pen','Schreiben')}${s('kind','mix','shuf','Gemischt')}</div>`:''}
  ${m=='cards'||m=='speed'||(m=='test'&&O.ask=='mean')?lab('Abfragerichtung')+`<button class="dir ${O.dir?'r':''}" data-a="dir" aria-label="Richtung wechseln"><span>English</span><i>${I('arr')}</i><span>Deutsch</span></button>`:''}
  ${m!='match'&&m!='speed'?lab('Reihenfolge')+`<div class="row">${s('ord','book','down','Wie im Buch')}${s('ord','rand','shuf','Zufällig')}${s('ord','back','up','Rückwärts')}</div>`:''}
  ${lab('Welche Karten')}<div class="row">${s('set','all','book','Alle')}${s('set','open','target','Noch nicht gewusst')}${s('set','rep','🔁','Wiederholen')}${s('set','star','⭐','Gemerkt')}</div>
  <p class="info"><b>${ws.length}</b> von ${c.words.length} Karten<br>${S.wb[c.id+week()]?'✅ Wochenbonus für dieses Kapitel geholt.':`🍪 <b>50</b> einmal in der Woche: Test über <b>alle ${c.words.length} Vokabeln</b> des Kapitels, 80 % richtig.`}</p>
  <div class="ph" aria-label="Wörter je Phase">${['#f9d5d8','#fbe2c4','#fbf0b8','#dcefc4','#c8ead9','#cbe3f7'].map((k,i)=>`<span style="background:${k}">${i+1}<small>${c.words.filter(w=>phase(w)==i+1).length}</small></span>`).join('')}</div>
  <button class="pill" data-a="reset" data-v="${c.id}">↺ Alle Wörter zurück in Phase 1</button>
  <button class="go" data-a="start" data-v="${c.id}" ${ws.length?'':'disabled'}>${ws.length?"Los geht's":'Keine passenden Karten'} ${I('r')}</button>${about()}`};
const order=ws=>O.ord=='rand'?shuffle(ws):O.ord=='back'?[...ws].reverse():ws;
const card=(w,d)=>{const e={cap:'English',big:w.en,ipa:w.ipa,say:w.en,en:1,ex:w.xe},g={cap:'Deutsch',big:w.de,ex:w.xd};return{w,f:{...(d?g:e),ex:''},b:{...(d?e:g),ex:w.xe?`<i>${esc(w.xe)}</i><br>${esc(w.xd)}`:''}}};
function start(id){const c=chOf(id),ws=filt(c),m=O.mode;if(!ws.length)return;S.last=id;
  if(m=='cards')return deck(c.title,order(ws).map(w=>card(w,O.dir)));
  if(m=='ipa')return deck(c.title,order(ws).map(w=>({w,f:{cap:'Lautschrift',big:'['+w.ipa+']',plain:1},b:{cap:'English',big:w.en,say:w.en,en:1,sub:w.de,ex:w.xe?`<i>${esc(w.xe)}</i><br>${esc(w.xd)}`:''}})));
  if(m=='match')return match(c,shuffle(ws));
  if(m=='blitz')return quiz({title:c.title,items:order(ws).map(w=>({w,q:'flash',a:'en',t:'wr'}))});
  if(m=='speed')return quiz({title:c.title,speed:60,items:Array.from({length:Math.ceil(150/ws.length)},()=>shuffle(ws)).flat().map(w=>({w,q:O.dir?'de':'en',a:O.dir?'en':'de',t:'mc'}))});
  quiz({title:c.title,medal:1,all:ws.length==c.words.length&&ws.length>=10&&c.id,items:order(ws).map((w,i)=>{const t=O.kind=='mix'?(i%2?'wr':'mc'):O.kind;
    return O.ask=='mean'?{w,t,q:O.dir?'de':'en',a:O.dir?'en':'de'}:O.ask=='ipa'?{w,t,q:'ipa',a:'en'}:{w,t,q:'hear',a:t=='wr'?'en':'de'}})})}

/* ---------- Karteikarten ---------- */
const side=(s,b)=>`<span class="face ${b?'b':''}"><span class="cap">${s.cap}</span><span class="m"><span class="big1 ${s.en?'en':''} ${s.big.length>70?'xs':s.big.length>26?'sm':''}" ${s.plain?'style="font-family:Source Sans 3,sans-serif"':''}>${esc(s.big)}</span>${s.ipa?`<span class="ipa">[${s.ipa}]</span>`:''}${s.sub?`<span class="sub">${s.sub}</span>`:''}${s.ex?`<span class="sub">${s.ex}</span>`:''}</span></span>`;
function deck(t,cards){stop();let r=run={i:0,y:0,n:0,done:{},wait:false};
  const draw=()=>{const c=cards[r.i],w=c.w;title=t;frame(`${prog(r.i+1,cards.length)}<div class="deck"><button class="nav" data-a="prev" aria-label="Vorige Karte" ${r.i?'':'disabled'}>${I('l')}</button><div style="position:relative"><button class="card" data-a="flip" aria-label="Karte umdrehen"><span>${side(c.f)}${side(c.b,1)}</span></button>${w?`<button class="starb ${W(w)?.s?'on':''}" style="right:4px" data-a="star" aria-label="Merken">⭐</button>`:''}<button class="ear" id="cear" style="position:absolute;right:12px;bottom:14px;${c.f.say?'':'display:none'}" data-a="say" data-v="${esc(c.f.say||c.b.say||'')}" aria-label="Anhören">${I('ear')}</button></div><button class="nav" data-a="next" aria-label="Nächste Karte" ${r.i<cards.length-1?'':'disabled'}>${I('r')}</button></div>
    <div class="two"><button class="kn" data-a="know" data-v="0">${I('x')}Noch nicht<b>${r.n}</b></button><button class="kn y" data-a="know" data-v="1">${I('check')}Gewusst<b>${r.y}</b></button></div>${about()}`)};
  const end=()=>{if(r.y>=10)task('cards');const y=r.y,n=r.n,miss=cards.filter((c,i)=>r.done[i]===0);result({t,e:y>=n?'🎉':'💪',h:y>=n?'Well done!':'Keep going!',n:`${y} / ${y+n}`,s:'Karten gewusst',miss:miss.map(c=>[c.f.big,c.b.big]),again:()=>deck(t,cards),only:miss.length?()=>deck(t,miss):null})};
  r.flip=()=>{const el=app.querySelector('.card');el.classList.toggle('flip');r.up=el.classList.contains('flip');const s=cards[r.i][r.up?'b':'f'].say;$('#cear').style.display=s?'':'none';if(r.up&&s)say(s)};
  r.move=d=>{if(r.wait)return;r.i=Math.max(0,Math.min(cards.length-1,r.i+d));draw()};
  r.star=el=>{star(cards[r.i].w);el.classList.toggle('on')};
  r.know=v=>{if(r.wait)return;r.wait=true;const old=r.done[r.i];if(old==null){r.done[r.i]=v;v?r.y++:r.n++;cards[r.i].w?grade(cards[r.i].w,!!v):v&&earn(1)}
    app.querySelector('.card').innerHTML=`<span><span class="face" style="background:#fbf5e0"><span class="m later">${v?'See you soon!':'Once more later!'}</span></span></span>`;
    later(()=>{r.wait=false;if(r.i<cards.length-1){r.i++;draw()}else end()},480)};
  draw()}
const prog=(a,b)=>`<div class="prog"><div class="meter"><i style="width:${(a-1)/b*100}%"></i></div><span>${a} / ${b}</span></div>`;

/* ---------- Quiz ---------- */
const norm=s=>s.toLowerCase().replace(/[’`´]/g,"'").replace(/[.!?,…"„“]/g,'').replace(/[-–—]/g,' ').replace(/\s+/g,' ').trim();
const bare=s=>norm(s).replace(/^(to|der|die|das|the|an?|sich) /,'');
const parens=s=>s.replace(/\s*\([^)]*\)/g,'');
/* „learn – learnt/learned“: je Teil jede Schreibweise zulassen; Klammern und sb/sth sind freiwillig */
const forms=sol=>{let out=[''];for(const seg of sol.split('–')){const alt=seg.split('/');out=out.flatMap(o=>alt.map(a=>o+' '+a)).slice(0,64)}out=[sol,...out];return out.flatMap(x=>[x,parens(x),x.replace(/[()]/g,''),parens(x).replace(/\b(sb|sth)\b/g,'')])};
const right=(inp,sol,more=[])=>[...forms(sol),...more].some(x=>bare(x)&&bare(x)==bare(inp));
const bits=s=>parens(s).split('/').map(bare),same=(a,b)=>{const y=bits(b);return bits(a).some(x=>x&&y.includes(x))};
function options(w,a){const seen=new Set([w[a]]),out=[],add=x=>{if(out.length<3&&!seen.has(x[a])&&(a!='ipa'||x.ipa)&&!same(x.en,w.en)&&!same(x.de,w.de)&&!w.ok?.some(o=>same(o,x.en))){seen.add(x[a]);out.push(x[a])}};
  const c=chOf(w.ch);if(c.pair){const i=c.words.indexOf(w);add(c.words[i^1])}
  shuffle(c.words).forEach(add);for(let i=0;out.length<3&&i<400;i++)add(pick(WORDS));return shuffle([w[a],...out])}
function quiz(o){stop();const items=[...o.items],total=items.length,r=run={i:0,ok:0,n:0,miss:[],busy:false};let left=o.speed,cur;
  const clock=()=>o.speed?`<div class="prog"><div class="meter"><i id="tm" style="width:${left/o.speed*100}%"></i></div><span id="ts">${left} s · ${r.ok} richtig</span></div>`:o.redo?prog(r.ok+1,total):prog(r.i+1,total);
  const finish=()=>{const p=r.n?r.ok/r.n:0;stop();o.end?o.end(p,r):testEnd(o,p,r)};
  const draw=()=>{const it=cur=items[r.i],w=it.w;r.busy=false;title=o.title;
    const q={en:`<span class="cap">English</span><div class="big1 en">${w.en}</div>${w.ipa?`<span class="ipa">[${w.ipa}]</span>`:''}<button class="ear" data-a="say" data-v="${esc(w.en)}" aria-label="Anhören">${I('ear')}</button>`,
      de:`<span class="cap">Deutsch</span><div class="big1" style="margin-top:18px">${w.de}</div>`,
      ipa:`<span class="cap">Lautschrift</span><div class="big1" style="margin-top:18px;font-family:'Source Sans 3',sans-serif">[${w.ipa}]</div>`,
      hear:`<span class="cap">Hören</span><button class="ear xl" data-a="say" data-v="${esc(w.en)}" aria-label="Noch einmal anhören">${I('vol')}</button>`,
      flash:`<span class="cap">Blitz</span><div class="big1 en" id="fl" style="margin-top:18px">${w.en}</div>`}[it.q];
    if(it.t=='mc')it.opts=options(w,it.a);
    frame(`${clock()}${o.top?o.top(r):''}<div class="ask">${q}</div>${it.t=='mc'?it.opts.map((x,i)=>`<button class="opt" data-a="ans" data-v="${i}"><b>${i+1}</b>${x}</button>`).join(''):`<form id="wf"><input class="inp" id="wi" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Deine Antwort" placeholder="${it.a=='en'?'auf Englisch …':'auf Deutsch …'}"><button class="go" id="wb">Prüfen</button></form>`}<p class="fb" id="fb" aria-live="polite"></p>${o.speed?'':about()}`,!r.i||!o.speed);
    if(it.q=='hear')say(w.en);
    const wi=$('#wi');if(wi){wi.focus({preventScroll:true});$('#wf').onsubmit=e=>{e.preventDefault();if(r.busy)return r.next?.();if(!wi.value.trim())return;const ok=right(wi.value,w[it.a],it.a=='en'?w.ok:[]);wi.classList.add(ok?'ok':'bad');wi.readOnly=true;done(ok)}}
    if(it.q=='flash')later(()=>{const f=$('#fl');if(f&&cur==it&&!r.busy){f.textContent=w.de;f.classList.remove('en')}},1000)};
  const next=r.next=()=>{r.next=null;r.i++;if(r.i>=items.length)return finish();draw();r.next=null};
  const done=ok=>{const it=cur;r.busy=true;r.n++;if(ok)r.ok++;else{if(!r.miss.includes(it.w))r.miss.push(it.w);if(o.redo)items.push({...it})}
    grade(it.w,ok);it.done?.(ok);o.on?.(ok,r);if(it.q!='hear'&&!o.speed)say(it.w.en);
    if(ok&&!o.speed)$('#fb').innerHTML=it.q=='hear'||it.q=='ipa'?`<b>${it.w.en}</b> · ${it.w.de}`:'✓ Richtig!';
    if(!ok)$('#fb').innerHTML=`Richtig: <b>${it.w[it.a]}</b>${it.a=='en'&&it.w.ipa?` [${it.w.ipa}]`:''}`;
    if(!ok&&it.w.xe&&!o.speed)$('#fb').insertAdjacentHTML('beforeend',`<br><small><i>${esc(it.w.xe)}</i><br>${esc(it.w.xd)}</small>`);
    if(ok||o.speed)later(next,o.speed?(ok?250:900):it.t=='wr'?1200:950);
    else{r.next=next;const b=$('#wb');if(b)b.innerHTML='Weiter '+I('r');else $('#fb').insertAdjacentHTML('afterend',`<button class="go" data-a="nextq">Weiter ${I('r')}</button>`)}};
  r.ans=i=>{if(r.busy||cur.t!='mc'||!cur.opts[i])return;const s=cur.w[cur.a],ok=cur.opts[i]==s;[...app.querySelectorAll('.opt')].forEach((b,j)=>b.classList.add(cur.opts[j]==s?'ok':j==i?'bad':'dim'));done(ok)};
  if(o.speed)every(()=>{left--;if(left<=0)return finish();const t=$('#tm');if(t){t.style.width=left/o.speed*100+'%';$('#ts').textContent=`${left} s · ${r.ok} richtig`}},1000);
  draw()}
function testEnd(o,p,r){let s='',m='';const pc=Math.round(p*100);
  if(o.speed){const rec=r.ok>S.c.speed;S.c.speed=Math.max(S.c.speed,r.ok);save();return result({t:o.title,e:'⏱️',h:rec?'New record!':'Time is up!',n:r.ok,s:`richtig in 60 Sekunden · Rekord: ${S.c.speed}`,miss:r.miss.map(w=>[w.en,w.de]),again:()=>quiz(o)})}
  if(r.n>=10)task('test');
  if(o.medal&&r.n>=10){m=pc>=95?'g':pc>=85?'s':pc>=75?'b':'';if(m){S.med[m]++;s=' · Medaille: '+{g:'🥇 Gold',s:'🥈 Silber',b:'🥉 Bronze'}[m]}}
  if(o.all&&pc>=80&&!S.wb[o.all+week()]){S.wb[o.all+week()]=1;earn(50);s+=' · Wochenbonus +50 🍪'}
  save();result({t:o.title,e:{g:'🥇',s:'🥈',b:'🥉'}[m]||(pc>=60?'🎉':'💪'),h:pc>=60?'Well done!':'Keep going!',n:pc+' %',s:`${r.ok} von ${r.n} richtig${s}`,miss:r.miss.map(w=>[w.en,w.de]),again:()=>quiz(o)})}
function result(x){stop();run={again:x.again,only:x.only};title=x.t;frame(`<div class="res"><div class="e">${x.e}</div><h2>${x.h}</h2><div class="n">${x.n}</div><p>${x.s}</p>${x.miss?.length?`<div class="miss"><p>Das schaust du dir noch mal an:</p>${x.miss.slice(0,12).map(m=>`<p><b>${esc(m[0])}</b> – ${esc(m[1])}</p>`).join('')}</div>`:''}${x.only?'<button class="go" data-a="only">Nur die offenen Karten üben</button>':''}${x.again?`<button class="go ${x.only?'alt':''}" data-a="again">Noch einmal</button>`:''}<button class="go alt" data-a="leave">Fertig</button></div>`)}

/* ---------- Zuordnen ---------- */
function match(c,ws){stop();const r=run={},all=ws;let pos=0,errs=0,set,sel;
  const draw=()=>{set=ws.slice(pos,pos+6);sel=null;let left=set.length;const L=shuffle(set),R=shuffle(set);title=c.title;
    frame(`${prog(pos/6+1,Math.ceil(ws.length/6))}<div class="mt">${L.map((w,i)=>`<button class="opt en" data-a="mt" data-v="e:${w.id}">${w.en}</button><button class="opt" data-a="mt" data-v="d:${R[i].id}">${R[i].de}</button>`).join('')}</div>`);
    r.mt=(v,el)=>{const[k,id]=v.split(':');if(k=='e')say(ws.find(w=>w.id==id).en);if(!sel||sel.k==k){sel?.el.classList.remove('sel');sel={k,id,el};el.classList.add('sel');return}
      const s=sel;sel=null;s.el.classList.remove('sel');if(s.id==id){grade(ws.find(w=>w.id==id),true);[s.el,el].forEach(b=>{b.classList.add('ok');later(()=>b.classList.add('gone'),350)});if(!--left)later(()=>{pos+=6;pos<ws.length?draw():result({t:c.title,e:'🎉',h:'All matched!',n:errs,s:errs==1?'Fehlversuch':'Fehlversuche',again:()=>match(c,shuffle(all))})},700)}
      else{errs++;[s.el,el].forEach(b=>{b.classList.add('bad');later(()=>b.classList.remove('bad'),500)})}}};draw()}

/* ---------- Tagesherausforderung, Jackpot, Wiederholen, Paket ---------- */
function daily(){const c=chOf(dailyCh());save();quiz({title:c.title,items:shuffle(c.words).slice(0,20).map(w=>({w,q:'en',a:'de',t:'mc'})),end(p,r){const ok=p>=.75,first=ok&&!day().chal;if(first){task('chal');S.c.silver++;S.c.donut++;save()}task('test');result({t:'Herausforderung',e:ok?'🔥':'🧯',h:ok?'Your flame is burning!':'Not quite!',n:Math.round(p*100)+' %',s:ok?`${streak()} ${streak()==1?'Tag':'Tage'} in Folge${first?' · +1 🗝️ · +1 🍩':''}`:'75 % brauchst du. Versuch es gleich noch mal!',miss:r.miss.map(w=>[w.en,w.de]),again:daily})}})}
function jackpot(){if(day().jp!=null)return toast('Der Jackpot ist für heute vorbei. Morgen gibt es einen neuen!');day().jp=0;save();const seen=WORDS.filter(w=>W(w)?.seen),pool=seen.length>=10?seen:chOf(S.last).words;let pot=0;
  quiz({title:'The Jackpot',items:shuffle(pool).slice(0,10).map(w=>({w,q:'de',a:'en',t:'mc'})),top:()=>`<p class="who" style="font-size:22px">🏺 ${pot} 🍪</p>`,on(ok,r){pot=ok?pot+r.ok*3:Math.floor(pot/2)},end(p,r){day().jp=pot;earn(pot);result({t:'The Jackpot',e:'🏺',h:'Jackpot!',n:'+'+pot+' 🍪',s:`${r.ok} von 10 richtig. Morgen wartet ein neuer Topf.`,miss:r.miss.map(w=>[w.en,w.de])})}})}
function dueRun(){const ws=shuffle(WORDS.filter(due)).slice(0,30);if(!ws.length)return toast('Heute ist nichts fällig. Such dir ein Kapitel aus!');quiz({title:'Alles, was fällig ist',medal:1,items:ws.map((w,i)=>({w,q:i%2?'de':'en',a:i%2?'en':'de',t:i%3==2?'wr':'mc'}))})}
VIEWS.pack=u=>{if(!/^[1-6]$/.test(u)&&!STEP.some(s=>s[0]==u&&u!='Start'))return home(false);title='The big packet';const p=pages(u);return `<div class="top"><span class="no">🧁</span><div><h2>The big packet</h2><p>${/^\d$/.test(u)?'Unit':'Level'} ${u} · ${PAGES} pages · alles gemischt</p></div></div><p class="info">Jede Seite hat 5 Aufgaben. Ab 4 richtigen ist sie geschafft und bringt 1 🧁. Alle Seiten zusammen bringen 1 🔑.</p><div class="rings">${Array.from({length:PAGES},(_,i)=>`<button data-a="page" data-v="${u}:${i}"><span class="ring" style="--p:${p[i]?100:0}%">${p[i]?'✓':i+1}</span>Page ${i+1}</button>`).join('')}</div>`};
function page(v){const[u,i]=v.split(':'),n=+i,ws=packWords(u).filter((w,k)=>k%PAGES==n);const ty=[['en','de','mc'],['de','en','wr'],['hear','de','mc'],['ipa','en','mc'],['de','en','mc']];
  quiz({title:`${/^\d$/.test(u)?'Unit':'Level'} ${u} · Page ${n+1}`,items:shuffle(ws).map((w,k)=>({w,q:ty[k][0],a:ty[k][1],t:ty[k][2]})),end(p,r){const ok=r.ok>=4,had=pages(u)[n];let s=`${r.ok} von 5 richtig`;if(ok&&!had){(S.pk[u]??={})[n]=1;S.c.muffin++;s+=' · +1 🧁';if(Object.keys(S.pk[u]).length==PAGES){S.c.gold++;s+=' · +1 🔑'}save()}result({t:`${/^\d$/.test(u)?'Unit':'Level'} ${u} · Page ${n+1}`,e:ok?'🧁':'💪',h:ok?'Page done!':'Keep going!',n:Math.round(p*100)+' %',s,miss:r.miss.map(w=>[w.en,w.de]),again:()=>page(v)})}})}

/* ---------- Grammatik ---------- */
VIEWS.g=id=>{const g=GRAMMAR.find(x=>x.id==id);if(!g)return home(true);title=g.u?g.id+' · '+g.t:g.t;return `<div class="top"><span class="no">${gno(g)}</span><div><h2>${g.t}</h2><p>${g.s}</p></div></div><div class="rule">${g.rule}${g.list?`<ul>${g.list.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}${g.text?`<p style="margin:10px 0 0">${g.text}</p>`:''}</div>${g.read?`<button class="pill" data-a="say" data-v="${esc(g.rule)}">🔊 Vorlesen</button>`:''}${g.tx?`<details class="sol"><summary>${g.txt||'Deutsche Übersetzung'}</summary><p>${g.tx}</p></details>`:''}${g.note?`<p class="note"><b>Merke:</b> ${g.note}</p>`:''}${g.err?`<p class="note" style="margin-top:10px"><b>Typischer Fehler:</b> <s>${g.err[0]}</s><br>✓ ${g.err[1]}</p>`:''}${g.ex.length?lab('Beispiele'):''}${g.ex.map(e=>`<div class="exm"><b>${e[0].replace(/\[(.+?)\]/g,'<mark>$1</mark>')}</b><p>${e[1]}</p>${e[2]?`<p>→ ${e[2]}</p>`:''}</div>`).join('')}<button class="go" data-a="gram" data-v="${g.id}">Karteikarten üben (${g.seq?g.c.length:Math.min(20,g.c.length)}${g.c.length>20&&!g.seq?' von '+g.c.length:''}) ${I('r')}</button>${about()}`};
const gram=id=>{const g=GRAMMAR.find(x=>x.id==id),l=g.c.length>20&&!g.seq?shuffle(g.c).slice(0,20):g.c;deck(g.u?g.id+' · '+g.t:g.t,l.map(([f,de,b,bd])=>({f:{cap:'Frage',big:f,sub:de},b:{cap:'Antwort',big:b,say:b,sub:bd||(g.u||g.hint?'':de),en:1}})))};

/* ---------- Bestenliste ---------- */
const bot=(a,bg,g,s,b,earned,streak,known,ns=0)=>({bot:1,a,bg,g,s,b,earned,streak,known,ns,st:shuffle(STK).slice(0,7)});
const BOTS=[bot('jellyfish',1,14,6,4,1480,12,140,1),bot('hen',3,11,5,6,1210,9,121),bot('snail',4,9,6,3,990,4,96),bot('mouse',5,7,4,5,760,7,82,1),bot('polar bear',1,5,5,2,610,3,64,2),bot('cat',4,4,3,3,455,5,48),bot('fox',2,3,2,2,320,2,33),bot('dragon',2,2,1,2,210,1,20,3),bot('bear',5,1,1,1,110,0,9,1),bot('frog',6,0,1,1,45,0,3)];
const num=x=>Math.max(0,Math.floor(Number(x)||0));
const players=()=>[...BOTS,...board.map(p=>({...p,a:ANIMALS[p.a]?p.a:'hamster',real:1})),{...S.look,g:S.med.g,s:S.med.s,b:S.med.b,earned:S.earned,streak:streak(),known:known(),me:1}].map(p=>{for(const k of['g','s','b','earned','streak','known','bg','ns'])p[k]=num(p[k]);p.pts=p.g*4+p.s*2+p.b;return p});
const who=p=>`<span class="nm"><span class="ns${p.ns}">${nm(p.a)}</span><small>${p.me?'du':p.bot?'Computer':'Mitspieler'}</small></span>`;
let tab='s';
VIEWS.board=()=>{title='Bestenliste';const ps=players().sort((a,b)=>b.pts-a.pts||b.earned-a.earned),T=[['s','Spiegel'],['p','Podium'],['k','Kategorien'],['d','Duelle']];let h='';
  if(tab=='s')h=`<div class="lr hd"><span class="nm">Punkte: 🥇 4 · 🥈 2 · 🥉 1</span><span>🥇</span><span>🥈</span><span>🥉</span><span>Pkt</span></div><div class="lb">${ps.map((p,i)=>`<div class="lr ${p.me?'me':''}">${avatar(p)}<span class="nm" style="display:flex;gap:6px"><span>${i+1}.</span>${who(p)}</span><span>${p.g}</span><span>${p.s}</span><span>${p.b}</span><span class="pt">${p.pts}</span></div>`).join('')}</div><p class="info">Medaillen gibt es für Tests ab 10 Fragen: 🥇 ab 95 %, 🥈 ab 85 %, 🥉 ab 75 %.</p>`;
  if(tab=='p')h=`<div class="pod">${[[1,96],[0,140],[2,64]].map(([i,y])=>`<div>${avatar(ps[i])}<div class="ns${ps[i].ns}">${nm(ps[i].a)}</div><small>${ps[i].pts} Punkte</small><div class="st" style="height:${y}px">${i+1}</div></div>`).join('')}</div>`;
  if(tab=='k')h=[['earned','🍪 Cookies'],['streak','🔥 Tage in Folge'],['known','📚 Wörter ab Phase 3']].map(([k,t])=>{const q=[...ps].sort((a,b)=>b[k]-a[k]),me=q.findIndex(p=>p.me);return lab(t)+`<div class="lb">${q.map((p,i)=>i<3||p.me?`<div class="lr k ${p.me?'me':''}">${avatar(p)}<span class="nm" style="display:flex;gap:6px"><span>${i+1}.</span>${who(p)}</span><span class="pt">${p[k]}</span></div>`:'').join('')}</div>`}).join('');
  if(tab=='d')h=`<p class="info">10 Fragen gegen ein Computer-Tier. Je weiter oben, desto stärker. Gewonnene Duelle: <b>${S.c.duel}</b></p><div class="lb">${BOTS.map((p,i)=>`<button class="lr k" style="width:100%" data-a="duel" data-v="${i}">${avatar(p)}${who(p)}<span class="pt">Duell ›</span></button>`).join('')}</div>`;
  return `<div class="seg">${T.map(t=>`<button class="${tab==t[0]?'on':''}" data-a="tab" data-v="${t[0]}">${t[1]}</button>`).join('')}</div>${h}${about()}`};
function duel(i){const b=BOTS[i],acc=.92-i*.05;let me=0,he=0;quiz({title:'Duell',items:shuffle(chOf(S.last).words).slice(0,10).map(w=>({w,q:'en',a:'de',t:'mc'})),top:()=>`<div class="pl"><span class="on" style="--c:#1b3170">${ANIMALS[S.look.a]} ⭐ ${me}</span><span class="on" style="--c:#2b8c4a">${ANIMALS[b.a]} ⭐ ${he}</span></div>`,on(ok){if(ok)me++;if(Math.random()<acc)he++},end(p,r){const w=me>he;if(w){S.c.duel++;earn(15)}result({t:'Duell',e:w?'🏆':me==he?'🤝':ANIMALS[b.a],h:w?'You win!':me==he?'A draw!':'The '+b.a+' wins!',n:me+' : '+he,s:w?'+15 🍪':'Fordere eine Revanche!',miss:r.miss.map(w=>[w.en,w.de]),again:()=>duel(i)})}})}

/* ---------- Kofferspiel ---------- */
const COL=['#1b3170','#2b8c4a','#b5305f','#a86400','#6a3fb5','#0b7c8c'],G={th:1,lv:0,by:'tap',pl:[]};
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const vh=()=>`<div class="vh"><button class="rb" data-a="back" aria-label="Zurück">←</button><h1><span>🧳</span>I pack my bag</h1><button class="rb d" data-a="help" aria-label="Spielregeln">?</button></div>`;
VIEWS.bag=()=>{const z=Object.entries(ANIMALS);return `${vh()}<p class="note" id="rules" hidden style="margin-bottom:16px">Bei jedem Zug kommt eine Karte dazu. Wiederhole die ganze Kette der Reihe nach. <b>Easy:</b> Die Bilder bleiben offen. <b>Hard:</b> Die Karten sind verdeckt. <b>Super hard:</b> verdeckt, ohne Bilder und jedes Mal neu gemischt. Wer sich irrt, scheidet aus. Bis zu 6 Tiere spielen reihum an einem Gerät.</p>
  <div class="tiles">${THEMES.map((t,i)=>`<button class="tile ${G.th==i?'on':''}" style="--h:${t.hue}" data-a="theme" data-v="${i}">${[2,5,8].map((k,j)=>`<u style="left:${[4,76,60][j]}%;top:${[28,18,62][j]}%">${t.items[k].e}</u>`).join('')}<span class="e">${t.icon}</span><b>${t.name}</b><small>${t.items.length}</small></button>`).join('')}</div>
  <div class="lv">${['👁️ Easy','🙈 Hard','🔀 Super hard'].map((x,i)=>`<button class="${G.lv==i?'on':''}" data-a="level" data-v="${i}">${x}</button>`).join('')}</div>
  <div class="lv w2"><button class="${G.by=='tap'?'on':''}" data-a="by" data-v="tap">👆 Antippen</button><button class="${G.by=='mic'?'on':''}" data-a="by" data-v="mic">🎤 Sprechen</button></div>
  <p class="who">👥 ${G.pl.length?G.pl.map(a=>ANIMALS[a]).join(' → '):'1 🙂'}</p><div class="zoo">${z.map(([a,e])=>{const i=G.pl.indexOf(a);return `<button class="${i>=0?'on':''}" style="--c:${COL[i]||''}" data-a="player" data-v="${a}" aria-label="${a}">${e}${i>=0?`<sup>${i+1}</sup>`:''}</button>`}).join('')}</div><button class="navy" data-a="bagstart">Let's go!</button>`};
function bagGame(){stop();const th=THEMES[G.th],items=shuffle(th.items),ps=(G.pl.length?G.pl:[S.look.a]).map((a,i)=>({a,c:COL[i],s:0,out:false}));
  const r=run={};let n=0,cur=0,k=0,phase_='',pool=[],by=G.by,rec=null,note='',turnNo=0;const P_=()=>ps[cur];
  const mk=()=>{const rest=items.slice(n),ch=items.slice(0,n);return shuffle([...ch.slice(k),...shuffle([...ch.slice(0,k),...rest]).slice(0,Math.max(3,(G.lv==2?9:6)-(n-k)))])};
  const list=m=>items.slice(0,m).map((x,i)=>(i?(i==m-1?' <span>and</span> ':', '):'')+`<b>${x.w}</b>`).join('');
  const draw=()=>{const p=P_(),show_=phase_=='turn';
    frame(`${vh()}<div class="pl">${ps.map((q,i)=>`<span class="${i==cur?'on':''} ${q.out?'out':''}" style="--c:${q.c}">${ANIMALS[q.a]} ⭐ ${q.s}</span>`).join('')}</div>
    <p class="sent">${th.start} ${k?list(k)+(k==n?'.':' …'):'…'}</p>
    <div class="chain" style="--c:${p.c}">${items.slice(0,n).map((x,i)=>{const up=i<k,hid=!up&&G.lv&&!(i==n-1&&show_)&&phase_!='bad',nx=i==k&&phase_!='bad';
      return `<button class="vc ${up?'up':''} ${hid?'hid':''} ${nx?'nx':''}" data-a="vc" data-v="${i}" aria-label="Karte ${i+1}"><em>${i+1}</em>${hid?'?':x.e}${up||i==n-1&&!hid||phase_=='bad'?`<b>${x.w}</b>`:''}${up?`<small>[${x.ipa}]</small>`:''}${up&&i==k-1&&phase_=='check'?'<span class="x" data-a="undo">✕</span>':''}</button>`}).join('')}</div>
    ${show_?`<button class="turn" style="--c:${p.c}" data-a="bagready">${ANIMALS[p.a]} your turn!</button>`:phase_=='bravo'?'<p class="bravo">Well done!</p>':phase_=='bad'?`<p class="bravo" style="color:#bd1734">Oops!</p><p class="who">Richtig wäre: ${items[k].w}</p><button class="navy" data-a="bagnext">Weiter</button>`:by=='mic'?`<button class="navy" data-a="mic">${rec?'🎤 Ich höre zu …':'🎤 Sprechen'}</button><p class="who">${note||'Sag die Karten der Reihe nach auf Englisch.'}</p><button class="pill" style="display:block;margin:auto" data-a="totap">Lieber antippen</button>`:G.lv?`<div class="pool">${pool.map(x=>`<button data-a="pool" data-v="${items.indexOf(x)}">${G.lv==1?`<span>${x.e}</span>`:''}${x.w}</button>`).join('')}</div>`:phase_=='play'?`<p class="who" style="margin-top:28px">Sag den Satz laut und tippe die Karten der Reihe nach an.</p>`:''}`,false)};
  const turn=()=>{const t=++turnNo;n=Math.min(items.length,n+1);k=0;phase_='turn';note='';draw();scrollTo(0,0);say(items[n-1].w);later(()=>{if(phase_=='turn'&&t==turnNo)ready()},G.lv?2600:1700)};
  const ready=()=>{if(phase_!='turn')return;phase_='play';pool=mk();draw()};
  const win=()=>{phase_='bravo';P_().s++;earn(1);draw();later(n==items.length&&ps.length==1?over:adv,1300)};
  const hit=()=>{say(items[k].w);k++;if(G.lv==2)pool=mk();if(k==n){phase_='check';draw();const t=turnNo;later(()=>{if(phase_=='check'&&k==n&&t==turnNo)win()},1400)}else draw()};
  const bad=()=>{P_().out=true;phase_='bad';draw()};
  const adv=()=>{if(ps.every(p=>p.out)||(n==items.length&&cur==ps.findLastIndex(p=>!p.out)))return over();do cur=(cur+1)%ps.length;while(P_().out);turn()};
  const over=()=>{rec?.abort();task('bag');S.c.bag=Math.max(S.c.bag,n);save();const best=[...ps].sort((a,b)=>b.s-a.s),m=best[0].s,w=best.filter(p=>p.s==m);result({t:'',e:w.map(p=>ANIMALS[p.a]).join(''),h:ps.length>1?(w.length>1?'A draw!':nm(w[0].a)+' wins!'):m==items.length?'Bag full!':'Good game!',n:'⭐ '+m,s:ps.length>1?ps.map(p=>ANIMALS[p.a]+' '+p.s).join(' · '):`Längste Kette bisher: ${S.c.bag} Karten`,again:bagGame})};
  r.ready=ready;r.next=adv;
  r.vc=i=>{if(phase_=='turn')ready();else if(phase_=='play'&&by=='tap'&&!G.lv){i==k?hit():i>k?bad():say(items[i].w)}else if(i<k)say(items[i].w)};
  r.pool=i=>{if(phase_=='play')i==k?hit():bad()};
  r.undo=()=>{if(phase_=='check'){k--;phase_='play';turnNo+=.5;pool=mk();draw()}};
  r.tap=()=>{rec?.abort();rec=null;by='tap';draw()};
  r.mic=()=>{if(rec){rec.stop();return}if(!SR){note='Spracheingabe geht in diesem Browser nicht. Tippe die Karten an.';by='tap';toast(note);return draw()}
    const my=rec=new SR();my.lang='en-GB';my.interimResults=true;my.continuous=true;let base=k;
    timers.push(()=>my.abort());
    my.onresult=e=>{if(phase_!='play'||rec!=my)return;let txt=norm([...e.results].map(x=>x[0].transcript).join(' ')),m=base,at=0;while(m<n){const key=bare(items[m].w).split(' ').pop(),j=txt.indexOf(key,at);if(j<0)break;at=j+key.length;m++}
      if(m>k){k=m;if(k==n){rec=null;my.abort();phase_='check';draw();later(win,900)}else draw()}};
    my.onerror=e=>{if(rec!=my)return;if(['not-allowed','audio-capture','service-not-allowed'].includes(e.error)){rec=null;by='tap';toast('Das Mikrofon ist hier nicht verfügbar. Tippe die Karten an.');draw()}};
    my.onend=()=>{if(rec!=my)return;rec=null;if(phase_=='play'){note='Da fehlt noch etwas. Tippe auf Sprechen und mach weiter.';draw()}};
    try{my.start()}catch(e){rec=null}draw()};
  turn()}

/* ---------- Profil ---------- */
VIEWS.profile=()=>{title='Profil';return `<div class="prof">${avatar(S.look,'big')}<h2 class="ns${S.look.ns}">${nm(S.look.a)}</h2><span class="saved">${cloud?'☁️ ✓ Gespeichert · auf allen Geräten':'✓ Gespeichert · auf diesem Gerät'}</span></div>
  <div class="tri">${[['w','👗','Wardrobe'],['p','🏫','Playground'],['a','📖','Album']].map(x=>`<button class="chip" data-a="look" data-v="${x[0]}"><span class="e">${x[1]}</span>${x[2]}</button>`).join('')}</div>${flameCard()}
  <div class="stat"><span class="e ${streak()?'':'grey'}">🔥</span><b>${streak()}</b>${streak()==1?'Tag':'Tage'} in Folge</div><div class="stat"><span class="e">🍪</span><b>${cookies()}</b>Cookies</div>
  ${item('go','trophies','🏆','Trophy room',`🥇 ${S.med.g} · 🥈 ${S.med.s} · 🥉 ${S.med.b}`,'sand')}${item('go','certs','📜','My certificates','Deine Urkunden der Woche','sand')}
${other?`<a class="item sand" style="text-decoration:none" href="../"><span class="e">🎨</span><span class="t"><h3>Design wechseln</h3><p>Zurück zur Auswahl</p></span>${I('r')}</a>`:''}${item('go','backup','💾','Spielstand mitnehmen','Kopieren oder auf einem anderen Gerät einfügen','sand')}${lab('Dein Stand')}${steps()}<div class="rings">${CHAPTERS.filter(c=>c.l==lvl).map(c=>`<button data-a="go" data-v="u_${c.id}"><span class="ring" style="--p:${pct(c)}%">${pct(c)}%</span>${c.r1}<small>${c.r2}</small></button>`).join('')}</div>${about()}`};
/* Auf der gemeinsamen Webseite liegt diese App im Ordner gelb/ neben dem bisherigen VokabelTrainer */
const other=/^https?:$/.test(location.protocol)&&/\/gelb\/(index\.html)?$/.test(location.pathname);
if(other&&'serviceWorker' in navigator)navigator.serviceWorker.register('../sw.js').catch(()=>{});
VIEWS.backup=()=>{title='Spielstand';return `<p class="info" style="margin-top:0">Der Text unten ist dein ganzer Spielstand. Kopiere ihn und füge ihn auf dem anderen Gerät oder der anderen Seite unter „Einfügen“ ein. Beide Stände werden zusammengeführt, nichts geht verloren.</p>${lab('Kopieren')}<textarea class="inp bk" id="bk-out" readonly aria-label="Dein Spielstand">${esc(JSON.stringify(S))}</textarea><button class="go" data-a="bkcopy">Kopieren</button>${lab('Einfügen')}<textarea class="inp bk" id="bk-in" aria-label="Spielstand einfügen" placeholder="Hier einfügen …"></textarea><button class="go" data-a="bkload">Übernehmen</button>`};
/* Nur bekannte Felder mit passendem Typ übernehmen, damit ein falscher Text nichts beschädigt */
function restore(t){const v=parse(t),f=fresh();if(!v||typeof v!='object'||Array.isArray(v)||typeof v.earned!='number'||typeof v.w!='object')return false;const o={};
  for(const k in f)if(v[k]!=null&&typeof v[k]==typeof f[k]&&Array.isArray(v[k])==Array.isArray(f[k]))o[k]=v[k];
  o.w=Object.fromEntries(Object.entries(v.w||{}).filter(([k,x])=>/^[\w-]+$/.test(k)&&x&&x.p>=1&&x.p<=6&&/^\d{4}-\d\d-\d\d$/.test(x.d)));
  if(o.look&&(!ANIMALS[o.look.a]||!Array.isArray(o.look.st)))delete o.look;if(o.last&&!chOf(o.last))delete o.last;for(const k in o.days||{})if(o.days[k]?.ch&&!chOf(o.days[k].ch))delete o.days[k].ch;
  S=merge(S,o);save();return true}
VIEWS.trophies=()=>{title='Trophy room';const T=[['🥇','Goldmedaillen',S.med.g],['🥈','Silbermedaillen',S.med.s],['🥉','Bronzemedaillen',S.med.b],['🔥','Tage in Folge',streak()],['📚','Wörter ab Phase 3',known()],['⏱️','Speed-Rekord',S.c.speed],['🧳','Längste Kofferkette',S.c.bag],['⚔️','Gewonnene Duelle',S.c.duel],['🧁','Paketseiten',S.c.muffin]];return T.map(t=>`<div class="stat ${t[2]?'':'sand'}"><span class="e ${t[2]?'':'grey'}">${t[0]}</span><b>${t[2]}</b>${t[1]}</div>`).join('')};
VIEWS.certs=()=>{title='My certificates';const w=Object.entries(S.weeks).filter(x=>x[1]>=200).sort().reverse(),now=S.weeks[week()]||0;return `<p class="info" style="margin-top:0">Ab 200 🍪 in einer Woche bekommst du eine Urkunde. Diese Woche: <b>${now}</b></p>${w.map(([d,n])=>`<div class="cert"><p style="font-size:44px">📜</p><h3>Certificate</h3><p>${nm(S.look.a)} hat in der Woche ab ${d.split('-').reverse().join('.')}</p><p><b>${n} Cookies</b> gesammelt. Well done!</p></div>`).join('')}`};
let lt='w';
const PRICE={a:60,bg:40,ns:50},FREE={a:['hamster','dog','cat','mouse','rabbit','fox'],bg:['0','1'],ns:['0']};
const owned=(k,v)=>FREE[k].includes(String(v))||S.own[k+v];
const shopB=(k,v,h,t)=>`<button class="${String(S.look[k])==String(v)?'on':''}" data-a="wear" data-v="${k}:${v}">${h}${t}<br>${owned(k,v)?'':'🍪 '+PRICE[k]}</button>`;
VIEWS.look=()=>{title='Aussehen';const c=S.c,tk=S.ticket>Date.now();let h='';
  if(lt=='w')h=`<div class="prof">${avatar(S.look,'big')}</div>${lab('Tier')}<div class="shop">${Object.entries(ANIMALS).map(([a,e])=>shopB('a',a,`<span>${e}</span>`,a)).join('')}</div>${lab('Hintergrund')}<div class="shop">${BGS.map((b,i)=>shopB('bg',i,`<div class="bgd" style="background:${b[1]}"></div>`,b[0])).join('')}</div>${lab('Schriftzug')}<div class="shop">${NS.map((x,i)=>shopB('ns',i,`<span class="ns${i}" style="font-size:20px">Aa</span>`,x)).join('')}</div>`;
  if(lt=='p')h=tk?`<div class="box"><div class="e">🏫</div><h3>Welcome to the playground!</h3><p>Hör zu und fang das richtige Bild. Dein Ticket gilt noch ${Math.ceil((S.ticket-Date.now())/6e4)} Minuten.</p><button class="go" data-a="play">Let's play!</button></div>`:`<div class="box"><div class="e">🎟️</div><h3>Your ticket to the playground</h3><p>Bevor es in die Pause geht: <b>10 Vokabeln ankreuzen</b> und <b>5 auf Englisch schreiben</b> (Deutsch → Englisch).</p><p class="s">Was falsch ist, kommt <b>hinten wieder dran</b> — so lange, bis du jede einmal richtig hast. Dann bist du drin. Das Ticket gilt 30 Minuten.</p><p class="s">✍️ Die 5 Schreib-Wörter kommen vorher beim Ankreuzen dran — pass gut auf!</p><button class="go" data-a="ticket">🎟️ Let's go!</button></div>`;
  if(lt=='a')h=`<p class="info" style="margin-top:0">Tippe auf einen Sticker, um ihn an dein Bild zu heften (höchstens 10). Schlüssel öffnen eine Überraschung: 🗝️ aus der Tagesherausforderung, 🔑 aus dem großen Paket.</p><div class="two" style="margin-bottom:18px"><button class="go" data-a="chest" data-v="silver" ${c.silver>c.silverUsed?'':'disabled'}>🗝️ Öffnen</button><button class="go" data-a="chest" data-v="gold" ${c.gold>c.goldUsed?'':'disabled'}>🔑 Öffnen</button></div>${[['Sticker',STK],['Goldene Sticker',GOLDSTK]].map(([t,l])=>lab(`${t} · ${l.filter(s=>S.stk[s]).length} / ${l.length}`)+`<div class="shop">${l.map(s=>S.stk[s]?`<button class="${S.look.st.includes(s)?'on':''}" data-a="stick" data-v="${s}"><span>${s}</span>${S.look.st.includes(s)?'angeheftet':'anheften'}</button>`:`<button class="lk" disabled><span>${s}</span>fehlt noch</button>`).join('')}</div>`).join('')}`;
  return `<div class="wal"><div><span>🍪</span>${cookies()}</div><div><span>🧁</span>${c.muffin}</div><div><span>🍩</span>${c.donut}</div><div class="k"><span>🗝️</span>${c.silver-c.silverUsed}</div><div class="k"><span>🔑</span>${c.gold-c.goldUsed}</div></div><div class="tabs">${[['w','👗 Wardrobe'],['p','🏫 Playground'],['a','📖 Album']].map(x=>chip('ltab',x[0],lt==x[0],'',x[1])).join('')}</div>${h}${about()}`};
function ticket(){const ws=shuffle(chOf(S.last).words).slice(0,10);quiz({title:chOf(S.last).title,redo:1,items:[...ws.map(w=>({w,q:'de',a:'en',t:'mc'})),...shuffle(ws).slice(0,5).map(w=>({w,q:'de',a:'en',t:'wr'}))],end(){S.ticket=Date.now()+18e5;save();lt='p';result({t:'Playground',e:'🎟️',h:"You're in!",n:'30 min',s:'Dein Ticket ist gültig. Viel Spaß in der Pause!'})}})}
function play(){stop();const all=THEMES.flatMap(t=>t.items),uniq=[...new Map(all.map(x=>[x.e,x])).values()];let left=45,pts=0,tg;const r=run={};title='Playground';
  frame(`<p class="who" style="font-size:20px"><span id="gs">⭐ 0 · 45 s</span></p><div class="ask" style="min-height:0;padding:10px"><div class="big1 en" id="gw" style="margin:0"></div></div><div class="field" id="gf"></div>`);
  const f=$('#gf'),stat=()=>$('#gs').textContent=`⭐ ${pts} · ${left} s`,next=()=>{tg=pick(uniq);$('#gw').textContent=tg.w;say(tg.w)};next();let c=0;
  const drop=()=>{const x=++c%3==1?tg:pick(uniq),b=document.createElement('button'),d=4+Math.random()*1.5;b.textContent=x.e;b.setAttribute('aria-label','Bild');b.dataset.a='grab';b._x=x;b.style.left=Math.random()*82+'%';b.style.setProperty('--d',d+'s');b.style.animationDuration=d+'s';b.onanimationend=()=>b.remove();f.append(b)};drop();every(drop,750);
  r.grab=el=>{const ok=el._x==tg;pts=Math.max(0,pts+(ok?1:-1));el.remove();stat();if(ok)next()};
  every(()=>{left--;stat();if(left<=0){const n=pts;earn(n);result({t:'Playground',e:'🏫',h:'Break is over!',n:'⭐ '+n,s:`+${n} 🍪`,again:S.ticket>Date.now()?play:null})}},1000)}

/* ---------- Aktionen ---------- */
const redraw=()=>{frame(VIEWS[view](arg),false)};
let sure='';
const A={go,async bkcopy(){const e=$('#bk-out');try{await navigator.clipboard.writeText(e.value);toast('Kopiert')}catch(x){e.select();toast('Bitte den markierten Text kopieren')}},bkload(){const t=$('#bk-in').value.trim();if(!t)return toast('Das Feld ist leer');if(!restore(t))return toast('Das ist kein gültiger Spielstand');go('profile');toast('Spielstand übernommen')},step(v){lvl=v;try{localStorage.setItem(KEY+'-stufe',v)}catch(e){}redraw()},back(){if(run){run=null;return show()}go((PARENT[view]||(()=>'home'))())},
  async sync(_,el){el.classList.remove('spin');void el.offsetWidth;el.classList.add('spin');if(cloud){try{await pull();push();toast('Spielstand abgeglichen')}catch(e){toast('Gerade keine Verbindung')}}else toast('Auf diesem Gerät gespeichert');if(!run)redraw()},
  set(v){const[k,x]=v.split(':');O[k]=x;redraw()},dir(){O.dir=O.dir?0:1;redraw()},start,say,
  reset(id,el){if(sure!=id){sure=id;el.textContent='Wirklich zurücksetzen? Noch einmal tippen';return}sure='';chOf(id).words.forEach(w=>{if(W(w))S.w[w.id]={p:1,d:dkey(),s:W(w).s||0,t:Date.now()}});save();redraw();toast('Alle Wörter sind wieder in Phase 1')},
  flip:()=>run.flip(),prev:()=>run.move(-1),next:()=>run.move(1),know:v=>run.know(+v),star:(_,el)=>run.star(el),
  ans:v=>run.ans(+v),nextq:()=>run.next?.(),again:()=>run.again(),only:()=>run.only(),leave:show,mt:(v,el)=>run.mt(v,el),
  daily,jackpot,due:dueRun,page,gram,tab(v){tab=v;redraw()},duel:v=>duel(+v),
  theme(v){G.th=+v;redraw()},level(v){G.lv=+v;redraw()},by(v){G.by=v;redraw()},help(){const e=$('#rules');if(e)e.hidden=!e.hidden;else toast('Wiederhole die ganze Kette der Reihe nach.')},
  player(v){const i=G.pl.indexOf(v);if(i>=0)G.pl.splice(i,1);else if(G.pl.length<6)G.pl.push(v);else toast('Höchstens 6 Tiere');redraw()},
  bagstart:bagGame,bagready:()=>run.ready(),bagnext:()=>run.next(),vc:v=>run.vc(+v),pool:v=>run.pool(+v),undo:()=>run.undo(),mic:()=>run.mic(),totap:()=>run.tap(),
  look(v){lt=v;go('look')},ltab(v){lt=v;redraw()},ticket,play,grab:(_,el)=>run.grab(el),
  wear(v){const[k,x]=v.split(':');if(!owned(k,x)){if(cookies()<PRICE[k])return toast(`Dir fehlen noch ${PRICE[k]-cookies()} 🍪`);S.spent+=PRICE[k];S.own[k+x]=1}S.look={...S.look,[k]:k=='a'?x:+x,t:Date.now()};save();redraw()},
  stick(v){let st=S.look.st.filter(s=>s!=v);if(st.length==S.look.st.length){if(st.length>=10)return toast('Höchstens 10 Sticker');st=[...st,v]}S.look={...S.look,st,t:Date.now()};save();redraw()},
  chest(k){const c=S.c;if(c[k]<=c[k+'Used'])return;c[k+'Used']++;const l=(k=='gold'?GOLDSTK:STK).filter(s=>!S.stk[s]);if(l.length){const s=pick(l);S.stk[s]=1;toast('Neuer Sticker: '+s);save()}else{earn(50);toast('Album voll: +50 🍪')}redraw()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const f=A[b.dataset.a];f&&f(b.dataset.v||'',b)});
addEventListener('keydown',e=>{if(!run||/INPUT|TEXTAREA/.test(e.target.tagName))return;if(run.ans&&e.key>='1'&&e.key<='4')run.ans(e.key-1);if(run.move){if(e.key=='ArrowRight')run.move(1);if(e.key=='ArrowLeft')run.move(-1)}});
$('#back').innerHTML=I('l');$('#sync').innerHTML=I('sync');
show();connect();
}
