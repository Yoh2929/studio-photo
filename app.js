/* Application : état de la photo ouverte, interface, bibliothèque, échanges avec l'atelier.
   Tout ce qui se règle vit dans « e » (un simple objet, enregistré et annulable d'un bloc).
   Pour ajouter un réglage : une valeur dans DEFAUT, un contrôle data-c="nom" dans index.html. */
const $=id=>document.getElementById(id),tous=s=>[...document.querySelectorAll(s)];
const downloads=window.claude?.use?window.claude.use('downloads'):Promise.resolve(null);
const attendre=ms=>new Promise(r=>setTimeout(r,ms)),nouvelId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- état ---------- */
const NIVEAUX={
 'Fidèle à la photo':{detail:10,simple:1,teintes:40,trait:.5,finesse:10,plume:true,tri:3,touches:false,riche:false,objets:false,ombres:true,epure:1},
 'Affiche dessinée':{detail:8,simple:2,teintes:24,trait:1,finesse:8,plume:true,tri:6,touches:false,riche:false,objets:false,ombres:true,epure:6},
 'Grand détail':{detail:9,simple:2,teintes:24,trait:1,finesse:8,plume:true,tri:6,touches:false,riche:true,objets:true,ombres:false,epure:0},
 'Dessinateur':{detail:8,simple:2,teintes:24,trait:1,finesse:8,plume:true,tri:6,touches:true,riche:false,objets:false,ombres:false,epure:0},
 'Très détaillé':{detail:9,simple:3,teintes:24,trait:1,finesse:7,plume:false,tri:0,touches:false,riche:false,objets:false,ombres:false,epure:0},
 'Équilibré':{detail:5,simple:4,teintes:22,trait:1,finesse:7,plume:false,tri:0,touches:false,riche:false,objets:false,ombres:false,epure:0},
 'Épuré':{detail:0,simple:5,teintes:18,trait:1,finesse:7,plume:false,tri:0,touches:false,riche:false,objets:false,ombres:false,epure:0},
 'Encre fine':{detail:4,simple:4,teintes:14,trait:.5,finesse:9,plume:false,tri:0,touches:false,riche:false,objets:false,ombres:false,epure:0},
 'Sans trait':{detail:0,simple:7,teintes:18,trait:0,finesse:7,plume:false,tri:0,touches:false,riche:false,objets:false,ombres:false,epure:0}
};
const DEFAUT={...NIVEAUX['Fidèle à la photo'],ambiance:'Glaz',force:100,grain:10,encre:null,adj:{all:{},sub:{},back:{}},ciel:'auto',nuages:7,oiseaux:true,soleil:true,graine:1,mer:'auto',
  bg:'photo',bg1:'#8cc4cd',bg2:'#f2e9c3',format:'3000x4000',formatChoisi:false,zoom:100,panx:0,pany:0,prolonger:true,frame:'0',fw:4,fc:'#2f6f73',derriere:false,items:[],recolors:[]};
// ce qu'une nouvelle photo reprend de la précédente
const HABITUDES=['plume','tri','touches','riche','objets','ombres','epure','detail','simple','teintes','trait','finesse','ambiance','force','grain','encre','adj','ciel','nuages','oiseaux','soleil','prolonger','frame','fw','fc','derriere'];
const garderCles=(o,cles)=>structuredClone(Object.fromEntries(cles.filter(k=>k in o).map(k=>[k,o[k]])));
const habitudes=()=>{try{const h=JSON.parse(localStorage.getItem('studio-habitudes'))||{};return'riche'in h?h:{...h,...NIVEAUX['Fidèle à la photo']}}catch{return{}}};
const ancien=x=>({plume:false,tri:0,touches:false,riche:false,objets:false,ombres:false,epure:0,...x}); // un travail d'avant le trait de plume garde son aspect
const completer=x=>{const o={...structuredClone(DEFAUT),...x};if(!AMBIANCES[o.ambiance])o.ambiance='Glaz';if(typeof o.mer==='boolean')o.mer=o.mer?'dessin':'photo';return o};

let e=completer(habitudes()),fiche=null,photo=null,centre=[.5,.5],W=1050,H=1400;
let masques={};              // nom -> canvas, jamais modifié en place : l'historique garde les anciens
let fichiers={},vue=null,sel=null,outil='',onglet='Dessin',cible='all',pretADessiner=false;
const boites={},view=$('view'),vx=view.getContext('2d'),MASQUES=['rempli','texte','fix','detail','mat','paint']; // rempli : ce que la gomme a reconstitué, posé sur la photo

/* ---------- messages ---------- */
let minuteAvis=0;
function avis(t,action,fait){clearTimeout(minuteAvis);const b=$('avis').lastElementChild;$('avis').firstElementChild.textContent=t;$('avis').hidden=false;b.hidden=!action;b.textContent=action||'';b.onclick=()=>{$('avis').hidden=true;fait()};minuteAvis=setTimeout(()=>$('avis').hidden=true,action?9000:4500)}
const occupe=t=>{$('etat').hidden=!t;if(t)$('etat').lastElementChild.textContent=t};

/* ---------- cadrage ---------- */
function mesurer(format=e.format){const[a,b]=format.replace('r','').split('x').map(Number),k=1400/Math.max(a,b);W=Math.round(a*k);H=Math.round(b*k)}
function cadreHaut(){ // affiche verticale : cherche une fenêtre dont le haut est entièrement du ciel, à prolonger ; sinon rien
  if(!e.prolonger||!photo.ciel||photo.width/photo.height<=W/H)return null;
  const k=Math.max(W/photo.width,.66*H/photo.height)*e.zoom/100,w=photo.width*k,h=photo.height*k;if(h>=H||w<W-1)return null;
  const c=photo.ciel,n=c.length,l=Math.max(1,Math.min(n,Math.ceil(W/w*n)+1)),veut=Math.max(0,Math.min(1,(centre[0]*w-W/2)/(w-W||1)-e.panx/100))*(n-l);let mieux=null,bd=1e9;
  for(let i=0;i<=n-l;i++){let s=0;for(let j=0;j<l;j++)s+=c[i+j];if(s<l)continue;const d=Math.abs(i-veut);if(d<bd){bd=d;mieux=i}}
  return mieux===null?null:{k,x:-mieux/n*w}}
function place(){const ch=cadreHaut(),k=ch?ch.k:Math.max(W/photo.width,H/photo.height)*e.zoom/100,w=photo.width*k,h=photo.height*k;
  const caler=(D,d,c,v)=>{const lo=Math.min(0,D-d),hi=Math.max(0,D-d),base=Math.max(lo,Math.min(hi,D/2-c*d)),p=base+v/100*Math.abs(D-d);return Math.max(lo,Math.min(hi,p))};
  const y=ch?Math.max(0,Math.min(H-h,(H-h)*(1+e.pany/100))):caler(H,h,centre[1],e.pany);
  return{x:ch?ch.x:caler(W,w,centre[0],e.panx),y,w,h,haut:ch?y:0}}
function formatAuto(){ // le support suit la photo tant qu'on n'en a pas choisi un ; il ne dépend jamais de l'ambiance
  if(e.formatChoisi)return;const q=photo.width/photo.height;e.format='3000x4000';mesurer();if(!cadreHaut())e.format=q<.89?'3000x4000':q>1.12?'4000x3000':'2362x2362';mesurer()}
function dessinerPhoto(x,s=1){const P=place(),h=P.haut*s;x.fillStyle='#e9e2d0';x.fillRect(0,0,W*s,H*s);
  if(h>0){ // ciel prolongé : les teintes du haut de la photo, fondues
    const u=photo.width/P.w,t=mk(1,1);t.getContext('2d').drawImage(photo,-P.x*u,0,W*u,3,0,0,1,1);x.imageSmoothingQuality='high';x.drawImage(t,-W*s*.25,0,W*s*1.5,h+2);
    const n=photo.fondCiel.length,g0=Math.max(0,Math.floor(-P.x/P.w*n)),miroir=Math.min(...photo.fondCiel.slice(g0,Math.ceil((W-P.x)/P.w*n)))*P.h*s*.9,net=miroir>H*s*.05,b=Math.round(Math.min(h,H*s*.14,net?miroir:1e9));
    if(b>2){ // reflet du ciel libre au-dessus du raccord, qui s'efface en montant
      const f=mk(Math.round(W*s),b),y=f.getContext('2d'),g=y.createLinearGradient(0,0,0,b);if(net){y.translate(0,b);y.scale(1,-1);y.drawImage(photo,P.x*s,0,P.w*s,P.h*s);y.setTransform(1,0,0,1,0,0)}
      else{const l=mk(48,1);l.getContext('2d').drawImage(photo,-P.x*u,0,W*u,3,0,0,48,1);y.imageSmoothingQuality='high';y.drawImage(l,0,0,W*s,b)} // un toit touche presque le haut : pas de reflet, une teinte étirée
      g.addColorStop(0,'transparent');g.addColorStop(1,'#000');y.globalCompositeOperation='destination-in';y.fillStyle=g;y.fillRect(0,0,f.width,b);x.drawImage(f,0,h-b)}}
  for(const c of[photo,masques.rempli])if(c)x.drawImage(c,P.x*s,P.y*s,P.w*s,P.h*s)}

