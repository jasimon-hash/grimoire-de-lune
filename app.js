'use strict';
const $=i=>document.getElementById(i);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clone=o=>JSON.parse(JSON.stringify(o));
const ROLES=[['Héroïne','#8c3a68'],['Héros','#2f5d9e'],['Alliés','#2a6f62'],['Famille','#8a5428'],['Mentor','#6a4aa8'],['Ennemis','#7d2430'],['Mystère','#444b73']];
const LIENS=[['Amitié','#6cc8ff'],['Famille','#f3bd58'],['Alliance','#6fdcae'],['Mentor','#b487e6'],['Amour','#f59bbd'],['Rivalité','#ff9d5c'],['Ennemis','#ff6b6b'],['Secret','#c9d2f0']];
const FAM=['Mère et fille','Mère et fils','Père et fille','Père et fils','Sœurs','Frères','Frère et sœur','Jumeaux','Cousins','Grand-parent','Tante ou oncle','Famille adoptive'];
// 'nom' est le même dans tout le livre ; les autres champs peuvent changer à chaque chapitre
const CH=[['nom','Nom','i'],['identite','Identité secrète','i'],['age','Âge','i'],['particularites','Particularités','t'],['pouvoir','Pouvoir','t'],['faiblesse','Faiblesse','t'],['caractere','Caractère','t'],['but','Ce que ce personnage veut plus que tout','t'],['secret','Son secret','t'],['notes','Dans l’histoire','t']];
const ETATS=['En vie','Mort(e)'],CHOIX={role:1,etat:1};
// un rôle vaut son rang dans ROLES, ou l'identifiant d'un rôle ajouté par l'autrice
const COULS=['#a03a4f','#3a6f8f','#7a6a24','#5d3f91','#2f7a4a','#94507a','#46618a','#8a4a2f'];
const roleDe=v=>{if(typeof v==='number')return ROLES[v]||ROLES[6];const i=S.roles.findIndex(x=>x.id===v);return i<0?ROLES[6]:[S.roles[i].nom,COULS[S.roles[i].coul]]};
const ordreR=v=>typeof v==='number'?v:ROLES.length+S.roles.findIndex(x=>x.id===v);
const val=(f,v)=>f==='role'?roleDe(v)[0]:f==='etat'?ETATS[v|0]:v||'plus rien';
const EVO=['role','etat',...CH.slice(1).map(c=>c[0])],LIB=Object.fromEntries([['role','Rôle'],['etat','État'],...CH.map(c=>[c[0],c[1]])]);
// caractéristiques ajoutées par l'autrice : communes à toutes les fiches, évolutives comme les autres
const champs=()=>[...CH,...S.champs.map(c=>[c.id,c.nom,'t',1])],lib=k=>LIB[k]||(S.champs.find(c=>c.id===k)||{nom:''}).nom,evolue=k=>EVO.includes(k)||S.champs.some(c=>c.id===k);

/* ---------- données ---------- */
let S=vierge(),PH={},base=null;
let tab='carte',ch='',ouvert=null,port='',mode=null,V={x:0,y:0,z:1},undo=[],seance=0;
function vierge(){return{v:1,titre:'',champs:[],roles:[],chapitres:[],persos:{},liens:{},sauve:0,modifs:0}}
const rq=r=>new Promise((o,n)=>{r.onsuccess=()=>o(r.result);r.onerror=()=>n(r.error)});
async function ouvrirBase(){const r=indexedDB.open(window.EXEMPLE?'grimoire-exemple':'grimoire',1);r.onupgradeneeded=()=>{r.result.createObjectStore('livre');r.result.createObjectStore('photos')};base=await rq(r)}
const mag=(n,m='readonly')=>base.transaction(n,m).objectStore(n);
let tEcr=0;
async function ecrire(){clearTimeout(tEcr);tEcr=0;try{await rq(mag('livre','readwrite').put(clone(S),'courant'))}catch(e){dialogue('Pas enregistré','Le téléphone n’a pas pu enregistrer ton livre. Fais une sauvegarde tout de suite, puis libère un peu de place.',[['Compris']])}}
function enregistrer(){clearTimeout(tEcr);tEcr=setTimeout(ecrire,250)}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&tEcr)ecrire()});
addEventListener('pagehide',()=>{if(tEcr)ecrire()});
function changer(f,tag){const d=undo[undo.length-1];if(!(tag&&d&&d.tag===tag)){undo.push({tag,s:JSON.stringify(S)});if(undo.length>60)undo.shift()}f();S.modifs++;enregistrer();dessiner()}
function annuler(){const u=undo.pop();if(!u)return;const{sauve,modifs}=S;S=JSON.parse(u.s);S.sauve=sauve;S.modifs=modifs+1;if(ch&&rang(ch)<0)ch='';if(port&&rang(port)<0)port='';if(ouvert&&!S[ouvert[0]][ouvert[1]])fermer();enregistrer();tout();if(ouvert)fiche()}

/* ---------- l'histoire au fil des chapitres ---------- */
const rang=c=>c?S.chapitres.findIndex(x=>x.id===c):-1;
const chap=c=>S.chapitres[rang(c)];
const nomCh=c=>{const i=rang(c);return i<0?'Tout le livre':`Chapitre ${i+1}${S.chapitres[i].titre?' : '+S.chapitres[i].titre:''}`};
const nom=p=>p&&p.nom||'Sans nom';
// dansLivre : entre son arrivée et son départ. present : intervient vraiment dans ce chapitre
function dansLivre(p,c){if(!c)return true;const n=rang(c),e=rang(p.entree);let s=p.sortie?rang(p.sortie):1e9;if(s<e)s=1e9;return n>=e&&n<=s}
const present=(p,c)=>dansLivre(p,c)&&!(c&&p.hors[c]);
const pourquoi=(p,c)=>rang(c)<rang(p.entree)?`arrive au chapitre ${rang(p.entree)+1}`:'a quitté l’histoire';
function persoA(p,c){const r={...p};for(let i=0,n=rang(c);i<=n;i++)Object.assign(r,p.evo[S.chapitres[i].id]);return r}
const etats=l=>Object.keys(l.etats).sort((a,b)=>rang(a)-rang(b));
function lienA(l,c){const k=etats(l);if(!c)return l.etats[k[0]];let r=null;for(const e of k)if(rang(e)<=rang(c))r=l.etats[e];return r&&!r.fini?r:null}
const texteL=e=>e.fini?'Lien rompu':e.texte||LIENS[e.type][0];
// vue d'ensemble : comment le lien commence et comment il finit
const resume=l=>{const k=etats(l);return[...new Set([k[0],k[k.length-1]].map(q=>texteL(l.etats[q])))].join(' → ')};
const visible=(l,c)=>{const a=S.persos[l.a],b=S.persos[l.b];return a&&b&&present(a,c)&&present(b,c)?lienA(l,c):null};
const surBase=(p,c)=>!c||rang(c)===0||rang(c)<=rang(p.entree);
function poserP(p,c,k,v){
  if(k==='nom'||!evolue(k)||surBase(p,c)){p[k]=v;return}
  const av=persoA(p,rang(c)>0?S.chapitres[rang(c)-1].id:'');const e=p.evo[c]=p.evo[c]||{};
  if((av[k]||'')===v||av[k]===v)delete e[k];else e[k]=v;if(!Object.keys(e).length)delete p.evo[c]}
function cleL(l,c){const k=etats(l);if(!c)return k[0];if(l.etats[c])return c;if(rang(c)===0&&l.etats[''])return '';return null}
function poserL(l,c,o){let k=cleL(l,c);if(k==null){k=c;l.etats[c]={...lienA(l,c)}}Object.assign(l.etats[k],o)}
function oterChapitre(id){
  const i=rang(id),A=S.chapitres[i-1],B=S.chapitres[i+1],vers=(B||A||{id:''}).id;
  for(const p of Object.values(S.persos)){
    if(p.evo[id]){const e=p.evo[id];delete p.evo[id];
      if(B)p.evo[vers]={...e,...p.evo[vers]};else if(A)p.evo[vers]={...p.evo[vers],...e};else Object.assign(p,e)}
    delete p.hors[id];if(p.entree===id)p.entree=vers;if(p.sortie===id)p.sortie=(A||B||{id:''}).id}
  for(const l of Object.values(S.liens))if(l.etats[id]){const e=l.etats[id];delete l.etats[id];if(!(B&&l.etats[vers]))l.etats[vers]=e}
  S.chapitres.splice(i,1);if(ch===id)ch=''}

/* ---------- dessin ---------- */
let gid=0;
function lune(f,op=''){f=Math.max(.04,Math.min(1,f));const r=20,rx=Math.abs(1-2*f)*r,i='l'+gid++;
  return`<defs><radialGradient id="${i}" cx=".6" cy=".4"><stop stop-color="#fffbe9"/><stop offset="1" stop-color="#e3d3a4"/></radialGradient></defs><circle cx="24" cy="24" r="20" fill="#222c5c"/><path d="M24 4A20 20 0 0 1 24 44A${rx} 20 0 0 ${f<.5?0:1} 24 4Z" fill="url(#${i})"/>${op}`}
