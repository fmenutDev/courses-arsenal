const UNIVERS={alimentaire:{nom:'Alimentaire',c:'--u-alim'},entretien:{nom:'Entretien',c:'--u-entr'},hygiene:{nom:'Hygiène',c:'--u-hyg'},animaux:{nom:'Animaux',c:'--u-anim'}};
const UNITES=['unité','kg','g','filet','pack','bouteille','litre','boîte','sachet'];
const CHECK='<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.3 5.8 10 11 4"/></svg>';
let BASE=null,D=null;
const VERSION_APP='17';
const COURSES=['listes','type','magasin','imprimer'];
const S={tab:'planning',pview:null,week:null,lastC:'listes',lid:null,mode:'catalogue',q:'',u:'tout',open:new Set(),sheet:null,draft:null,armed:false,shop:null,pick:null,hide:false,plid:null,popt:{blank:true}};

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'article';
const uid=()=>Math.random().toString(36).slice(2,9);
const fmt=n=>Number.isInteger(+n)?String(+n):String(Math.round(n*100)/100).replace('.',',');
const dfr=iso=>new Date(iso).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'});
const rayon=id=>D.rayons.find(r=>r.id===id);
const art=id=>D.articles.find(a=>a.id===id);
const univ=x=>(rayon(x.rayon)||{}).univers||'alimentaire';
const propose=a=>!!a['proposé'];
const liste=()=>D.listes.find(l=>l.id===S.lid);
function placement(x){if(x.emplacement_ordre){const r=D.rayons.find(r=>r.ordre===+x.emplacement_ordre);if(r)return r}return rayon(x.rayon)||D.rayons[0]}
const isExc=x=>placement(x).id!==x.rayon;
const qtyTxt=(q,u)=>!q?'':(u==='unité'?'×'+fmt(q):fmt(q)+' '+u);
const stepOf=u=>u==='g'?100:u==='kg'?0.5:1;
const plural=(n,s)=>n+' '+s+(n>1?'s':'');
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2200)}
function save(){const ok=Store.save(D);if(!ok)toast("Impossible d'enregistrer sur cet appareil (photo trop lourde ?)");return ok}
const lineFrom=a=>({id:a.id,article:a.id,nom:a.nom,rayon:a.rayon,quantite:a.quantite||1,unite:a.unite,commentaire:a.commentaire||'',coche:false,ajoute:new Date().toISOString(),ajoute_par:Store.prenom()||null});
function lineView(l){const a=l.article?art(l.article):null;
  return{_id:l.id,nom:a?a.nom:l.nom,rayon:a?a.rayon:l.rayon,emplacement_ordre:a?a.emplacement_ordre:null,photo:a?a.photo:null,position:a?a.position:999,
    commentaire:l.commentaire,quantite:l.quantite,unite:l.unite,coche:l.coche,ponctuel:!l.article,coche_par:l.coche_par,ajoute_par:l.ajoute_par}}
function groups(items){
  const m=new Map();[...D.rayons].filter(r=>r.ordre!=null).sort((a,b)=>a.ordre-b.ordre).forEach(r=>m.set(r.id,[]));
  items.forEach(x=>{const p=placement(x);if(!m.has(p.id))m.set(p.id,[]);m.get(p.id).push(x)});
  return[...m].filter(([,l])=>l.length).map(([id,l])=>[rayon(id),l.sort((x,y)=>(isExc(x)-isExc(y))||((x.position??999)-(y.position??999)))]);
}
const secHead=(r,right)=>`<div class="sec-h"><span class="dot" style="background:var(${UNIVERS[r.univers].c})"></span>${esc(r.departement!==r.nom?r.departement+' · '+r.nom:r.nom)}${right??`<span class="ord">${r.ordre!=null?'Rayon '+r.ordre:''}</span>`}</div>`;
const thumb=x=>`<span class="th" style="--u:var(${UNIVERS[univ(x)].c})">${x.photo?`<img src="${x.photo}" alt="">`:esc((x.nom||'?').trim()[0]||'?')}</span>`;
const subOf=x=>[x.commentaire,isExc(x)?`Rangé ici · rayon ${(rayon(x.rayon)||{}).nom}`:''].filter(Boolean).join(' · ');