/* ---------- postes de calcul ---------- */
let sansWorker=false,secours=null;
function poste(recevoir){ // un Web Worker, ou la page elle-même si le navigateur les refuse
  let w=null,pret=false,mort=false,file=[];
  const basculer=()=>{if(mort||pret)return;sansWorker=true;w?.terminate();
    secours=secours||new Promise((ok,ko)=>{const s=document.createElement('script');s.src='atelier.js';s.onload=ok;s.onerror=ko;document.head.append(s)});
    secours.then(()=>{pret=true;w={postMessage:m=>setTimeout(()=>{if(mort)return;try{Atelier.traiter(m,r=>mort||recevoir(r))}catch(x){recevoir({id:m.id,erreur:x.message})}},30),terminate(){}};file.forEach(m=>w.postMessage(m));file=[]},()=>recevoir({erreur:'atelier.js introuvable'}))};
  if(sansWorker)basculer();else try{w=new Worker('atelier.js');w.onmessage=m=>{if(m.data.pret){pret=true;file.forEach(([a,t])=>w.postMessage(a,t));file=[]}else recevoir(m.data)};
      w.onerror=x=>{if(pret)recevoir({erreur:x.message||'calcul interrompu'});else{file=file.map(f=>f[0]);basculer()}};
      setTimeout(()=>{if(!pret&&!mort){file=file.map(f=>f[0]||f);basculer()}},8000)}catch{basculer()}
  return{envoyer(m,t){if(pret)w.postMessage(m,t);else file.push(sansWorker?m:[m,t])},tuer(){mort=true;w?.terminate()}}}

const DESSIN=['plume','tri','touches','riche','objets','ombres','epure','detail','simple','teintes','trait','finesse'];
function couleurs(nom,P=place()){const a=AMBIANCES[nom];return{theme:T[a.theme],force:e.force,adj:e.adj,ciel:e.ciel==='auto'?a.ciel:e.ciel,nuages:e.nuages,oiseaux:e.oiseaux,soleil:e.soleil,graine:e.graine,mer:e.mer==='auto'?null:e.mer==='dessin',encre:e.encre||a.encre||ENCRE,detoure:e.bg!=='photo',
  recolors:e.recolors.map(r=>({x:(P.x+r.u*P.w)/W,y:(P.y+r.v*P.h)/H,color:r.color,all:r.all}))}}
const cadrageCle=P=>[fiche.id,W,H,P.x,P.y,P.w,P.haut].join();
const cleDessin=(P=place())=>[cadrageCle(P),...DESSIN.map(k=>e[k]),e.riche&&e.objets&&!!photo.objets,...['rempli','texte','fix','detail','paint'].map(k=>masques[k]?.v||0)].join();
function lire(c,P,s,doux=false){const t=mk(W*s,H*s),x=cx2(t);x.imageSmoothingEnabled=doux;x.imageSmoothingQuality='high';x.drawImage(c,P.x*s,P.y*s,P.w*s,P.h*s);return x.getImageData(0,0,W*s,H*s).data}
function commande(s,dejaLa,brouillon){ // tout ce qu'il faut à l'atelier ; n'envoie que les couches qui ont changé
  const P=place(),k=[cadrageCle(P),s,masques.rempli?.v].join(),couches={},t=[];
  const mettre=(nom,version,faire)=>{if(dejaLa[nom]===version)return;dejaLa[nom]=version;couches[nom]=faire();if(couches[nom])t.push(couches[nom].buffer)};
  mettre('rgb',k,()=>{const c=mk(W*s,H*s),x=cx2(c);dessinerPhoto(x,s);return x.getImageData(0,0,W*s,H*s).data});
  mettre('sujet',k,()=>{if(!photo.sujet)return null;const a=lire(photo.sujet,P,s);if(masques.rempli){const b=lire(masques.rempli,P,s);for(let i=0;i<a.length;i+=4)if(b[i+3]>128)a[i]=0}return a});
  mettre('lieux',k,()=>photo.lieux?lire(photo.lieux,P,s,true):null);
  mettre('objets',e.riche&&e.objets&&photo.objets?k+'o':'',()=>e.riche&&e.objets&&photo.objets?lire(photo.objets,P,s):null);
  for(const n of MASQUES)if(n!=='rempli')mettre(n,masques[n]?k+masques[n].v:'',()=>masques[n]?lire(masques[n],P,s):null);
  return[{type:'dessin',W:W*s,H:H*s,couches,haut:P.haut*s,ciel:true,dessin:{...garderCles(e,DESSIN),loupe:P.w*s/photo.width},brouillon,couleur:couleurs(e.ambiance,P),cle:cleDessin(P)+'x'+s},t]}

let atelier=null,envoyees={},vol=null,aFaire=false,suite=[],numero=0,fait='',minute=0;
function demander(ms=0){ // redessine ce qui a changé ; un dessin dépassé est abandonné tout de suite
  if(!pretADessiner)return;clearTimeout(minute);minute=setTimeout(()=>{aFaire=true;suite=[];if(recherche&&!veutObjets())arreterRecherche();if(tirage&&tirage.dessin!==cleDessin())jeterTirage();
    if(vol?.type==='dessin'&&vol.cle!==cleDessin()&&vol.cle!==fait&&!sansWorker){atelier.tuer();atelier=null;vol=null}
    avancer()},ms)}
function avancer(){
  if(vol)return;if(!atelier){atelier=poste(recevoir);envoyees={};fait=''}
  if(aFaire){aFaire=false;const cle=cleDessin(),neuf=cle!==fait,[m,t]=commande(1,envoyees,neuf);vol={type:'dessin',cle,ambiance:e.ambiance,id:m.id=++numero};if(neuf)occupe('Dessin en cours…');atelier.envoyer(m,t);return}
  const s=suite.shift();if(!s)return;
  vol={...s,id:++numero};atelier.envoyer({type:s.type,id:vol.id,reduire:s.reduire,couleur:s.ambiance&&couleurs(s.ambiance)})}
function recevoir(r){
  if(r.erreur){occupe('');vol=null;atelier?.tuer();atelier=null;avis('Le dessin a échoué : '+r.erreur);return}
  if(!vol||r.id!==vol.id)return;
  if(vol.type==='dessin'){vue={image:r.image,sol:r.sol,ambiance:vol.ambiance};peindre();
    if(r.etape==='final'){fait=vol.cle;vol=null;occupe('');if(!aFaire){vignettes();enregistrer();chercherObjets();preparer()}avancer()}
    else occupe('Finitions…');return}
  const v=vol;vol=null;v.fait(r);avancer()}

/* ---------- ambiances ---------- */
const vues={},cartes={}; // image réduite de chaque ambiance, avec les réglages du moment
let clePetites='';
for(const n in AMBIANCES){const b=document.createElement('button'),c=mk(60,80);b.append(c,n);b.dataset.a=n;b.onclick=()=>choisirAmbiance(n);$('ambiances').append(b)}
function choisirAmbiance(n){if(n===e.ambiance)return;noter('ambiance');e.ambiance=n;montrer();demander()}
const cleCouleur=()=>fait+JSON.stringify([e.force,e.adj,e.ciel,e.nuages,e.oiseaux,e.soleil,e.graine,e.mer,e.encre,e.bg!=='photo',e.recolors,masques.mat?.v]);
function petite(c,v,l){const h=Math.round(l*H/W);if(c.width!==l||c.height!==h){c.width=l;c.height=h}composer(c.getContext('2d'),l,h,v,e,fichiers)}
function poserPetites(){for(const b of $('ambiances').children)if(vues[b.dataset.a])petite(b.firstChild,vues[b.dataset.a],W>H?160:126)}
function vignettes(){
  const k=cleCouleur(),ouvert=!$('comparer').hidden;
  if(k!==clePetites){clePetites=k;for(const n in vues)delete vues[n];for(const n in cartes)delete cartes[n]}
  suite=[];
  const mettre=(range,reduire,noms,apres)=>{for(const n of noms)if(!range[n])suite.push({type:'couleur',reduire,ambiance:n,fait:r=>{if(k!==cleCouleur())return;range[n]={image:r.image,sol:r.sol,ambiance:n};apres(n)}})};
  if(ouvert)mettre(cartes,2,Object.keys(AMBIANCES),poserCarte);
  mettre(vues,4,Object.keys(AMBIANCES),n=>petite($('ambiances').querySelector(`[data-a="${n}"]`).firstChild,vues[n],W>H?160:126));
  avancer()}