const patte=(c='#6b5320',t='')=>`<g fill="${c}" ${t}><path d="M24 24c5 0 9 5 9 9 0 5-5 3-9 3s-9 2-9-3c0-4 4-9 9-9z"/><ellipse cx="13.500" cy="23" rx="3" ry="4.200"/><ellipse cx="20" cy="17" rx="3" ry="4.500"/><ellipse cx="28" cy="17" rx="3" ry="4.500"/><ellipse cx="34.500" cy="23" rx="3" ry="4.200"/></g>`;
const phase=i=>S.chapitres.length<2?.2:.12+.88*i/(S.chapitres.length-1);
const svgLune=c=>`<svg viewBox="0 0 48 48" aria-hidden="true">${c?lune(phase(rang(c))):lune(1,patte())}</svg>`;
function visage(i,p,r){return PH[i]?`<img src="${PH[i]}" alt="" style="object-position:50% ${p.cadre}%">`:`<span class="init" style="background:${roleDe(r)[1]}">${esc([...nom(p)][0].toUpperCase())}</span>`}
function decor(){let g=7;const h=()=>(g=(g*16807)%2147483647)/2147483647;let s='';
  for(let i=0;i<150;i++)s+=`<circle cx="${(h()*800).toFixed()}" cy="${(h()*760).toFixed()}" r="${(.5+h()*1.5).toFixed(1)}" fill="#fff" opacity="${(.25+h()*.7).toFixed(2)}"/>`;
  const monts=(y,a,c)=>{let d=`M-20 1200V${y}`;for(let x=0;x<=840;x+=70)d+=`L${x} ${(y-h()*a).toFixed()}L${x+35} ${(y-h()*a*.45).toFixed()}`;return`<path d="${d}V1200Z" fill="${c}"/>`};
  const sapins=(y,t,c)=>{let r='';for(let x=-10;x<820;x+=t*.33){const q=t*(.6+h()*.7);r+=`M${x.toFixed()} ${y+30}L${(x+q*.24).toFixed()} ${(y-q).toFixed()}L${(x+q*.48).toFixed()} ${y+30}Z`}return`<path d="${r}M-20 ${y+20}H820V1200H-20Z" fill="${c}"/>`};
  let m='';for(const x of[90,175,610,700,655]){const y=985+h()*30,w=40+h()*16;m+=`<path d="M${x} ${y+42}V${y}l${w/2} ${-w*.62}l${w/2} ${w*.62}v42z" fill="#070b1c"/><rect x="${x+w*.28}" y="${y+7}" width="9" height="13" rx="4" fill="#f3bd58"/><rect x="${x+w*.62}" y="${y+7}" width="9" height="13" rx="4" fill="#ffdf9a"/>`}
  let c='';for(const[x,y,k]of[[60,1130,1],[92,1142,.7],[690,1125,1.1],[735,1140,.75],[655,1146,.6]])c+=`<g transform="translate(${x} ${y})scale(${k})"><path d="M-3 0q2 14 0 30h7q-2-16 0-30z" fill="#8fd6ff"/><path d="M-20 2C-16-22 17-22 21 2Q0 8-20 2z" fill="#4aa9f2"/><circle r="38" fill="#6cc8ff" opacity=".14"/></g>`;
  let b='';for(let i=0;i<170;i++)b+=`<circle cx="${(h()*800).toFixed()}" cy="${(1165+h()*40).toFixed()}" r="${(5+h()*8).toFixed()}" fill="${['#5a3a86','#74499f','#46306f'][i%3]}"/>`;
  // le paysage est un carreau répété en miroir : il s'adapte du téléphone au grand écran
  const sol=`<svg viewBox="0 0 800 1200"><defs><linearGradient id="br" x2="0" y2="1"><stop stop-color="#aab6de" stop-opacity="0"/><stop offset=".5" stop-color="#aab6de" stop-opacity=".25"/><stop offset="1" stop-color="#aab6de" stop-opacity="0"/></linearGradient></defs>${monts(900,230,'#27305f')}<rect y="700" width="800" height="260" fill="url(#br)"/>${monts(980,170,'#1a2149')}${sapins(1010,120,'#10173a')}<rect y="900" width="800" height="200" fill="url(#br)"/>${m}${sapins(1120,84,'#0a0f28')}${b}${c}</svg>`;
  $('decor').innerHTML=`<svg class="ciel" viewBox="0 0 800 800" preserveAspectRatio="xMidYMin slice">${s}</svg><svg class="lune" viewBox="-24 -24 96 96"><defs><radialGradient id="halo"><stop stop-color="#fff3cf" stop-opacity=".5"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></radialGradient></defs><circle cx="24" cy="24" r="48" fill="url(#halo)"/><g id="glune"></g></svg><div class="sol">${sol.repeat(5)}</div>`+[[12,62,0],[78,55,2],[34,74,4],[64,80,5.500],[88,71,7],[22,48,3]].map(q=>`<i style="left:${q[0]}%;top:${q[1]}%;animation-delay:${q[2]}s"></i>`).join('')}

// un personnage mort reste sur la carte, éteint, sous une étoile
const ETOILE='<svg class="etoile" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.600 8.400L23 12l-8.400 2.600L12 23l-2.600-8.400L1 12l8.400-2.600z"/></svg>';
const tirets=t=>t===7?'2 11':t===5||t===6?'15 9':'';
const els={};
const vue=()=>{$('world').style.transform=`translate(${V.x}px,${V.y}px) scale(${V.z})`};
function dessiner(){
  const N=$('noeuds'),vus={};
  for(const i in S.persos){const k='p'+i,p=persoA(S.persos[i],ch),ici=present(p,ch);vus[k]=1;let e=els[k];
    if(!e){e=els[k]=document.createElement('button');e.dataset.p=i;N.append(e)}
    const s=`<span class="fen">${visage(i,p,p.role)}</span><b>${esc(nom(p))}<small>${esc(roleDe(p.role)[0])}${p.etat?', '+ETATS[1].toLowerCase():''}</small></b>${p.etat?ETOILE:''}`;if(e._s!==s)e.innerHTML=e._s=s;
    e.className='carte'+(ici?'':' absent')+(p.etat?' mort':'')+(ici&&ch&&(p.entree===ch||S.persos[i].evo[ch])?' neuf':'')+(mode&&mode.a===i?' choisi':'');e.style.left=p.x+'px';e.style.top=p.y+'px';if(ici)e.removeAttribute('aria-description');else e.setAttribute('aria-description','N’intervient pas dans ce chapitre')}
  const paires={};for(const i in S.liens){const l=S.liens[i];if(visible(l,ch)){const c=[l.a,l.b].sort().join();(paires[c]=paires[c]||[]).push(i)}}
  let s='';
  for(const c in paires)paires[c].sort().forEach((i,n,t)=>{const l=S.liens[i],[u,v]=c.split(','),A=S.persos[u],B=S.persos[v],k='l'+i,E=lienA(l,ch),g=courbe(A,B,n,t.length),T=LIENS[E.type];vus[k]=1;
    const da=tirets(E.type);
    s+=`<path d="${g.d}" stroke="${T[1]}" stroke-width="12" opacity=".2"/><path d="${g.d}" stroke="${T[1]}" stroke-width="3.500" stroke-dasharray="${da}"/>`;
    let e=els[k];if(!e){e=els[k]=document.createElement('button');e.dataset.l=i;N.append(e)}
    e.className='fil'+(ch&&l.etats[ch]?' neuf':'');e.style.borderColor=e.style.color=T[1];e.style.left=g.mx+'px';e.style.top=g.my+'px';
    const x=ch?texteL(E):resume(l);
    if(e._s!==x){e._s=x;e.innerHTML=`<span>${esc(x)}</span>`}e.setAttribute('aria-label',`Lien entre ${nom(A)} et ${nom(B)} : ${x}`)});
  document.querySelector('.fils').innerHTML=s;
  for(const k in els)if(!vus[k]){els[k].remove();delete els[k]}
  const n=Object.keys(S.persos).length,ici=Object.values(S.persos).filter(p=>present(p,ch)).length,C=chap(ch);
  $('titre').textContent=C?C.titre||`Chapitre ${rang(ch)+1}`:S.titre||'Mon livre';
  $('moment').textContent=C?[C.titre?`Chapitre ${rang(ch)+1}`:'',C.moment].filter(Boolean).join(', '):'';
  $('annuler').disabled=!undo.length;$('relier').disabled=ici<2;$('ranger').disabled=n<2;$('tout').disabled=!n;
  const vd=$('vide');vd.hidden=n>0;
  if(!n)vd.innerHTML=`<h2>Qui est ton héroïne ?</h2><p>Crée sa fiche, puis ajoute ses proches et ses ennemis, et relie-les entre eux.</p><button class="b or" data-new>Créer mon héroïne</button>`;
  $('point').hidden=!aSauver()}