/* ---------- Données ---------- */
async function load(){
  for(const u of ['../data/catalogue.json','catalogue.json']){try{const r=await fetch(u,{cache:'no-cache'});if(r.ok){BASE=await r.json();break}}catch(e){}}
  if(!BASE){$('view').innerHTML='<div class="empty">Le catalogue n\'a pas pu être chargé.</div>';return}
  await Store.init(BASE,{onChange:remoteChange,onStatus:()=>{document.querySelectorAll('.sync').forEach(e=>e.textContent=Store.statusText())}});
  boot();
  if(Store.isShared()&&'serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
function boot(){
  if(Store.gate()){S.gate=S.gate==='code'?'code':Store.gate();renderGate();return}
  S.gate=null;$('screen').classList.remove('gate');
  D=Store.data();D.rayons=structuredClone(BASE.rayons);
  if(!Store.isShared()&&!D.demo){if(!D.listes.length)seed();D.demo=true;save()}
  if(!D.listes)D.listes=[];
  render();
}
function remoteChange(){if(S.gate||!D)return;D.rayons=D.rayons||structuredClone(BASE.rayons);if(S.sheet){S.dirty=true;return}soft()}
function soft(){const sc=$('scroll'),y=sc.scrollTop,f=document.activeElement&&document.activeElement.id==='q';render();sc.scrollTop=y;
  if(f){const q=$('q');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}}}

/* ---------- Connexion (mode partagé) ---------- */
function renderGate(){
  $('screen').classList.add('gate');$('bar').hidden=true;closeSheet();
  const g=S.gate,err='<div class="g-err" id="g-err" role="alert"></div>';let h='';
  if(g==='email')h=`<h1>Home</h1><p>Entrez votre e-mail : vous recevrez un code de connexion. Pas de mot de passe.</p>
    <input id="g-email" type="email" inputmode="email" autocomplete="email" placeholder="prenom@exemple.fr" value="${esc(S.email||'')}" aria-label="E-mail">${err}
    <button class="btn pri" data-act="g-send">Recevoir le code</button>`;
  else if(g==='code')h=`<h1>Votre code</h1><p>Un code a été envoyé à <b>${esc(S.email)}</b>. Il peut mettre une minute à arriver ; pensez aux courriers indésirables.</p>
    <input id="g-code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Code" aria-label="Code reçu">${err}
    <button class="btn pri" data-act="g-verify">Valider</button><button class="link" data-act="g-back">Changer d'e-mail</button>`;
  else h=`<h1>Votre foyer</h1><p>Indiquez votre prénom : il s'affichera quand vous cochez ou ajoutez un article.</p>
    <input id="g-prenom" autocomplete="given-name" placeholder="Prénom" value="${esc(S.gprenom||'')}" aria-label="Prénom">${err}
    <p>Quelqu'un du foyer utilise déjà l'application ? Saisissez son code d'invitation (dans Réglages).</p>
    <input id="g-join" class="code" maxlength="6" autocapitalize="characters" placeholder="CODE" aria-label="Code d'invitation">
    <button class="btn pri" data-act="g-join">Rejoindre le foyer</button>
    <div class="or">ou</div>
    <button class="btn sec" data-act="g-create">Créer notre foyer</button>
    <button class="link" data-act="g-logout">Se déconnecter</button>`;
  $('view').innerHTML=`<div class="gatebox">${h}</div>`;
  const f=$('view').querySelector('input');if(f)setTimeout(()=>f.focus(),50);
}
function gateErr(t){const e=$('g-err');if(e)e.textContent=t}
function gateMsg(e){const m=String(e&&e.message||e||'');
  if(/Failed to fetch|NetworkError|network/i.test(m))return'Pas de connexion. Vérifiez le réseau et réessayez.';
  if(/expired|invalid|otp/i.test(m))return'Code incorrect ou expiré. Vérifiez-le ou demandez-en un nouveau.';
  if(/rate|seconds/i.test(m))return'Trop de demandes. Patientez une minute avant de redemander un code.';
  if(/Code inconnu/.test(m))return"Ce code d'invitation n'existe pas. Vérifiez-le auprès d'un membre du foyer.";
  return m||'Une erreur est survenue. Réessayez.'}
async function busy(el,fn){const t=el.textContent;el.textContent='Un instant…';el.disabled=true;try{await fn()}catch(e){gateErr(gateMsg(e))}finally{if(el.isConnected){el.textContent=t;el.disabled=false}}}

function seed(){
  const p=D.articles.filter(propose),o=D.articles.filter(a=>!propose(a)),d=n=>new Date(Date.now()-n*864e5).toISOString();
  D.listes=[
    {id:uid(),nom:'Courses de la semaine (exemple)',cree:d(1),statut:'en_cours',lignes:p.filter((_,i)=>i%2===0).map(lineFrom)},
    {id:uid(),nom:'Maison et hygiène (exemple)',cree:d(3),statut:'en_cours',lignes:D.articles.filter(a=>univ(a)!=='alimentaire').slice(0,5).map(lineFrom)},
    {id:uid(),nom:'Grosses courses (exemple)',cree:d(13),termine:d(12),statut:'terminee',lignes:p.concat(o.slice(0,6)).map(a=>({...lineFrom(a),coche:true}))}
  ];
}

/* ---------- Rendu ---------- */
function render(){
  const v=S.tab==='planning'?viewPlanning():S.tab==='taches'?viewTaches():S.tab==='menus'?viewMenus():S.tab==='reglages'?viewReglages():S.tab==='type'?viewType():S.tab==='magasin'?(S.shop&&shopLists().length?viewShop():(S.shop=null,viewShopPick())):S.tab==='imprimer'?(plist()?viewPrint():(S.plid=null,viewPrintPick())):S.lid&&liste()?viewDetail():(S.lid=null,viewHome());
  const top=(S.tab==='listes'&&!S.lid)||S.tab==='type'||(S.tab==='magasin'&&!S.shop)||(S.tab==='imprimer'&&!S.plid);
  $('view').innerHTML=(COURSES.includes(S.tab)&&top?subnav():'')+v;renderBody();renderBar();fitPaper();
  const grp=COURSES.includes(S.tab)?'courses':S.tab;
  {const b=$('tbadge'),n=D?tachesEnAttente():0;if(b){b.textContent=n;b.hidden=!n}}if(COURSES.includes(S.tab))S.lastC=S.tab;
  document.querySelectorAll('.tab').forEach(t=>{if(t.dataset.t===grp)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current')});
}
function subnav(){return `<div class="subnav"><div class="seg" role="group" aria-label="Courses">${[['listes','Listes'],['type','Liste type'],['magasin','Magasin'],['imprimer','Imprimer']].map(([k,l])=>`<button data-act="ctab" data-c="${k}" aria-pressed="${S.tab===k}">${l}</button>`).join('')}</div></div>`}
function go(fn){fn();$('scroll').scrollTop=0;render()}
function renderBody(){const b=$('body');if(!b)return;b.innerHTML=S.tab==='type'?bodyType():S.tab==='magasin'?bodyShop():bodyDetail();refreshCounts();refreshShop()}
function refreshCounts(){const l=S.tab==='listes'&&liste();if(!l)return;
  const c=$('cnt');if(c)c.textContent=l.lignes.length;const s=$('lsub');if(s)s.textContent=detailSub(l)}
function chips(arts){
  const n=u=>arts.filter(a=>u==='tout'||univ(a)===u).length;
  return `<div class="chips">`+[['tout','Tout',null]].concat(Object.entries(UNIVERS).map(([k,v])=>[k,v.nom,v.c])).map(([k,l,c])=>
    `<button class="chip" data-act="chip" data-u="${k}" aria-pressed="${S.u===k}">${c?`<span class="dot" style="background:var(${c})"></span>`:''}${l}<span class="n">${n(k)}</span></button>`).join('')+`</div>`;
}
const searchBox=ph=>`<div class="search"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7" cy="7" r="5"/><path d="m11 11 3.5 3.5" stroke-linecap="round"/></svg><input id="q" type="search" placeholder="${ph}" autocomplete="off" value="${esc(S.q)}"></div>`;
const plusIcon='<svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 2v14M2 9h14"/></svg>';

/* Liste type */
function viewType(){
  return `<div class="navrow"><div class="r"><button class="iconbtn" data-act="new-art" aria-label="Ajouter un article">${plusIcon}</button></div></div>
  <div class="ltitle">Liste type</div><div class="lsub">Carrefour Arsenal · Rueil · ${D.articles.length} articles</div>
  <div class="sticky">${searchBox('Rechercher un article')}${chips(D.articles)}</div>
  <div id="body"></div>
  ${Store.isShared()?'':`<div class="foot">Modifications enregistrées sur cet appareil.<br><button data-act="reset" id="reset">Revenir au fichier d'origine</button></div>`}`;
}
function typeRow(a){const sub=subOf(a);
  return `<div class="row${propose(a)?'':' dim'}" role="button" tabindex="0" data-act="edit-art" data-id="${esc(a.id)}">${thumb(a)}
    <span class="rt"><span class="rn">${esc(a.nom)}</span>${sub?`<span class="rs">${esc(sub)}</span>`:''}</span>
    <span class="rq">${esc(qtyTxt(a.quantite,a.unite))}</span><span class="chev" aria-hidden="true">›</span></div>`}
function filtered(){const q=norm(S.q.trim());return D.articles.filter(a=>(S.u==='tout'||univ(a)===S.u)&&(!q||norm(`${a.nom} ${a.commentaire}`).includes(q)))}
function bodyType(){
  const q=S.q.trim();let h='';
  for(const [r,list] of groups(filtered())){
    const shown=q?list:list.filter(propose),hidden=q?[]:list.filter(a=>!propose(a)),open=S.open.has(r.id);
    h+=`<section class="sec">${secHead(r)}<div class="group">${shown.map(typeRow).join('')}${open?hidden.map(typeRow).join(''):''}${moreBtn(r.id,hidden.length,open)}</div></section>`;
  }
  return h||`<div class="empty">Aucun article ne correspond à « ${esc(q)} ».<br>Touchez + en haut pour le créer.</div>`;
}
const moreBtn=(rid,n,open)=>n?`<button class="more" data-act="more" data-r="${rid}"><span class="plus">${open?'−':'+'}</span>${open?'Masquer les articles sur demande':plural(n,'article')+' sur demande'}</button>`:'';

/* Accueil des listes */
function listRow(l){
  const n=l.lignes.length,c=l.lignes.filter(x=>x.coche).length,done=l.statut==='terminee';
  const sub=done?`${plural(n,'article')} · faite ${dfr(l.termine)}`:`${plural(n,'article')} · créée ${dfr(l.cree)}${c?` · ${c} dans le caddie`:''}`;
  return `<div class="row" role="button" tabindex="0" data-act="open-list" data-id="${l.id}"><span class="th" style="--u:var(${done?'--fg2':'--accent'})">${n}</span>
    <span class="rt"><span class="rn">${esc(l.nom)}</span><span class="rs">${sub}</span></span><span class="chev" aria-hidden="true">›</span></div>`}
function viewHome(){
  const enc=D.listes.filter(l=>l.statut==='en_cours').sort((a,b)=>b.cree.localeCompare(a.cree));
  const hist=D.listes.filter(l=>l.statut==='terminee').sort((a,b)=>(b.termine||'').localeCompare(a.termine||''));
  return `<div class="navrow"><div class="r"><button class="iconbtn" data-act="new-list" aria-label="Nouvelle liste">${plusIcon}</button></div></div>
  <div class="ltitle">Listes</div><div class="lsub">${enc.length} en cours · ${hist.length} dans l'historique${Store.isShared()?` · <span class="sync">${esc(Store.statusText())}</span>`:''}</div>
  <section class="sec"><div class="sec-h">En cours</div><div class="group">${enc.map(listRow).join('')}
    <button class="addq" data-act="new-list"><span class="plus">+</span><span>Nouvelle liste</span></button></div></section>
  <section class="sec"><div class="sec-h">Historique</div>${hist.length?`<div class="group">${hist.map(listRow).join('')}</div>`:`<div class="emptycard">Les listes terminées apparaîtront ici. Vous pourrez les réutiliser.</div>`}</section>
  <div class="foot">${Store.isShared()?'Listes partagées avec le foyer.':'Mode démonstration : listes enregistrées sur cet appareil.'}</div>`;
}

/* Détail d'une liste */
function detailSub(l){const n=l.lignes.length;return l.statut==='terminee'?`${plural(n,'article')} · faite ${dfr(l.termine)}`:`${plural(n,'article')} · créée ${dfr(l.cree)}`}
function viewDetail(){
  const l=liste(),ro=l.statut==='terminee';
  return `<div class="navrow"><button class="back" data-act="back"><svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10l8 8"/></svg> Listes</button>
    <div class="r"><button class="iconbtn" data-act="menu" aria-label="Actions sur la liste"><svg width="18" height="4" viewBox="0 0 18 4" fill="currentColor"><circle cx="2" cy="2" r="2"/><circle cx="9" cy="2" r="2"/><circle cx="16" cy="2" r="2"/></svg></button></div></div>
  <div class="ltitle sm">${esc(l.nom)}</div><div class="lsub" id="lsub">${detailSub(l)}</div>
  <div class="sticky">${ro?'':`<div class="segw"><div class="seg" role="group" aria-label="Affichage"><button data-act="mode" data-m="catalogue" aria-pressed="${S.mode==='catalogue'}">Catalogue</button><button data-act="mode" data-m="liste" aria-pressed="${S.mode==='liste'}">Ma liste (<span id="cnt">${l.lignes.length}</span>)</button></div></div>`}
    ${searchBox(ro?'Rechercher dans la liste':'Chercher ou ajouter un article')}${!ro&&S.mode==='catalogue'?chips(D.articles):''}</div>
  <div id="body"></div><div style="height:24px"></div>`;
}
function stepper(l){return `<span class="step"><button data-act="dec" data-id="${esc(l.id)}" aria-label="Diminuer">−</button><span class="sq">${esc(qtyTxt(l.quantite,l.unite))}</span><button data-act="inc" data-id="${esc(l.id)}" aria-label="Augmenter">+</button></span>`}
function pickRow(x,line){const sub=subOf(x);
  return `<div class="row pick${line?' on':''}${!line&&x['proposé']===false?' dim':''}" role="button" tabindex="0" data-act="toggle" data-id="${esc(line?line.id:x.id)}">
    <span class="ck${line?' on':''}">${line?CHECK:''}</span>
    <span class="rt"><span class="rn">${esc(x.nom)}${line&&!line.article?'<span class="tag">ponctuel</span>':''}</span>${sub?`<span class="rs">${esc(sub)}</span>`:''}</span>
    ${line?stepper(line):`<span class="rq">${esc(qtyTxt(x.quantite||1,x.unite))}</span>`}</div>`}
function lineRow(x,ro){const sub=[subOf(x),x.ajoute_par&&x.ajoute_par!==Store.prenom()?'ajouté par '+x.ajoute_par:''].filter(Boolean).join(' · ');
  return `<div class="row${ro?' ro':''}${ro&&x.coche?' done':''}" ${ro?'':`role="button" tabindex="0" data-act="edit-line"`} data-id="${esc(x._id)}">${thumb(x)}
    <span class="rt"><span class="rn">${esc(x.nom)}${x.ponctuel?'<span class="tag">ponctuel</span>':''}</span>${sub?`<span class="rs">${esc(sub)}</span>`:''}</span>
    <span class="rq">${esc(qtyTxt(x.quantite,x.unite))}</span>${ro?'':'<span class="chev" aria-hidden="true">›</span>'}</div>`}
function addQ(){const t=S.q.trim();return t?`<section class="sec"><div class="group"><button class="addq" data-act="new-ponct"><span class="plus">+</span><span>Ajouter « ${esc(t)} » comme article ponctuel</span></button></div></section>`:''}
function bodyDetail(){
  const l=liste(),ro=l.statut==='terminee',q=norm(S.q.trim());
  if(ro||S.mode==='liste'){
    const items=l.lignes.map(lineView).filter(x=>!q||norm(`${x.nom} ${x.commentaire}`).includes(q));
    const h=groups(items).map(([r,list])=>`<section class="sec">${secHead(r)}<div class="group">${list.map(x=>lineRow(x,ro)).join('')}</div></section>`).join('');
    if(h)return h+(ro?'':addQ());
    return (q?'':`<div class="empty">${ro?'Cette liste est vide.':'Votre liste est vide.<br>Passez sur « Catalogue » pour choisir des articles.'}</div>`)+(ro?'':addQ());
  }
  const byId=new Map(l.lignes.map(x=>[x.id,x]));
  const ponct=l.lignes.filter(x=>!x.article).map(x=>({...lineView(x),id:x.id,_line:x})).filter(x=>!q||norm(x.nom).includes(q));
  const arts=filtered().map(a=>({...a,_line:byId.get(a.id)}));
  let h='';
  for(const [r,list] of groups(arts.concat(S.u==='tout'?ponct:[]))){
    const shown=q?list:list.filter(x=>x._line||x['proposé']!==false),hidden=q?[]:list.filter(x=>!x._line&&x['proposé']===false),open=S.open.has(r.id);
    h+=`<section class="sec">${secHead(r)}<div class="group">${shown.map(x=>pickRow(x,x._line)).join('')}${open?hidden.map(x=>pickRow(x,x._line)).join(''):''}${moreBtn(r.id,hidden.length,open)}</div></section>`;
  }
  return h+addQ()||`<div class="empty">Aucun article.</div>`;
}
function renderBar(){
  const b=$('bar'),l=S.tab==='listes'&&liste();
  if(S.tab==='imprimer'){if(plist()){b.hidden=false;b.innerHTML=`<button class="btn pri" data-act="print-go">Imprimer ou enregistrer en PDF</button>`}else b.hidden=true;return}
  if(S.tab==='magasin'){
    if(S.shop){b.hidden=false;b.innerHTML=`<button class="btn pri" data-act="shop-finish">Terminer les courses</button>`;return}
    const n=[...(S.pick||[])].reduce((s,id)=>s+((D.listes.find(x=>x.id===id)||{lignes:[]}).lignes.length),0);
    if(S.pick&&S.pick.size){b.hidden=false;b.innerHTML=`<button class="btn pri" data-act="shop-go">Commencer les courses · ${plural(n,'article')}</button>`}else b.hidden=true;
    return}
  if(!l){b.hidden=true;return}
  b.hidden=false;
  b.innerHTML=l.statut==='terminee'?`<button class="btn pri" data-act="reuse">Réutiliser cette liste</button>`
    :`<button class="btn sec" data-act="print-open">Imprimer</button><button class="btn pri" data-act="shop-start">Faire les courses</button>`;
}

/* Impression */
function sheetHtml(l){
  const items=l.lignes.map(lineView),now=new Date();
  const it=x=>`<div class="pr-it"><span class="pr-box"></span><span>${esc(x.nom)}${x.commentaire?` <span class="pr-c">– ${esc(x.commentaire)}</span>`:''}</span><span class="pr-q">${esc(qtyTxt(x.quantite,x.unite))}</span></div>`;
  const deps=[];for(const [r,list] of groups(items)){const d=deps[deps.length-1];if(d&&d.nom===r.departement)d.rs.push([r,list]);else deps.push({nom:r.departement,rs:[[r,list]]})}
  const body=deps.map(d=>{const solo=d.rs.length===1&&d.rs[0][0].nom===d.nom;
    return `<div class="pr-dep"><div class="pr-dh">${esc(d.nom)}<span>${solo&&d.rs[0][0].ordre!=null?d.rs[0][0].ordre:''}</span></div>${d.rs.map(([r,list])=>`<div class="pr-ray">${solo?'':`<div class="pr-rh">${esc(r.nom)}<span>${r.ordre!=null?r.ordre:''}</span></div>`}${list.map(it).join('')}</div>`).join('')}</div>`}).join('');
  const blank=S.popt.blank?`<div class="pr-dep"><div class="pr-dh">À ajouter<span></span></div>${'<div class="pr-it"><span class="pr-box"></span><span class="pr-blank"></span><span></span></div>'.repeat(8)}</div>`:'';
  return `<div class="pr-head"><h1>${esc(l.nom)}</h1><div class="pr-meta">Carrefour Arsenal · Rueil<br>${plural(items.length,'article')} · ${now.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}</div></div>
    <div class="cols">${body}${blank}</div><div class="pr-foot">Ordre de passage des rayons du magasin</div>`;
}
const plist=()=>D&&S.plid?D.listes.find(l=>l.id===S.plid&&l.lignes.length):null;
function viewPrintPick(){
  const ls=D.listes.filter(l=>l.lignes.length).sort((a,b)=>(a.statut==='terminee')-(b.statut==='terminee')||b.cree.localeCompare(a.cree));
  const row=l=>`<div class="row" role="button" tabindex="0" data-act="print-pick" data-id="${l.id}"><span class="th" style="--u:var(${l.statut==='terminee'?'--fg2':'--accent'})">${l.lignes.length}</span>
    <span class="rt"><span class="rn">${esc(l.nom)}</span><span class="rs">${l.statut==='terminee'?'Historique · faite '+dfr(l.termine):'En cours · créée '+dfr(l.cree)}</span></span><span class="chev" aria-hidden="true">›</span></div>`;
  return `<div class="navrow"></div><div class="ltitle">Imprimer</div><div class="lsub">A4 · 3 colonnes · ordre des rayons</div>
  <section class="sec"><div class="sec-h">Quelle liste imprimer ?</div>${ls.length?`<div class="group">${ls.map(row).join('')}</div>`:`<div class="emptycard">Aucune liste avec des articles. Préparez-en une dans l'onglet Listes.</div>`}</section>`;
}
function viewPrint(){const l=plist();
  return `<div class="navrow"><button class="back" data-act="print-back"><svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10l8 8"/></svg> Changer</button></div>
  <div class="ltitle sm">${esc(l.nom)}</div><div class="lsub">Aperçu · A4 · 3 colonnes</div>
  <div class="sec" style="display:flex;flex-direction:column;gap:8px">
    <div class="seg" role="group" aria-label="Lignes à compléter"><button data-act="popt" data-k="blank" data-v="1" aria-pressed="${S.popt.blank}">Lignes « À ajouter »</button><button data-act="popt" data-k="blank" data-v="" aria-pressed="${!S.popt.blank}">Sans</button></div>
  </div>
  <div class="paperwrap" id="paperwrap"><div class="paper" id="paper">${sheetHtml(l)}</div></div>
  <div class="hint" style="margin:10px 16px 24px">Sur l'iPhone, le bouton ouvre la fenêtre d'impression d'iOS : AirPrint, ou PDF via Partager. Dans la maquette en ligne, cette fenêtre est bloquée par le navigateur ; elle s'ouvre depuis la version locale.</div>`;
}
function fitPaper(){const w=$('paperwrap'),p=$('paper');if(!w||!p)return;const k=w.clientWidth/p.offsetWidth;p.style.transform=`scale(${k})`;w.style.height=Math.ceil(p.offsetHeight*k)+'px'}
if(window.ResizeObserver)new ResizeObserver(()=>fitPaper()).observe(document.getElementById('screen'));
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitPaper);

/* ---------- Planning familial : présences ---------- */
const pad2=n=>String(n).padStart(2,'0');
const isoD=d=>`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
const parseD=s=>{const[y,m,d]=String(s).slice(0,10).split('-').map(Number);return new Date(y,m-1,d)};
const addD=(s,n)=>{const d=parseD(s);d.setDate(d.getDate()+n);return isoD(d)};
const todayD=()=>isoD(new Date());
const mondayOf=s=>addD(s,-((parseD(s).getDay()+6)%7));
const dowOf=s=>(parseD(s).getDay()+6)%7+1;
const JL=['L','M','M','J','V','S','D'],JNOM=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const jourLong=s=>{const t=parseD(s).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});return t[0].toUpperCase()+t.slice(1)};
const jourCourt=s=>parseD(s).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'});
const PERIODES=[['matin','Matin'],['apres-midi','Après-midi'],['dejeuner','Déjeuner'],['diner','Dîner'],['nuit','Nuit']];
const STATUT={present:'Présent',absent:'Absent',partiel:'Partiel',nr:'Non renseigné'};
const membresP=()=>(D.membres||[]).filter(m=>m.actif!==false).sort((a,b)=>(a.ordre||0)-(b.ordre||0));
const membreP=id=>(D.membres||[]).find(m=>m.id===id);
const prenomOf=id=>(membreP(id)||{}).prenom||'?';
function ensureMembres(){
  if(S.seededM||!Store.loaded()||(D.membres||[]).length)return;
  S.seededM=true;D.membres=['Claire','Franck','Edouard','Pauline'].map((p,i)=>({id:slug(p),prenom:p,ordre:i,actif:true}));save();
}
function modeleDe(mid,jour){
  const ms=(D.modeles||[]).filter(m=>m.membre===mid&&m.depuis<=jour).sort((a,b)=>b.depuis.localeCompare(a.depuis));
  return ms[0]||null;
}
function cellule(mid,jour,idx){
  const p=idx?idx.get(mid+'|'+jour):(D.presences||[]).find(x=>x.membre===mid&&x.jour===jour);
  if(p)return{statut:p.statut,periodes:p.periodes||[],commentaire:p.commentaire||'',src:'saisie'};
  const m=modeleDe(mid,jour),j=m&&m.jours&&m.jours[dowOf(jour)];
  if(j&&j.statut&&j.statut!=='nr')return{statut:j.statut,periodes:j.periodes||[],commentaire:'',src:'modele'};
  return{statut:'nr',periodes:[],commentaire:'',src:'nr'};
}
const auRepas=(c,r)=>c.statut==='present'||(c.statut==='partiel'&&c.periodes.includes(r));
const libPres=c=>!c?'semaine habituelle':c.statut==='partiel'?'Partiel ('+(c.periodes||[]).map(p=>(PERIODES.find(x=>x[0]===p)||[0,p])[1].toLowerCase()).join(', ')+')':STATUT[c.statut]||c.statut;
function quandTxt(iso){const d=new Date(iso),h=d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});return isoD(d)===todayD()?"aujourd'hui "+h:d.toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+' '+h}
function decrire(h){
  const r=h.apres||h.avant||{};
  if(h.tbl==='presences')return`${prenomOf(r.membre_id)} · ${jourCourt(r.jour)} : ${libPres(h.avant)} → ${libPres(h.apres)}`;
  if(h.tbl==='modeles')return`Semaine habituelle de ${prenomOf(r.membre_id)}, à partir du ${jourCourt(r.depuis)}${h.apres?'':' (retirée)'}`;
  if(h.tbl==='repas'){const x=h.apres||h.avant;return`Menu du ${x.repas==='diner'?'dîner':'déjeuner'} · ${jourCourt(x.jour)} : ${h.avant?h.avant.menu:'—'} → ${h.apres?h.apres.menu:'—'}`}
  if(h.tbl==='taches'){const a=h.avant,b=h.apres,ti=(b||a).titre;
    if(!a)return`Tâche ajoutée : ${ti} (${jourCourt(b.echeance)})`;
    if(!b)return`Tâche supprimée : ${ti}`;
    if(JSON.stringify(a.faits)!==JSON.stringify(b.faits)){const fa=a.faits||{},fb=b.faits||{};
      for(const d of new Set([...Object.keys(fa),...Object.keys(fb)]))for(const m of new Set([...Object.keys(fa[d]||{}),...Object.keys(fb[d]||{})])){
        const x=(fa[d]||{})[m],y=(fb[d]||{})[m],qui=m==='_'?'':' par '+prenomOf(m);
        if(!x&&y)return`Tâche faite${qui} : ${ti} (${jourCourt(d)})`;if(x&&!y)return`Tâche remise à faire${qui} : ${ti} (${jourCourt(d)})`}}
    const sans=o=>JSON.stringify({...o,exceptions:0,faits:0});
    if(sans(a)===sans(b)){const k=Object.keys(b.exceptions||{}).find(x=>JSON.stringify((a.exceptions||{})[x])!==JSON.stringify(b.exceptions[x])),v=k&&b.exceptions[k];
      if(v==='annule')return`Date supprimée : ${ti} (${jourCourt(k)})`;if(v&&v.date)return`Tâche reportée : ${ti} (${jourCourt(k)} → ${jourCourt(v.date)})`;return`Tâche modifiée pour le ${k?jourCourt(k):'jour choisi'} : ${ti}`}
    if(a.echeance!==b.echeance&&sans({...a,echeance:0})===sans({...b,echeance:0}))return`Tâche reportée : ${ti} (${jourCourt(a.echeance)} → ${jourCourt(b.echeance)})`;
    if(JSON.stringify(a.responsables)!==JSON.stringify(b.responsables))return`Tâche réattribuée : ${ti} (${(b.responsables||[]).map(prenomOf).join(', ')||'à attribuer'})`;
    return`Tâche modifiée : ${ti}`}
  if(h.tbl==='evenements'){const a=h.avant,b=h.apres,ti=(b||a).titre;
    if(!a)return`Événement ajouté : ${ti} (${jourCourt(b.debut)})`;
    if(!b)return`Événement supprimé : ${ti}`;
    const sans=o=>JSON.stringify({...o,exceptions:0});
    if(sans(a)===sans(b)){const k=Object.keys(b.exceptions||{}).find(x=>JSON.stringify((a.exceptions||{})[x])!==JSON.stringify(b.exceptions[x]));
      return k&&b.exceptions[k]==='annule'?`Date supprimée : ${ti} (${jourCourt(k)})`:`Événement modifié pour le ${k?jourCourt(k):'jour choisi'} : ${ti}`}
    if(b.recurrence&&b.recurrence.jusqu&&!(a.recurrence||{}).jusqu&&JSON.stringify({...a,recurrence:0,exceptions:0})===JSON.stringify({...b,recurrence:0,exceptions:0}))return`Répétition arrêtée : ${ti} (jusqu'au ${jourCourt(b.recurrence.jusqu)})`;
    return`Événement modifié : ${ti}`}
  if(h.tbl==='invites'){const a=h.avant||{dejeuner:0,diner:0},b=h.apres||{dejeuner:0,diner:0},qui=r.membre_id===FOYER?'Invités du foyer':'Invités de '+prenomOf(r.membre_id);
    return`${qui} · ${jourCourt(r.jour)} : déj. ${a.dejeuner|0} → ${b.dejeuner|0}, dîner ${a.diner|0} → ${b.diner|0}`}
  if(h.tbl==='membres_planning'){
    if(!h.avant)return`Membre ajouté : ${h.apres.prenom}`;
    if(!h.apres)return`Membre supprimé : ${h.avant.prenom}`;
    if(h.avant.actif!==false&&h.apres.actif===false)return`Membre retiré du planning : ${h.apres.prenom}`;
    if(h.avant.actif===false&&h.apres.actif!==false)return`Membre remis dans le planning : ${h.apres.prenom}`;
    if(h.avant.prenom!==h.apres.prenom)return`Membre renommé : ${h.avant.prenom} → ${h.apres.prenom}`;
    return`Membre modifié : ${h.apres.prenom}`;
  }
  return h.cle;
}
function histRow(h){
  const can=Store.canUndo(h),armed=S.armed==='undo:'+h.id;
  const tag=h.annule_par?'<span class="tag warn">annulée</span>':h.annulation_de?'<span class="tag">annulation</span>':'';
  return `<div class="row ro hist"><span class="rt"><span class="rn wrap">${esc(decrire(h))}${tag}</span><span class="rs">${esc(h.auteur)} · ${esc(quandTxt(h.quand))}</span></span>
    ${can?`<button class="undo${armed?' armed':''}" data-act="undo" data-id="${esc(h.id)}">${armed?(Store.changedSince(h)?'Modifié depuis · confirmer':'Confirmer'):'Annuler'}</button>`:''}</div>`;
}
function viewPlanning(){
  ensureMembres();
  const w=S.week||(S.week=mondayOf(todayD())),days=[0,1,2,3,4,5,6].map(i=>addD(w,i)),t=todayD(),ms=membresP();
  const tocc=(D.taches||[]).flatMap(x=>tOcc(x,w,addD(w,6))).filter(oc=>!fini(oc));
  const idx=new Map((D.presences||[]).map(p=>[p.membre+'|'+p.jour,p])),iidx=new Map((D.invites||[]).map(v=>[v.membre+'|'+v.jour,v]));
  const fin=parseD(days[6]).toLocaleDateString('fr-FR',{day:'numeric',month:'long'});
  const debut=parseD(w).getMonth()===parseD(days[6]).getMonth()?parseD(w).getDate():parseD(w).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  let g=`<div class="pg"><div class="pg-h"></div>`+days.map((d,i)=>`<div class="pg-d${d===t?' today':''}"><b>${JL[i]}</b><span>${parseD(d).getDate()}</span></div>`).join('');
  const cells={};
  for(const m of ms){
    g+=`<div class="pg-n">${esc(m.prenom)}</div>`;
    for(const d of days){const c=cellule(m.id,d,idx),iv=iidx.get(m.id+'|'+d),ni=iv?Math.max(iv.dejeuner|0,iv.diner|0):0;(cells[d]=cells[d]||[]).push([m.id,c]);
      const glyph=c.statut==='present'?CHECK:c.statut==='absent'?'–':c.statut==='partiel'?glyphPartiel(c.periodes):'';
      g+=`<button class="pc st-${c.statut}${c.src==='saisie'?' ex':''}${c.commentaire?' cm':''}${d===t?' today':''}" data-act="pres" data-m="${esc(m.id)}" data-j="${d}" aria-label="${esc(m.prenom)}, ${esc(jourLong(d))} : ${esc(libPres(c.statut==='nr'?{statut:'nr'}:c))}${ni?', avec '+ni+' invité'+(ni>1?'s':''):''}">${glyph}${ni?`<i class="pinv">+${ni}</i>`:''}${(()=>{const n=tocc.filter(oc=>oc.jour===d&&(oc.o.responsables||[]).includes(m.id)&&!faitPar(oc,m.id)).length;return n?`<i class="ptask${d<t?' late':''}" data-act="taches-de" data-m="${esc(m.id)}" data-j="${d}" role="button" aria-label="${n} tâche${n>1?'s':''}">${n}</i>`:''})()}</button>`}
  }
  const ocs=occSemaine(w);
  g+=`<div class="pg-n pg-r">Évén.</div>`+days.map(d=>{const l=ocs.filter(o=>o.date<=d&&o.fin>=d);
    return `<button class="pg-c pg-e${d===t?' today':''}" data-act="ev-day" data-j="${d}" aria-label="${l.length} événement${l.length>1?'s':''}, ${esc(jourLong(d))}"><span class="ev-dots">${l.slice(0,4).map(o=>`<i style="background:${catOf(o.o.categorie)[2]}"></i>`).join('')}</span></button>`}).join('');
  if(ms.length){
    for(const [r,l] of [['dejeuner','Déj.'],['diner','Dîner']]){
      g+=`<div class="pg-n pg-r">${l}</div>`+days.map(d=>{const cs=cells[d]||[],n=convives(d,r,cs,iidx),nr=cs.filter(([,c])=>c.statut==='nr').length,f=iidx.get(FOYER+'|'+d);
        return `<button class="pg-c${d===t?' today':''}${f&&(f[r]|0)?' fx':''}" data-act="repas" data-j="${d}" aria-label="${l} ${esc(jourLong(d))} : ${n} convive${n>1?'s':''}">${n}</button>`}).join('');
    }
  }
  g+='</div>';
  return `<div class="navrow"><div class="r"><button class="iconbtn" data-act="ev-new" aria-label="Ajouter un événement">${plusIcon}</button></div></div>
  <div class="ltitle">Planning</div><div class="lsub">Présences de la semaine${Store.isShared()?` · <span class="sync">${esc(Store.statusText())}</span>`:''}</div>
  <div class="weeknav"><button class="iconbtn" data-act="wk" data-d="-7" aria-label="Semaine précédente">‹</button>
    <span class="wk-l">${debut} – ${fin}</span>
    <button class="iconbtn" data-act="wk" data-d="7" aria-label="Semaine suivante">›</button>
    ${w!==mondayOf(t)?`<button class="txtbtn" data-act="wk-now">Aujourd'hui</button>`:''}</div>
  <section class="sec">${ms.length?g:`<div class="emptycard">Ajoutez les membres du foyer dans Réglages.</div>`}</section>
  <section class="sec"><div class="sec-h">Événements de la semaine</div>${evListe(w)}</section>
  <div style="height:24px"></div>`;
}
function viewHistorique(){
  const hs=(D.historique||[]).slice(0,200);
  return `<div class="navrow"><button class="back" data-act="hist-back"><svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10l8 8"/></svg> Réglages</button></div>
  <div class="ltitle">Historique</div><div class="lsub">Vous pouvez annuler vos propres modifications.</div>
  <section class="sec">${hs.length?`<div class="group">${hs.map(histRow).join('')}</div>`:'<div class="emptycard">Aucune modification pour l\'instant.</div>'}</section><div style="height:24px"></div>`;
}
function openPres(mid,jour){
  const c=cellule(mid,jour),v=invDe(mid,jour)||{dejeuner:0,diner:0};
  openSheet('pres',{membre:mid,jour,statut:c.statut==='nr'?'':c.statut,periodes:[...c.periodes],commentaire:c.commentaire,src:c.src,init:JSON.stringify([c.statut==='nr'?'':c.statut,c.periodes,c.commentaire]),
    dejeuner:v.dejeuner|0,diner:v.diner|0});
}
function viewMenus(){
  ensureMembres();
  const w=S.week||(S.week=mondayOf(todayD())),t=todayD(),ms=membresP(),days=[0,1,2,3,4,5,6].map(i=>addD(w,i));
  const idx=new Map((D.presences||[]).map(p=>[p.membre+'|'+p.jour,p])),iidx=new Map((D.invites||[]).map(v=>[v.membre+'|'+v.jour,v]));
  const fin=parseD(days[6]).toLocaleDateString('fr-FR',{day:'numeric',month:'long'});
  const debut=parseD(w).getMonth()===parseD(days[6]).getMonth()?parseD(w).getDate():parseD(w).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  const ligne=(d,r,l,cs)=>{const m=menuDe(d,r),n=convives(d,r,cs,iidx);
    return `<div class="row" role="button" tabindex="0" data-act="repas" data-j="${d}"><span class="rt"><span class="rs">${l} · ${n} convive${n>1?'s':''}</span><span class="rn${m?'':' vide'}">${m?esc(m):'Ajouter un menu'}</span></span><span class="chev" aria-hidden="true">›</span></div>`};
  return `<div class="navrow"></div><div class="ltitle">Menus</div><div class="lsub">Déjeuner et dîner de la semaine</div>
  <div class="weeknav"><button class="iconbtn" data-act="mwk" data-d="-7" aria-label="Semaine précédente">‹</button>
    <span class="wk-l">${debut} – ${fin}</span>
    <button class="iconbtn" data-act="mwk" data-d="7" aria-label="Semaine suivante">›</button>
    ${w!==mondayOf(t)?`<button class="txtbtn" data-act="wk-now">Aujourd'hui</button>`:''}</div>
  ${days.map(d=>{const cs=ms.map(m=>[m.id,cellule(m.id,d,idx)]);return `<section class="sec"><div class="sec-h"${d===t?' style="color:var(--accent)"':''}>${esc(jourLong(d))}${d===t?" · aujourd'hui":''}</div><div class="group">${ligne(d,'dejeuner','Déjeuner',cs)}${ligne(d,'diner','Dîner',cs)}</div></section>`}).join('')}
  <div style="height:24px"></div>`;
}
function openRepas(jour,menus){const v=invDe(FOYER,jour)||{dejeuner:0,diner:0,commentaire:''};openSheet('repas',{jour,menus:!!menus,dejeuner:v.dejeuner|0,diner:v.diner|0,commentaire:v.commentaire||'',menu_dejeuner:menuDe(jour,'dejeuner'),menu_diner:menuDe(jour,'diner')})}
function presModifiee(d){return JSON.stringify([d.statut,d.periodes,d.commentaire])!==d.init}
function savePres(d){
  saveInv(d.membre,d.jour,d.dejeuner|0,d.diner|0);
  if(!presModifiee(d))return true;
  if(!d.statut){$('f-err').textContent='Choisissez Présent, Absent ou Partiel';return false}
  if(d.statut==='partiel'&&!d.periodes.length){$('f-err').textContent='Cochez au moins une période';return false}
  if(!presModifiee(d))return true;
  const o={membre:d.membre,jour:d.jour,statut:d.statut,periodes:d.statut==='partiel'?PERIODES.map(p=>p[0]).filter(p=>d.periodes.includes(p)):[],commentaire:(d.commentaire||'').trim()};
  const i=D.presences.findIndex(x=>x.membre===o.membre&&x.jour===o.jour);i>=0?D.presences[i]=o:D.presences.push(o);
  save();return true;
}
const FOYER='_foyer';
const menuDe=(jour,r)=>((D.repas||[]).find(x=>x.jour===jour&&x.repas===r)||{}).menu||'';
function saveMenus(jour,dej,din){let chg=false;
  for(const [r,v] of [['dejeuner',dej],['diner',din]]){const t=(v||'').trim();if(t===menuDe(jour,r))continue;chg=true;
    D.repas=(D.repas||[]).filter(x=>!(x.jour===jour&&x.repas===r));if(t)D.repas.push({jour,repas:r,menu:t})}
  if(chg)save();
}
const invDe=(mid,jour,iidx)=>iidx?iidx.get(mid+'|'+jour):(D.invites||[]).find(x=>x.membre===mid&&x.jour===jour);
function convives(jour,r,cellsDuJour,iidx){
  let n=0;for(const [mid,c] of cellsDuJour)if(auRepas(c,r)){n++;const v=invDe(mid,jour,iidx);if(v)n+=v[r]|0}
  const f=invDe(FOYER,jour,iidx);return n+(f?f[r]|0:0);
}
function saveInv(membre,jour,dejeuner,diner,commentaire){
  const cur=invDe(membre,jour)||{dejeuner:0,diner:0,commentaire:''};commentaire=(commentaire??cur.commentaire??'').trim();
  if((cur.dejeuner|0)===dejeuner&&(cur.diner|0)===diner&&(cur.commentaire||'')===commentaire)return;
  D.invites=(D.invites||[]).filter(x=>!(x.membre===membre&&x.jour===jour));
  if(dejeuner||diner||commentaire)D.invites.push({membre,jour,dejeuner,diner,commentaire});
  save();
}
const stepN=(k,v,act)=>`<span class="stepper"><button data-act="${act}" data-k="${k}" data-n="-1" aria-label="Moins">−</button><b>${v}</b><button data-act="${act}" data-k="${k}" data-n="1" aria-label="Plus">+</button></span>`;
const semaineVide=()=>Object.fromEntries([1,2,3,4,5,6,7].map(j=>[j,{statut:'nr',periodes:[]}]));

/* ---------- Planning familial : événements ---------- */
const CATS=[['anniversaire','Anniversaire','#D4537E'],['medical','Rendez-vous médical','#E24B4A'],['sport','Activité sportive','#1D9E75'],['ecole','École','#378ADD'],
  ['loisirs','Sortie, loisirs','#E08A1E'],['travail','Travail','#7A7873'],['vacances','Vacances, déplacement','#7F77DD'],['visite','Visite, invitation','#D85A30'],['autre','Autre','#8C8B86']];
const catOf=k=>CATS.find(c=>c[0]===k)||CATS[CATS.length-1];
const REPET=[['none','Jamais'],['daily','Chaque jour'],['weekly','Chaque semaine'],['biweekly','Toutes les 2 semaines'],['monthly','Chaque mois'],['yearly','Chaque année']];
const diffD=(a,b)=>Math.round((parseD(b)-parseD(a))/864e5);
const evDe=id=>(D.evenements||[]).find(e=>e.id===id);
const repetKey=r=>!r||!r.freq||r.freq==='none'?'none':r.freq==='weekly'&&(r.interval|0)===2?'biweekly':r.freq;
function occurrences(ev,from,to){
  const r=ev.recurrence||{freq:'none'},dur=Math.max(0,diffD(ev.debut,ev.fin||ev.debut)),res=[];
  const push=d=>{const ex=(ev.exceptions||{})[d];if(ex==='annule')return;const f=addD(d,dur);if(f<from||d>to)return;
    res.push({ev,date:d,fin:f,o:ex&&typeof ex==='object'?{...ev,...ex}:ev})};
  if(!r.freq||r.freq==='none'){push(ev.debut);return res}
  const until=r.jusqu&&r.jusqu<to?r.jusqu:to,start=addD(from,-dur),iv=Math.max(1,r.interval|0||1);
  if(until<ev.debut)return res;
  if(r.freq==='daily'){let k=Math.max(0,Math.ceil(diffD(ev.debut,start)/iv));for(let d=addD(ev.debut,k*iv);d<=until;d=addD(d,iv))push(d)}
  else if(r.freq==='weekly'){const js=(r.jours&&r.jours.length?r.jours:[dowOf(ev.debut)]),w0=mondayOf(ev.debut);
    for(let w=mondayOf(start<ev.debut?ev.debut:start);w<=until;w=addD(w,7)){if((diffD(w0,w)/7)%iv)continue;
      for(const j of [...js].sort())if(true){const d=addD(w,j-1);if(d>=ev.debut&&d<=until&&d>=start)push(d)}}}
  else if(r.freq==='monthly'||r.freq==='yearly'){const b=parseD(ev.debut),day=b.getDate();let y=parseD(start<ev.debut?ev.debut:start).getFullYear(),m=r.freq==='yearly'?b.getMonth():parseD(start<ev.debut?ev.debut:start).getMonth();
    for(let n=0;n<600;n++){const last=new Date(y,m+1,0).getDate(),d=isoD(new Date(y,m,Math.min(day,last)));if(d>until)break;
      const steps=r.freq==='yearly'?(y-b.getFullYear()):((y-b.getFullYear())*12+m-b.getMonth());
      if(d>=ev.debut&&d>=start&&steps%iv===0)push(d);
      if(r.freq==='yearly')y++;else{m++;if(m>11){m=0;y++}}}}
  return res;
}
function occSemaine(w){const fin=addD(w,6);return (D.evenements||[]).flatMap(e=>occurrences(e,w,fin)).sort((a,b)=>a.date.localeCompare(b.date)||String(a.o.journee===false?a.o.heure_debut:'').localeCompare(String(b.o.journee===false?b.o.heure_debut:'')))}
const quiTxt=ids=>!ids||!ids.length?'Toute la famille':ids.map(prenomOf).join(', ');
const heureTxt=o=>o.journee===false?(o.heure_debut||'')+(o.heure_fin?'–'+o.heure_fin:''):'Journée';
function evRow(oc){const o=oc.o,c=catOf(o.categorie),multi=oc.fin!==oc.date;
  return `<div class="row" role="button" tabindex="0" data-act="ev-open" data-id="${esc(oc.ev.id)}" data-d="${oc.date}"><span class="evbar" style="background:${c[2]}"></span>
    <span class="rt"><span class="rn">${esc(o.titre)}${repetKey(oc.ev.recurrence)!=='none'?' <span class="rep" aria-label="se répète">↻</span>':''}</span>
    <span class="rs">${multi?`du ${esc(jourCourt(oc.date))} au ${esc(jourCourt(oc.fin))}`:esc(heureTxt(o))} · ${esc(quiTxt(o.membres))}${o.lieu?' · '+esc(o.lieu):''}</span></span><span class="chev" aria-hidden="true">›</span></div>`}
function evListe(w){
  const ocs=occSemaine(w);if(!ocs.length)return `<div class="emptycard">Aucun événement cette semaine. Touchez + pour en ajouter.</div>`;
  const parJour=new Map();for(const oc of ocs){const d=oc.date<w?w:oc.date;(parJour.get(d)||parJour.set(d,[]).get(d)).push(oc)}
  return [...parJour].sort().map(([d,l])=>`<div class="sec-h" style="padding-top:10px">${esc(jourLong(d))}</div><div class="group">${l.map(evRow).join('')}</div>`).join('');
}
function evDraft(oc){
  if(!oc)return{id:'',occ:null,titre:'',categorie:'autre',journee:true,heure_debut:'',heure_fin:'',debut:S.evDay||todayD(),fin:S.evDay||todayD(),lieu:'',description:'',membres:[],repet:'none',jours:[],jusqu:''};
  const o=oc.o,r=oc.ev.recurrence||{freq:'none'};
  return{id:oc.ev.id,occ:oc.date,titre:o.titre,categorie:o.categorie,journee:o.journee!==false,heure_debut:o.heure_debut||'',heure_fin:o.heure_fin||'',debut:oc.date,fin:oc.fin,
    lieu:o.lieu||'',description:o.description||'',membres:[...(o.membres||[])],repet:repetKey(r),jours:[...(r.jours||[])],jusqu:r.jusqu||''};
}
function evChamps(d){
  const k=d.repet,rec=k==='none'?{freq:'none'}:{freq:k==='biweekly'?'weekly':k,interval:k==='biweekly'?2:1,
    jours:(k==='weekly'||k==='biweekly')?(d.jours.length?[...d.jours].sort():[dowOf(d.debut)]):[],jusqu:d.jusqu||null};
  return{titre:d.titre.trim(),categorie:d.categorie,journee:d.journee,heure_debut:d.journee?'':d.heure_debut,heure_fin:d.journee?'':d.heure_fin,
    debut:d.debut,fin:d.fin&&d.fin>d.debut?d.fin:d.debut,lieu:(d.lieu||'').trim(),description:(d.description||'').trim(),membres:[...d.membres],recurrence:rec};
}
const SIMPLE=['titre','categorie','journee','heure_debut','heure_fin','lieu','description','membres'];
function premiereOccDepuis(ev,jour){const oc=occurrences(ev,jour,addD(jour,800))[0];return oc?oc.date:null}
const TSIMPLE=['titre','categorie','heure','responsables','obligatoire','urgente','description'];
const cfgPortee=k=>k==='t'?{arr:'taches',simple:TSIMPLE,move:true,nom:'Cette tâche'}:{arr:'evenements',simple:SIMPLE,move:false,nom:'Cet événement'};
function couper(ev,a,F,arr){ // la série s'arrête la veille de « a » ; une nouvelle série reprend à partir de « a »
  const apres=o=>Object.fromEntries(Object.entries(o||{}).filter(([k])=>k>=a)),avant=o=>Object.fromEntries(Object.entries(o||{}).filter(([k])=>k<a));
  const nv={id:uid(),...F,exceptions:apres(ev.exceptions)};if(ev.faits){nv.faits=apres(ev.faits);ev.faits=avant(ev.faits)}
  ev.recurrence={...(ev.recurrence||{}),jusqu:addD(a,-1)};ev.exceptions=avant(ev.exceptions);
  D[arr||'evenements'].push(nv);
}
function appliquerPortee(portee){
  const p=S.evPending,c=cfgPortee(p.kind),list=D[c.arr],ev=list.find(x=>x.id===p.id);if(!ev)return;const F=p.F,occ=p.occ;
  if(p.action==='save'){
    if(portee==='one'){
      const moved=F.debut!==occ,rep=repetKey(F.recurrence)!==repetKey(ev.recurrence),dur=!c.move&&F.fin!==addD(occ,diffD(ev.debut,ev.fin));
      if(rep||(moved&&!c.move)||dur){ev.exceptions={...(ev.exceptions||{}),[occ]:'annule'};list.push({id:uid(),...F,recurrence:{freq:'none'},exceptions:{},...(c.move?{faits:{}}:{})})}
      else{const o={};for(const k of c.simple)o[k]=F[k];if(c.move&&moved)o.date=F.debut;ev.exceptions={...(ev.exceptions||{}),[occ]:o}}
    }else if(portee==='next'){if(occ<=ev.debut)Object.assign(ev,F);else couper(ev,occ,F,c.arr)}
    else{const a=ev.debut<todayD()?premiereOccDepuis(ev,todayD()):ev.debut;
      const G={...F,debut:occ===ev.debut?F.debut:ev.debut,fin:addD(occ===ev.debut?F.debut:ev.debut,diffD(F.debut,F.fin))};
      if(!a||a<=ev.debut)Object.assign(ev,G);else couper(ev,a,{...G,debut:a,fin:addD(a,diffD(F.debut,F.fin))},c.arr)}
  }else{
    if(portee==='one')ev.exceptions={...(ev.exceptions||{}),[occ]:'annule'};
    else if(portee==='next'){if(occ<=ev.debut)D[c.arr]=list.filter(e=>e!==ev);else ev.recurrence={...ev.recurrence,jusqu:addD(occ,-1)}}
    else{if(ev.debut<todayD())ev.recurrence={...ev.recurrence,jusqu:addD(todayD(),-1)};else D[c.arr]=list.filter(e=>e!==ev)}
  }
  S.evPending=null;save();
}

/* ---------- Planning familial : tâches ---------- */
const TCATS=[['menage','Ménage et entretien','#1D9E75'],['courses','Courses','#378ADD'],['cuisine','Cuisine','#E08A1E'],['linge','Linge','#7F77DD'],['quotidien','Vie quotidienne','#D4537E'],['organisation','Organisation familiale','#7A7873']];
const tcatOf=k=>TCATS.find(c=>c[0]===k)||TCATS[0];
const tacheDe=id=>(D.taches||[]).find(t=>t.id===id);
function tOcc(t,from,to){return occurrences({...t,fin:t.debut},addD(from,-90),addD(to,90)).map(oc=>({...oc,jour:oc.o.date||oc.date})).filter(oc=>oc.jour>=from&&oc.jour<=to)}
const partsDe=o=>o.responsables&&o.responsables.length?o.responsables:['_'];
const faitPar=(oc,m)=>((oc.ev.faits||{})[oc.date]||{})[m];
const fini=oc=>partsDe(oc.o).every(m=>faitPar(oc,m));
const enRetard=oc=>oc.o.obligatoire!==false&&!fini(oc)&&oc.jour<todayD();
function tachesEnAttente(){const t=todayD();return (D.taches||[]).flatMap(x=>tOcc(x,addD(t,-60),t)).filter(oc=>!fini(oc)&&(oc.jour===t||enRetard(oc))).length}
function tRow(oc){
  const o=oc.o,c=tcatOf(o.categorie),late=enRetard(oc),ps=partsDe(o);
  const tags=(o.urgente?'<span class="tag red">urgent</span>':'')+(late?'<span class="tag red">en retard</span>':'')+(o.obligatoire===false?'<span class="tag">facultative</span>':'')+(!(o.responsables||[]).length?'<span class="tag warn">à attribuer</span>':'');
  const qui=(o.responsables||[]).length?o.responsables.map(prenomOf).join(', '):'Personne';
  const parts=ps.map(m=>{const f=faitPar(oc,m),nom=m==='_'?'':prenomOf(m);
    return `<button class="tp${f?' on':''}" data-act="t-fait" data-id="${esc(oc.ev.id)}" data-d="${oc.date}" data-m="${esc(m)}" aria-pressed="${!!f}" aria-label="${m==='_'?'Tâche faite':esc(nom)+' : fait'}">${f?CHECK:esc(m==='_'?'':nom[0]||'?')}</button>`}).join('');
  return `<div class="row task${late?' late':''}${fini(oc)?' done':''}"><span class="evbar" style="background:${c[2]}"></span>
    <span class="rt" role="button" tabindex="0" data-act="t-open" data-id="${esc(oc.ev.id)}" data-d="${oc.date}"><span class="rn wrap">${esc(o.titre)}${repetKey(oc.ev.recurrence)!=='none'?' <span class="rep" aria-label="se répète">↻</span>':''}${tags}</span>
    <span class="rs">${o.heure?esc(o.heure)+' · ':''}${esc(qui)}${oc.jour!==oc.date?' · reportée du '+esc(jourCourt(oc.date)):''}</span></span><span class="tparts">${parts}</span></div>`;
}
function viewTaches(){
  const f=S.tf||(S.tf={m:'',done:false,j:null}),t=todayD(),ms=membresP();
  const from=f.j||addD(t,f.done?-30:-60),to=f.j||addD(t,f.done?0:14);
  let ocs=(D.taches||[]).flatMap(x=>tOcc(x,from,to));
  if(f.m)ocs=ocs.filter(oc=>f.m==='_'?!(oc.o.responsables||[]).length:(oc.o.responsables||[]).includes(f.m));
  ocs=ocs.filter(oc=>f.done?fini(oc):!fini(oc)).sort((a,b)=>a.jour.localeCompare(b.jour)||(b.o.urgente-a.o.urgente)||String(a.o.heure||'99').localeCompare(String(b.o.heure||'99')));
  const groupes=new Map();for(const oc of ocs){const g=!f.done&&oc.jour<t?'En retard':oc.jour===t?"Aujourd'hui":oc.jour===addD(t,1)?'Demain':jourLong(oc.jour);(groupes.get(g)||groupes.set(g,[]).get(g)).push(oc)}
  const chip=(v,l)=>`<button class="chip" data-act="tf-m" data-m="${esc(v)}" aria-pressed="${f.m===v}">${esc(l)}</button>`;
  return `<div class="navrow"><div class="r"><button class="iconbtn" data-act="t-new" aria-label="Ajouter une tâche">${plusIcon}</button></div></div>
  <div class="ltitle">Tâches</div><div class="lsub">${f.j?'Le '+esc(jourLong(f.j).toLowerCase())+' · <button class="txtbtn" style="font-size:13px" data-act="tf-j">voir tous les jours</button>':f.done?'Terminées ces 30 derniers jours':'En retard et 15 prochains jours'}</div>
  <div class="chips">${chip('','Tous')}${ms.map(m=>chip(m.id,m.prenom)).join('')}${chip('_','À attribuer')}</div>
  <div class="segw" style="padding-top:10px"><div class="seg" role="group" aria-label="État"><button data-act="tf-done" data-v="" aria-pressed="${!f.done}">À faire</button><button data-act="tf-done" data-v="1" aria-pressed="${f.done}">Terminées</button></div></div>
  ${groupes.size?[...groupes].map(([g,l])=>`<section class="sec"><div class="sec-h"${g==='En retard'?' style="color:var(--danger)"':''}>${esc(g)}</div><div class="group">${l.map(tRow).join('')}</div></section>`).join('')
    :`<section class="sec"><div class="emptycard">${f.done?'Aucune tâche terminée sur cette période.':'Rien à faire. Touchez + pour ajouter une tâche.'}</div></section>`}
  <div style="height:24px"></div>`;
}
function tDraft(oc){
  const f=S.tf||{};
  if(!oc)return{id:'',occ:null,titre:'',categorie:'menage',debut:f.j||todayD(),heure:'',responsables:f.m&&f.m!=='_'?[f.m]:[],obligatoire:true,urgente:false,description:'',repet:'none',jours:[],jusqu:''};
  const o=oc.o,r=oc.ev.recurrence||{freq:'none'};
  return{id:oc.ev.id,occ:oc.date,titre:o.titre,categorie:o.categorie,debut:oc.jour,heure:o.heure||'',responsables:[...(o.responsables||[])],obligatoire:o.obligatoire!==false,urgente:!!o.urgente,
    description:o.description||'',repet:repetKey(r),jours:[...(r.jours||[])],jusqu:r.jusqu||''};
}
function tChamps(d){const r=evChamps({...d,fin:d.debut,journee:true,lieu:'',membres:[]}).recurrence;
  return{titre:d.titre.trim(),categorie:d.categorie,debut:d.debut,fin:d.debut,heure:d.heure||'',responsables:[...d.responsables],obligatoire:d.obligatoire,urgente:d.urgente,description:(d.description||'').trim(),recurrence:r}}

/* ---------- Notifications (rappels de tâches) ---------- */
const pushPossible=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const installee=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
async function empreinte(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join('')}
function cleVapid(b64){const p='='.repeat((4-b64.length%4)%4),s=atob((b64+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from([...s].map(c=>c.charCodeAt(0)))}
const PREFS0={veille:true,jour:true,retard:true,silence_debut:'22:00',silence_fin:'07:00'};
async function pushEtat(){
  if(!pushPossible())return{etat:'impossible'};
  if(!installee()&&/iPhone|iPad/.test(navigator.userAgent))return{etat:'installer'};
  if(Notification.permission==='denied')return{etat:'bloque'};
  const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();
  if(!sub)return{etat:'inactif'};
  const id=await empreinte(sub.endpoint);let row=null;try{row=await Store.pushGet(id)}catch(e){}
  return row?{etat:'actif',sub,id,row}:{etat:'inactif',sub};
}
function notifSection(){setTimeout(remplirNotif,0);return `<section class="sec"><div class="sec-h">Notifications</div><div id="notif"><div class="emptycard">Chargement…</div></div></section>`}
async function remplirNotif(){
  const el=$('notif');if(!el)return;let e;try{e=await pushEtat()}catch(x){e={etat:'impossible'}}S.notif=e;
  const moi=(membresP().find(m=>m.prenom.toLowerCase()===Store.prenom().toLowerCase())||{}).id||'';
  const choixMembre=sel=>`<div class="f-row sel"><label for="n-membre">Je suis</label><select id="n-membre" data-npref="membre_id"><option value="">Choisir…</option>${membresP().map(m=>`<option value="${esc(m.id)}"${m.id===sel?' selected':''}>${esc(m.prenom)}</option>`).join('')}</select></div>`;
  let h='';
  if(e.etat==='impossible')h=`<div class="emptycard">Ce navigateur ne permet pas de recevoir des notifications.</div>`;
  else if(e.etat==='installer')h=`<div class="emptycard">Pour recevoir les rappels sur l'iPhone, ouvrez Home depuis son icône sur l'écran d'accueil (Safari → Partager → Sur l'écran d'accueil), puis revenez ici.</div>`;
  else if(e.etat==='bloque')h=`<div class="emptycard">Les notifications sont bloquées pour Home. Autorisez-les dans les Réglages de l'iPhone → Notifications → Home, puis revenez ici.</div>`;
  else if(e.etat==='inactif'){S.nMembre=S.nMembre||moi;h=`<div class="f-group">${choixMembre(S.nMembre)}</div><div class="hint">Les rappels concernent les tâches de cette personne.</div>
    <div class="group" style="margin-top:10px"><button class="addq" data-act="n-on"><span class="plus">🔔</span><span>Activer les rappels de tâches</span></button></div>`}
  else{const p={...PREFS0,...(e.row.prefs||{})},tg=(k,l)=>`<div class="f-row"><label style="width:auto;flex:1">${l}</label><div class="seg" style="width:150px"><button data-act="n-pref" data-k="${k}" data-v="1" aria-pressed="${p[k]!==false}">Oui</button><button data-act="n-pref" data-k="${k}" data-v="" aria-pressed="${p[k]===false}">Non</button></div></div>`;
    h=`<div class="f-group">${choixMembre(e.row.membre_id||'')}
      ${tg('veille','La veille à 19 h')}${tg('jour','Le jour même (1 h avant, ou 8 h)')}${tg('retard','Chaque matin si en retard')}
      <div class="f-row"><label for="n-sd">Silence de</label><input id="n-sd" type="time" data-npref="silence_debut" value="${esc(p.silence_debut)}"></div>
      <div class="f-row"><label for="n-sf">à</label><input id="n-sf" type="time" data-npref="silence_fin" value="${esc(p.silence_fin)}"></div></div>
      <div class="hint">Pendant la plage silencieuse, les rappels attendent sa fin. Réglages propres à ce téléphone.</div>
      ${S.nDiag?`<div class="hint" style="color:var(--danger);user-select:text;-webkit-user-select:text">Diagnostic : ${esc(S.nDiag)}</div>`:''}
      <div class="group" style="margin-top:10px"><button class="addq" data-act="n-test"><span class="plus">↗</span><span>Envoyer une notification d'essai</span></button>
      <button class="addq" data-act="n-off" style="color:var(--danger)"><span class="plus">×</span><span>Désactiver sur ce téléphone</span></button></div>`}
  el.innerHTML=h;
}
async function pushMaj(patch){const e=S.notif;if(!e||e.etat!=='actif')return;
  const row={...e.row,...patch};if(patch.prefs)row.prefs={...PREFS0,...(e.row.prefs||{}),...patch.prefs};
  try{await Store.pushSave({id:row.id,membre_id:row.membre_id||null,endpoint:row.endpoint,p256dh:row.p256dh,auth:row.auth,prefs:row.prefs});e.row=row;toast('Enregistré')}catch(x){toast("Impossible d'enregistrer. Vérifiez la connexion.")}
  remplirNotif()}
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.type==='ouvrir'&&!S.gate)go(()=>{S.tab='taches';S.tf={m:'',done:false,j:null}})});