/* ---------- comparer ---------- */
function poserCarte(n){const c=$('cartes').querySelector(`[data-a="${n}"] canvas`),v=cartes[n]||vues[n];if(c&&v)petite(c,v,Math.round(W/2))}
function comparer(){
  $('cartes').replaceChildren();
  for(const v of fiche.versions||[]){const b=document.createElement('button'),i=new Image();i.src=v.image;i.alt='';b.append(i,'Version : '+v.nom);b.onclick=()=>{fermer();reprendre(v)};$('cartes').append(b)}
  for(const n in AMBIANCES){const b=document.createElement('button'),c=mk(Math.round(W/2),Math.round(H/2));b.dataset.a=n;b.setAttribute('aria-pressed',n===e.ambiance);b.append(c,n);b.onclick=()=>{choisirAmbiance(n);fermer()};$('cartes').append(b);poserCarte(n)}
  $('comparer').hidden=false;$('comparer').querySelector('[data-fermer]').focus();if(!vol&&!aFaire)vignettes();else if(vol?.type!=='dessin'){suite=[];vignettes()}}
$('ouvrircomparer').onclick=()=>vue?comparer():avis('Ajoutez d\'abord une photo.');
$('taillecarte').oninput=()=>$('cartes').style.setProperty('--large',$('taillecarte').value+'px');
let retour=null;function fermer(){for(const p of tous('.plein'))p.hidden=true;retour?.focus();retour=null}
for(const b of tous('[data-fermer]'))b.onclick=fermer;
for(const id of['ouvrircomparer','agrandir'])$(id).addEventListener('click',()=>{retour=$(id)},true);

/* ---------- affichage ---------- */
let image=0;
function peindre(){if(!image)image=requestAnimationFrame(()=>{image=0;if(!photo)return;if(view.width!==W||view.height!==H){view.width=W;view.height=H}
  if(!vue||origine||cadrage){vx.clearRect(0,0,W,H);dessinerPhoto(vx);return}
  composer(vx,W,H,vue,e,fichiers,{sel:onglet==='Texte'||onglet==='Décor'?sel:null,boites});
  if(choix){const P=place();vx.save();vx.globalAlpha=.5;vx.drawImage(choix,P.x,P.y,P.w,P.h);vx.restore()}})}
let origine=false,cadrage=null;
{const b=$('origine'),voir=v=>{origine=v;peindre()};b.onpointerdown=x=>{b.setPointerCapture(x.pointerId);voir(true)};b.onpointerup=b.onpointercancel=()=>voir(false);b.onkeydown=x=>{if(x.key===' '||x.key==='Enter')voir(true)};b.onkeyup=b.onblur=()=>voir(false);b.oncontextmenu=x=>x.preventDefault()}
$('agrandir').onclick=()=>{if(!vue)return;const g=$('grand');g.width=W;g.height=H;composer(g.getContext('2d'),W,H,vue,e,fichiers);$('loupe').hidden=false;const l=$('defile');l.scrollLeft=(l.scrollWidth-l.clientWidth)/2;$('loupe').querySelector('button').focus()};

/* ---------- historique ---------- */
let passe=[],futur=[],derniereNote='',quand=0;
const instant=()=>({e:structuredClone(e),masques});
function noter(quoi){const t=Date.now();if(quoi===derniereNote&&t-quand<900){quand=t;return}derniereNote=quoi;quand=t;passe.push(instant());if(passe.length>25)passe.shift();futur=[];boutonsHistorique()}
function boutonsHistorique(){$('annuler').disabled=!passe.length;$('refaire').disabled=!futur.length}
function voyager(de,vers){if(!de.length||gommage)return;choix=propos=null;barreChoix();vers.push(instant());({e,masques}=de.pop());derniereNote='';mesurer();for(const n of MASQUES)sales.add(n);boutonsHistorique();montrer();peindre();demander()}
$('annuler').onclick=()=>voyager(passe,futur);$('refaire').onclick=()=>voyager(futur,passe);

/* ---------- contrôles ---------- */
for(const s of tous('section')){const b=document.createElement('button');b.textContent=s.dataset.onglet;b.onclick=()=>aller(s.dataset.onglet);$('onglets').append(b)}
function aller(n){onglet=n;if(n!=='Retouche')prendre('');for(const s of tous('section'))s.hidden=s.dataset.onglet!==n;for(const b of $('onglets').children)b.setAttribute('aria-pressed',b.textContent===n);view.style.touchAction=n==='Format'||n==='Texte'||n==='Décor'?'none':'';view.style.cursor=n==='Format'?'grab':'';peindre()}
for(const r of tous('label>input[type=range]'))if(!r.closest('.barre'))r.before(document.createElement('output'));
const chiffre=r=>{const o=r.previousElementSibling;if(o?.tagName==='OUTPUT')o.textContent=r.value};
for(const n in Ciel.CIELS)$('ciel').add(new Option(Ciel.CIELS[n].nom,n));
for(const n in NIVEAUX){const b=document.createElement('button');b.textContent=n;b.onclick=()=>{noter('niveau');Object.assign(e,NIVEAUX[n]);montrer();demander()};$('niveaux').append(b)}
const element=()=>e.items.find(i=>i.id===sel);
function montrer(){ // l'interface reflète toujours l'état, jamais l'inverse
  for(const c of tous('[data-c]')){const k=c.dataset.c,v=e[k];if(c.tagName==='BUTTON'){c.setAttribute('aria-pressed',!!v);if(k==='objets')c.disabled=!e.riche}else{if(k==='epure')c.disabled=!e.plume;c.value=k==='encre'?v||AMBIANCES[e.ambiance].encre||ENCRE:v;chiffre(c)}}
  for(const c of tous('[data-adj]')){c.value=e.adj[cible][c.dataset.adj]||0;chiffre(c)}
  for(const b of $('cible').children)b.setAttribute('aria-pressed',b.dataset.v===cible);
  for(const b of $('niveaux').children)b.setAttribute('aria-pressed',DESSIN.every(k=>NIVEAUX[b.textContent][k]===e[k]));
  for(const b of tous('[data-a]'))b.setAttribute('aria-pressed',b.dataset.a===e.ambiance);
  for(const[id,role]of[['titre','titre'],['soustitre','soustitre']]){const t=e.items.find(i=>i.role===role)?.text||'';if(document.activeElement!==$(id))$(id).value=t}
  const it=element();for(const d of tous('[data-sel]'))d.hidden=!it||(d.dataset.sel==='text')!==(it.type==='text');
  if(it)for(const c of tous('[data-i]')){const v=it[c.dataset.i];if(c.closest('[data-sel]').hidden||document.activeElement===c&&c.type==='text')continue;if(c.tagName==='BUTTON'){c.setAttribute('aria-pressed',!!v);continue}c.value=c.dataset.i==='color'?v||(it.type==='st'&&decorDe(it)?accorder(decorDe(it).c,e.ambiance):AMBIANCES[e.ambiance].titre||CREME):v??'';chiffre(c)}
  $('planche').hidden=!e.format.startsWith('1181x1181')}
const SEULEMENT_COMPOSER=new Set(['grain','frame','fw','fc','derriere','bg1','bg2']);
function changer(k,v,ms=150){noter(k);e[k]=v;if(k==='format'){e.formatChoisi=true;mesurer();reajuster()}if(k==='prolonger'){formatAuto();reajuster()}
  montrer();if(k==='format'||k==='prolonger')vue=null;peindre();if(SEULEMENT_COMPOSER.has(k)){poserPetites();enregistrer()}else demander(ms)}
for(const c of tous('[data-c]')){const k=c.dataset.c;
  if(c.tagName==='BUTTON')c.onclick=()=>changer(k,!e[k],0);
  else{c.oninput=()=>{if(k==='zoom')cadrage={};changer(k,c.type==='range'?+c.value:c.value);chiffre(c)};c.onchange=()=>{if(k==='zoom'){cadrage=null;vue=null;peindre()}};
    if(c.type==='range')c.ondblclick=()=>changer(k,DEFAUT[k],0)}}
for(const b of tous('[data-auto]'))b.onclick=()=>changer(b.dataset.auto,null,0);
for(const c of tous('[data-adj]')){const regler=v=>{noter('adj'+cible+c.dataset.adj);e.adj[cible][c.dataset.adj]=v;montrer();demander(120)};c.oninput=()=>regler(+c.value);c.ondblclick=()=>regler(0)}
for(const b of $('cible').children)b.onclick=()=>{cible=b.dataset.v;montrer()};
$('zeroadj').onclick=()=>{noter('adj');e.adj={all:{},sub:{},back:{}};montrer();demander()};
$('autresnuages').onclick=()=>{noter('graine');e.graine++;demander()};
$('recentrer').onclick=()=>{noter('cadre');Object.assign(e,{zoom:100,panx:0,pany:0});montrer();demander()};

/* ---------- textes et décor ---------- */
const POLICES=['Fira Sans Condensed','Saira Extra Condensed','Montserrat','Bebas Neue','Abril Fatface','Playfair Display','Lobster','Pacifico','Caveat','Amatic SC','Permanent Marker','Righteous','Bungee','Monoton'];
for(const p of POLICES)$('police').add(new Option(p,p));
const police=async it=>{try{await document.fonts.load(`40px "${it.font}"`,it.text)}catch{}};
function ajuster(it){ // la plus grande taille qui tient dans l'affiche, selon son orientation
  vx.save();vx.font=`100px "${it.font}",sans-serif`;const l=vx.measureText(it.text).width+([...it.text].length-1)*it.space/2;vx.restore();it.size=it.auto=Math.min(it.corps,(W>H?46:62)/(l/100||1))}