function courbe(A,B,n,t){const dx=B.x-A.x,dy=B.y-A.y,L=Math.hypot(dx,dy)||1,o=(n-(t-1)/2)*50,mx=(A.x+B.x)/2,my=(A.y+B.y)/2,ox=-dy/L*o,oy=dx/L*o;return{mx:mx+ox,my:my+oy,cx:mx+2*ox,cy:my+2*oy,d:`M${A.x} ${A.y}Q${mx+2*ox} ${my+2*oy} ${B.x} ${B.y}`}}
function frise(){const f=$('frise');
  f.innerHTML=[['','Tout le livre'],...S.chapitres.map((c,i)=>[c.id,c.titre||'Chapitre '+(i+1)])].map(([c,t],i)=>`<button data-c="${c}" aria-current="${c===ch}" ${i?`aria-label="Chapitre ${i} ${esc(t)}"`:''}>${svgLune(c)}<span>${i?i+'. ':''}${esc(t)}</span></button>`).join('')+`<button data-c="+"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="none" stroke="#f3bd58" stroke-width="2" stroke-dasharray="4 5"/><path d="M24 16v16M16 24h16" stroke="#f3bd58" stroke-width="3"/></svg><span>Nouveau chapitre</span></button>`;
  const a=f.querySelector('[aria-current=true]');if(a)f.scrollTo({left:a.offsetLeft-f.clientWidth/2+40,behavior:'smooth'});
  $('glune').innerHTML=lune(ch?phase(rang(ch)):1)}
const zone=()=>{const r=$('board').getBoundingClientRect(),t=88,b=190;return{w:r.width,h:Math.max(120,r.height-t-b),t}};
function cadrer(){const P=Object.values(S.persos),z=zone();if(!P.length){V={x:z.w/2,y:z.t+z.h/2,z:1};return vue()}
  const X=P.map(p=>p.x),Y=P.map(p=>p.y),a=Math.min(...X)-80,b=Math.max(...X)+80,c=Math.min(...Y)-105,d=Math.max(...Y)+122,k=Math.max(.25,Math.min(1.1,z.w/(b-a),z.h/(d-c)));
  V={z:k,x:z.w/2-(a+b)/2*k,y:z.t+z.h/2-(c+d)/2*k};vue()}
function zoomer(f,x,y){const z=Math.max(.2,Math.min(2.5,V.z*f));V.x=x-(x-V.x)*z/V.z;V.y=y-(y-V.y)*z/V.z;V.z=z;vue()}

/* ---------- pages ---------- */
let filtre='';
function pagePersos(){
  $('v-persos').innerHTML=`<div class="haut"><h2>Personnages</h2><button class="b or" data-new>Ajouter</button></div><input id="q" type="search" placeholder="Chercher un nom, un pouvoir…" aria-label="Chercher un personnage" value="${esc(filtre)}"><div id="lp"></div>`;listeP()}
function listeP(){const q=filtre.trim().toLowerCase(),I=Object.keys(S.persos).filter(i=>{const p=S.persos[i];return!q||(champs().map(c=>p[c[0]]).join(' ')+JSON.stringify(Object.values(p.evo))).toLowerCase().includes(q)}).sort((a,b)=>ordreR(S.persos[a].role)-ordreR(S.persos[b].role)||nom(S.persos[a]).localeCompare(nom(S.persos[b]),'fr'));
  $('lp').innerHTML=I.map(i=>{const p=S.persos[i],e=rang(p.entree);return`<button class="rang" data-op="${i}"><span class="fen">${visage(i,p,p.role)}</span><span><b>${esc(nom(p))}</b><small>${esc(roleDe(p.role)[0])}${e>=0?', arrive au chapitre '+(e+1):''}</small></span></button>`}).join('')||`<p class="note">${q?'Aucun personnage ne correspond.':'Les fiches de tes personnages apparaîtront ici.'}</p>`}
function pageChaps(){
  $('v-chaps').innerHTML=`<div class="haut"><h2>Chapitres</h2><button class="b or" data-chn>Ajouter</button></div>`+(S.chapitres.length?S.chapitres.map(c=>{const a=Object.values(S.persos).filter(p=>present(p,c.id));return`<button class="rang" data-oc="${c.id}">${svgLune(c.id)}<span><b>${esc(nomCh(c.id))}</b><small>${esc([c.moment,a.length+(a.length>1?' personnages':' personnage')].filter(Boolean).join(', '))}</small></span></button>`}).join(''):'<div class="bloc"><p>Ajoute tes chapitres dans l’ordre de lecture. Sur la carte, touche une lune pour voir où en est l’histoire à ce moment-là.</p><p class="note" style="margin:0">La lune grandit de chapitre en chapitre, jusqu’à la pleine lune du dernier.</p></div>')}
const aSauver=()=>S.modifs>0&&Object.keys(S.persos).length>0&&Date.now()-S.sauve>3*864e5;
const installee=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent);
function pageLivre(){const d=S.sauve?new Date(S.sauve).toLocaleDateString('fr-BE',{day:'numeric',month:'long',year:'numeric'}):'';
  $('v-livre').innerHTML=`<h2>Mon livre</h2>${!installee()&&!window.EXEMPLE?`<div class="bloc"><h3>Installe d’abord l’appli</h3><p>${iOS?'Touche le bouton Partager du navigateur, puis « Sur l’écran d’accueil ». Ouvre ensuite toujours le Grimoire depuis son icône.':'Sur l’iPhone, ouvre cette page, touche Partager, puis « Sur l’écran d’accueil ».'}</p><p class="note" style="margin:0">Fais-le avant d’écrire : l’appli installée ne reprend pas les fiches créées dans le navigateur.</p></div>`:''}
  <div class="bloc"><label for="tl" style="margin-top:0">Titre du livre</label><input id="tl" autocomplete="off" value="${esc(S.titre)}" placeholder="Mon livre"></div>
  <div class="bloc"><h3>Sauvegarde</h3><p>${!d?'Aucune sauvegarde pour l’instant.':S.modifs?`Dernière sauvegarde le ${d}. Tu as modifié ton livre depuis.`:`Tout est sauvegardé depuis le ${d}.`}</p><p class="note">Ton livre vit seulement sur ce téléphone. Touche « Sauvegarder », puis « Enregistrer dans Fichiers » et choisis iCloud Drive.</p><div class="ligne"><button class="b or" id="sauver">Sauvegarder</button><button class="b" id="restaurer">Restaurer une sauvegarde</button></div></div>
  <div class="bloc"><h3>PDF pour l’ordinateur</h3><p>Toutes tes fiches, tes chapitres et les cartes, à relire pendant que tu écris.</p><button class="b or" id="pdf">Créer le PDF</button></div>`}
function tout(){
  for(const t of['carte','persos','chaps','livre'])$('v-'+t).hidden=t!==tab;
  document.querySelectorAll('#onglets button').forEach(b=>b.setAttribute('aria-current',b.dataset.t===tab));
  if(tab==='persos')pagePersos();if(tab==='chaps')pageChaps();if(tab==='livre')pageLivre();
  frise();dessiner()}
function aller(t){fermer();finRelier();tab=t;tout();if(t==='carte')cadrer()}