/* ---------- Où est mon téléphone ? ---------- */
const MOTIFS={heure:'Heure fixe',appli:"Ouverture d'une appli",depart:'Départ de la maison',arrivee:'Arrivée à la maison',chargeur:'Chargeur débranché',voiture:'Voiture connectée',zypan:'SMS ZYPAN',manuel:'Envoi manuel'};
const motifTxt=m=>{m=String(m||'manuel');if(m.startsWith('batterie'))return'Batterie sous '+(m.match(/\d+/)||['?'])[0]+' %';return MOTIFS[m]||m};
const ilya=iso=>{const n=Math.round((Date.now()-new Date(iso).getTime())/6e4);if(n<1)return"à l'instant";if(n<60)return`il y a ${n} min`;const h=Math.floor(n/60);return`il y a ${h} h${n%60?' '+String(n%60).padStart(2,'0'):''}`};
const heureTxt2=iso=>new Date(iso).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
const urlPlans=p=>`https://maps.apple.com/?ll=${p.lat},${p.lon}&q=${encodeURIComponent('Mon téléphone')}`;
const urlItin=p=>`https://maps.apple.com/?daddr=${p.lat},${p.lon}`;
async function empreinteComplete(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function chargerCarte(){return new Promise((ok,ko)=>{if(window.L)return ok();
  const c=document.createElement('link');c.rel='stylesheet';c.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';document.head.appendChild(c);
  const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';s.onload=ok;s.onerror=ko;document.head.appendChild(s)})}
function viewTelephone(){
  const head=`<div class="navrow"><button class="back" data-act="tel-back"><svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10l8 8"/></svg> Réglages</button>
    <div class="r"><button class="txtbtn" data-act="tel-refresh">Actualiser</button></div></div>
  <div class="ltitle sm">Où est mon téléphone ?</div><div class="lsub">Positions des 8 dernières heures</div>`;
  if(!Store.isShared())return head+`<section class="sec"><div class="emptycard">Disponible une fois Home connectée à Supabase (mode partagé).</div></section>`;
  setTimeout(remplirTel,0);
  return head+`<div id="telmap" class="telmap" hidden></div><div id="tel"><section class="sec"><div class="emptycard">Chargement…</div></section></div><div style="height:24px"></div>`;
}
async function remplirTel(){
  const el=$('tel');if(!el)return;
  clearTimeout(S.telTimer);S.telTimer=setTimeout(()=>{if(S.tab==='reglages'&&S.rview==='tel')remplirTel()},60000);
  let pos=[],j=null;
  try{[pos,j]=await Promise.all([Store.telPositions(),Store.telJeton()])}catch(e){el.innerHTML=`<section class="sec"><div class="emptycard">Impossible de lire les positions. Vérifiez la connexion, puis touchez « Actualiser ».</div></section>`;return}
  S.telData={pos,j};const last=pos[0];
  let h='';
  if(last)h+=`<section class="sec"><div class="sec-h">Dernière position</div><div class="group">
      <div class="row ro"><span class="th" style="--u:var(--accent)">📍</span><span class="rt"><span class="rn">${esc(ilya(last.quand))} · ${esc(heureTxt2(last.quand))}</span>
      <span class="rs">${esc(motifTxt(last.motif))}${last.batterie!=null?' · batterie '+last.batterie+' %':''}</span></span></div></div>
      <div class="btnrow"><a class="btn sec" href="${urlItin(last)}" target="_blank" rel="noopener">Itinéraire</a><a class="btn sec" href="https://www.icloud.com/find" target="_blank" rel="noopener">Faire sonner</a></div>
      <div class="hint">Ou envoyez <b>ZYPAN</b> par SMS au téléphone, depuis n'importe quel téléphone : il parle à voix haute et répond avec sa position.</div></section>
    <section class="sec"><div class="sec-h">Trace des 8 dernières heures</div><div class="group">${pos.map(p=>`<a class="row" href="${urlPlans(p)}" target="_blank" rel="noopener"><span class="rt"><span class="rn">${esc(heureTxt2(p.quand))} · ${esc(motifTxt(p.motif))}</span>
      <span class="rs">${p.batterie!=null?'Batterie '+p.batterie+' % · ':''}voir dans Plans</span></span><span class="chev" aria-hidden="true">›</span></a>`).join('')}</div></section>`;
  else h+=`<section class="sec"><div class="emptycard">Aucune position reçue ces 8 dernières heures.${j?'':' Le raccourci de l\'iPhone n\'est pas encore installé.'}</div></section>`;
  h+=`<section class="sec"><div class="sec-h">Raccourci de l'iPhone</div><div class="group"><div class="row ro"><span class="rt">
      <span class="rn">${j?'Jeton actif':'Aucun jeton'}</span><span class="rs">${j?`Créé le ${esc(new Date(j.cree).toLocaleDateString('fr-FR'))}${j.cree_par?' par '+esc(j.cree_par):''} · ${j.dernier_envoi?'dernier envoi '+esc(ilya(j.dernier_envoi)):'aucun envoi reçu'}`:'Le raccourci ne peut pas encore envoyer la position.'}</span></span></div>
      <button class="addq" data-act="tel-jeton"${S.armed==='tel'?' style="color:var(--danger)"':''}><span class="plus">${j?'↻':'+'}</span><span>${!j?'Créer le jeton du raccourci':S.armed==='tel'?"Confirmer : l'ancien raccourci ne pourra plus envoyer":'Remplacer le jeton'}</span></button></div>
    ${S.telNew?`<div class="tokbox"><div class="f-label" style="padding-top:0">Adresse d'envoi</div><code id="tel-url">${esc(window.COURSES_CONFIG.supabaseUrl)}/functions/v1/position</code><button class="txtbtn" data-act="tel-copy" data-k="tel-url">Copier</button>
      <div class="f-label">Jeton (à copier maintenant : il ne sera plus affiché)</div><code id="tel-tok">${esc(S.telNew)}</code><button class="txtbtn" data-act="tel-copy" data-k="tel-tok">Copier</button></div>`:''}
    <div class="hint">Le guide pas à pas d'installation des raccourcis sur l'iPhone est fourni à part. Le jeton est comme un mot de passe : ne le partagez pas.</div></section>`;
  el.innerHTML=h;
  const mapEl=$('telmap');if(!mapEl)return;
  if(!pos.length){mapEl.hidden=true;return}
  try{await chargerCarte()}catch(e){mapEl.hidden=true;return}
  if(!$('telmap'))return;mapEl.hidden=false;
  if(S.telMap){try{S.telMap.remove()}catch(e){}}
  const m=L.map(mapEl,{zoomControl:true});S.telMap=m;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
  const pts=[...pos].reverse().map(p=>[p.lat,p.lon]);
  if(pts.length>1)L.polyline(pts,{color:'#1E7A4C',weight:3,opacity:.6}).addTo(m);
  pos.slice(1).forEach(p=>L.circleMarker([p.lat,p.lon],{radius:5,color:'#1E7A4C',weight:2,fillColor:'#fff',fillOpacity:1}).bindPopup(`${heureTxt2(p.quand)} · ${motifTxt(p.motif)}`).addTo(m));
  L.circleMarker([last.lat,last.lon],{radius:9,color:'#fff',weight:3,fillColor:'#D2372C',fillOpacity:1}).bindPopup(`Dernière position · ${heureTxt2(last.quand)}`).addTo(m);
  if(pts.length>1)m.fitBounds(pts,{padding:[30,30],maxZoom:17});else m.setView(pts[0],16);
}

/* Réglages */
function membresSection(){ensureMembres();return `<section class="sec"><div class="sec-h">Membres du planning</div><div class="group">${membresP().map(m=>`<div class="row" role="button" tabindex="0" data-act="membre-edit" data-id="${esc(m.id)}"><span class="th" style="--u:var(--accent)">${esc(m.prenom[0]||'?')}</span><span class="rt"><span class="rn">${esc(m.prenom)}</span></span><span class="chev" aria-hidden="true">›</span></div>`).join('')}
    <button class="addq" data-act="membre-add"><span class="plus">+</span><span>Ajouter un membre</span></button></div><div class="hint">Chacun a sa ligne dans le planning, même sans compte ni téléphone.</div></section>
  <section class="sec"><div class="sec-h">Semaine habituelle</div><div class="group">
    <button class="addq" data-act="modeles"><span class="plus">↻</span><span>Régler la semaine habituelle d'un membre</span></button></div>
    <div class="hint">Les présences qui se répètent chaque semaine. Le planning les reprend automatiquement ; on ne saisit que les exceptions.</div></section>
  <section class="sec"><div class="sec-h">Historique</div><div class="group">
    <button class="addq" data-act="hist"><span class="plus">↺</span><span>Historique du planning</span></button></div>
    <div class="hint">Qui a changé quoi, et annulation de vos propres modifications.</div></section>
  <section class="sec"><div class="sec-h">Téléphone</div><div class="group">
    <button class="addq" data-act="tel"><span class="plus">📍</span><span>Où est mon téléphone ?</span></button></div></section>`}
function glyphPartiel(ps){
  const d=ps.includes('dejeuner'),n=ps.includes('diner');
  if(d&&n)return '<span class="pt2">Déj<br>Dîn</span>';
  if(d)return '<span class="pt">Déj</span>';
  if(n)return '<span class="pt">Dîn</span>';
  const ab={matin:'Mat','apres-midi':'AM',nuit:'Nuit'};return `<span class="pt">${ps.map(p=>ab[p]).filter(Boolean).slice(0,1).join('')||'½'}</span>`;
}
function viewReglages(){
  if(S.rview==='hist')return viewHistorique();
  if(S.rview==='tel')return viewTelephone();
  const head=`<div class="navrow"></div><div class="ltitle">Réglages</div>`;
  if(!Store.isShared())return head+`<div class="lsub">Mode démonstration</div>${membresSection()}
    <section class="sec"><div class="emptycard">Cette version fonctionne sur cet appareil uniquement. Une fois Supabase configuré (voir le guide de mise en ligne), chaque membre du foyer se connecte avec son e-mail et les listes sont partagées en direct.</div></section>
    <div class="foot"><button data-act="reset" id="reset">Revenir au fichier d'origine</button></div>`;
  const p=Store.profile()||{};
  setTimeout(async()=>{try{const l=await Store.invitations(),e=$('invits');if(e&&l.length)e.innerHTML=`<div class="hint">Invitations envoyées : ${l.map(x=>`${esc(x.prenom||x.email)} (${esc(new Date(x.envoye).toLocaleDateString('fr-FR',{day:'numeric',month:'short'}))}${x.par?', par '+esc(x.par):''})`).join(' · ')}</div>`}catch(e){}},0);
  setTimeout(async()=>{try{const m=await Store.members(),e=$('members');if(e)e.innerHTML=m.map(x=>`<div class="row ro"><span class="th" style="--u:var(--accent)">${esc((x.prenom||'?')[0])}</span><span class="rt"><span class="rn">${esc(x.prenom)}${x.moi?'<span class="tag">vous</span>':''}</span></span></div>`).join('')}catch(e){}
    const em=await Store.email(),ee=$('my-email');if(ee)ee.textContent=em},0);
  return head+`<div class="lsub sync">${esc(Store.statusText())}</div>${membresSection()}
  <section class="sec"><div class="sec-h">Moi</div><div class="group">
    <div class="row" role="button" tabindex="0" data-act="set-prenom"><span class="rt"><span class="rs">Prénom</span><span class="rn">${esc(p.prenom||'')}</span></span><span class="chev" aria-hidden="true">›</span></div>
    <div class="row ro"><span class="rt"><span class="rs">E-mail</span><span class="rn" id="my-email">…</span></span></div></div></section>
  ${notifSection()}
  <section class="sec"><div class="sec-h">Foyer · ${esc(p.foyer_nom||'')}</div><div class="group">
    <div class="row ro"><span class="rt"><span class="rs">Code d'invitation</span><span class="codebig" id="code">${esc(p.code||'')}</span></span><button class="txtbtn" data-act="copy-code">Copier</button></div></div>
    <div class="hint">Donnez ce code aux autres membres : ils le saisissent après leur première connexion.</div></section>
  <section class="sec"><div class="sec-h">Membres</div><div class="group" id="members"><div class="row ro"><span class="rs">Chargement…</span></div></div>
    <div class="group" style="margin-top:10px"><button class="addq" data-act="inviter"><span class="plus">✉</span><span>Inviter quelqu'un par e-mail</span></button></div>
    <div id="invits"></div></section>
  <section class="sec"><div class="sec-h">Synchronisation</div><div class="group">
    <button class="addq" data-act="sync-now"><span class="plus">↻</span><span>Synchroniser maintenant</span></button></div></section>
  <div class="foot">Home · version ${VERSION_APP}</div>
  <section class="sec"><button class="del" data-act="logout" style="margin-top:0">${S.armed==='logout'?(Store.pending()?'Des modifications ne sont pas envoyées. Confirmer ?':'Confirmer la déconnexion'):'Se déconnecter'}</button></section>
  <div style="height:24px"></div>`;
}

/* Mode magasin */
const shopLists=()=>(S.shop||[]).map(id=>D.listes.find(l=>l.id===id)).filter(l=>l&&l.statut==='en_cours');
const shopLines=()=>shopLists().flatMap(l=>l.lignes.map(x=>({...lineView(x),_lid:l.id,_lnom:l.nom,manquant:!!x.manquant})));
const findLine=(lid,id)=>(D.listes.find(l=>l.id===lid)||{lignes:[]}).lignes.find(x=>x.id===id);
function viewShopPick(){
  const enc=D.listes.filter(l=>l.statut==='en_cours'&&l.lignes.length).sort((a,b)=>b.cree.localeCompare(a.cree));
  if(!S.pick)S.pick=new Set(enc.length===1?[enc[0].id]:[]);
  const row=l=>{const on=S.pick.has(l.id),c=l.lignes.filter(x=>x.coche).length;
    return `<button class="radio" data-act="pick" data-id="${l.id}" aria-pressed="${on}"><span class="ck${on?' on':''}" style="margin:0 4px 0 0">${on?CHECK:''}</span><span class="rt"><span class="rn">${esc(l.nom)}</span><span class="rs">${plural(l.lignes.length,'article')}${c?` · ${c} déjà dans le caddie`:''}</span></span></button>`};
  return `<div class="navrow"></div><div class="ltitle">Magasin</div><div class="lsub">Carrefour Arsenal · Rueil</div>
  <section class="sec"><div class="sec-h">Quelles listes faites-vous ?</div>${enc.length?`<div class="group">${enc.map(row).join('')}</div>
    <div class="hint">Vous pouvez en choisir plusieurs : leurs articles seront réunis dans l'ordre des rayons.</div>`
    :`<div class="emptycard">Aucune liste en cours avec des articles. Préparez-en une dans l'onglet Listes.</div>`}</section>`;
}
function viewShop(){
  const ls=shopLists();
  return `<div class="navrow"><button class="back" data-act="shop-change"><svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10l8 8"/></svg> Changer</button>
    <div class="r"><button class="txtbtn" data-act="shop-hide">${S.hide?'Tout afficher':'Masquer pris'}</button></div></div>
  <div class="ltitle sm">${ls.length===1?esc(ls[0].nom):ls.length+' listes réunies'}</div><div class="lsub">${ls.length>1?esc(ls.map(l=>l.nom).join(' + ')):'Carrefour Arsenal · Rueil'}</div>
  <div class="sticky"><div class="prog"><div class="big" id="pg-t"></div><div class="bar"><i id="pg-b"></i></div><div class="meta" id="pg-m"></div></div></div>
  <div id="body"></div><div style="height:24px"></div>`;
}
function refreshShop(){const t=$('pg-t');if(!t)return;
  const L=shopLines(),n=L.length,c=L.filter(x=>x.coche).length,m=L.filter(x=>x.manquant).length,r=n-c-m;
  t.textContent=`${c} sur ${n} dans le caddie`;$('pg-b').style.width=(n?c/n*100:0)+'%';
  $('pg-m').textContent=r===0?(m?`Plus rien à chercher · ${plural(m,'article')} pas trouvé${m>1?'s':''}`:'Tout est pris. Touchez « Terminer les courses ».'):`${r} à prendre${m?` · ${m} pas trouvé${m>1?'s':''}`:''}`;
}
const MISS='<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="7.5"/><path d="M4.8 15.2 15.2 4.8"/></svg>';
function shopRow(x,multi){const sub=[x.commentaire,isExc(x)?`Rangé ici · rayon ${(rayon(x.rayon)||{}).nom}`:'',multi?x._lnom:'',x.coche&&x.coche_par&&x.coche_par!==Store.prenom()?'pris par '+x.coche_par:''].filter(Boolean).join(' · ');
  return `<div class="row shop${x.coche?' done':''}${x.manquant?' miss':''}" role="button" tabindex="0" data-act="shop-tick" data-l="${x._lid}" data-id="${esc(x._id)}">
    <span class="ck${x.coche?' on':''}">${x.coche?CHECK:''}</span>
    <span class="rt"><span class="rn">${esc(x.nom)}${x.manquant?'<span class="tag warn">pas trouvé</span>':''}</span>${sub?`<span class="rs">${esc(sub)}</span>`:''}</span>
    <span class="rq">${esc(qtyTxt(x.quantite,x.unite))}</span>
    <button class="missbtn" data-act="shop-miss" data-l="${x._lid}" data-id="${esc(x._id)}" aria-pressed="${x.manquant}" aria-label="${x.manquant?'Annuler « pas trouvé »':'Signaler pas trouvé'}">${MISS}</button></div>`}
function bodyShop(){
  const L=shopLines(),multi=shopLists().length>1;
  if(!L.length)return `<div class="empty">Cette liste est vide.</div>`;
  return groups(L).map(([r,list])=>{const done=list.filter(x=>x.coche||x.manquant).length,vis=S.hide?list.filter(x=>!x.coche):list;
    const right=done===list.length?`<span class="ord ok">✓ fait</span>`:`<span class="ord">${done}/${list.length}</span>`;
    return `<section class="sec">${secHead(r,right)}${vis.length?`<div class="group">${vis.map(x=>shopRow(x,multi)).join('')}</div>`:''}</section>`}).join('');
}
function startShop(ids){go(()=>{S.tab='magasin';S.shop=ids;S.hide=false});
  try{navigator.wakeLock&&navigator.wakeLock.request('screen').catch(()=>{})}catch(e){}
  setTimeout(()=>{const f=document.querySelector('.row.shop:not(.done):not(.miss)');if(f&&document.querySelector('.row.shop.done'))f.scrollIntoView({block:'center'})},60)}

/* ---------- Actions sur les listes ---------- */
function toggle(id){const l=liste(),i=l.lignes.findIndex(x=>x.id===id);
  if(i>=0)l.lignes.splice(i,1);else{const a=art(id);if(a)l.lignes.push(lineFrom(a))}
  save();renderBody()}
function bump(id,dir){const l=liste(),x=l.lignes.find(y=>y.id===id);if(!x)return;const s=stepOf(x.unite);
  const n=Math.round((x.quantite+dir*s)*100)/100;
  if(n<=0){l.lignes=l.lignes.filter(y=>y!==x);toast(`${x.nom} retiré de la liste`)}else x.quantite=n;
  save();renderBody()}
function duplicate(src){
  const base=src.nom.replace(/ \((exemple|copie)\)$/,'');
  const l={id:uid(),nom:`${base} · ${dfr(new Date().toISOString())}`,cree:new Date().toISOString(),statut:'en_cours',lignes:src.lignes.map(x=>({...x,coche:false}))};
  D.listes.push(l);save();return l}
function defaultName(){return 'Courses du '+new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}

/* ---------- Feuilles (sheets) ---------- */
function openSheet(type,draft){S.sheet=type;S.draft=draft;S.armed=false;drawSheet();$('screen').classList.add('open');
  const f=$('sheet').querySelector('[data-focus]');if(f)setTimeout(()=>f.focus({preventScroll:true}),320)}
function closeSheet(){$('screen').classList.remove('open');S.sheet=null;if(S.dirty){S.dirty=false;setTimeout(soft,0)}}
function drawSheet(){const sh=$('sheet'),b=sh.querySelector('.sh-body'),y=b?b.scrollTop:0;sh.className='sheet'+(['menu','mpick','portee'].includes(S.sheet)?' auto':'');sh.innerHTML=SHEETS[S.sheet]();const n=sh.querySelector('.sh-body');if(n)n.scrollTop=y}
const nav=(title,ok='OK')=>`<div class="sh-nav"><button data-act="sh-cancel">Annuler</button><b id="sh-title">${esc(title)}</b><button class="ok" data-act="sh-ok">${ok}</button></div>`;
const rayonOpts=sel=>[...D.rayons].sort((a,b)=>(a.ordre??999)-(b.ordre??999)).map(r=>`<option value="${r.id}"${r.id===sel?' selected':''}>${esc(r.nom)}${r.ordre!=null?' · '+r.ordre:''}</option>`).join('');
const uniteOpts=sel=>UNITES.concat(UNITES.includes(sel)?[]:[sel]).map(x=>`<option${x===sel?' selected':''}>${esc(x)}</option>`).join('');
const qtyFields=d=>`<div class="f-row"><label for="f-qte">Quantité</label><input id="f-qte" data-k="quantite" data-num type="number" inputmode="decimal" min="0" step="any" value="${d.quantite}"></div>
  <div class="f-row sel"><label for="f-unite">Unité</label><select id="f-unite" data-k="unite">${uniteOpts(d.unite)}</select></div>`;
const SHEETS={
  art(){const d=S.draft,eopts=`<option value="">Avec son rayon</option>`+[...D.rayons].filter(r=>r.ordre!=null).sort((a,b)=>a.ordre-b.ordre).map(r=>`<option value="${r.ordre}"${+d.emplacement_ordre===r.ordre?' selected':''}>Avec ${esc(r.nom)} · ${r.ordre}</option>`).join('');
    return nav(d.id?'Article':'Nouvel article')+`<div class="sh-body">
    <div class="f-group" style="margin-top:6px"><div class="photo">${thumb(d)}<label for="f-photo">${d.photo?'Changer la photo':'Ajouter une photo'}</label><input id="f-photo" type="file" accept="image/*">${d.photo?'<button class="rm" data-act="rm-photo">Retirer</button>':''}</div></div>
    <div class="f-label">Article</div><div class="f-group">
      <div class="f-row full"><input id="f-nom" data-k="nom" data-focus value="${esc(d.nom)}" placeholder="Nom de l'article" aria-label="Nom"></div>
      <div class="f-row sel"><label for="f-rayon">Rayon</label><select id="f-rayon" data-k="rayon" data-redraw>${rayonOpts(d.rayon)}</select></div>${qtyFields(d)}</div>
    <div class="f-err" id="f-err"></div>
    <div class="f-label">Commentaire</div><div class="f-group"><div class="f-row"><textarea id="f-com" data-k="commentaire" placeholder="Marque, format, conditionnement…" aria-label="Commentaire">${esc(d.commentaire)}</textarea></div></div>
    <div class="f-label">Dans une nouvelle liste</div>
    <div class="seg" role="group" aria-label="Affichage"><button data-act="set" data-k="proposé" data-v="1" aria-pressed="${propose(d)}">Proposé</button><button data-act="set" data-k="proposé" data-v="" aria-pressed="${!propose(d)}">Sur demande (+)</button></div>
    <div class="hint">« Proposé » : l'article apparaît directement. « Sur demande » : il faut toucher + sous son rayon.</div>
    <div class="f-label">Place dans le magasin</div><div class="f-group"><div class="f-row sel"><label for="f-emp">Rangé</label><select id="f-emp" data-k="emplacement_ordre" data-num>${eopts}</select></div></div>
    <div class="hint">Pour les exceptions, comme les graines rangées avec les légumes.</div>
    ${d.id?`<button class="del${S.armed?' armed':''}" data-act="sh-del">${S.armed?'Confirmer la suppression':"Supprimer l'article"}</button>`:''}</div>`},
  line(){const d=S.draft;return nav(d.nom)+`<div class="sh-body">
    <div class="f-label">Dans cette liste</div><div class="f-group">${qtyFields(d)}</div>
    <div class="f-label">Commentaire pour cette liste</div><div class="f-group"><div class="f-row"><textarea id="f-com" data-k="commentaire" data-focus placeholder="Ex. bien mûres, en promo…" aria-label="Commentaire">${esc(d.commentaire)}</textarea></div></div>
    <div class="hint">Ce commentaire ne modifie pas la liste type.</div>
    <button class="del" data-act="sh-del">Retirer de la liste</button></div>`},
  ponct(){const d=S.draft;return nav('Article ponctuel','Ajouter')+`<div class="sh-body">
    <div class="f-group" style="margin-top:6px">
      <div class="f-row full"><input id="f-nom" data-k="nom" data-focus value="${esc(d.nom)}" placeholder="Nom de l'article" aria-label="Nom"></div>
      <div class="f-row sel"><label for="f-rayon">Rayon</label><select id="f-rayon" data-k="rayon">${rayonOpts(d.rayon)}</select></div>${qtyFields(d)}</div>
    <div class="f-err" id="f-err"></div>
    <div class="f-label">Commentaire</div><div class="f-group"><div class="f-row"><textarea id="f-com" data-k="commentaire" placeholder="Marque, format…" aria-label="Commentaire">${esc(d.commentaire)}</textarea></div></div>
    <div class="f-label">Garder cet article ?</div>
    <div class="seg" role="group"><button data-act="set" data-k="catalogue" data-v="" aria-pressed="${!d.catalogue}">Juste pour cette fois</button><button data-act="set" data-k="catalogue" data-v="1" aria-pressed="${!!d.catalogue}">Ajouter à la liste type</button></div>
    <div class="hint">S'il est ajouté à la liste type, il sera « sur demande » (accessible par +).</div></div>`},
  new(){const d=S.draft,src=[...D.listes].sort((a,b)=>b.cree.localeCompare(a.cree));
    const opt=(v,t,s)=>`<button class="radio" data-act="set" data-k="src" data-v="${v}"><span class="tick">${d.src===v?CHECK:''}</span><span class="rt"><span class="rn">${esc(t)}</span>${s?`<span class="rs">${esc(s)}</span>`:''}</span></button>`;
    return nav('Nouvelle liste','Créer')+`<div class="sh-body">
    <div class="f-group" style="margin-top:6px"><div class="f-row full"><input id="f-nom" data-k="nom" data-focus value="${esc(d.nom)}" placeholder="Nom de la liste" aria-label="Nom"></div></div>
    <div class="f-err" id="f-err"></div>
    <div class="f-label">Partir de</div><div class="f-group">${opt('','Une liste vide','Vous choisissez dans le catalogue')}${src.map(l=>opt(l.id,'Copie de '+l.nom,`${plural(l.lignes.length,'article')} · ${l.statut==='terminee'?'faite '+dfr(l.termine):'en cours'}`)).join('')}</div></div>`},
  finish(){const L=shopLines(),c=L.filter(x=>x.coche).length,m=L.filter(x=>x.manquant).length,rest=L.filter(x=>!x.coche),d=S.draft;
    return nav('Fin des courses','Terminer')+`<div class="sh-body">
    <div class="f-label">Bilan</div><div class="f-group">
      <div class="f-row"><label>Dans le caddie</label><input readonly value="${c}" aria-label="Dans le caddie"></div>
      <div class="f-row"><label>Pas trouvés</label><input readonly value="${m}" aria-label="Pas trouvés"></div>
      <div class="f-row"><label>Non pris</label><input readonly value="${rest.length-m}" aria-label="Non pris"></div></div>
    ${rest.length?`<div class="f-label">Les ${plural(rest.length,'article')} restants</div>
    <div class="seg" role="group"><button data-act="set" data-k="report" data-v="1" aria-pressed="${!!d.report}">Reporter dans une nouvelle liste</button><button data-act="set" data-k="report" data-v="" aria-pressed="${!d.report}">Les oublier</button></div>
    <div class="hint">${esc(rest.slice(0,8).map(x=>x.nom).join(', '))}${rest.length>8?'…':''}</div>`:''}
    <div class="hint" style="margin-top:14px">${shopLists().length>1?'Les listes passeront':'La liste passera'} dans l'historique.</div></div>`},
  prenom(){return nav('Votre prénom')+`<div class="sh-body"><div class="f-group" style="margin-top:6px"><div class="f-row full"><input id="f-nom" data-k="nom" data-focus value="${esc(S.draft.nom)}" aria-label="Prénom"></div></div><div class="f-err" id="f-err"></div></div>`},
  pres(){const d=S.draft,hs=(D.historique||[]).filter(h=>h.cle==='p:'+d.membre+':'+d.jour||h.cle==='i:'+d.membre+':'+d.jour).slice(0,5);
    const sg=(v,l)=>`<button data-act="set" data-k="statut" data-v="${v}" aria-pressed="${d.statut===v}">${l}</button>`;
    return nav(prenomOf(d.membre))+`<div class="sh-body">
    <div class="daynav"><button class="iconbtn" data-act="pres-day" data-n="-1" aria-label="Jour précédent">‹</button><b>${esc(jourLong(d.jour))}</b><button class="iconbtn" data-act="pres-day" data-n="1" aria-label="Jour suivant">›</button></div>
    <div class="seg big" role="group" aria-label="Présence">${sg('present','Présent')}${sg('partiel','Partiel')}${sg('absent','Absent')}</div>
    ${d.statut==='partiel'?`<div class="f-label">Présent le…</div><div class="chips2">${PERIODES.map(([k,l])=>`<button class="chip2" data-act="per" data-p="${k}" aria-pressed="${d.periodes.includes(k)}">${l}</button>`).join('')}</div>`:''}
    <div class="f-err" id="f-err"></div>
    <div class="f-label">Commentaire</div><div class="f-group"><div class="f-row"><textarea id="f-com" data-k="commentaire" placeholder="Ex. rentre tard, avec un ami…" aria-label="Commentaire">${esc(d.commentaire)}</textarea></div></div>
    <div class="f-label">Invités de ${esc(prenomOf(d.membre))}</div><div class="f-group">
      <div class="who">Au déjeuner${stepN('dejeuner',d.dejeuner,'inv')}</div><div class="who">Au dîner${stepN('diner',d.diner,'inv')}</div></div>
    ${(d.dejeuner&&!auRepas({statut:d.statut,periodes:d.periodes},'dejeuner'))||(d.diner&&!auRepas({statut:d.statut,periodes:d.periodes},'diner'))?`<div class="hint">Les invités ne comptent qu'aux repas où ${esc(prenomOf(d.membre))} est présent.</div>`:''}
    <div class="hint">${d.src==='saisie'?'Présence saisie pour ce jour.':d.src==='modele'?'Présence reprise de la semaine habituelle.':'Présence non renseignée pour ce jour.'}</div>
    ${d.src==='saisie'?`<button class="del" data-act="pres-reset" style="color:var(--accent)">Revenir à la semaine habituelle</button>`:''}
    ${hs.length?`<div class="f-label">Historique de ce jour</div><div class="group">${hs.map(histRow).join('')}</div>`:''}</div>`},
  repas(){const d=S.draft,ms=membresP(),hs=(D.historique||[]).filter(h=>h.cle==='i:'+FOYER+':'+d.jour||h.cle==='r:'+d.jour+':dejeuner'||h.cle==='r:'+d.jour+':diner').slice(0,5);
    const bloc=(r,l)=>{const lignes=ms.map(m=>{const c=cellule(m.id,d.jour),v=invDe(m.id,d.jour),ici=auRepas(c,r),ni=ici&&v?v[r]|0:0;
        return `<div class="who"><span>${esc(m.prenom)}</span><span class="rq">${c.statut==='nr'?'non renseigné':ici?'présent'+(ni?' + '+ni+' invité'+(ni>1?'s':''):''):'absent'}</span></div>`}).join('');
      const tot=convives(d.jour,r,ms.map(m=>[m.id,cellule(m.id,d.jour)]))-((invDe(FOYER,d.jour)||{})[r]|0)+(d[r]|0);
      return `<div class="f-label">${l} · ${tot} convive${tot>1?'s':''}</div><div class="f-group">${d.menus?`<div class="f-row full"><input id="f-menu-${r}" data-k="menu_${r}" value="${esc(d['menu_'+r]||'')}" placeholder="Menu (ex. lasagnes, salade)" aria-label="Menu du ${l.toLowerCase()}"></div>`:''}${lignes}<div class="who"><b>Invités du foyer</b>${stepN(r,d[r],'finv')}</div></div>`};
    return nav('Repas')+`<div class="sh-body">
    <div class="daynav"><button class="iconbtn" data-act="repas-day" data-n="-1" aria-label="Jour précédent">‹</button><b>${esc(jourLong(d.jour))}</b><button class="iconbtn" data-act="repas-day" data-n="1" aria-label="Jour suivant">›</button></div>
    ${bloc('dejeuner','Déjeuner')}${bloc('diner','Dîner')}
    <div class="f-label">Commentaire</div><div class="f-group"><div class="f-row"><textarea id="f-com" data-k="commentaire" placeholder="Ex. anniversaire de Pauline, famille de Franck…" aria-label="Commentaire">${esc(d.commentaire)}</textarea></div></div>
    <div class="hint">Les invités du foyer ne sont rattachés à personne. Ceux d'un membre se saisissent dans sa case.</div>
    ${hs.length?`<div class="f-label">Historique</div><div class="group">${hs.map(histRow).join('')}</div>`:''}</div>`},
  evjour(){const d=S.draft,l=occurrences?(D.evenements||[]).flatMap(e=>occurrences(e,d.jour,d.jour)):[];
    return nav('Événements','Fermer')+`<div class="sh-body"><div class="daynav"><b>${esc(jourLong(d.jour))}</b></div>
    ${l.length?`<div class="group">${l.map(evRow).join('')}</div>`:'<div class="emptycard">Aucun événement ce jour-là.</div>'}
    <section class="sec" style="margin-left:0;margin-right:0"><div class="group"><button class="addq" data-act="ev-new" data-j="${d.jour}"><span class="plus">+</span><span>Ajouter un événement ce jour</span></button></div></section></div>`},
  evt(){const d=S.draft,ms=membresP(),rec=d.repet!=='none',ev=d.id&&evDe(d.id);
    const chip=(on,act,attr,l)=>`<button class="chip2" data-act="${act}" ${attr} aria-pressed="${on}">${l}</button>`;
    return nav(d.id?'Événement':'Nouvel événement')+`<div class="sh-body">
    <div class="f-group" style="margin-top:6px">
      <div class="f-row full"><input id="f-nom" data-k="titre" data-focus value="${esc(d.titre)}" placeholder="Titre (ex. Judo d'Edouard)" aria-label="Titre"></div>
      <div class="f-row sel"><label for="f-cat">Catégorie</label><select id="f-cat" data-k="categorie" data-redraw>${CATS.map(c=>`<option value="${c[0]}"${c[0]===d.categorie?' selected':''}>${c[1]}</option>`).join('')}</select></div></div>
    <div class="f-label">Quand</div>
    <div class="seg" role="group" aria-label="Horaire"><button data-act="set" data-k="journee" data-v="1" aria-pressed="${d.journee}">Journée entière</button><button data-act="set" data-k="journee" data-v="" aria-pressed="${!d.journee}">Avec horaires</button></div>
    <div class="f-group" style="margin-top:8px">
      <div class="f-row"><label for="f-deb">Date</label><input id="f-deb" type="date" data-k="debut" value="${d.debut}"></div>
      ${d.journee?'':`<div class="f-row"><label for="f-hd">Début</label><input id="f-hd" type="time" data-k="heure_debut" value="${d.heure_debut}"></div>
      <div class="f-row"><label for="f-hf">Fin</label><input id="f-hf" type="time" data-k="heure_fin" value="${d.heure_fin}"></div>`}
      <div class="f-row"><label for="f-fin">Jusqu'au</label><input id="f-fin" type="date" data-k="fin" min="${d.debut}" value="${d.fin&&d.fin>d.debut?d.fin:''}"></div></div>
    <div class="hint">« Jusqu'au » seulement pour un événement sur plusieurs jours (vacances, stage…).</div>
    <div class="f-label">Qui est concerné</div>
    <div class="chips2">${chip(!d.membres.length,'evm','data-m=""','Toute la famille')}${ms.map(m=>chip(d.membres.includes(m.id),'evm',`data-m="${esc(m.id)}"`,esc(m.prenom))).join('')}</div>
    <div class="f-label">Répétition</div>
    <div class="f-group"><div class="f-row sel"><label for="f-rep">Se répète</label><select id="f-rep" data-k="repet" data-redraw>${REPET.map(r=>`<option value="${r[0]}"${r[0]===d.repet?' selected':''}>${r[1]}</option>`).join('')}</select></div>
      ${rec?`<div class="f-row"><label for="f-jq">Jusqu'au</label><input id="f-jq" type="date" data-k="jusqu" min="${d.debut}" value="${d.jusqu}"></div>`:''}</div>
    ${d.repet==='weekly'||d.repet==='biweekly'?`<div class="chips2">${JNOM.map((n,i)=>chip((d.jours.length?d.jours:[dowOf(d.debut)]).includes(i+1),'evj',`data-j="${i+1}"`,n.slice(0,3)+'.')).join('')}</div>`:''}
    ${rec?'<div class="hint">Sans date de fin, la répétition continue sans limite.</div>':''}
    <div class="f-label">Détails</div>
    <div class="f-group"><div class="f-row full"><input id="f-lieu" data-k="lieu" value="${esc(d.lieu)}" placeholder="Lieu" aria-label="Lieu"></div>
      <div class="f-row"><textarea id="f-com" data-k="description" placeholder="Description, matériel à prévoir…" aria-label="Description">${esc(d.description)}</textarea></div></div>
    <div class="f-err" id="f-err"></div>
    ${ev&&repetKey(ev.recurrence)!=='none'?'<div class="hint">Cet événement se répète : en enregistrant, vous choisirez si le changement vaut pour ce jour, les suivants ou toute la série.</div>':''}
    ${d.id?`<button class="del${S.armed?' armed':''}" data-act="ev-del">${S.armed?'Confirmer la suppression':"Supprimer l'événement"}</button>`:''}</div>`},
  portee(){const p=S.evPending||{},act=p.action==='del';return `<div class="acts"><div class="cap">${cfgPortee(p.kind).nom} se répète. ${act?'Supprimer':'Appliquer le changement'}…</div>
    <button data-act="portee" data-p="one">Seulement le ${esc(jourCourt(p.occ||todayD()))}</button>
    <button data-act="portee" data-p="next">Le ${esc(jourCourt(p.occ||todayD()))} et les suivants</button>
    <button data-act="portee" data-p="serie">Toute la série<br><small style="font-size:12px;color:var(--fg2)">les dates passées ne changent pas</small></button></div>
    <div class="acts"><button class="bold" data-act="sh-cancel">Annuler</button></div>`},
  tache(){const d=S.draft,ms=membresP(),rec=d.repet!=='none',t=d.id&&tacheDe(d.id),oc=t&&d.occ?{ev:t,date:d.occ,o:t}:null;
    const chip=(on,act,attr,l)=>`<button class="chip2" data-act="${act}" ${attr} aria-pressed="${on}">${l}</button>`;
    const faits=oc?Object.entries((t.faits||{})[d.occ]||{}).map(([m,v])=>`${m==='_'?'Faite':prenomOf(m)} par ${esc(v.par)} (${esc(quandTxt(v.quand))})`):[];
    return nav(d.id?'Tâche':'Nouvelle tâche')+`<div class="sh-body">
    <div class="f-group" style="margin-top:6px">
      <div class="f-row full"><input id="f-nom" data-k="titre" data-focus value="${esc(d.titre)}" placeholder="Titre (ex. Sortir les poubelles)" aria-label="Titre"></div>
      <div class="f-row sel"><label for="f-tcat">Catégorie</label><select id="f-tcat" data-k="categorie">${TCATS.map(c=>`<option value="${c[0]}"${c[0]===d.categorie?' selected':''}>${c[1]}</option>`).join('')}</select></div>
      <div class="f-row"><label for="f-tdeb">À faire le</label><input id="f-tdeb" type="date" data-k="debut" value="${d.debut}"></div>
      <div class="f-row"><label for="f-th">Avant</label><input id="f-th" type="time" data-k="heure" value="${d.heure}" aria-label="Heure limite (facultatif)"></div></div>
    <div class="f-label">Qui s'en charge</div>
    <div class="chips2">${chip(!d.responsables.length,'tm','data-m=""','À attribuer')}${ms.map(m=>chip(d.responsables.includes(m.id),'tm',`data-m="${esc(m.id)}"`,esc(m.prenom))).join('')}</div>
    ${d.responsables.length>1?'<div class="hint">Tâche collective : chacun coche sa part ; elle est terminée quand tous l\'ont fait.</div>':''}
    <div class="f-label">Type</div>
    <div class="seg" role="group" aria-label="Type"><button data-act="set" data-k="obligatoire" data-v="1" aria-pressed="${d.obligatoire}">Obligatoire</button><button data-act="set" data-k="obligatoire" data-v="" aria-pressed="${!d.obligatoire}">Facultative</button></div>
    <div class="seg" role="group" aria-label="Urgence" style="margin-top:8px"><button data-act="set" data-k="urgente" data-v="" aria-pressed="${!d.urgente}">Normale</button><button data-act="set" data-k="urgente" data-v="1" aria-pressed="${d.urgente}">Urgente</button></div>
    <div class="hint">Une tâche facultative n'est jamais « en retard ».</div>
    <div class="f-label">Répétition</div>
    <div class="f-group"><div class="f-row sel"><label for="f-trep">Se répète</label><select id="f-trep" data-k="repet" data-redraw>${REPET.map(r=>`<option value="${r[0]}"${r[0]===d.repet?' selected':''}>${r[1]}</option>`).join('')}</select></div>
      ${rec?`<div class="f-row"><label for="f-tjq">Jusqu'au</label><input id="f-tjq" type="date" data-k="jusqu" min="${d.debut}" value="${d.jusqu}"></div>`:''}</div>
    ${d.repet==='weekly'||d.repet==='biweekly'?`<div class="chips2">${JNOM.map((n,i)=>chip((d.jours.length?d.jours:[dowOf(d.debut)]).includes(i+1),'evj',`data-j="${i+1}"`,n.slice(0,3)+'.')).join('')}</div>`:''}
    <div class="f-label">Détails</div>
    <div class="f-group"><div class="f-row"><textarea id="f-com" data-k="description" placeholder="Précisions, matériel…" aria-label="Description">${esc(d.description)}</textarea></div></div>
    ${faits.length?`<div class="hint">${faits.join('<br>')}</div>`:''}
    <div class="f-err" id="f-err"></div>
    ${t&&repetKey(t.recurrence)!=='none'?'<div class="hint">Cette tâche se répète : en enregistrant, vous choisirez si le changement vaut pour ce jour, les suivants ou toute la série.</div>':''}
    ${d.id?`<button class="del${S.armed?' armed':''}" data-act="t-del">${S.armed?'Confirmer la suppression':'Supprimer la tâche'}</button>`:''}</div>`},
  mpick(){return `<div class="acts"><div class="cap">Semaine habituelle de…</div>${membresP().map(m=>`<button data-act="modele-open" data-m="${esc(m.id)}">${esc(m.prenom)}</button>`).join('')}</div>
    <div class="acts"><button class="bold" data-act="sh-cancel">Annuler</button></div>`},
  modele(){const d=S.draft;return nav('Semaine de '+prenomOf(d.membre),'Enregistrer')+`<div class="sh-body">
    <div class="f-group" style="margin-top:6px"><div class="f-row"><label for="f-dep">À partir du</label><input id="f-dep" type="date" data-k="depuis" min="${todayD()}" value="${d.depuis}"></div></div>
    <div class="hint">Les jours déjà saisis un par un restent tels quels. Les semaines passées ne changent pas.</div>
    ${[1,2,3,4,5,6,7].map(j=>{const x=d.jours[j];const b=(v,l)=>`<button data-act="mset" data-j="${j}" data-v="${v}" aria-pressed="${x.statut===v}">${l}</button>`;
      return `<div class="f-label">${JNOM[j-1]}</div><div class="seg" role="group" aria-label="${JNOM[j-1]}">${b('present','Présent')}${b('partiel','Partiel')}${b('absent','Absent')}${b('nr','—')}</div>
      ${x.statut==='partiel'?`<div class="chips2">${PERIODES.map(([k,l])=>`<button class="chip2" data-act="mper" data-j="${j}" data-p="${k}" aria-pressed="${x.periodes.includes(k)}">${l}</button>`).join('')}</div>`:''}`}).join('')}
    <div class="hint">« — » : rien d'habituel ce jour-là.</div>
    <div class="f-err" id="f-err"></div></div>`},
  membre(){const d=S.draft;return nav(d.id?'Membre':'Nouveau membre')+`<div class="sh-body">
    <div class="f-group" style="margin-top:6px"><div class="f-row full"><input id="f-nom" data-k="prenom" data-focus value="${esc(d.prenom)}" placeholder="Prénom" aria-label="Prénom"></div></div>
    <div class="f-err" id="f-err"></div>
    ${d.id?`<button class="del${S.armed?' armed':''}" data-act="membre-del">${S.armed?'Confirmer le retrait':'Retirer du planning'}</button><div class="hint">Son historique est conservé.</div>`:''}</div>`},
  inviter(){const d=S.draft;return nav('Inviter','Envoyer')+`<div class="sh-body">
    <div class="f-group" style="margin-top:6px">
      <div class="f-row full"><input id="f-nom" type="email" inputmode="email" autocomplete="off" data-k="email" data-focus value="${esc(d.email)}" placeholder="Adresse e-mail" aria-label="Adresse e-mail"></div>
      <div class="f-row full"><input id="f-ipre" data-k="prenom" value="${esc(d.prenom)}" placeholder="Prénom (facultatif)" aria-label="Prénom"></div></div>
    <div class="f-err" id="f-err"></div>
    <div class="hint">Home envoie un e-mail depuis Applisfm144@gmail.com avec le lien de l'application, la marche à suivre et le code d'invitation du foyer. Les réponses à cet e-mail vous reviennent. Il peut arriver dans les courriers indésirables.</div></div>`},
  rename(){return nav('Renommer')+`<div class="sh-body"><div class="f-group" style="margin-top:6px"><div class="f-row full"><input id="f-nom" data-k="nom" data-focus value="${esc(S.draft.nom)}" aria-label="Nom de la liste"></div></div><div class="f-err" id="f-err"></div></div>`},
  menu(){const l=liste(),done=l.statut==='terminee';return `<div class="acts"><div class="cap">${esc(l.nom)}</div>
      <button data-act="m-rename">Renommer</button><button data-act="m-dup">Dupliquer</button>
      <button data-act="m-status">${done?'Remettre en cours':'Terminer la liste'}</button>
      <button class="${S.armed?'armed':'danger'}" data-act="m-del">${S.armed?'Confirmer la suppression':'Supprimer la liste'}</button></div>
    <div class="acts"><button class="bold" data-act="sh-cancel">Annuler</button></div>`}
};
function needName(){if(S.draft.nom.trim())return true;$('f-err').textContent='Donnez un nom';$('f-nom').focus();return false}
const COMMIT={
  art(){const d=S.draft;d.nom=d.nom.trim();if(!needName())return;
    const old=d.id?art(d.id):null;
    if(!old||old.rayon!==d.rayon)d.position=Math.max(0,...D.articles.filter(x=>x.rayon===d.rayon).map(x=>x.position))+1;
    d.priorite=propose(d)?1:2;
    if(old)Object.assign(old,d);else{let id=slug(d.nom),i=2;while(art(id))id=slug(d.nom)+'-'+i++;d.id=id;D.articles.push(d)}
    if(!propose(d))S.open.add(placement(d).id);
    if(save())toast(old?'Article modifié':'Article ajouté');closeSheet();render()},
  line(){const d=S.draft,x=liste().lignes.find(y=>y.id===d.id);Object.assign(x,{quantite:+d.quantite||1,unite:d.unite,commentaire:d.commentaire});save();closeSheet();renderBody()},
  ponct(){const d=S.draft;d.nom=d.nom.trim();if(!needName())return;const l=liste();
    if(d.catalogue){let id=slug(d.nom),i=2;while(art(id))id=slug(d.nom)+'-'+i++;
      const a={id,nom:d.nom,rayon:d.rayon,position:Math.max(0,...D.articles.filter(x=>x.rayon===d.rayon).map(x=>x.position))+1,unite:d.unite,quantite:+d.quantite||1,priorite:2,'proposé':false,commentaire:d.commentaire,photo:null,emplacement_ordre:null};
      D.articles.push(a);l.lignes.push(lineFrom(a));toast(`${d.nom} ajouté à la liste et à la liste type`)}
    else{l.lignes.push({id:'p-'+uid(),article:null,nom:d.nom,rayon:d.rayon,quantite:+d.quantite||1,unite:d.unite,commentaire:d.commentaire,coche:false,ajoute:new Date().toISOString(),ajoute_par:Store.prenom()||null});toast(`${d.nom} ajouté à la liste`)}
    save();S.q='';closeSheet();render()},
  new(){const d=S.draft;d.nom=d.nom.trim();if(!needName())return;
    const src=d.src&&D.listes.find(l=>l.id===d.src);
    const l={id:uid(),nom:d.nom,cree:new Date().toISOString(),statut:'en_cours',lignes:src?src.lignes.map(x=>({...x,coche:false})):[]};
    D.listes.push(l);save();closeSheet();go(()=>{S.lid=l.id;S.mode=src?'liste':'catalogue';S.q='';S.u='tout'});toast('Liste créée')},
  finish(){const ls=shopLists(),now=new Date().toISOString(),seen=new Set();
    const rest=ls.flatMap(l=>l.lignes.filter(x=>!x.coche)).filter(x=>!seen.has(x.id)&&seen.add(x.id));
    ls.forEach(l=>{l.statut='terminee';l.termine=now});
    let nl=null;if(S.draft.report&&rest.length){nl={id:uid(),nom:'Reste des courses · '+dfr(now),cree:now,statut:'en_cours',lignes:rest.map(x=>({...x,coche:false,manquant:false}))};D.listes.push(nl)}
    save();closeSheet();go(()=>{S.shop=null;S.pick=null;S.tab='listes';S.lid=nl?nl.id:null;S.mode='liste';S.q=''});
    toast(nl?`Courses terminées · ${plural(rest.length,'article')} reporté${rest.length>1?'s':''}`:'Courses terminées')},
  async prenom(){if(!needName())return;try{await Store.setPrenom(S.draft.nom.trim());closeSheet();render();toast('Prénom modifié')}catch(e){$('f-err').textContent=gateMsg(e)}},
  pres(){if(savePres(S.draft)){closeSheet();render()}},
  evjour(){closeSheet()},
  tache(){const d=S.draft,e=$('f-err');
    if(!d.titre.trim()){e.textContent='Donnez un titre';$('f-nom').focus();return}
    if(!d.debut){e.textContent='Choisissez une date';return}
    if(d.jusqu&&d.jusqu<d.debut){e.textContent='La fin de la répétition est avant la date';return}
    const F=tChamps(d);
    if(!d.id){D.taches.push({id:uid(),...F,exceptions:{},faits:{}});save();closeSheet();render();toast('Tâche ajoutée');return}
    const t=tacheDe(d.id);if(!t){closeSheet();return}
    if(repetKey(t.recurrence)==='none'&&repetKey(F.recurrence)==='none'){if(F.debut!==t.debut&&t.faits&&t.faits[t.debut]){t.faits={[F.debut]:t.faits[t.debut]}}Object.assign(t,F);save();closeSheet();render();toast('Tâche modifiée');return}
    if(repetKey(t.recurrence)==='none'){Object.assign(t,F);save();closeSheet();render();toast('Tâche modifiée');return}
    S.evPending={kind:'t',action:'save',id:t.id,occ:d.occ,F};closeSheet();setTimeout(()=>openSheet('portee',{}),220)},
  evt(){const d=S.draft,e=$('f-err');
    if(!d.titre.trim()){e.textContent='Donnez un titre';$('f-nom').focus();return}
    if(!d.debut){e.textContent='Choisissez une date';return}
    if(d.fin&&d.fin<d.debut){e.textContent='La date de fin est avant la date de début';return}
    if(!d.journee&&!d.heure_debut){e.textContent="Indiquez l'heure de début";return}
    if(!d.journee&&d.heure_fin&&d.heure_fin<d.heure_debut&&!(d.fin&&d.fin>d.debut)){e.textContent="L'heure de fin est avant l'heure de début";return}
    if(d.jusqu&&d.jusqu<d.debut){e.textContent='La fin de la répétition est avant la date';return}
    const F=evChamps(d);
    if(!d.id){D.evenements.push({id:uid(),...F,exceptions:{}});save();closeSheet();S.week=mondayOf(F.debut);render();toast('Événement ajouté');return}
    const ev=evDe(d.id);if(!ev){closeSheet();return}
    if(repetKey(ev.recurrence)==='none'){Object.assign(ev,F);save();closeSheet();render();toast('Événement modifié');return}
    S.evPending={action:'save',id:ev.id,occ:d.occ,F};closeSheet();setTimeout(()=>openSheet('portee',{}),220)},
  repas(){const d=S.draft;saveMenus(d.jour,d.menu_dejeuner,d.menu_diner);saveInv(FOYER,d.jour,d.dejeuner|0,d.diner|0,d.commentaire);closeSheet();render()},
  modele(){const d=S.draft,e=$('f-err');
    if(!d.depuis||d.depuis<todayD()){e.textContent='La date ne peut pas être dans le passé';return}
    for(let j=1;j<=7;j++)if(d.jours[j].statut==='partiel'&&!d.jours[j].periodes.length){e.textContent=`${JNOM[j-1]} : cochez au moins une période`;return}
    const jours=Object.fromEntries([1,2,3,4,5,6,7].map(j=>[j,{statut:d.jours[j].statut,periodes:d.jours[j].statut==='partiel'?PERIODES.map(p=>p[0]).filter(p=>d.jours[j].periodes.includes(p)):[]}]));
    const o={membre:d.membre,depuis:d.depuis,jours},i=D.modeles.findIndex(x=>x.membre===o.membre&&x.depuis===o.depuis);i>=0?D.modeles[i]=o:D.modeles.push(o);
    save();closeSheet();render();toast(`Semaine habituelle de ${prenomOf(d.membre)} enregistrée`)},
  membre(){const d=S.draft,p=(d.prenom||'').trim();if(!p){$('f-err').textContent='Indiquez un prénom';return}
    if(d.id){const m=membreP(d.id);if(m)m.prenom=p}
    else{let id=slug(p),i=2;while(membreP(id))id=slug(p)+'-'+i++;const old=(D.membres||[]).find(m=>m.actif===false&&m.prenom.toLowerCase()===p.toLowerCase());
      if(old){old.actif=true}else D.membres.push({id,prenom:p,ordre:Math.max(-1,...D.membres.map(m=>m.ordre||0))+1,actif:true})}
    save();closeSheet();render();toast(d.id?'Prénom modifié':`${p} ajouté au planning`)},
  async inviter(){const d=S.draft,e=$('f-err'),em=(d.email||'').trim();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){e.textContent='Entrez une adresse e-mail valide';return}
    if(S.envoiEnCours)return;S.envoiEnCours=true;const b=document.querySelector('[data-act="sh-ok"]');if(b)b.textContent='Envoi…';
    try{await Store.inviter(em,(d.prenom||'').trim());closeSheet();render();toast('Invitation envoyée à '+em)}
    catch(x){e.textContent=String(x&&x.message||x);if(b)b.textContent='Envoyer'}finally{S.envoiEnCours=false}},
  rename(){if(!needName())return;liste().nom=S.draft.nom.trim();save();closeSheet();render()}
};

/* ---------- Événements ---------- */
const ACTS={
  tab(el){const t=el.dataset.t;S.armed=false;
    go(()=>{if(t==='courses'){if(COURSES.includes(S.tab)){S.lid=null;if(S.tab==='imprimer')S.plid=null}else S.tab=S.lastC||'listes'}
      else{if(S.tab===t&&t==='planning')S.week=null;if(S.tab===t&&t==='reglages'){S.rview=null;S.telNew=null}if(t==='taches'&&(S.tab===t||!S.tf))S.tf={m:'',done:false,j:null};if(S.tab===t&&t==='reglages')S.rview=null;S.tab=t}S.q='';S.u='tout'})},
  ctab(el){S.armed=false;go(()=>{S.tab=el.dataset.c;S.q='';S.u='tout'})},
  wk(el){S.week=addD(S.week,+el.dataset.d);render()},
  'wk-now'(){S.week=mondayOf(todayD());render()},
  pres(el){openPres(el.dataset.m,el.dataset.j)},
  'ev-new'(el){S.evDay=el.dataset.j||null;const was=!!S.sheet;if(was)closeSheet();setTimeout(()=>{openSheet('evt',evDraft(null));S.evDay=null},was?220:0)},
  'taches-de'(el){go(()=>{S.tab='taches';S.tf={m:el.dataset.m,done:false,j:el.dataset.j}})},
  'tf-m'(el){S.tf.m=el.dataset.m;render()},
  'tf-done'(el){S.tf.done=el.dataset.v==='1';render()},
  'tf-j'(){S.tf.j=null;render()},
  't-new'(){openSheet('tache',tDraft(null))},
  't-open'(el){const t=tacheDe(el.dataset.id),d=el.dataset.d;if(!t)return;const oc=tOcc(t,addD(d,-400),addD(d,400)).find(o=>o.date===d);if(oc)openSheet('tache',tDraft(oc))},
  't-fait'(el){const t=tacheDe(el.dataset.id);if(!t)return;const d=el.dataset.d,m=el.dataset.m,f={...(t.faits||{})},j={...(f[d]||{})};
    if(j[m])delete j[m];else j[m]={par:Store.prenom()||'Vous',quand:new Date().toISOString()};
    if(Object.keys(j).length)f[d]=j;else delete f[d];t.faits=f;save();
    try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}const sc=$('scroll'),y=sc.scrollTop;render();sc.scrollTop=y},
  tm(el){const d=S.draft,m=el.dataset.m;d.responsables=!m?[]:d.responsables.includes(m)?d.responsables.filter(x=>x!==m):d.responsables.concat(m);drawSheet()},
  't-del'(){if(!S.armed){S.armed=true;drawSheet();return}const d=S.draft,t=tacheDe(d.id);if(!t){closeSheet();return}
    if(repetKey(t.recurrence)==='none'){D.taches=D.taches.filter(x=>x!==t);save();closeSheet();render();toast('Tâche supprimée');return}
    S.evPending={kind:'t',action:'del',id:t.id,occ:d.occ};closeSheet();setTimeout(()=>openSheet('portee',{}),220)},
  'ev-day'(el){openSheet('evjour',{jour:el.dataset.j})},
  'ev-open'(el){const ev=evDe(el.dataset.id),d=el.dataset.d;if(!ev)return;const oc=occurrences(ev,d,d).find(o=>o.date===d)||occurrences(ev,d,d)[0];if(!oc)return;
    const was=!!S.sheet;if(was)closeSheet();setTimeout(()=>openSheet('evt',evDraft(oc)),was?220:0)},
  evm(el){const d=S.draft,m=el.dataset.m;d.membres=!m?[]:d.membres.includes(m)?d.membres.filter(x=>x!==m):d.membres.concat(m);drawSheet()},
  evj(el){const d=S.draft,j=+el.dataset.j;if(!d.jours.length)d.jours=[dowOf(d.debut)];d.jours=d.jours.includes(j)?d.jours.filter(x=>x!==j):d.jours.concat(j);if(!d.jours.length)d.jours=[j];drawSheet()},
  'ev-del'(){if(!S.armed){S.armed=true;drawSheet();return}const d=S.draft,ev=evDe(d.id);if(!ev){closeSheet();return}
    if(repetKey(ev.recurrence)==='none'){D.evenements=D.evenements.filter(e=>e!==ev);save();closeSheet();render();toast('Événement supprimé');return}
    S.evPending={action:'del',id:ev.id,occ:d.occ};closeSheet();setTimeout(()=>openSheet('portee',{}),220)},
  portee(el){const p=S.evPending||{},a=p.action,t=p.kind==='t';appliquerPortee(el.dataset.p);closeSheet();render();toast(t?(a==='del'?'Tâche supprimée':'Tâche modifiée'):(a==='del'?'Événement supprimé':'Événement modifié'))},
  inv(el){const d=S.draft,k=el.dataset.k;d[k]=Math.max(0,Math.min(50,(d[k]|0)+ +el.dataset.n));drawSheet()},
  finv(el){const d=S.draft,k=el.dataset.k;d[k]=Math.max(0,Math.min(50,(d[k]|0)+ +el.dataset.n));drawSheet()},
  repas(el){openRepas(el.dataset.j,S.tab==='menus')},
  mwk(el){S.week=addD(S.week||mondayOf(todayD()),+el.dataset.d);render()},
  'repas-day'(el){const d=S.draft;saveMenus(d.jour,d.menu_dejeuner,d.menu_diner);saveInv(FOYER,d.jour,d.dejeuner|0,d.diner|0,d.commentaire);S.dirty=true;openRepas(addD(d.jour,+el.dataset.n),d.menus)},
  per(el){const d=S.draft,p=el.dataset.p;d.periodes=d.periodes.includes(p)?d.periodes.filter(x=>x!==p):d.periodes.concat(p);drawSheet()},
  'pres-day'(el){const d=S.draft;if(!savePres(d))return;S.dirty=true;openPres(d.membre,addD(d.jour,+el.dataset.n))},
  'pres-reset'(){const d=S.draft;D.presences=D.presences.filter(x=>!(x.membre===d.membre&&x.jour===d.jour));save();closeSheet();render();toast('Revenu à la semaine habituelle')},
  hist(){go(()=>{S.rview='hist'})},
  'hist-back'(){go(()=>{S.rview=null})},
  undo(el){const h=(D.historique||[]).find(x=>x.id===el.dataset.id);if(!h)return;
    if(S.armed!=='undo:'+h.id){S.armed='undo:'+h.id;S.sheet?drawSheet():soft();return}
    S.armed=false;if(Store.undo(h))toast('Modification annulée');if(S.sheet){closeSheet();render()}else soft()},
  modeles(){if(!membresP().length){toast('Ajoutez d\'abord les membres dans Réglages');return}openSheet('mpick',{})},
  'modele-open'(el){const m=el.dataset.m,cur=modeleDe(m,todayD()),j=semaineVide();if(cur)for(const k in cur.jours)j[k]={statut:cur.jours[k].statut||'nr',periodes:[...(cur.jours[k].periodes||[])]};
    closeSheet();setTimeout(()=>openSheet('modele',{membre:m,depuis:todayD(),jours:j}),220)},
  mset(el){const x=S.draft.jours[el.dataset.j];x.statut=el.dataset.v;if(x.statut!=='partiel')x.periodes=[];drawSheet()},
  mper(el){const x=S.draft.jours[el.dataset.j],p=el.dataset.p;x.periodes=x.periodes.includes(p)?x.periodes.filter(y=>y!==p):x.periodes.concat(p);drawSheet()},
  'membre-edit'(el){const m=membreP(el.dataset.id);if(m)openSheet('membre',{...m})},
  'membre-add'(){openSheet('membre',{id:'',prenom:''})},
  'membre-del'(){if(!S.armed){S.armed=true;drawSheet();return}const m=membreP(S.draft.id);if(m){m.actif=false;save()}closeSheet();render();toast(`${S.draft.prenom} retiré du planning`)},
  'print-open'(){const l=liste();if(!l.lignes.length){toast("Ajoutez d'abord des articles à la liste");return}go(()=>{S.tab='imprimer';S.plid=l.id})},
  'print-pick'(el){go(()=>{S.plid=el.dataset.id})},
  'print-back'(){go(()=>{S.plid=null})},
  popt(el){S.popt[el.dataset.k]=el.dataset.v==='1';const y=$('scroll').scrollTop;render();$('scroll').scrollTop=y},
  'print-go'(){$('printroot').innerHTML=`<div class="paper">${sheetHtml(plist())}</div>`;try{window.print()}catch(e){}},
  'shop-start'(){const l=liste();if(!l.lignes.length){toast("Ajoutez d'abord des articles à la liste");return}startShop([l.id])},
  pick(el){const id=el.dataset.id;S.pick.has(id)?S.pick.delete(id):S.pick.add(id);render()},
  'shop-go'(){if(!S.pick||!S.pick.size){toast('Choisissez au moins une liste');return}startShop([...S.pick])},
  'shop-change'(){go(()=>{S.shop=null;S.pick=null})},
  'shop-hide'(){S.hide=!S.hide;render()},
  'shop-tick'(el){const x=findLine(el.dataset.l,el.dataset.id);if(!x)return;x.coche=!x.coche;x.coche_par=x.coche?(Store.prenom()||null):null;if(x.coche)x.manquant=false;
    try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}save();renderBody()},
  'shop-miss'(el){const x=findLine(el.dataset.l,el.dataset.id);if(!x)return;x.manquant=!x.manquant;if(x.manquant)x.coche=false;save();renderBody()},
  'shop-finish'(){const rest=shopLines().filter(x=>!x.coche).length;openSheet('finish',{report:rest>0})},
  chip(el){S.u=el.dataset.u;const st=document.querySelector('.chips');const sx=st.scrollLeft;render();document.querySelector('.chips').scrollLeft=sx},
  more(el){const r=el.dataset.r;S.open.has(r)?S.open.delete(r):S.open.add(r);renderBody()},
  'edit-art'(el){openSheet('art',structuredClone(art(el.dataset.id)))},
  'new-art'(){openSheet('art',{id:'',nom:S.q.trim(),rayon:D.rayons.find(r=>r.ordre===1).id,position:0,unite:'unité',quantite:1,priorite:1,'proposé':true,commentaire:'',photo:null,emplacement_ordre:null})},
  reset(el){if(el.dataset.armed){Store.resetLocal();D=Store.data();D.rayons=structuredClone(BASE.rayons);seed();save();S.open.clear();render();toast("Données d'origine rétablies")}
    else{el.dataset.armed=1;el.textContent='Touchez encore pour tout effacer (listes comprises)'}},
  'open-list'(el){go(()=>{S.lid=el.dataset.id;S.mode=liste().lignes.length?'liste':'catalogue';S.q='';S.u='tout'})},
  'new-list'(){openSheet('new',{nom:defaultName(),src:''})},
  back(){go(()=>{S.lid=null;S.q=''})},
  mode(el){S.mode=el.dataset.m;S.q='';render()},
  toggle(el){toggle(el.dataset.id)},
  inc(el){bump(el.dataset.id,1)},dec(el){bump(el.dataset.id,-1)},
  'edit-line'(el){const x=liste().lignes.find(y=>y.id===el.dataset.id);openSheet('line',{...x,nom:lineView(x).nom})},
  'new-ponct'(){openSheet('ponct',{nom:S.q.trim(),rayon:D.rayons.find(r=>r.ordre===7)?.id||D.rayons[0].id,quantite:1,unite:'unité',commentaire:'',catalogue:''})},
  menu(){openSheet('menu',{})},
  reuse(){const l=duplicate(liste());go(()=>{S.lid=l.id;S.mode='liste'});toast('Nouvelle liste créée à partir de l\'historique')},
  soon(el){toast(`${el.dataset.s} arrive à l'étape suivante`)},
  'sh-cancel'(){closeSheet()},
  'g-send'(el){const v=($('g-email').value||'').trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)){gateErr('Entrez une adresse e-mail valide');return}
    busy(el,async()=>{await Store.sendCode(v);S.email=v;S.gate='code';renderGate()})},
  'g-verify'(el){const v=($('g-code').value||'').replace(/\D/g,'');if(v.length<6||v.length>10){gateErr('Saisissez le code reçu par e-mail (6 à 8 chiffres)');return}
    busy(el,async()=>{await Store.verify(S.email,v);S.gate=null;boot()})},
  'g-back'(){S.gate='email';renderGate()},
  'g-create'(el){const p=($('g-prenom').value||'').trim();if(!p){gateErr('Indiquez votre prénom');return}
    busy(el,async()=>{await Store.createFoyer(p);S.gate=null;boot();toast('Foyer créé · le catalogue est en cours d\'envoi')})},
  'g-join'(el){const p=($('g-prenom').value||'').trim(),c=($('g-join').value||'').trim().toUpperCase();if(!p){gateErr('Indiquez votre prénom');return}
    if(c.length!==6){gateErr("Le code d'invitation contient 6 caractères");return}
    busy(el,async()=>{await Store.joinFoyer(c,p);S.gate=null;boot();toast('Bienvenue dans le foyer')})},
  async 'g-logout'(){await Store.logout();S.gate='email';renderGate()},
  async 'n-on'(el){const m=($('n-membre')||{}).value||'';if(!m){toast("Choisissez d'abord votre prénom");return}
    try{el.disabled=true;const perm=await Notification.requestPermission();if(perm!=='granted'){remplirNotif();return}
      const reg=await navigator.serviceWorker.ready;const sub=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:cleVapid(window.COURSES_CONFIG.vapidPublic)});
      const j=sub.toJSON();await Store.pushSave({id:await empreinte(sub.endpoint),membre_id:m,endpoint:sub.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,prefs:PREFS0});
      toast('Rappels activés sur ce téléphone')}catch(x){console.warn(x);toast("L'activation a échoué. Réessayez.")}finally{remplirNotif()}},
  async 'n-off'(){const e=S.notif;try{if(e&&e.sub)await e.sub.unsubscribe();if(e&&e.id)await Store.pushDelete(e.id);toast('Rappels désactivés sur ce téléphone')}catch(x){toast('La désactivation a échoué.')}remplirNotif()},
  async 'n-test'(){toast('Envoi…');try{const r=await Store.pushTest()||{};S.nDiag=r.envoyes?'':`Abonnements trouvés : ${r.abonnements??'?'}. ${(r.erreurs||[]).join(' / ')||'Aucun détail.'}`;
      toast(r.envoyes?'Notification envoyée':'Envoi impossible : voir le détail');remplirNotif()}catch(x){S.nDiag='Appel de la fonction impossible : '+String(x&&x.message||x);toast("L'envoi d'essai a échoué");remplirNotif()}},
  'n-pref'(el){pushMaj({prefs:{[el.dataset.k]:el.dataset.v==='1'}})},
  tel(){S.armed=false;S.telNew=null;go(()=>{S.rview='tel'})},
  'tel-back'(){clearTimeout(S.telTimer);if(S.telMap){try{S.telMap.remove()}catch(e){}S.telMap=null}S.telNew=null;go(()=>{S.rview=null})},
  'tel-refresh'(){remplirTel();toast('Actualisé')},
  async 'tel-jeton'(){if(S.telData&&S.telData.j&&S.armed!=='tel'){S.armed='tel';remplirTel();return}S.armed=false;
    const b=crypto.getRandomValues(new Uint8Array(24)),tok=btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    try{await Store.telSetJeton(await empreinteComplete(tok),Store.prenom()||null);S.telNew=tok;toast('Jeton créé : copiez-le maintenant')}catch(x){toast('Création impossible. Vérifiez la connexion.')}remplirTel()},
  'tel-copy'(el){const e=$(el.dataset.k);if(!e)return;const t=e.textContent;const sel=()=>{const r=document.createRange();r.selectNodeContents(e);const s=getSelection();s.removeAllRanges();s.addRange(r)};
    try{navigator.clipboard.writeText(t).then(()=>toast('Copié'),()=>{sel();toast('Texte sélectionné, copiez-le')})}catch(x){sel();toast('Texte sélectionné, copiez-le')}},
  inviter(){openSheet('inviter',{email:'',prenom:''})},
  'set-prenom'(){openSheet('prenom',{nom:Store.prenom()})},
  'copy-code'(){const c=(Store.profile()||{}).code||'';const sel=()=>{const r=document.createRange();r.selectNodeContents($('code'));const s=getSelection();s.removeAllRanges();s.addRange(r)};
    try{navigator.clipboard.writeText(c).then(()=>toast('Code copié'),()=>{sel();toast('Code sélectionné, copiez-le')})}catch(e){sel();toast('Code sélectionné, copiez-le')}},
  async 'sync-now'(){toast('Synchronisation…');await Store.syncNow();toast(Store.statusText())},
  async logout(){if(S.armed!=='logout'){S.armed='logout';render();return}S.armed=false;await Store.logout();S.gate='email';S.tab='listes';S.lid=null;renderGate()},
  'sh-ok'(){COMMIT[S.sheet]()},
  'sh-del'(){if(S.sheet==='line'){const l=liste();l.lignes=l.lignes.filter(y=>y.id!==S.draft.id);save();closeSheet();renderBody();toast('Retiré de la liste');return}
    if(!S.armed){S.armed=true;drawSheet();return}
    D.articles=D.articles.filter(x=>x.id!==S.draft.id);save();closeSheet();render();toast('Article supprimé')},
  set(el){S.draft[el.dataset.k]=el.dataset.v==='1'?true:el.dataset.v==='' && el.dataset.k!=='src'?false:el.dataset.v;drawSheet()},
  'rm-photo'(){S.draft.photo=null;drawSheet()},
  'm-rename'(){const l=liste();closeSheet();setTimeout(()=>openSheet('rename',{nom:l.nom}),200)},
  'm-dup'(){const l=duplicate(liste());closeSheet();go(()=>{S.lid=l.id;S.mode='liste'});toast('Liste dupliquée')},
  'm-status'(){const l=liste();if(l.statut==='terminee'){l.statut='en_cours';delete l.termine;toast('Liste remise en cours')}else{l.statut='terminee';l.termine=new Date().toISOString();toast("Liste terminée, rangée dans l'historique")}
    save();closeSheet();render()},
  'm-del'(){if(!S.armed){S.armed=true;drawSheet();return}const n=liste().nom;D.listes=D.listes.filter(l=>l.id!==S.lid);save();closeSheet();go(()=>{S.lid=null});toast(`« ${n} » supprimée`)}
};
$('screen').addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el||!$('screen').contains(el))return;const f=ACTS[el.dataset.act];if(f){e.preventDefault();f(el)}});
$('screen').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[role="button"]')){e.preventDefault();e.target.click()}
  if(e.key==='Escape'&&S.sheet)closeSheet();
  if(e.key==='Enter'&&S.sheet&&e.target.matches('input:not([type=file])')){e.preventDefault();COMMIT[S.sheet]&&COMMIT[S.sheet]()}
  if(e.key==='Enter'&&S.gate&&e.target.matches('input')){e.preventDefault();const b=$('view').querySelector(S.gate==='foyer'&&e.target.id==='g-prenom'?'[data-act="g-create"]':'.btn.pri');if(b)b.click()}});