const reajuster=()=>{for(const it of e.items)if(it.corps&&it.size===it.auto)ajuster(it)}; // sauf si la taille a été réglée à la main
const texteChange=()=>{peindre();poserPetites();enregistrer()};
async function titrer(role,texte){
  noter(role);let it=e.items.find(i=>i.role===role);
  if(!texte.trim())e.items=e.items.filter(i=>i!==it);
  else{if(!it){it={id:nouvelId(),type:'text',role,curve:0,rot:0,stroke:0,x:.5,edge:'#26333a',color:null,...role==='titre'?{y:.17,font:'Fira Sans Condensed',space:3,fx:'ombre',corps:15}:photo?.ciel?{y:.245,font:'Montserrat',space:12,fx:'aucun',corps:3.6}:{y:W>H?.28:.245,font:'Fira Sans Condensed',space:10,fx:'ombre',corps:4.4}};it.size=it.auto=0;e.items.push(it)}
    it.text=role==='titre'?texte.toUpperCase():texte;const auto=it.size===it.auto;if(auto)ajuster(it);sel=it.id;texteChange();await police(it);if(auto&&it.size===it.auto)ajuster(it)}
  montrer();texteChange()}
$('titre').oninput=()=>titrer('titre',$('titre').value);$('soustitre').oninput=()=>titrer('soustitre',$('soustitre').value);
function ajouterItem(o){noter('item');const it={id:nouvelId(),x:.5,y:.5,rot:0,...o};e.items.push(it);sel=it.id;montrer();texteChange();return it}
$('autretexte').onclick=()=>{const it=ajouterItem({type:'text',text:'VOTRE TEXTE',font:'Fira Sans Condensed',size:9,space:0,curve:0,color:null,edge:'#26333a',stroke:0,fx:'ombre',y:.5});police(it).then(texteChange)};
for(const n in Decors.D){const d=Decors.D[n],b=document.createElement('button'),c=mk(132,132),x=c.getContext('2d');x.translate(66,66);x.scale(1.16,1.16);d.d(x,d.c,q=>q,ENCRE);b.append(c,n);
  b.onclick=()=>ajouterItem({type:'st',name:n,x:d.fond?.7:.5+(e.items.length%3-1)*.18,y:d.fond?.33:.5+(e.items.length%4)*.08,size:d.taille,color:null,flip:false,fond:!!d.fond});$('decors').append(b)}