/* ---------- fiches ---------- */
const pal=(k,titre,l,v)=>`<fieldset><legend>${titre}</legend><div class="pal">${l.map((x,i)=>`<button type="button" class="b" data-k="${k}" data-v="${i}" aria-pressed="${v===i}">${x}</button>`).join('')}</div></fieldset>`;
const opts=(l,v)=>l.map(([a,b])=>`<option value="${a}" ${a===v?'selected':''}>${esc(b)}</option>`).join('');
const listeCh=f=>S.chapitres.filter(c=>f(c.id)).map(c=>[c.id,nomCh(c.id)]);
function portee(l,expl){return S.chapitres.length?`<div class="portee"><label for="port">Je regarde la fiche dans</label><select id="port">${opts([['','Tout le livre (départ)'],...l],port)}</select><p>${expl}</p></div>`:''}
function ouvrir(k,i,c){ouvert=[k,i];port=c||'';seance++;fiche();$('pan').scrollTop=0}
function fermer(){if(!ouvert)return;ouvert=null;$('pan').hidden=true;$('pan').innerHTML='';if(tab==='persos')listeP();if(tab==='chaps')pageChaps();frise();dessiner()}
function avant(p,k){return persoA(p,rang(port)>0?S.chapitres[rang(port)-1].id:'')[k]}
function chg(p,k){return!surBase(p,port)&&p.evo[port]&&k in p.evo[port]?`Change dans ce chapitre. Avant : ${CHOIX[k]?val(k,avant(p,k)):avant(p,k)||'rien'}`:''}
function fiche(){const[k,i]=ouvert,a=$('pan'),o=S[k][i];a.hidden=false;
  if(k==='persos'){
    if(port&&!dansLivre(o,port))port='';const p=persoA(o,port),evo=S.chapitres.filter(c=>o.evo[c.id]);
    a.innerHTML=`<div class="haut"><h2 id="pt">${esc(nom(o))}</h2><button class="b" data-fin>Fermer</button></div>
    <div class="portrait${p.etat?' mort':''}" id="pp"><span class="fen">${visage(i,o,p.role)}</span></div><div class="ligne" style="justify-content:center"><button class="b or" id="photo">${PH[i]?'Changer la photo':'Choisir une photo'}</button>${PH[i]?'<button class="b" id="sansphoto">Retirer</button>':''}</div>
    ${PH[i]?`<label for="cadre">Monter ou descendre la photo</label><input type="range" id="cadre" min="0" max="100" value="${o.cadre}">`:''}
    ${portee(listeCh(c=>dansLivre(o,c)),port?surBase(o,port)?'C’est son point de départ dans l’histoire.':'Ce que tu changes ici vaut à partir de ce chapitre et pour les suivants.':'C’est son point de départ. Choisis un chapitre pour faire évoluer la fiche.')}
    ${port?`<fieldset><legend>Dans ce chapitre</legend><div class="pal"><button type="button" class="b" data-la="1" aria-pressed="${!o.hors[port]}">Intervient</button><button type="button" class="b" data-la="0" aria-pressed="${!!o.hors[port]}">N’intervient pas</button></div></fieldset>`:''}
    <fieldset><legend>Rôle</legend><div class="pal">${[...ROLES.map((x,n)=>[n,x[0]]),...S.roles.map(x=>[x.id,x.nom])].map(([v,x])=>`<button type="button" class="b" data-role="${v}" aria-pressed="${p.role===v}">${esc(x)}</button>`).join('')}<button type="button" class="b plusr" id="nrole">Ajouter un rôle</button></div></fieldset>${typeof p.role==='string'?`<div class="ligne" style="margin-top:8px"><button class="b" data-renr="${p.role}">Renommer ce rôle</button><button class="b" data-supr="${p.role}">Retirer ce rôle</button></div>`:''}<p class="chg" data-chg="role">${esc(chg(o,'role'))}</p>
    ${pal('etat','État',ETATS,p.etat)}<p class="chg" data-chg="etat">${esc(chg(o,'etat'))}</p>${S.chapitres.length&&!port?'<p class="note" style="margin:6px 0 0">Pour une mort pendant l’histoire, choisis d’abord le chapitre en haut de la fiche.</p>':''}
    ${champs().map(([c,t,y,perso])=>(perso?`<div class="perso"><label for="f-${c}">${esc(t)}</label><button class="b" data-ren="${c}">Renommer</button><button class="b" data-sup="${c}">Retirer</button></div>`:`<label for="f-${c}">${t}</label>`)+(y==='i'?`<input id="f-${c}" data-c="${c}" autocomplete="off" value="${esc(p[c])}">`:`<textarea id="f-${c}" data-c="${c}" rows="${c==='notes'?5:2}">${esc(p[c])}</textarea>`)+`<p class="chg" data-chg="${c}">${esc(chg(o,c))}</p>`).join('')}
    <button class="b" id="champ" style="margin-top:12px">Ajouter une caractéristique</button>
    ${S.chapitres.length?`<label for="entree">Arrive dans l’histoire</label><select id="entree">${opts([['','Dès le début'],...listeCh(()=>1)],o.entree)}</select><label for="sortie">Quitte l’histoire</label><select id="sortie">${opts([['','Reste jusqu’à la fin'],...S.chapitres.map((c,n)=>[c.id,'Après le chapitre '+(n+1)+(c.titre?' : '+c.titre:'')]).filter(c=>rang(c[0])>=rang(o.entree))],o.sortie)}</select>`:''}
    ${evo.length?`<span class="lab">Son évolution</span>${evo.map(c=>Object.keys(o.evo[c.id]).map(f=>`<div class="evo"><div><b>${esc(nomCh(c.id))}</b><br>${lib(f)} : ${esc(val(f,o.evo[c.id][f]))}</div><button class="b" data-ote="${c.id}|${f}">Retirer</button></div>`).join('')).join('')}`:''}
    <span class="lab">Ses liens</span><div class="liens">${Object.keys(S.liens).filter(l=>S.liens[l].a===i||S.liens[l].b===i).map(l=>{const L=S.liens[l],e=lienA(L,port);return e?`<button class="b" data-ol="${l}">${esc(texteL(e))} : ${esc(nom(S.persos[L.a===i?L.b:L.a]))}</button>`:''}).join('')||'<span class="note">Aucun lien pour l’instant.</span>'}</div>
    <div class="bas"><button class="b" id="lier" ${Object.keys(S.persos).length<2?'disabled':''}>Relier à quelqu’un</button><button class="b danger" id="suppr">Supprimer la fiche</button></div>`}
  if(k==='liens'){const A=S.persos[o.a],B=S.persos[o.b];if(port&&!visible(o,port))port='';const e=lienA(o,port),K=etats(o);
    a.innerHTML=`<div class="haut"><h2>${esc(nom(A))} et ${esc(nom(B))}</h2><button class="b" data-fin>Fermer</button></div>
    ${portee(listeCh(c=>visible(o,c)),port?cleL(o,port)==null||rang(cleL(o,port))>rang(K[0])?'Ce que tu changes ici vaut à partir de ce chapitre et pour les suivants.':'C’est le début de ce lien.':'C’est le début de ce lien. Choisis un chapitre pour le faire changer.')}
    ${pal('type','Quel lien ?',LIENS.map(l=>l[0]),e.type)}
    ${e.type===1?`<fieldset><legend>Lien de famille</legend><div class="pal">${FAM.map(t=>`<button type="button" class="b" data-fam="${t}" aria-pressed="${e.texte===t}">${t}</button>`).join('')}</div></fieldset>`:''}
    <label for="f-texte">Avec tes mots (facultatif)</label><input id="f-texte" data-c="texte" maxlength="40" autocomplete="off" placeholder="ex. meilleures ennemies" value="${esc(e.texte)}"><label for="f-note">Ce qui se passe entre eux</label><textarea id="f-note" data-c="note" rows="4">${esc(e.note)}</textarea>
    ${K.length>1?`<span class="lab">L’histoire de ce lien</span>${K.map((c,n)=>`<div class="evo"><div><b>${c?esc(nomCh(c)):'Au début'}</b><br>${esc(texteL(o.etats[c]))}</div>${n?`<button class="b" data-otel="${c}">Retirer</button>`:''}</div>`).join('')}`:''}
    <div class="bas">${port&&rang(port)>rang(K[0])&&rang(port)>0?'<button class="b" id="rompre">Rompre à partir de ce chapitre</button>':''}<button class="b danger" id="suppr">Supprimer ce lien partout</button></div>`}
  if(k==='chapitres'){const c=S.chapitres[i],n=rang(c.id);
    a.innerHTML=`<div class="haut"><h2 id="pt">Chapitre ${n+1}</h2><button class="b" data-fin>Fermer</button></div>
    <label for="f-titre">Titre</label><input id="f-titre" data-c="titre" autocomplete="off" value="${esc(c.titre)}"><label for="f-moment">Moment de l’histoire (facultatif)</label><input id="f-moment" data-c="moment" autocomplete="off" placeholder="ex. cinq ans plus tôt" value="${esc(c.moment)}"><label for="f-resume">Ce qui se passe</label><textarea id="f-resume" data-c="resume" rows="8">${esc(c.resume)}</textarea>
    ${Object.keys(S.persos).length?`<fieldset><legend>Qui intervient ?</legend><p class="note" style="margin:0 0 8px">Touche un nom pour le retirer ou le remettre. Sur la carte de ce chapitre, les absents sont grisés.</p><div class="pal">${Object.keys(S.persos).sort((a,b)=>nom(S.persos[a]).localeCompare(nom(S.persos[b]),'fr')).map(q=>{const p=S.persos[q],d=dansLivre(p,c.id);return`<button type="button" class="b" data-qui="${q}" aria-pressed="${present(p,c.id)}" ${d?'':'disabled'}>${esc(nom(p))}${d?'':` (${pourquoi(p,c.id)})`}</button>`}).join('')}</div></fieldset>`:''}
    <span class="lab">Ajouter un nouveau chapitre</span><div class="ligne"><button class="b" data-ins="${n}">Juste avant celui-ci</button><button class="b" data-ins="${n+1}">Juste après celui-ci</button></div>
    <label for="pos">Changer sa place dans le livre</label><select id="pos">${S.chapitres.map((_,j)=>`<option value="${j}" ${j===n?'selected':''}>Chapitre ${j+1}${j===n?' (sa place actuelle)':''}</option>`).join('')}</select><div class="ligne" style="margin-top:8px"><button class="b" data-dep="-1" ${n?'':'disabled'}>Plus tôt</button><button class="b" data-dep="1" ${n<S.chapitres.length-1?'':'disabled'}>Plus tard</button></div>
    <div class="bas"><button class="b or" id="voirc">Voir sur la carte</button><button class="b danger" id="suppr">Supprimer</button></div>`}}