$('view').addEventListener('input',e=>{if(e.target.id==='q'){S.q=e.target.value;renderBody()}});
$('view').addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.npref;if(!k)return;if(k==='membre_id'){if(S.notif&&S.notif.etat==='actif')pushMaj({membre_id:e.target.value});else S.nMembre=e.target.value;return}pushMaj({prefs:{[k]:e.target.value}})});
$('sheet').addEventListener('input',e=>{const t=e.target,k=t.dataset.k;if(!k)return;S.draft[k]='num' in t.dataset?(t.value===''?(k==='emplacement_ordre'?null:0):+t.value):t.value;
  if(S.sheet==='evt'&&k==='categorie'&&t.value==='anniversaire'&&S.draft.repet==='none'){S.draft.repet='yearly';S.draft.journee=true}
  const er=$('f-err');if(er)er.textContent='';if('redraw' in t.dataset)drawSheet()});
$('sheet').addEventListener('change',e=>{if(e.target.id!=='f-photo')return;const f=e.target.files[0];if(f)resize(f).then(u=>{S.draft.photo=u;drawSheet()}).catch(()=>toast('Cette image ne peut pas être lue'))});
function resize(file){return new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>{const img=new Image();img.onload=()=>{
  const s=240,c=document.createElement('canvas');c.width=c.height=s;const k=Math.max(s/img.width,s/img.height),w=img.width*k,h=img.height*k;
  c.getContext('2d').drawImage(img,(s-w)/2,(s-h)/2,w,h);ok(c.toDataURL('image/jpeg',.72))};img.onerror=ko;img.src=r.result};r.onerror=ko;r.readAsDataURL(file)})}
load();