for(const c of tous('button[data-i]'))c.onclick=()=>{const it=element();if(!it)return;noter('item'+c.dataset.i);it[c.dataset.i]=!it[c.dataset.i];montrer();texteChange()};
for(const c of tous('input[data-i],select[data-i]'))c.oninput=async()=>{const it=element();if(!it)return;const k=c.dataset.i;noter('item'+k);it[k]=c.type==='range'?+c.value:c.value;chiffre(c);if(k==='text'&&it.role)$(it.role).value=c.value;texteChange();if(it.type==='text'&&(k==='font'||k==='text')){await police(it);texteChange()}};
for(const b of tous('[data-suppr]'))b.onclick=()=>{noter('suppr');e.items=e.items.filter(i=>i.id!==sel);sel=null;montrer();texteChange()};
$('retourner').onclick=()=>{const it=element();if(it){noter('flip');it.flip=!it.flip;texteChange()}};
const image1=async src=>{const i=new Image();i.src=src;await i.decode();return i};
async function deFichier(f){const u=URL.createObjectURL(f);try{return await image1(u)}finally{setTimeout(()=>URL.revokeObjectURL(u),1000)}}
async function joindre(f,id,max){const i=await deFichier(f),k=Math.min(1,max/Math.max(i.width,i.height)),c=mk(Math.round(i.width*k),Math.round(i.height*k));c.getContext('2d').drawImage(i,0,0,c.width,c.height);const d=c.toDataURL(id==='fond'?'image/jpeg':'image/png',.9);fiche.fichiers={...fiche.fichiers,[id]:d};fichiers[id]=c}
$('logofichier').onchange=async x=>{const f=x.target.files[0];x.target.value='';if(!f)return;const id=nouvelId();try{await joindre(f,id,1400);ajouterItem({type:'img',fichier:id,size:30,flip:false})}catch{avis('Cette image est illisible.')}};
$('fondfichier').onchange=async x=>{const f=x.target.files[0];x.target.value='';if(!f)return;try{await joindre(f,'fond',2000);changer('bg','image',0)}catch{avis('Cette image est illisible.')}};
$('policefichier').onchange=async x=>{const f=x.target.files[0];x.target.value='';const it=element();if(!f||!it)return;const n=f.name.replace(/\.\w+$/,'').replace(/["\\]/g,'');
  try{const p=new FontFace(n,await f.arrayBuffer());await p.load();document.fonts.add(p);$('police').add(new Option(n,n));noter('font');it.font=n;montrer();texteChange();avis('Police ajoutée. Elle sera à rouvrir à la prochaine visite.')}catch{avis('Cette police est illisible.')}};

/* ---------- gestes sur l'image ---------- */
const AIDE={toucher:'Touchez un objet : il se colore en rouge. Touchez-en d\'autres si besoin, puis Effacer la sélection.',texte:'Passez sur les mots seulement, sans toucher le bord du panneau. Le fond est reconstitué.',lasso:'Entourez tout l\'objet, large, ombre comprise : un bout oublié le ferait réapparaître. Repassez sur ce qui reste.',erase:'Couvrez tout l\'objet, en débordant un peu, puis touchez Effacer la sélection.',paint:'Couvre complètement ce qui est dessous, écritures comprises, sans déborder de la forme.',d1:'Passez sur un panneau, un visage ou une façade à garder précis.',d0:'Passez sur une zone trop chargée pour la calmer.',fill:'Touchez une forme pour lui donner votre couleur.',fillall:'Touchez une couleur pour la changer partout.',m0:'Remet la photo d\'origine là où vous passez.'};
const PINCEAUX={paint:()=>['paint',$('macouleur').value],texte:()=>['texte','#ff5566'],d1:()=>['detail','rgb(255,120,0)'],d0:()=>['detail','rgb(0,120,255)'],sub:()=>['fix','rgb(255,0,80)'],back:()=>['fix','rgb(0,0,255)']};
for(const b of tous('[data-outil]'))b.onclick=()=>prendre(outil===b.dataset.outil?'':b.dataset.outil);
function prendre(o){outil=o;for(const b of tous('[data-outil]'))b.setAttribute('aria-pressed',b.dataset.outil===o);$('aide').textContent=o?AIDE[o]||'Passez sur la zone dans l\'image.':'Choisissez un outil, puis passez sur l\'image.';view.style.touchAction=o?'none':'';view.style.cursor=o?'crosshair':'';$('rond').hidden=true;if(!['lasso','erase','toucher'].includes(o))deselectionner();if(o==='toucher'&&photo&&!sansWorker)montrerObjet().catch(()=>{})}
let compteur=1,trace=null,prise=null;const sales=new Set();
const calque=()=>{const k=Math.min(1,1400/Math.max(photo.width,photo.height));return mk(Math.round(photo.width*k),Math.round(photo.height*k))};
function copie(n){const s=masques[n],c=calque();if(s)cx2(c).drawImage(s,0,0);c.v=++compteur+Date.now()*1000;masques={...masques,[n]:c};sales.add(n);return c}
const point=x=>{const r=view.getBoundingClientRect();return[(x.clientX-r.left)*W/r.width,(x.clientY-r.top)*H/r.height]};
function tamponner(a,b){const P=place();
  for(const c of trace.choix?[choix]:trace.libre?[trace.libre,trace.axe]:trace.noms.map(n=>masques[n])){const x=cx2(c),u=p=>[(p[0]-P.x)/P.w*c.width,(p[1]-P.y)/P.h*c.height];x.save();x.lineCap='round';x.lineWidth=$('pinceau').value/50*W*c.width/P.w*(c===trace.axe?.3:1);x.strokeStyle=trace.style;x.globalCompositeOperation=trace.gomme?'destination-out':'source-over';x.beginPath();x.moveTo(...u(a));const q=u(b);x.lineTo(q[0]+.1,q[1]);x.stroke();x.restore()}
  vx.save();vx.globalAlpha=.45;vx.lineCap='round';vx.lineWidth=$('pinceau').value/50*W;vx.strokeStyle=trace.gomme?'#fff':trace.style;vx.beginPath();vx.moveTo(...a);vx.lineTo(b[0]+.1,b[1]);vx.stroke();vx.restore()}
view.onpointerdown=x=>{if(!photo||x.button)return;const p=point(x);
  if(onglet==='Retouche'){if(!outil||!vue)return;
    if(outil==='fill'||outil==='fillall'){const P=place();noter('fill');e.recolors.push({u:(p[0]-P.x)/P.w,v:(p[1]-P.y)/P.h,color:$('macouleur').value,all:outil==='fillall'});demander();return}
    if(outil==='toucher'){toucher(p);return}
    if(outil==='lasso'||outil==='erase'){if(gommage)return;propos=null;const neuf=!choix;choix=choix||calque();trace={choix:true,neuf,noms:[],style:'#ff2d55',p,tour:outil==='lasso'?[p]:null};view.setPointerCapture(x.pointerId);if(!trace.tour)tamponner(p,p);return}
    propos=null;barreChoix();noter('');const gomme=outil==='m0',[n,style]=PINCEAUX[outil]?.()||['mat',`rgb(${outil[1]*40},${outil[1]*40},${outil[1]*40})`];
    const noms=gomme?MASQUES.filter(m=>masques[m]):[n];if(!noms.length)return;noms.forEach(copie);trace={noms,style,gomme,p,libre:outil==='paint'&&$('rester').getAttribute('aria-pressed')==='true'?calque():null};if(trace.libre)trace.axe=calque();view.setPointerCapture(x.pointerId);clearTimeout(minute);tamponner(p,p);return}
  if(onglet==='Format'){noter('');prise={cadre:true,p,x:e.panx,y:e.pany};view.setPointerCapture(x.pointerId);return}
  const it=[...e.items].reverse().find(i=>{const b=boites[i.id];return b&&Math.abs(p[0]-i.x*W)<Math.max(40,b.w*W/2)&&Math.abs(p[1]-i.y*H)<Math.max(40,b.h*H/2)});
  if(it){sel=it.id;aller(it.type==='text'?'Texte':'Décor');montrer();noter('');prise={it,dx:it.x*W-p[0],dy:it.y*H-p[1]};view.setPointerCapture(x.pointerId)}
  else if(sel){sel=null;montrer();peindre()}};
view.onpointermove=x=>{const p=point(x);
  if(onglet==='Retouche'&&outil&&outil!=='lasso'&&outil!=='toucher'&&!outil.startsWith('fill')){const r=view.getBoundingClientRect(),d=$('pinceau').value/50*r.width,s=$('rond').style;$('rond').hidden=false;s.left=x.clientX+'px';s.top=x.clientY+'px';s.width=s.height=d+'px'}
  if(trace?.tour){trace.tour.push(p);vx.save();vx.lineCap='round';vx.lineWidth=5;vx.strokeStyle='#ff2d55';vx.beginPath();vx.moveTo(...trace.p);vx.lineTo(...p);vx.stroke();vx.restore();trace.p=p}
  else if(trace){tamponner(trace.p,p);trace.p=p}
  else if(prise?.cadre){cadrage={};const P=place(),lim=v=>Math.max(-100,Math.min(100,v));if(Math.abs(P.w-W)>2)e.panx=lim(prise.x+(p[0]-prise.p[0])/Math.abs(P.w-W)*100);if(Math.abs(P.h-H)>2)e.pany=lim(prise.y+(p[1]-prise.p[1])/Math.abs(P.h-H)*100);peindre()}
  else if(prise){prise.it.x=Math.max(0,Math.min(1,(p[0]+prise.dx)/W));prise.it.y=Math.max(0,Math.min(1,(p[1]+prise.dy)/H));peindre()}};
view.onpointerleave=()=>{$('rond').hidden=true};
view.onpointerup=view.onpointercancel=()=>{if(trace?.choix){finirChoix();return}if(trace){if(trace.libre)poserPeinture(trace.libre,trace.axe);trace=null;demander(200)}if(prise){const c=prise.cadre&&cadrage;prise=null;cadrage=null;if(c){vue=null;peindre();demander()}else texteChange()}};
/* ---------- peinture qui s'arrête au bord de la forme ---------- */
$('rester').onclick=()=>$('rester').setAttribute('aria-pressed',$('rester').getAttribute('aria-pressed')!=='true');
function dominante(d,dans){ // teinte la plus présente parmi les points choisis, et combien ils sont
  const n=new Uint32Array(4096),som=new Float64Array(12288);let total=0;
  for(let p=0;p<dans.length;p++)if(dans[p]){const o=p*4,k=(d[o]>>4)*256+(d[o+1]>>4)*16+(d[o+2]>>4);n[k]++;total++;for(let i=0;i<3;i++)som[k*3+i]+=d[o+i]}
  const pres=(k,f)=>{for(let r=-1;r<2;r++)for(let g=-1;g<2;g++)for(let b=-1;b<2;b++){const R=(k>>8)+r,G=(k>>4&15)+g,B=(k&15)+b;if(R>=0&&G>=0&&B>=0&&R<16&&G<16&&B<16)f(R*256+G*16+B)}};
  let mieux=0,ou=0;for(let k=0;k<4096;k++)if(n[k]){let s=0;pres(k,q=>s+=n[q]);if(s>mieux){mieux=s;ou=k}}
  const m=[0,0,0];if(mieux)pres(ou,q=>{for(let i=0;i<3;i++)m[i]+=som[q*3+i]/mieux});return{m,total}}
function poserPeinture(c,axe){ // l'axe du geste dit quelle forme est visée ; le reste du coup de pinceau est écarté, écritures comprises dans la forme
  const w=c.width,h=c.height,N=w*h,x=cx2(c),im=x.getImageData(0,0,w,h),ax=cx2(axe).getImageData(0,0,w,h).data,t=mk(w,h),y=cx2(t);y.drawImage(photo,0,0,w,h);if(masques.rempli)y.drawImage(masques.rempli,0,0);
  const d=y.getImageData(0,0,w,h).data,coup=new Uint8Array(N),coeur=new Uint8Array(N);for(let p=0;p<N;p++){coup[p]=im.data[p*4+3]>128?1:0;coeur[p]=ax[p*4+3]>128?1:0}
  const ecart=(p,m)=>{const o=p*4,l=(d[o]+d[o+1]+d[o+2])/3,lm=(m[0]+m[1]+m[2])/3;let s=((l-lm)*.6)**2;for(let i=0;i<3;i++)s+=(d[o+i]-l-m[i]+lm)**2;return Math.sqrt(s)};
  const vise=dominante(d,coeur),dehors=dominante(d,coup.map((v,p)=>v&&!coeur[p]&&ecart(p,vise.m)>22?1:0)),a=new Float32Array(N);let garde=0;
  for(let p=0;p<N;p++)if(coup[p]){const e1=ecart(p,vise.m);if(e1<70&&(!dehors.total||e1<ecart(p,dehors.m))){a[p]=1;garde++}}
  if(garde>vise.total*.3){ // referme les lettres (dilater puis éroder), ne garde que la forme touchée par l'axe, bouche ses trous, lisse le bord
    const r=Math.max(2,Math.round(Math.max(w,h)/200)),g=Moteur.flou(a,w,h,r,1).map(v=>v>.12?1:0),q=Moteur.flou(g,w,h,r,1),z=new Uint8Array(N),pile=[];
    for(let p=0;p<N;p++)z[p]=(q[p]>.85||a[p])&&coup[p]?1:0;
    const suivre=(depart,val,vers)=>{for(let p=0;p<N;p++)if(depart(p)&&z[p]===val){z[p]=vers;pile.push(p)}while(pile.length){const p=pile.pop(),X=p%w;for(const v of[X?p-1:-1,X<w-1?p+1:-1,p-w,p+w])if(v>=0&&v<N&&z[v]===val){z[v]=vers;pile.push(v)}}};
    suivre(p=>coeur[p]&&a[p],1,2);for(let p=0;p<N;p++)if(z[p]===1)z[p]=0;suivre(p=>!coup[p],0,3);
    const l=Moteur.flou(Float32Array.from(z,v=>v===3?0:1),w,h,2,2);for(let p=0;p<N;p++)if(l[p]<.5)im.data[p*4+3]=0;x.putImageData(im,0,0)}
  cx2(masques.paint).drawImage(c,0,0)}

/* ---------- gomme intelligente ---------- */
let choix=null,gommage=false,gommeur=null,propos=null; // choix : la zone rouge, en attente de confirmation ; propos : les décors possibles
function barreChoix(){$('choisi').hidden=!choix&&!propos;$('effacer').textContent=gommage?'Effacement…':choix?'Effacer la sélection':'Autre proposition';$('deselection').textContent=choix?'Recommencer':'Garder'}
function deselectionner(){choix=null;propos=null;barreChoix();peindre()}
function proposer(){const{liste,i,trou,avant}=propos;masques={...masques,rempli:avant};const s=copie('rempli'),y=cx2(s),d=y.getImageData(0,0,s.width,s.height),r=liste[i];
  for(let p=0;p<trou.length;p++)if(trou[p]){for(let k=0;k<3;k++)d.data[p*4+k]=r[p*4+k];d.data[p*4+3]=255}y.putImageData(d,0,0);barreChoix();demander()}
// toucher un objet le sélectionne entier : le même réseau que les contours, prêt en quelques secondes
let doigt=null;
function montrerObjet(x,y){ // sans point, prépare la photo ; renvoie la carte de l'objet touché
  const neuf=doigt?.photo!==photo;if(neuf)doigt={photo,cle:nouvelId(),w:doigt?.w,n:0,envoye:false};const d=doigt,m={cle:d.cle,id:++d.n,x,y};
  if(!d.envoye){d.envoye=true;const k=1024/Math.max(photo.width,photo.height),w=Math.round(photo.width*k/4)*4,h=Math.round(photo.height*k/4)*4,c=mk(w,h),z=cx2(c);z.imageSmoothingQuality='high';z.drawImage(photo,0,0,w,h);if(masques.rempli)z.drawImage(masques.rempli,0,0,w,h);Object.assign(m,{rgba:z.getImageData(0,0,w,h).data,W:w,H:h})}
  const ici=async()=>{if(typeof Reperage==='undefined')await chargerScript('reperage.js');return Reperage.pointer(m,chargerScript)};
  if(sansWorker)return ici();
  return new Promise((ok,ko)=>{try{d.w=d.w||new Worker('reperage.js')}catch{sansWorker=true;ici().then(ok,ko);return}
    const lire=r=>{if(r.data.id!==m.id)return;d.w.removeEventListener('message',lire);if(r.data.erreur){d.w.terminate();if(doigt===d)doigt=null;ko(new Error(r.data.erreur))}else ok(r.data)};d.w.addEventListener('message',lire);d.w.onerror=()=>ko(new Error('calcul interrompu'));d.w.postMessage(m)})}
let cherche=false;
async function toucher(p){
  if(gommage||cherche)return;const P=place(),x=(p[0]-P.x)/P.w,y=(p[1]-P.y)/P.h,q=photo;if(x<0||y<0||x>1||y>1)return;cherche=true;occupe('Je cherche les bords de l\'objet…');
  try{const r=await montrerObjet(x,y);if(q!==photo||outil!=='toucher')return;if(!r.f){avis('Rien de net à cet endroit. Entourez plutôt l\'objet au lasso.');return}
    propos=null;choix=choix||calque();const c=choix,t=mk(c.width,c.height),z=cx2(t),d=z.createImageData(c.width,c.height),{f,w,h}=r;
    for(let Y=0;Y<c.height;Y++){const v=Math.max(0,Math.min(h-1.001,(Y+.5)*h/c.height-.5)),j=v|0,b=v-j;for(let X=0;X<c.width;X++){const u=Math.max(0,Math.min(w-1.001,(X+.5)*w/c.width-.5)),i=u|0,a=u-i,o=j*w+i;
      if((f[o]*(1-a)+f[o+1]*a)*(1-b)+(f[o+w]*(1-a)+f[o+w+1]*a)*b>-.5)d.data.set([255,45,85,255],(Y*c.width+X)*4)}}
    z.putImageData(d,0,0);const y2=cx2(c),R=Math.max(3,Math.round(c.width/170));for(let i=0;i<16;i++)y2.drawImage(t,Math.cos(i*Math.PI/8)*R,Math.sin(i*Math.PI/8)*R);y2.drawImage(t,0,0); // un peu de marge : le bord ne doit pas laisser de fantôme
    barreChoix();peindre()}
  catch(x){console.warn(x);avis('La recherche de l\'objet a échoué. Entourez-le plutôt au lasso.')}
  finally{cherche=false;if(!vol)occupe('')}}
function finirChoix(){const t=trace.tour,trace0=!trace.neuf;trace=null;
  if(t){if(t.length<4){if(!trace0)choix=null;barreChoix();peindre();return}const P=place(),x=cx2(choix);x.fillStyle='#ff2d55';x.beginPath();for(const p of t)x.lineTo((p[0]-P.x)/P.w*choix.width,(p[1]-P.y)/P.h*choix.height);x.fill()}
  barreChoix();peindre()}
const chargerScript=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>ko(new Error(src+' introuvable'));document.head.append(s)});
function gommer(m){ // dans un worker si possible, sinon dans la page
  const ici=async()=>{if(typeof Gomme==='undefined')await chargerScript('gomme.js');return Gomme.effacer(m,chargerScript)};
  if(sansWorker)return ici();
  return new Promise((ok,ko)=>{const secourir=()=>{gommeur?.terminate();gommeur=null;ici().then(ok,ko)};
    try{gommeur=gommeur||new Worker('gomme.js');gommeur.onmessage=r=>{if(r.data.pret)return;if(r.data.erreur){console.warn(r.data.erreur);secourir()}else ok(r.data)};gommeur.onerror=secourir;gommeur.postMessage(m)}catch{secourir()}})}