function nouvelleFiche(){const n=Object.keys(S.persos).length,i=uid(),z=zone();let x=(z.w/2-V.x)/V.z,y=(z.t+z.h/2-V.y)/V.z,t=0;const x0=x,y0=y;
  while(t<300&&Object.values(S.persos).some(p=>Math.abs(p.x-x)<160&&Math.abs(p.y-y)<220)){t++;x=x0+Math.cos(t*.9)*(50+t*20);y=y0+Math.sin(t*.9)*(50+t*20)}
  const p={role:n?2:0,etat:0,x:Math.round(x),y:Math.round(y),cadre:25,entree:tab==='carte'&&rang(ch)>0?ch:'',sortie:'',evo:{},hors:{}};CH.forEach(c=>p[c[0]]='');finRelier();
  changer(()=>S.persos[i]=p);ouvrir('persos',i,tab==='carte'?ch:'');if(matchMedia('(pointer:fine)').matches)$('f-nom').focus()}
function deplacer(i,j){changer(()=>S.chapitres.splice(j,0,...S.chapitres.splice(i,1)));ouvert=['chapitres',j];seance++;frise();dessiner();fiche()}
function nouveauChapitre(n=S.chapitres.length){const c={id:uid(),titre:'',moment:'',resume:''};changer(()=>S.chapitres.splice(n,0,c));ouvrir('chapitres',n);frise()}
$('pan').addEventListener('input',e=>{if(!ouvert)return;const[k,i]=ouvert,o=S[k][i],t=e.target,c=t.dataset.c;
  if(t.id==='cadre'){changer(()=>o.cadre=+t.value,'cadre'+seance);$('pp').innerHTML=`<span class="fen">${visage(i,o,o.role)}</span>`;return}
  if(!c)return;const v=t.value;
  changer(()=>{if(k==='persos')poserP(o,port,c,v);else if(k==='liens')poserL(o,port,{[c]:v});else o[c]=v},seance+c+port);
  if(c==='nom')$('pt').textContent=nom(o);if(k==='persos')$('pan').querySelector(`[data-chg=${c}]`).textContent=chg(o,c)});
$('pan').addEventListener('change',e=>{if(!ouvert)return;const[k,i]=ouvert,t=e.target;
  if(t.id==='pos')return deplacer(i,+t.value);
  if(t.id==='port'){port=t.value;seance++;return fiche()}
  if(t.id==='entree'||t.id==='sortie'){changer(()=>{const p=S.persos[i];p[t.id]=t.value;if(p.sortie&&rang(p.sortie)<rang(p.entree))p.sortie=''});fiche()}});
$('pan').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!ouvert)return;const[k,i]=ouvert,o=S[k][i],d=b.dataset;
  if('fin'in d)return fermer();
  if(d.ol)return ouvrir('liens',d.ol,port);
  if(d.k){changer(()=>k==='persos'?poserP(o,port,d.k,+d.v):poserL(o,port,{type:+d.v,...(+d.v!==1&&FAM.includes(lienA(o,port).texte)?{texte:''}:{})}));return fiche()}
  if(d.fam){changer(()=>poserL(o,port,{texte:d.fam}));return fiche()}
  if(d.ote){const[c,f]=d.ote.split('|');changer(()=>{delete o.evo[c][f];if(!Object.keys(o.evo[c]).length)delete o.evo[c]});return fiche()}
  if('otel'in d){changer(()=>delete o.etats[d.otel]);return fiche()}
  if(d.ins)return nouveauChapitre(+d.ins);
  if(d.dep)return deplacer(i,i+ +d.dep);
  if(d.la){changer(()=>{if(d.la==='1')delete o.hors[port];else o.hors[port]=1});return fiche()}
  if(d.qui){const p=S.persos[d.qui];changer(()=>{if(p.hors[o.id])delete p.hors[o.id];else p.hors[o.id]=1});b.setAttribute('aria-pressed',!p.hors[o.id]);return}
  if(d.role){const v=/^\d+$/.test(d.role)?+d.role:d.role;changer(()=>poserP(o,port,'role',v));return fiche()}
  if(b.id==='nrole'){const n=await demander('Nouveau rôle','Il sera proposé dans toutes les fiches.','','Nom du rôle','ex. Meute');if(!n)return;const id='r'+uid();changer(()=>{S.roles.push({id,nom:n,coul:S.roles.length%COULS.length});poserP(o,port,'role',id)});return fiche()}
  if(d.renr){const c=S.roles.find(x=>x.id===d.renr),n=await demander('Renommer le rôle','Le nom change dans toutes les fiches.',c.nom,'Nom du rôle','ex. Meute');if(n){changer(()=>c.nom=n);fiche()}return}
  if(d.supr){if(!await dialogue('Retirer ce rôle ?','Les personnages qui l’avaient passeront à « Mystère ». « Annuler », sur la carte, permet de revenir en arrière.',[['Garder'],['Retirer','danger']]))return;
    changer(()=>{S.roles=S.roles.filter(x=>x.id!==d.supr);for(const p of Object.values(S.persos)){if(p.role===d.supr)p.role=6;for(const e of Object.values(p.evo))if(e.role===d.supr)e.role=6}});return fiche()}
  if(b.id==='champ'){const n=await demander('Nouvelle caractéristique','Elle s’ajoutera à toutes les fiches. Tu pourras la faire évoluer au fil des chapitres.','');if(!n)return;const id='x'+uid();changer(()=>S.champs.push({id,nom:n}));fiche();const x=$('f-'+id);x.scrollIntoView({block:'center'});return x.focus()}
  if(d.ren){const c=S.champs.find(x=>x.id===d.ren),n=await demander('Renommer la caractéristique','Le nom change dans toutes les fiches.',c.nom);if(n){changer(()=>c.nom=n);fiche()}return}
  if(d.sup){if(!await dialogue('Retirer cette caractéristique ?','Elle disparaîtra de toutes les fiches, avec ce que tu y as écrit. « Annuler », sur la carte, permet de revenir en arrière.',[['Garder'],['Retirer','danger']]))return;
    changer(()=>{S.champs=S.champs.filter(c=>c.id!==d.sup);for(const p of Object.values(S.persos)){delete p[d.sup];for(const c in p.evo){delete p.evo[c][d.sup];if(!Object.keys(p.evo[c]).length)delete p.evo[c]}}});return fiche()}
  if(b.id==='photo')return $('fphoto').click();
  if(b.id==='sansphoto'){if(await dialogue('Retirer cette photo ?','L’original reste dans ta galerie.',[['Garder'],['Retirer','danger']])){delete PH[i];await rq(mag('photos','readwrite').delete(i));S.modifs++;enregistrer();dessiner();fiche()}return}
  if(b.id==='voirc'){const c=o.id;fermer();ch=c;aller('carte');return}
  if(b.id==='lier'){const c=present(o,port)?port:'';fermer();ch=c;aller('carte');relier(i);return}
  if(b.id==='rompre'){changer(()=>o.etats[port]={type:lienA(o,port).type,texte:'',note:'',fini:true});fermer();return toast('Lien rompu à partir de ce chapitre')}
  if(b.id==='suppr'){
    const m=k==='persos'?['Supprimer cette fiche ?','Ses liens disparaîtront aussi.']:k==='liens'?['Supprimer ce lien partout ?','Il disparaîtra de tous les chapitres.']:['Supprimer ce chapitre ?','Les changements des personnages seront rattachés au chapitre voisin.'];
    if(!await dialogue(m[0],m[1]+' « Annuler », sur la carte, permet de revenir en arrière.',[['Garder'],['Supprimer','danger']]))return;
    const id=k==='chapitres'?o.id:0;ouvert=ouvert&&null;$('pan').hidden=true;$('pan').innerHTML='';
    changer(()=>{if(id)return oterChapitre(id);delete S[k][i];if(k==='persos')for(const l in S.liens)if(S.liens[l].a===i||S.liens[l].b===i)delete S.liens[l]});tout()}});
function lirePhoto(f){return new Promise((ok,non)=>{const u=URL.createObjectURL(f),m=new Image();m.onload=()=>{const k=Math.min(1,900/Math.max(m.naturalWidth,m.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(m.naturalWidth*k);c.height=Math.round(m.naturalHeight*k);const x=c.getContext('2d');x.fillStyle='#2a2350';x.fillRect(0,0,c.width,c.height);x.drawImage(m,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.85))};m.onerror=()=>{URL.revokeObjectURL(u);non()};m.src=u})}
$('fphoto').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!ouvert||ouvert[0]!=='persos')return;const i=ouvert[1];
  let d;try{d=await lirePhoto(f)}catch(x){return dialogue('Photo illisible','Essaie avec une autre image de ta galerie.',[['Compris']])}
  try{await rq(mag('photos','readwrite').put(d,i))}catch(x){return dialogue('Photo non enregistrée','Il manque peut-être de la place sur le téléphone.',[['Compris']])}
  PH[i]=d;S.modifs++;enregistrer();dessiner();if(ouvert&&ouvert[1]===i)fiche()};

/* ---------- relier, messages ---------- */
function relier(a){mode={a};$('relier').setAttribute('aria-pressed','true');$('aide').hidden=false;$('aide').textContent=a?`Touche le personnage à relier à ${nom(S.persos[a])}`:'Touche le premier personnage';dessiner()}
function finRelier(){if(!mode)return;mode=null;$('relier').setAttribute('aria-pressed','false');$('aide').hidden=true;dessiner()}
function toucher(i){const p=S.persos[i];if(!mode){ouvrir('persos',i,ch);if(!dansLivre(p,ch))toast(`${nom(p)} ${pourquoi(p,ch)}`);return}if(!present(p,ch))return toast(`${nom(p)} n’intervient pas dans ce chapitre`);if(!mode.a)return relier(i);if(mode.a===i)return;const l=uid(),a=mode.a;finRelier();
  const c=rang(ch)>0?ch:'';changer(()=>S.liens[l]={a,b:i,etats:{[c]:{type:0,texte:'',note:''}}});ouvrir('liens',l,ch)}
let tt;function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,3500)}
function dialogue(t,p,b){return new Promise(ok=>{const d=$('dlg');if(d.open)d.close();d.innerHTML=`<h2>${esc(t)}</h2><p>${esc(p)}</p><div class="ligne">${b.map((x,i)=>`<button class="b ${x[1]||''}" value="${i}">${x[0]}</button>`).join('')}</div>`;let r=0;d.onclick=e=>{const q=e.target.closest('button');if(q){r=+q.value;d.close()}};d.onclose=()=>ok(r);d.showModal()})}

function demander(t,p,v,lab='Nom de la caractéristique',ex='ex. Animal de compagnie'){return new Promise(ok=>{const d=$('dlg');if(d.open)d.close();d.innerHTML=`<h2>${esc(t)}</h2><p id="dp">${esc(p)}</p><form method="dialog"><input id="dn" maxlength="40" autocomplete="off" aria-label="${lab}" aria-describedby="dp" placeholder="${ex}" value="${esc(v)}"><div class="ligne" style="margin-top:14px"><button class="b or">Valider</button><button class="b" type="button" id="dx">Annuler</button></div></form>`;let r='';d.onclick=null;d.querySelector('form').onsubmit=()=>{r=$('dn').value.trim()};$('dx').onclick=()=>d.close();d.onclose=()=>ok(r);d.showModal();$('dn').focus()})}

function legende(){const l=(a,b)=>`<div class="leg">${a}<span>${b}</span></div>`,c=(k,t,e='')=>l(`<span class="carte ${k}"><span class="fen"><span class="init" style="background:#8c3a68">A</span></span>${e}</span>`,t),
  T=t=>`<svg class="trait" viewBox="0 0 46 16" aria-hidden="true"><path d="M2 8H44" fill="none" stroke="${LIENS[t][1]}" stroke-width="4" stroke-dasharray="${tirets(t)}"/></svg>`,d=$('dlg');if(d.open)d.close();
  d.innerHTML=`<h2>Légende</h2><h3>Les personnages</h3>${c('','<b>Contour doré :</b> en vie et présent dans le chapitre.')}${c('neuf','<b>Contour bleu clair :</b> arrive ou change dans ce chapitre.')}${c('mort','<b>Contour argenté et étoile :</b> mort(e).',ETOILE)}${c('absent','<b>Case grisée et pâle :</b> n’intervient pas dans ce chapitre.')}${c('choisi','<b>Contour blanc et rose :</b> choisi avec « Relier ».')}
  <h3>Les liens</h3>${LIENS.map((x,t)=>l(T(t),`<b>${x[0]}</b>`)).join('')}<p>Une étiquette qui brille : le lien commence ou change dans ce chapitre.</p>
  <h3>Les rôles</h3><p>Sans photo, la couleur du portrait indique le rôle.</p>${[...ROLES.map((x,i)=>i),...S.roles.map(x=>x.id)].map(v=>l(`<span class="coul" style="background:${roleDe(v)[1]}"></span>`,esc(roleDe(v)[0]))).join('')}
  <h3>Les repères</h3>${l(`<span class="lunes"><svg viewBox="0 0 48 48" aria-hidden="true">${lune(.3)}</svg><svg viewBox="0 0 48 48" aria-hidden="true">${lune(1)}</svg></span>`,'<b>La lune</b> grandit de chapitre en chapitre.')}${l(`<svg viewBox="0 0 48 48" aria-hidden="true">${lune(1,patte())}</svg>`,'<b>La patte</b> montre tout le livre.')}${l('<span class="pt"></span>','<b>Le point rose</b> sur « Mon livre » : pense à sauvegarder.')}
  <button class="b or" style="width:100%;position:sticky;bottom:0">Fermer</button>`;
  d.onclick=e=>{if(e.target.closest('button')||e.target===d)d.close()};d.onclose=null;d.showModal();d.scrollTop=0}

/* ---------- sauvegarde, restauration ---------- */
const nomFic=()=>(S.titre||'mon-livre').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()||'mon-livre';
const jour=()=>new Date().toLocaleDateString('sv');
// iOS exige un geste juste avant le partage : le fichier est prêt, puis elle touche le bouton
async function remettre(blob,n,titre,texte){const f=new File([blob],n,{type:blob.type}),part=navigator.canShare&&navigator.canShare({files:[f]});let fait=false;
  await new Promise(ok=>{const d=$('dlg');if(d.open)d.close();d.innerHTML=`<h2>${esc(titre)}</h2><p>${esc(texte)}</p><div class="ligne"><button class="b or" id="go">${part?'Choisir où l’enregistrer':'Télécharger'}</button><button class="b" id="non">Fermer</button></div>`;
    $('go').onclick=async()=>{if(part){try{await navigator.share({files:[f]});fait=true;d.close()}catch(e){if(e.name!=='AbortError')telecharger()}}else telecharger()};
    const telecharger=()=>{const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);fait=true;d.close()};
    $('non').onclick=()=>d.close();d.onclick=null;d.onclose=ok;d.showModal()});return fait}
async function sauvegarder(){const m=S.modifs,photos={};for(const i in S.persos)if(PH[i])photos[i]=PH[i];
  const b=new Blob([JSON.stringify({appli:'grimoire',v:1,date:new Date().toISOString(),livre:{titre:S.titre,champs:S.champs,roles:S.roles,chapitres:S.chapitres,persos:S.persos,liens:S.liens},photos})],{type:'application/json'});
  if(await remettre(b,`${nomFic()}-sauvegarde-${jour()}.json`,'Sauvegarde prête','Touche « Enregistrer dans Fichiers », puis choisis iCloud Drive.')){S.sauve=Date.now();S.modifs-=m;enregistrer();tout();toast('Sauvegarde faite')}}
// ne reprend du fichier que ce que l'appli connaît
function verifier(j){if(!j||j.appli!=='grimoire'||!j.livre)throw 0;const L=j.livre,r=vierge(),ID=/^[a-z0-9]{1,40}$/,ok=x=>typeof x==='string'&&ID.test(x),t=x=>typeof x==='string'?x:'',n=(x,a,b,d)=>Number.isFinite(x)?Math.max(a,Math.min(b,x)):d,ent=(x,m)=>Number.isInteger(x)&&x>=0&&x<m?x:0,ob=x=>x&&typeof x==='object'?Object.entries(x):[];
  r.titre=t(L.titre);const R=new Set();for(const c of Array.isArray(L.roles)?L.roles:[])if(c&&typeof c.id==='string'&&/^r[a-z0-9]{6,40}$/.test(c.id)&&!R.has(c.id)&&t(c.nom)){R.add(c.id);r.roles.push({id:c.id,nom:t(c.nom).slice(0,40),coul:ent(c.coul,COULS.length)})}const rl=x=>R.has(x)?x:ent(x,ROLES.length);const F=new Set();for(const c of Array.isArray(L.champs)?L.champs:[])if(c&&typeof c.id==='string'&&/^x[a-z0-9]{6,40}$/.test(c.id)&&!F.has(c.id)&&t(c.nom)){F.add(c.id);r.champs.push({id:c.id,nom:t(c.nom).slice(0,40)})}const C=new Set();for(const c of Array.isArray(L.chapitres)?L.chapitres:[])if(c&&ok(c.id)&&!C.has(c.id)){C.add(c.id);r.chapitres.push({id:c.id,titre:t(c.titre),moment:t(c.moment),resume:t(c.resume)})}
  const rc=x=>C.has(x)?x:'';
  for(const[i,p]of ob(L.persos))if(ok(i)&&p){const q={role:rl(p.role),etat:ent(p.etat,2),x:n(p.x,-1e5,1e5,0),y:n(p.y,-1e5,1e5,0),cadre:n(p.cadre,0,100,25),entree:rc(p.entree),sortie:rc(p.sortie),evo:{},hors:{}};for(const[c,v]of ob(p.hors))if(C.has(c)&&v)q.hors[c]=1;CH.forEach(c=>q[c[0]]=t(p[c[0]]));for(const c of F)if(t(p[c]))q[c]=p[c];
    for(const[c,e]of ob(p.evo))if(C.has(c)){const z={};for(const[f,v]of ob(e))if(EVO.includes(f)||F.has(f))z[f]=f==='role'?rl(v):f==='etat'?ent(v,2):t(v);if(Object.keys(z).length)q.evo[c]=z}r.persos[i]=q}
  for(const[i,l]of ob(L.liens))if(ok(i)&&l&&r.persos[l.a]&&r.persos[l.b]&&l.a!==l.b){const E={};for(const[c,e]of ob(l.etats))if((c===''||C.has(c))&&e)E[c]={type:ent(e.type,LIENS.length),texte:t(e.texte),note:t(e.note),...(e.fini?{fini:true}:{})};if(Object.keys(E).length)r.liens[i]={a:l.a,b:l.b,etats:E}}
  const ph={};for(const[i,d]of ob(j.photos))if(r.persos[i]&&typeof d==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d))ph[i]=d;
  return{r,ph}}