async function effacerChoix(){
  if(!choix||gommage)return;const f=fiche,c=choix,w=c.width,h=c.height,g=mk(w,h),x=cx2(g);
  for(let i=0;i<12;i++)x.drawImage(c,Math.cos(i*Math.PI/6)*5,Math.sin(i*Math.PI/6)*5);x.drawImage(c,0,0); // déborde un peu, pour emporter le bord de l'objet
  const a=x.getImageData(0,0,w,h).data,trou=new Uint8Array(w*h);let n=0;for(let p=0;p<w*h;p++)if(a[p*4+3]>60){trou[p]=1;n++}
  if(!n||n>w*h*.8){deselectionner();avis(n?'La zone est trop grande : il faut garder du décor autour.':'Rien à effacer ici.');return}
  x.clearRect(0,0,w,h);x.drawImage(photo,0,0,w,h);if(masques.rempli)x.drawImage(masques.rempli,0,0);
  gommage=true;$('effacer').disabled=$('deselection').disabled=true;barreChoix();occupe('Je reconstitue le décor…');
  try{const r=await gommer({rgba:x.getImageData(0,0,w,h).data,W:w,H:h,trou});if(fiche!==f)return;
    noter('');derniereNote='';deselectionner();propos={liste:r.propositions,i:0,trou,avant:masques.rempli};proposer()}
  catch(q){avis('L\'effacement a échoué : '+q.message)}
  finally{gommage=false;$('effacer').disabled=$('deselection').disabled=false;barreChoix();if(!vol)occupe('')}}
$('effacer').onclick=()=>{if(choix)effacerChoix();else if(propos){propos.i=(propos.i+1)%propos.liste.length;proposer()}};$('deselection').onclick=deselectionner;
$('sansretouche').onclick=()=>{noter('retouches');masques={};e.recolors=[];MASQUES.forEach(n=>sales.add(n));demander()};
$('mer').onclick=()=>{if(!vue)return;suite.unshift({type:'mer',fait:r=>{noter('mer');const t=mk(r.W,r.H);t.getContext('2d').putImageData(new ImageData(r.mat,r.W,r.H),0,0);const c=copie('mat'),x=cx2(c),P=place(),k=c.width/P.w;x.imageSmoothingEnabled=false;x.drawImage(t,-P.x*k,-P.y*k,W*k,H*k);demander()}});avancer()};

/* ---------- repérage des objets ---------- */
const veutObjets=()=>e.riche&&e.objets;
function arreterRecherche(){chercheur?.terminate();chercheur=recherche=null;if(!vol)occupe('')} // elle reprendra si ces contours sont redemandés
let chercheur=null,recherche=null; // une seule recherche par photo : son résultat est gardé avec elle
function chercherObjets(){
  if(!photo||!fiche||!pretADessiner||!veutObjets()||photo.objets||photo.sansObjets||recherche?.photo===photo)return;
  const p=photo,f=fiche,k=1024/Math.max(p.width,p.height),w=Math.round(p.width*k/4)*4,h=Math.round(p.height*k/4)*4,c=mk(w,h),x=cx2(c);x.imageSmoothingQuality='high';x.drawImage(p,0,0,w,h);
  const m={rgba:x.getImageData(0,0,w,h).data,W:w,H:h},avance=a=>{if(photo===p&&!vol&&e.riche&&e.objets)occupe(`Contours des objets… ${Math.round(a*100)} %`)};
  chercheur?.terminate();chercheur=null;const moi={photo:p};recherche=moi;
  const ici=async()=>{if(typeof Reperage==='undefined')await chargerScript('reperage.js');return Reperage.reperer(m,chargerScript,avance)};
  moi.fini=(sansWorker?ici():new Promise((ok,ko)=>{const secourir=()=>{chercheur?.terminate();chercheur=null;if(recherche===moi)ici().then(ok,ko)};
    try{const w=chercheur=new Worker('reperage.js');w.onmessage=r=>{const d=r.data;if(d.avance!==undefined)avance(d.avance);else if(d.erreur){console.warn(d.erreur);secourir()}else if(d.carte)ok(d)};w.onerror=secourir;w.postMessage(m)}catch{secourir()}}))
  .then(async r=>{const o=mk(r.W,r.H),y=cx2(o),d=y.createImageData(r.W,r.H);for(let i=0;i<r.carte.length;i++){d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=r.carte[i];d.data[i*4+3]=255}y.putImageData(d,0,0);
    p.objets=o;f.objets=await enBlob(o,'image/png');if(photo===p){enregistrer();demander()}},q=>{p.sansObjets=true;console.warn(q);if(photo===p)avis('Les contours des objets n\'ont pas pu être tracés. Le reste du dessin est complet.')})
  .finally(()=>{if(recherche===moi){recherche=null;chercheur?.terminate();chercheur=null;if(!vol)occupe('');preparer()}})}