$('fsauve').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let q;
  try{q=verifier(JSON.parse(await f.text()))}catch(x){return dialogue('Fichier non reconnu','Choisis un fichier de sauvegarde du Grimoire. Son nom finit par .json.',[['Compris']])}
  const a=Object.keys(S.persos).length,b=Object.keys(q.r.persos).length;
  if(a&&!await dialogue('Remplacer ton livre actuel ?',`La sauvegarde contient ${b} fiche${b>1?'s':''} et ${q.r.chapitres.length} chapitre${q.r.chapitres.length>1?'s':''}. Elle remplacera les ${a} fiche${a>1?'s':''} de ce téléphone.${S.modifs?' Tes derniers changements ne sont pas encore sauvegardés.':''}`,[['Garder mon livre'],['Remplacer','danger']]))return;
  clearTimeout(tEcr);tEcr=0;q.r.sauve=Date.now();
  try{await new Promise((ok,non)=>{const t=base.transaction(['livre','photos'],'readwrite');t.objectStore('livre').put(q.r,'courant');const s=t.objectStore('photos');s.clear();for(const i in q.ph)s.put(q.ph[i],i);t.oncomplete=ok;t.onerror=t.onabort=non})}
  catch(x){return dialogue('Restauration impossible','Rien n’a été remplacé. Il manque peut-être de la place sur le téléphone.',[['Compris']])}
  S=q.r;PH=q.ph;undo=[];ch='';aller('carte');toast('Livre restauré')};

/* ---------- PDF ---------- */
const charger=u=>new Promise(ok=>{const m=new Image();m.onload=()=>ok(m);m.onerror=()=>ok(null);m.src=u});
function couvrir(x,m,cy,X,Y,W,H){const k=Math.max(W/m.width,H/m.height),w=W/k,h=H/k;x.drawImage(m,(m.width-w)/2,(m.height-h)*cy/100,w,h,X,Y,W,H)}
function arche(x,X,Y,W,H){const r=W/2;x.beginPath();x.moveTo(X,Y+H);x.lineTo(X,Y+r);x.arc(X+r,Y+r,r,Math.PI,0);x.lineTo(X+W,Y+H);x.closePath()}
function carteImage(c,im){const I=Object.keys(S.persos).filter(i=>present(S.persos[i],c));if(!I.length)return null;
  const X=I.map(i=>S.persos[i].x),Y=I.map(i=>S.persos[i].y);let a=Math.min(...X)-100,b=Math.max(...X)+100,t=Math.min(...Y)-120,d=Math.max(...Y)+115;
  if(b-a<d-t){const m=((d-t)-(b-a))/2;a-=m;b+=m}
  const k=Math.min(2,1500/(b-a),1500/(d-t)),cv=document.createElement('canvas');cv.width=Math.round((b-a)*k);cv.height=Math.round((d-t)*k);const x=cv.getContext('2d');
  const g=x.createLinearGradient(0,0,0,cv.height);g.addColorStop(0,'#0b1230');g.addColorStop(1,'#33306b');x.fillStyle=g;x.fillRect(0,0,cv.width,cv.height);x.scale(k,k);x.translate(-a,-t);x.textAlign='center';x.textBaseline='middle';
  const et=[],P={};for(const i in S.liens){const l=S.liens[i];if(visible(l,c)){const q=[l.a,l.b].sort().join();(P[q]=P[q]||[]).push(i)}}
  for(const q in P)P[q].sort().forEach((i,n,z)=>{const l=S.liens[i],[u,v]=q.split(','),A=S.persos[u],B=S.persos[v],e=lienA(l,c),o=courbe(A,B,n,z.length);x.beginPath();x.moveTo(A.x,A.y);x.quadraticCurveTo(o.cx,o.cy,B.x,B.y);x.strokeStyle=LIENS[e.type][1];x.lineWidth=4;x.setLineDash(e.type===7?[2,9]:e.type>4?[14,8]:[]);x.stroke();x.setLineDash([]);
    et.push([o.mx,o.my,c?texteL(e):resume(l),LIENS[e.type][1]])});
  const coupe=(s,w)=>{if(x.measureText(s).width<=w)return s;while(s&&x.measureText(s+'…').width>w)s=s.slice(0,-1);return s+'…'};
  for(const i of I){const p=persoA(S.persos[i],c),X=p.x-61,Y=p.y-93;x.save();arche(x,X,Y,122,142);x.fillStyle=roleDe(p.role)[1];x.fill();x.clip();if(im[i])couvrir(x,im[i],p.cadre,X,Y,122,142);else{x.fillStyle='#fff3d2';x.font='600 68px '+getComputedStyle(document.body).getPropertyValue('--titre');x.fillText([...nom(p)][0].toUpperCase(),p.x,p.y-14)}if(p.etat){x.fillStyle='rgba(16,22,52,.62)';x.fillRect(X,Y,122,142)}x.restore();if(p.etat){x.fillStyle='#e8eeff';x.beginPath();for(let a=0;a<8;a++){const q=a%2?5:18;x.lineTo(p.x+q*Math.sin(a*Math.PI/4),Y-4-q*Math.cos(a*Math.PI/4))}x.fill()}arche(x,X,Y,122,142);x.strokeStyle=p.etat?'#aab6de':'#f3bd58';x.lineWidth=4;x.stroke();
    x.fillStyle='#4a2f1b';x.fillRect(p.x-72,p.y+38,144,30);x.fillStyle='#ffdf9a';let t=18;do x.font=`bold ${t}px "Times New Roman",serif`;while(x.measureText(nom(p)).width>134&&--t>12);x.fillText(coupe(nom(p),134),p.x,p.y+54)}
  x.font='bold 14px "Times New Roman",serif';for(const[X,Y,s0,co]of et){const s=coupe(s0,260),w=x.measureText(s).width+18;x.fillStyle='#10173a';x.fillRect(X-w/2,Y-13,w,26);x.strokeStyle=co;x.lineWidth=2;x.strokeRect(X-w/2,Y-13,w,26);x.fillStyle='#fff';x.fillText(s,X,Y+1)}
  return cv}