/* ---------- bibliothèque ---------- */
const enBlob=(c,type,q)=>new Promise(r=>c.toBlob(r,type,q));
let minuteEcrire=0;
function enregistrer(){if(!fiche)return;clearTimeout(minuteEcrire);minuteEcrire=setTimeout(ecrire,600)}
async function ecrire(){ // garde l'état, les retouches et une vignette ; les habitudes servent aux photos suivantes
  clearTimeout(minuteEcrire);if(!fiche||!pretADessiner)return;const f=fiche,m=masques;f.etat=structuredClone(e);
  if(vue){const c=mk(210,Math.round(210*H/W));const x=c.getContext('2d');composer(x,c.width,c.height,vue,e,fichiers);x.globalCompositeOperation='destination-over';x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);f.vignette=c.toDataURL('image/jpeg',.8);const i=$('liste').querySelector(`[data-id="${f.id}"] img`);if(i)i.src=f.vignette}
  try{localStorage.setItem('studio-habitudes',JSON.stringify(garderCles(e,HABITUDES)));localStorage.setItem('studio-derniere',f.id)}catch{}
  const l=[...sales];sales.clear();if(l.length){const n={...f.masques};for(const k of l){if(m[k])n[k]=await enBlob(m[k],'image/png');else delete n[k]}f.masques=n}
  if(!Biblio.lire(f.id))return;try{await Biblio.ecrire(f)}catch{avis('Le navigateur n\'a plus de place : cette photo ne sera pas gardée après la fermeture.')}stockage()}
function stockage(){$('stockage').textContent=Biblio.estDurable()?'Vos photos restent dans ce navigateur.':'Ici, vos photos seront oubliées à la fermeture de la page.'}
function lister(){$('liste').replaceChildren(...Biblio.liste().map(f=>{const d=document.createElement('div'),b=document.createElement('button'),i=new Image(),o=document.createElement('button');d.className='photo';d.dataset.id=f.id;i.src=f.vignette;i.alt=f.nom;b.title=f.nom;b.setAttribute('aria-current',f===fiche);b.append(i);b.onclick=()=>{ouvrir(f.id);document.body.classList.remove('photos')};
  o.className='oter';o.textContent='×';o.setAttribute('aria-label','Retirer '+f.nom);o.onclick=()=>oter(f);d.append(b,o);return d}))}
async function oter(f){await Biblio.retirer(f.id);const l=Biblio.liste();if(f===fiche){fiche=null;if(l[0])await ouvrir(l[0].id);else vider()}lister();avis('Photo retirée.','Annuler',async()=>{await Biblio.ecrire(f).catch(()=>{});lister();if(!fiche)ouvrir(f.id)})}
function vider(){jeterTirage();pretADessiner=false;photo=vue=null;atelier?.tuer();atelier=vol=null;aFaire=false;suite=[];occupe('');document.body.dataset.vide='';view.hidden=true;passe=[];futur=[];boutonsHistorique();accueil()}
async function ajouter(liste){let premier=null,rates=0,rang=0;const debut=Date.now();
  for(const f of liste){if(!(f.type||'').startsWith('image/')&&!/\.(jpe?g|png|webp|gif|heic|avif)$/i.test(f.name)){rates++;continue}
    try{const i=await deFichier(f),c=mk(210,280),k=Math.max(210/i.width,280/i.height);c.getContext('2d').drawImage(i,(210-i.width*k)/2,(280-i.height*k)/2,i.width*k,i.height*k);
      const n={id:nouvelId(),nom:f.name||'Photo collée',ajout:debut-rang++,photo:f.slice(0,f.size,f.type),vignette:c.toDataURL('image/jpeg',.8),etat:null,masques:{},fichiers:{},versions:[]};
      await Biblio.ecrire(n).catch(()=>{});premier=premier||n;lister()}catch{rates++}}
  stockage();if(rates)avis(rates>1?rates+' fichiers sont illisibles. Essayez en JPEG ou PNG.':'Un fichier est illisible. Essayez en JPEG ou PNG.');
  if(premier)await ouvrir(premier.id)}
let ouverture=0;
function lireCiel(p){ // hauteur de ciel libre, colonne par colonne : sert à prolonger la photo vers le haut
  const l=640,h=Math.round(l*p.height/p.width),t=mk(l,h),x=cx2(t);let li=null;x.imageSmoothingQuality='high';if(p.lieux){x.drawImage(p.lieux,0,0,l,h);li=x.getImageData(0,0,l,h).data}
  x.drawImage(p,0,0,l,h);const c=Ciel.reperer(x.getImageData(0,0,l,h).data,l,h,li).masque;
  p.ciel=c&&Array.from({length:l},(_,i)=>c[Math.min(h-1,4)*l+i]);
  p.fondCiel=c&&Array.from({length:l},(_,i)=>{let y=4;while(y<h&&c[y*l+i])y++;return y/h})}
async function ouvrir(id){
  const f=Biblio.lire(id);if(!f||f===fiche)return;const jeton=++ouverture;if(fiche)await ecrire();if(jeton!==ouverture)return;
  jeterTirage();if(recherche)arreterRecherche();pretADessiner=false;clearTimeout(minute);if(vol){atelier.tuer();atelier=vol=null}aFaire=false;suite=[];
  let p;try{p=await deFichier(f.photo)}catch{avis('Cette photo ne s\'ouvre plus.');return}if(jeton!==ouverture)return;
  lireCiel(p);
  const m={},fi={};for(const n in f.masques){const i=await deFichier(f.masques[n]),k=mk(i.width,i.height);cx2(k).drawImage(i,0,0);k.v=++compteur+Date.now()*1000;m[n]=k}
  for(const n in f.fichiers)fi[n]=await image1(f.fichiers[n]).catch(()=>null);if(jeton!==ouverture)return;
  const neuve=!f.etat;fiche=f;photo=p;masques=m;fichiers=fi;vue=null;sel=null;choix=propos=null;barreChoix();passe=[];futur=[];sales.clear();centre=[.5,.5];derniereNote='';
  e=completer(f.etat?ancien(f.etat):{...habitudes(),graine:1+f.photo.size%997});mesurer();if(neuve)formatAuto();
  delete document.body.dataset.vide;view.hidden=false;boutonsHistorique();for(const d of $('liste').children)d.firstChild.setAttribute('aria-current',d.dataset.id===id);
  montrer();montrerVersions();peindre();{const b=$('ambiances').querySelector('[aria-pressed=true]');$('ambiances').scrollLeft=b.offsetLeft-$('ambiances').offsetLeft-100}
  if(f.sujet){const i=await deFichier(f.sujet);p.sujet=mk(320,320);cx2(p.sujet).drawImage(i,0,0)}
  else{occupe('Lecture de la photo…');await attendre(60);try{p.sujet=await Sujet.detecter(p);f.sujet=await enBlob(p.sujet,'image/png')}catch{if(jeton===ouverture)avis('Le sujet n\'a pas été repéré. Vous pouvez le peindre dans Retouche.')}}
  if(f.lieux){const i=await deFichier(f.lieux).catch(()=>null);if(i){p.lieux=mk(i.width,i.height);cx2(p.lieux).drawImage(i,0,0)}}
  if(!p.lieux&&p.sujet){occupe('Lecture du paysage…');await attendre(30);try{p.lieux=await Paysage.lire(p,!!p.ciel);f.lieux=await enBlob(p.lieux,'image/png')}catch(x){console.warn(x)}} // sans elle, les couleurs seules décident
  if(f.objets){const i=await deFichier(f.objets).catch(()=>null);if(i){p.objets=mk(i.width,i.height);cx2(p.objets).drawImage(i,0,0)}}
  if(jeton!==ouverture)return;if(p.lieux){lireCiel(p);if(neuve)formatAuto()}if(p.sujet)centre=Sujet.centre(p.sujet);
  if(neuve&&Math.max(p.width,p.height)<700)avis(`Photo toute petite (${p.width} × ${p.height}) : le dessin sera simplifié. Une version plus grande donnera bien plus de détails.`);
 for(const it of e.items)if(it.type==='text')police(it).then(peindre);
  pretADessiner=true;peindre();demander();
  if(m.erase){choix=m.erase;delete m.erase;sales.add('erase');effacerChoix()}} // retouches faites avec l'ancienne gomme