async function creerPdf(){
  const D=new Pdf(),M=D.m,OR=[.6,.4,.08],GR=[.35,.36,.5],im={};for(const i in S.persos)if(PH[i])im[i]=await charger(PH[i]);await document.fonts.ready;
  const vide=h=>({h,f(){}}),carte=(cv,maxh)=>{if(!cv)return[];const w0=PDF_W-2*M,k=Math.min(w0/cv.width,maxh/cv.height),w=cv.width*k,h=cv.height*k;return[{h:h+14,f:y=>D.image(cv,M+(w0-w)/2,y,w,h)}]};
  const titre=(s,t=20)=>[...D.para(s,{t,g:1,c:OR}),{h:12,f:y=>D.trait(y+3)}],duo=(l,v)=>[...D.para(l,{t:10.5,g:1,c:GR}),...D.para(v,{ap:6})];
  D.y=70;D.bloc([...D.para(S.titre||'Mon livre',{t:32,g:1,c:OR,ap:4}),...D.para('Carnet des personnages, '+new Date().toLocaleDateString('fr-BE',{day:'numeric',month:'long',year:'numeric'}),{c:GR,ap:18}),...carte(carteImage('',im),600)]);
  const I=Object.keys(S.persos).sort((a,b)=>ordreR(S.persos[a].role)-ordreR(S.persos[b].role)||nom(S.persos[a]).localeCompare(nom(S.persos[b]),'fr'));
  if(S.chapitres.length){D.page();
    for(const c of S.chapitres){
      const pr=I.filter(i=>present(S.persos[i],c.id)).map(i=>nom(S.persos[i])),mv=[];
      for(const i of I){const p=S.persos[i];if(p.entree===c.id)mv.push(`${nom(p)} arrive dans l’histoire.`);for(const f in p.evo[c.id])mv.push(f==='etat'?`${nom(p)} ${p.evo[c.id].etat?'meurt':'revient à la vie'}.`:`${nom(p)}, ${lib(f).toLowerCase()} : ${val(f,p.evo[c.id][f])}`);if(p.sortie===c.id)mv.push(`${nom(p)} quitte l’histoire après ce chapitre.`)}
      for(const l of Object.values(S.liens)){const e=l.etats[c.id];if(e)mv.push(`${nom(S.persos[l.a])} et ${nom(S.persos[l.b])} : ${texteL(e)}${e.note?' ('+e.note+')':''}`)}
      D.bloc([...titre(nomCh(c.id)),...(c.moment?D.para(c.moment,{c:GR,ap:6}):[]),...(c.resume?D.para(c.resume,{ap:8}):[]),...(pr.length?duo('Personnages présents',pr.join(', ')):[]),...(mv.length?D.para('Ce qui change',{t:10.5,g:1,c:GR}):[]),...mv.flatMap(s=>{const l=D.para(s,{x:M+14,ap:2}),f=l[0].f;l[0].f=y=>{D.texte('•',M+3,y+11.5,11.5);f(y)};return l}),vide(8),...carte(carteImage(c.id,im),270),vide(16)])}}
  I.forEach((i,n)=>{if(!n)D.page();const p=S.persos[i],els=titre(nom(p),22);
    if(im[i]){const cv=document.createElement('canvas');cv.width=480;cv.height=600;const x=cv.getContext('2d');couvrir(x,im[i],p.cadre,0,0,480,600);els.push({h:212,f:y=>D.image(cv,M,y,160,200)})}
    els.push(...duo('Rôle',roleDe(p.role)[0]+(p.etat?', '+ETATS[1].toLowerCase()+' dès le début':'')));const ab=S.chapitres.filter(c=>p.hors[c.id]&&dansLivre(p,c.id)).map(c=>rang(c.id)+1);if(S.chapitres.length)els.push(...duo('Présence',(p.entree?'À partir du chapitre '+(rang(p.entree)+1):'Dès le début')+(p.sortie?', jusqu’au chapitre '+(rang(p.sortie)+1):'')+(ab.length?`, sauf ${ab.length>1?'les chapitres':'le chapitre'} ${ab.join(', ')}`:'')));
    for(const[c,t]of champs().slice(1))if(p[c])els.push(...duo(t,p[c]));
    const ev=S.chapitres.filter(c=>p.evo[c.id]).map(c=>`Chapitre ${rang(c.id)+1} : `+Object.keys(p.evo[c.id]).map(f=>`${lib(f).toLowerCase()}, ${val(f,p.evo[c.id][f])}`).join(' ; '));if(ev.length)els.push(...duo('Son évolution',ev.join('\n')));
    const li=Object.values(S.liens).filter(l=>l.a===i||l.b===i).map(l=>nom(S.persos[l.a===i?l.b:l.a])+' : '+etats(l).map(c=>(c?`chapitre ${rang(c)+1}, `:'')+texteL(l.etats[c])+(l.etats[c].note?' ('+l.etats[c].note+')':'')).join(' ; '));if(li.length)els.push(...duo('Ses liens',li.join('\n')));
    els.push(vide(22));D.bloc(els)});
  return D.fin(S.titre||'Mon livre')}

/* ---------- gestes ---------- */
const B=$('board'),doigts=new Map();let g=null,bouge=false;
B.addEventListener('pointerdown',e=>{if(e.button)return;bouge=false;doigts.set(e.pointerId,[e.clientX,e.clientY]);
  if(doigts.size===2){const[a,b]=[...doigts.values()];if(g&&g.p&&S.persos[g.p]){S.persos[g.p].x=g.x;S.persos[g.p].y=g.y;dessiner()}g={pince:Math.hypot(a[0]-b[0],a[1]-b[1])};bouge=true;return}
  const c=e.target.closest('.carte'),p=c&&S.persos[c.dataset.p];g=p?{p:c.dataset.p,x:p.x,y:p.y,sx:e.clientX,sy:e.clientY}:{x:V.x,y:V.y,sx:e.clientX,sy:e.clientY}});
addEventListener('pointermove',e=>{if(!doigts.has(e.pointerId)||!g)return;const o=doigts.get(e.pointerId);doigts.set(e.pointerId,[e.clientX,e.clientY]);
  if(g.pince){if(doigts.size<2)return;const[a,b]=[...doigts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1])||1;V.x+=(e.clientX-o[0])/2;V.y+=(e.clientY-o[1])/2;zoomer(d/g.pince,(a[0]+b[0])/2,(a[1]+b[1])/2);g.pince=d;return}
  const dx=e.clientX-g.sx,dy=e.clientY-g.sy;if(!bouge&&Math.hypot(dx,dy)<7)return;bouge=true;B.classList.add('tire');
  if(g.p){const p=S.persos[g.p];if(p){p.x=Math.round(g.x+dx/V.z);p.y=Math.round(g.y+dy/V.z);dessiner()}}else{V.x=g.x+dx;V.y=g.y+dy;vue()}});
function lacher(e){if(!doigts.delete(e.pointerId))return;B.classList.remove('tire');
  if(g&&g.p&&bouge&&S.persos[g.p]){const p=S.persos[g.p],{x,y}=p;p.x=g.x;p.y=g.y;changer(()=>{p.x=x;p.y=y})}
  if(!doigts.size||!g||!g.pince)g=null}
addEventListener('pointerup',lacher);addEventListener('pointercancel',lacher);
B.addEventListener('click',e=>{if(bouge){bouge=false;return}const c=e.target.closest('[data-p]'),l=e.target.closest('[data-l]');if(c)toucher(c.dataset.p);else if(l){finRelier();ouvrir('liens',l.dataset.l,ch)}else fermer()});
B.addEventListener('wheel',e=>{e.preventDefault();zoomer(Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*.004),e.clientX,e.clientY)},{passive:false});
addEventListener('gesturestart',e=>e.preventDefault());

/* ---------- boutons ---------- */
$('annuler').onclick=annuler;$('legende').onclick=legende;$('tout').onclick=cadrer;$('plus').onclick=nouvelleFiche;$('relier').onclick=()=>mode?finRelier():relier();
$('ranger').onclick=()=>{const I=Object.keys(S.persos),d=i=>Object.values(S.liens).filter(l=>l.a===i||l.b===i).length;I.sort((a,b)=>(S.persos[a].role?1:0)-(S.persos[b].role?1:0)||d(b)-d(a));
  changer(()=>{const pose=(i,x,y)=>{S.persos[i].x=Math.round(x);S.persos[i].y=Math.round(y)};pose(I[0],0,0);let k=1,R=1;while(k<I.length){const m=Math.min(I.length-k,R*6);for(let j=0;j<m;j++){const a=j/m*2*Math.PI-Math.PI/2;pose(I[k++],Math.cos(a)*R*230,Math.sin(a)*R*290)}R++}});cadrer()};
$('frise').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.c==='+')return nouveauChapitre();fermer();finRelier();ch=b.dataset.c;frise();dessiner();cadrer()};
$('onglets').onclick=e=>{const b=e.target.closest('button');if(b)aller(b.dataset.t)};
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if('new'in b.dataset)nouvelleFiche();if('chn'in b.dataset)nouveauChapitre();if(b.dataset.op)ouvrir('persos',b.dataset.op,'');if(b.dataset.oc)ouvrir('chapitres',rang(b.dataset.oc));
  if(b.id==='sauver')sauvegarder();if(b.id==='restaurer')$('fsauve').click();
  if(b.id==='pdf'){b.disabled=true;b.textContent='Création…';try{const f=await creerPdf();await remettre(f,`${nomFic()}-${jour()}.pdf`,'PDF prêt','Range-le dans iCloud Drive pour l’ouvrir sur l’ordinateur.')}catch(x){console.error(x);await dialogue('Le PDF n’a pas pu être créé','Tes fiches sont intactes. Réessaie dans un instant.',[['Compris']])}if(tab==='livre')pageLivre()}});
document.addEventListener('input',e=>{if(e.target.id==='q'){filtre=e.target.value;listeP()}if(e.target.id==='tl')changer(()=>S.titre=e.target.value,'titre')});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dlg').open){if(mode)finRelier();else fermer()}});
addEventListener('resize',()=>{if(tab==='carte'&&!ouvert)cadrer()});

/* ---------- démarrage ---------- */
(async()=>{decor();
  try{await ouvrirBase();const s=await rq(mag('livre').get('courant'));if(s){S={...vierge(),...s};for(const p of Object.values(S.persos)){p.etat|=0;p.hors=p.hors||{}}}else if(window.EXEMPLE){S=verifier(window.EXEMPLE).r;enregistrer()}const st=mag('photos'),[k,v]=await Promise.all([rq(st.getAllKeys()),rq(st.getAll())]);k.forEach((x,n)=>{if(S.persos[x])PH[x]=v[n];else mag('photos','readwrite').delete(x)})}
  catch(e){tout();return dialogue('Ouverture impossible','Le téléphone refuse d’ouvrir l’espace de l’appli. Ferme-la puis rouvre-la, hors navigation privée. N’écris rien avant.',[['Compris']])}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  tout();cadrer();
  if('serviceWorker'in navigator&&!window.EXEMPLE)navigator.serviceWorker.register('sw.js').catch(()=>{});
  if(!installee()&&iOS&&!window.EXEMPLE)aller('livre')})();