for(const id of['fichiers','fichiers2'])$(id).onchange=x=>{const l=[...x.target.files];x.target.value='';ajouter(l)};
$('voirphotos').onclick=()=>$('voirphotos').setAttribute('aria-expanded',document.body.classList.toggle('photos'));
document.addEventListener('pointerdown',x=>{if(document.body.classList.contains('photos')&&!x.target.closest('#biblio,#voirphotos')){document.body.classList.remove('photos');$('voirphotos').setAttribute('aria-expanded','false')}});
const deposable=x=>[...x.dataTransfer?.types||[]].includes('Files');let sortie=0;
addEventListener('dragover',x=>{if(!deposable(x))return;x.preventDefault();$('depot').hidden=false;clearTimeout(sortie);sortie=setTimeout(()=>$('depot').hidden=true,300)});
addEventListener('drop',x=>{if(!deposable(x))return;x.preventDefault();$('depot').hidden=true;ajouter([...x.dataTransfer.files])});
addEventListener('paste',x=>{const l=[...x.clipboardData?.files||[]];if(l.length)ajouter(l)});
$('partout').onclick=()=>{const h=garderCles(e,HABITUDES),l=Biblio.liste().filter(f=>f!==fiche&&f.etat),avant=l.map(f=>f.etat);if(!l.length){avis('Les prochaines photos reprendront ces réglages.');return}
  l.forEach(f=>{f.etat={...f.etat,...structuredClone(h)};Biblio.ecrire(f).catch(()=>{})});avis(`Réglages appliqués à ${l.length} autre${l.length>1?'s':''} photo${l.length>1?'s':''}. Leur vignette change à l'ouverture.`,'Annuler',()=>l.forEach((f,i)=>{f.etat=avant[i];Biblio.ecrire(f).catch(()=>{})}))};

/* ---------- versions ---------- */
$('garder').onclick=()=>{if(!vue||vol?.type==='dessin'){avis('Attendez la fin du dessin.');return}const c=mk(Math.round(W/2),Math.round(H/2));composer(c.getContext('2d'),c.width,c.height,vue,e,fichiers);
  const n=(fiche.versions||[]).reduce((a,v)=>Math.max(a,v.n||0),0)+1;fiche.versions=[...fiche.versions||[],{n,nom:`${n}, ${e.ambiance}`,etat:structuredClone(e),image:c.toDataURL('image/jpeg',.88)}];montrerVersions();enregistrer();avis('Version gardée. Elle apparaît aussi dans Comparer.')};
function reprendre(v){noter('version');e=completer(ancien(structuredClone(v.etat)));mesurer();vue=null;montrer();peindre();demander()}
function montrerVersions(){$('versions').replaceChildren(...(fiche.versions||[]).map(v=>{const d=document.createElement('div'),b=document.createElement('button'),i=new Image(),o=document.createElement('button');d.className='photo';i.src=v.image;i.alt='Version '+v.nom;b.title='Reprendre la version '+v.nom;b.append(i);b.onclick=()=>reprendre(v);o.className='oter';o.textContent='×';o.setAttribute('aria-label','Supprimer la version '+v.nom);o.onclick=()=>{const l=fiche.versions;fiche.versions=l.filter(q=>q!==v);montrerVersions();enregistrer();avis('Version supprimée.','Annuler',()=>{fiche.versions=l;montrerVersions();enregistrer()})};d.append(b,o);return d}))}

/* ---------- télécharger ---------- */
async function envoyer(c,nom){const dl=await downloads,blob=await enBlob(c,nom.endsWith('png')?'image/png':'image/jpeg',.94);
  if(dl){try{await dl.save({filename:nom,data:blob});avis('Image enregistrée.')}catch{avis('Enregistrement annulé.')}return}
  if(window.claude){avis('Le téléchargement n\'est pas disponible ici.');return}
  const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=nom;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);avis('Image enregistrée dans vos téléchargements.')}
// pour l'impression, le dessin est refait deux fois plus fin, à part. Sur ordinateur il est préparé dès que l'aperçu est fini :
// le clic n'a plus qu'à l'enregistrer, et changer d'ambiance ne refait que les couleurs
let tirage=null,minuteTirage=0;
const tailleFichier=()=>e.format.replace('r','').split('x').map(Number),grandFichier=()=>Math.max(...tailleFichier())>=1800;
const alAise=()=>!sansWorker&&innerWidth>=900&&(navigator.deviceMemory||8)>=8&&(navigator.hardwareConcurrency||4)>=4;
const cleTirage=()=>JSON.stringify([cleDessin(),couleurs(e.ambiance),masques.mat?.v]);
function jeterTirage(){clearTimeout(minuteTirage);const t=tirage;tirage=null;if(t&&!(t.attendu&&!t.fini)){t.poste.tuer();t.ko(new Error('dessin dépassé'))}} // un fichier demandé d'un clic va toujours au bout
function tirer(){ // l'image fine de l'état actuel, déjà prête, en cours ou à lancer
  const cle=cleTirage(),dessin=cleDessin();if(tirage?.cle===cle)return tirage.image;
  if(tirage&&(tirage.dessin!==dessin||!tirage.fini||sansWorker))jeterTirage();
  const t=tirage||{envoyees:{},dessin,numero:0},[m,l]=commande(2,t.envoyees,false),ambiance=e.ambiance;m.id=++t.numero;t.cle=cle;t.fini=t.attendu=false;
  t.image=new Promise((ok,ko)=>{t.ok=ok;t.ko=ko});t.image.catch(()=>{});
  if(!tirage){tirage=t;t.poste=poste(r=>{if(r.id&&r.id!==t.numero)return;if(r.erreur){if(tirage===t)tirage=null;t.poste.tuer();t.ko(new Error(r.erreur));return}t.fini=true;if(tirage!==t)t.poste.tuer();t.ok({image:r.image,sol:r.sol,ambiance:t.ambiance})})}
  t.ambiance=ambiance;t.poste.envoyer(m,l);return t.image}
function preparer(){clearTimeout(minuteTirage);if(!vue||!alAise()||!grandFichier())return;
  minuteTirage=setTimeout(()=>{if(pretADessiner&&!vol&&!aFaire&&!recherche&&fait===cleDessin())tirer();else if(vol||aFaire)preparer()},1200)}
async function finale(){
  if(recherche?.photo===photo&&veutObjets()){avis('Je finis les contours des objets, puis je prépare le fichier.');
    while(recherche?.photo===photo&&veutObjets()||vol?.type==='dessin'||aFaire||fait!==cleDessin())await attendre(200)}
  const f=tailleFichier(),etat=structuredClone(e),fi=fichiers,c=mk(...f);c.nom=nomFichier();let v=vue;
  if(grandFichier()){const image=tirer();tirage.attendu=true;v=await image;if(sansWorker){jeterTirage();envoyees={};fait='';demander()}else if(!alAise())jeterTirage();else if(tirage)tirage.attendu=false}
  composer(c.getContext('2d'),...f,v,etat,fi);return c}
async function produire(b,nom,faire){if(!vue){avis('Ajoutez d\'abord une photo.');return}const t=b.textContent;b.disabled=true;b.textContent='Préparation…';try{const c=await faire();await envoyer(c,nom(c.nom))}catch(x){avis('Téléchargement impossible : '+x.message)}finally{b.disabled=false;b.textContent=t}}
const nomFichier=()=>{const t=e.items.find(i=>i.role==='titre')?.text||fiche.nom.replace(/\.\w+$/,'');return(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'affiche')+'-'+e.ambiance.toLowerCase().normalize('NFD').replace(/[^a-z]+/g,'-')};
$('telecharger').onclick=()=>produire($('telecharger'),n=>n+(e.format.endsWith('r')?'.png':'.jpg'),finale);
$('planche').onclick=()=>produire($('planche'),n=>n+'-planche.jpg',async()=>{const un=await finale(),p=mk(2480,3508),x=p.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,2480,3508);for(let i=0;i<6;i++)x.drawImage(un,80+(i%2)*1160,40+(i>>1)*1145,1122,1122);p.nom=un.nom;return p});

/* ---------- clavier et démarrage ---------- */
addEventListener('keydown',x=>{if(x.key==='Escape'){if(tous('.plein').some(p=>!p.hidden))fermer();else if(outil)prendre('');return}
  if(!(x.ctrlKey||x.metaKey)||x.target.matches('input[type=text]'))return;const k=x.key.toLowerCase();if(k==='z'){x.preventDefault();x.shiftKey?voyager(futur,passe):voyager(passe,futur)}else if(k==='y'){x.preventDefault();voyager(futur,passe)}});
function accueil(){const c=$('decor'),r=$('scene').getBoundingClientRect();c.width=Math.max(300,r.width*1.5);c.height=Math.max(300,r.height*1.5);Ciel.peindre(c.getContext('2d'),c.width,c.height,c.height*.92,{teinte:'glaz',nuages:4,oiseaux:true,graine:4})}
addEventListener('pagehide',ecrire);
aller('Dessin');montrer();boutonsHistorique();accueil();
Biblio.ouvrir().then(l=>{lister();stockage();let d=null;try{d=localStorage.getItem('studio-derniere')}catch{}if(l.length)ouvrir((Biblio.lire(d)||l[0]).id)});
