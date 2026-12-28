/* Atelier : tout le calcul lourd, hors de la page pour que l'interface ne se fige jamais.
   Tourne dans un Web Worker ; la page peut aussi l'appeler directement si les workers sont refusés.
   Messages reçus :
     {type:'dessin', W,H, couches, haut, ciel, dessin, brouillon, couleur}  photo -> dessin -> image
     {type:'couleur', couleur, reduire}   même dessin, autres couleurs (vignettes et comparaison)
     {type:'mer'}                         propose ciel, mer, sable et rochers
   Le dessin (formes, traits) ne dépend jamais de l'ambiance : en changer ne touche que les couleurs. */
if(typeof document==='undefined')importScripts('moteur.js','ciel.js','mer.js','plume.js','touche.js','gravure.js','objets.js');
const Atelier=(()=>{
const toile=(w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const cx2=c=>c.getContext('2d',{willReadFrequently:true}),livrer=c=>c.transferToImageBitmap?c.transferToImageBitmap():c;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),rng=a=>()=>(a=(a*16807)%2147483647)/2147483647;
const lumi=(a,o)=>.3*a[o]+.59*a[o+1]+.11*a[o+2];

let W=1,H=1,N=1,L={},art=null,C=null; // taille, couches (pixels RGBA), dessin en cours, couleurs demandées
let plein=null,reduits={};

/* ---------- préparer la photo ---------- */
const flou=(a,r,n=1)=>Moteur.flou(a,W,H,r,n);
function etiqueter(brut,r){ // masque 0/1 adouci
  const a=new Float32Array(N);for(let p=0;p<N;p++)a[p]=brut[p];const b=flou(a,r,2),z=new Uint8Array(N);for(let p=0;p<N;p++)z[p]=b[p]>.5?1:0;return z}
function reboucher(rgb,trou){ // bouche un trou en diffusant les couleurs voisines
  const s=5,w=Math.ceil(W/s),h=Math.ceil(H/s),v=new Float32Array(w*h*3),m=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=Math.min(H-1,y*s+2)*W+Math.min(W-1,x*s+2);m[y*w+x]=trou[p];for(let c=0;c<3;c++)v[(y*w+x)*3+c]=trou[p]?-1:rgb[p*4+c]}
  const voisins=i=>{const x=i%w;return[x?i-1:-1,x<w-1?i+1:-1,i-w,i+w]},todo=[];for(let i=0;i<w*h;i++)if(m[i])todo.push(i);
  let rest=todo.slice();
  while(rest.length){const next=[],set=[];for(const i of rest){let n=0,a=[0,0,0];for(const j of voisins(i))if(j>=0&&j<w*h&&v[j*3]>=0){n++;for(let c=0;c<3;c++)a[c]+=v[j*3+c]}
      if(n)set.push([i,a.map(q=>q/n)]);else next.push(i)}
    if(!set.length)break;for(const[i,a]of set)v.set(a,i*3);rest=next}
  for(let it=0;it<60;it++)for(const i of todo){let n=0,a=[0,0,0];for(const j of voisins(i))if(j>=0&&j<w*h){n++;for(let c=0;c<3;c++)a[c]+=v[j*3+c]}for(let c=0;c<3;c++)v[i*3+c]=a[c]/n}
  const r=rng(5);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=y*W+x;if(!trou[p])continue;const i=(y/s|0)*w+(x/s|0),g=(r()-.5)*8;for(let c=0;c<3;c++)rgb[p*4+c]=v[i*3+c]+g}
}
function effacerTexte(rgb,carte){ // dans la zone peinte, retire ce qui tranche sur la teinte dominante du panneau, puis rebouche
  let x0=W,x1=-1,y0=H,y1=-1;for(let p=0;p<N;p++)if(carte[p*4+3]>128){const x=p%W,y=p/W|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0)return;
  const g=Math.max(W,H)/1400,R=Math.round(20*g),pas=Math.max(2,Math.round(3*g)),c=Math.max(2,Math.round(4*g)),lum=p=>lumi(rgb,p*4);
  const w=Math.ceil((x1-x0+1)/c)+1,h=Math.ceil((y1-y0+1)/c)+1,fond=new Float32Array(w*h),seuil=new Float32Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const X=x0+i*c,Y=y0+j*c,v=[];
    for(let b=-R;b<=R;b+=pas)for(let a=-R;a<=R;a+=pas){const x=X+a,y=Y+b;if(x<0||y<0||x>=W||y>=H)continue;const p=y*W+x;if(carte[p*4+3]>128)v.push(lum(p))}
    if(v.length<4){fond[j*w+i]=-1;continue}v.sort((a,b)=>a-b);const m=v[v.length>>1],e=v.map(q=>Math.abs(q-m)).sort((a,b)=>a-b)[v.length*.4|0];fond[j*w+i]=m;seuil[j*w+i]=Math.max(9,Math.min(26,e*2.2))}
  const enc=new Float32Array(N);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const p=y*W+x;if(carte[p*4+3]<=128)continue;const k=Math.round((y-y0)/c)*w+Math.round((x-x0)/c);if(fond[k]>=0&&Math.abs(lum(p)-fond[k])>seuil[k])enc[p]=1}
  const large=flou(enc,Math.round(2.5*g)),trou=new Uint8Array(N);for(let p=0;p<N;p++)if(large[p]>.06&&carte[p*4+3]>128)trou[p]=1;
  reboucher(rgb,trou)}
function carteDetail(base){ // réglage général, corrigé par les pinceaux « garder » et « simplifier »
  const m=L.detail,d=new Float32Array(N).fill(base);let max=base;
  if(m)for(let p=0;p<N;p++)if(m[p*4+3]>128){d[p]=m[p*4]>128?1:0;if(d[p]>max)max=d[p]}
  return max?flou(d,4,1):null}

function ramener(rgb,max){const k=Math.max(W,H)/max;if(k<=1.01)return{rgb,w:W,h:H};
  const w=Math.round(W/k),h=Math.round(H/k),o=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const x0=x*W/w|0,x1=Math.max(x0+1,(x+1)*W/w|0),y0=y*H/h|0,y1=Math.max(y0+1,(y+1)*H/h|0),s=[0,0,0];
    for(let Y=y0;Y<y1;Y++)for(let X=x0;X<x1;X++)for(let i=0;i<3;i++)s[i]+=rgb[(Y*W+X)*4+i];const c=(x1-x0)*(y1-y0),p=(y*w+x)*4;for(let i=0;i<3;i++)o[p+i]=s[i]/c;o[p+3]=255}
  return{rgb:o,w,h}}
function agrandir(m,{w,h}){if(w===W&&h===H)return m;const o=new Uint8Array(N);
  for(let y=0;y<H;y++){const v=Math.max(0,Math.min(h-1,(y+.5)*h/H-.5)),j=v|0,b=v-j,J=Math.min(h-1,j+1);for(let x=0;x<W;x++){const u=Math.max(0,Math.min(w-1,(x+.5)*w/W-.5)),i=u|0,a=u-i,I=Math.min(w-1,i+1);
    o[y*W+x]=(m[j*w+i]*(1-a)+m[j*w+I]*a)*(1-b)+(m[J*w+i]*(1-a)+m[J*w+I]*a)*b>=.5?1:0}}
  return o}

/* ---------- dessiner ---------- */
function etendre(a,R,max){ // plus petite (ou plus grande) valeur à R points à la ronde
  const f=max?Math.max:Math.min,t=new Float32Array(N),o=new Float32Array(N);
  for(let y=0;y<H;y++)for(let x=0,b=y*W;x<W;x++){let v=a[b+x];for(let i=Math.max(0,x-R),z=Math.min(W-1,x+R);i<=z;i++)v=f(v,a[b+i]);t[b+x]=v}
  o.set(t);for(let j=1;j<=R;j++){const d=j*W;for(let p=0;p<N;p++){let v=o[p];if(p>=d)v=f(v,t[p-d]);if(p+d<N)v=f(v,t[p+d]);o[p]=v}}
  return o}
function balayer(rgb,cher,c,force){ // la lumière entre les branches, en haut des arbres, fait des éclats blancs : un dessinateur ne les reprend pas
  const g=Math.max(W,H)/1400,R=Math.max(1,Math.round(5*g*force/.6)),l=new Float32Array(N),f=new Float32Array(N);for(let p=0;p<N;p++){l[p]=lumi(rgb,p*4);f[p]=c[p]}
  const o=etendre(etendre(l,R,false),R,true),pres=flou(f,24*g,1),k=new Float32Array(N),s=[0,1,2].map(()=>new Float32Array(N));
  for(let p=0;p<N;p++){k[p]=!c[p]&&l[p]-o[p]<14?1:0;for(let i=0;i<3;i++)s[i][p]=k[p]*rgb[p*4+i]}
  const fk=flou(k,2*R,2),fs=s.map(v=>flou(v,2*R,2));
  for(let p=0;p<N;p++){if(c[p]||fk[p]<.02||pres[p]<.02)continue;const t=Math.min(1,Math.max(0,(l[p]-o[p]-14)/14))*(1-Math.min(1,cher[p]*2));if(t>0)for(let i=0;i<3;i++)rgb[p*4+i]+=(fs[i][p]/fk[p]-rgb[p*4+i])*t}}
function horizon(cher,g,fins){ // la ligne où la terre rencontre le ciel : un seul geste, arbres et rochers sans dentelle ; les toits et les mâts gardent leur bord exact
  const f=new Float32Array(N);for(let p=0;p<N;p++)f[p]=art.ciel[p];const net=flou(f,2*g,1),rond=flou(f,1.8*g,2),bord=new Float32Array(N),a=art.ciel;
  for(let p=0;p<N;p++)a[p]=(net[p]+(rond[p]-net[p])*(1-Math.min(1,cher[p]*1.5)))>.5&&!(fins&&fins[p])?1:0;
  // ni îlots de feuilles dans le ciel, ni trous de ciel dans les arbres
  const vu=new Uint8Array(N);for(let s=0;s<N;s++){if(vu[s])continue;const v=a[s],t=[s];vu[s]=1;let ch=0;for(let i=0;i<t.length;i++){const p=t[i],x=p%W;ch=Math.max(ch,cher[p],fins&&fins[p]||0);for(const q of[x?p-1:-1,x<W-1?p+1:-1,p-W,p+W])if(q>=0&&q<N&&!vu[q]&&a[q]===v){vu[q]=1;t.push(q)}}
    if(t.length<700*g*g&&ch<.4)for(const p of t)a[p]=1-v}
  for(let y=1;y<H-1;y++)for(let x=1,p=y*W+1;x<W-1;x++,p++)if(!a[p]&&(a[p-1]||a[p+1]||a[p-W]||a[p+W]))bord[p]=1;
  const deja=new Float32Array(N);for(let p=0;p<N;p++)deja[p]=art.line[p]>90&&cher[p]>.3?1:0;const d=flou(deja,3*g,1);for(let p=0;p<N;p++)if(d[p]>.12)bord[p]=0; // déjà tracé là où l'on est précis
  return Plume.tracer(bord,W,H,{poids:bord,u:g,mini:26*g,ecart:7*g,lisse:2.2*g,bas:.5,haut:.9})}
function precieux(sub,rgb,ciel,eau){ // ce qu'un dessinateur garde précis : maisons, bateaux, gens, enseignes, et le sujet de la photo. null si rien ne le dit
  if(!L.lieux)return null;const o=new Float32Array(N),k=Math.max(W,H)/1400;for(let p=0;p<N;p++)o[p]=Math.min(1,Math.max(0,L.lieux[p*4+2]/255*1.6-.2));
  // la lecture rate les choses petites ou à contre-jour : du blanc net au milieu du sombre (coque, mur, voile, panneau) se garde aussi
  const l=new Float32Array(N),t=new Float32Array(N),d=new Float32Array(N);for(let p=0;p<N;p++)if(!(ciel&&ciel[p])&&!(eau&&eau[p])){t[p]=1;l[p]=lumi(rgb,p*4)}
  const fl=flou(l,60*k,2),ft=flou(t,60*k,2);for(let p=0;p<N;p++){if(!t[p]||ft[p]<.02)continue;const j=p*4,e=Math.max(rgb[j],rgb[j+1],rgb[j+2])-Math.min(rgb[j],rgb[j+1],rgb[j+2]);if(l[p]-fl[p]/ft[p]>34&&e<46)d[p]=1}
  const fd=flou(d,11*k,2);for(let p=0;p<N;p++)if(t[p])o[p]=Math.max(o[p],Math.min(1,Math.max(0,(fd[p]-.26)*5)));
  let n=0;for(let p=0;p<N;p+=5)n+=sub[p];if(!ciel&&n<N/5*.6)for(let p=0;p<N;p++)if(sub[p])o[p]=1; // en extérieur, le sujet détecté est souvent toute la rive
  if(L.detail)for(let p=0;p<N;p++)if(L.detail[p*4+3]>128)o[p]=L.detail[p*4]>128?1:0;
  return flou(o,10*k,2)}
function dessiner(o,haut,ciel){
  const rgb=new Uint8ClampedArray(L.rgb);
  if(L.texte)effacerTexte(rgb,L.texte);
  if(L.paint)for(let p=0;p<N;p++)if(L.paint[p*4+3]>128)for(let k=0;k<3;k++)rgb[p*4+k]=L.paint[p*4+k]; // peint avant le dessin : rien de ce qui est dessous ne peut réapparaître
  const brut=new Uint8Array(N),fix=L.fix,suj=L.sujet;
  for(let p=0;p<N;p++)brut[p]=fix&&fix[p*4+3]>128?(fix[p*4]>128?1:0):suj&&suj[p*4]>110?1:0;
  const sub=etiqueter(brut,3);
  // ciel et mer sont repérés à la taille de l'aperçu : le fichier téléchargé montre exactement ce qu'on a vu
  const r=ramener(rgb,1400),lieux=L.lieux&&ciel?ramener(L.lieux,1400).rgb:null;if(lieux&&haut>0)for(let j=0,n=Math.ceil(haut*r.h/H)*r.w*4;j<n;j+=4){lieux[j]=255;lieux[j+1]=lieux[j+2]=0} // ciel prolongé au-dessus de la photo
  const astre=lieux&&Ciel.soleil(r.rgb,r.w,r.h,lieux);if(lieux)Ciel.redresser(r.rgb,r.w,r.h,lieux);
  const c=ciel?Ciel.reperer(r.rgb,r.w,r.h,lieux,astre):null,bleue=Mer.reperer(r.rgb,r.w,r.h,c&&c.masque),refl=!bleue&&c&&c.masque?Mer.reflet(r.rgb,r.w,r.h,c.masque):null,lue=lieux&&Mer.reperer(r.rgb,r.w,r.h,c&&c.masque,lieux),soir=refl&&Mer.soir(r.rgb,r.w,r.h,c,refl,lue),eau=refl?null:lieux?lue:bleue;
  if(o.ombres)ouvrirOmbres(rgb,soir?soir.ciel:c&&c.masque,soir?soir.eau:eau,r);
  const masque=c&&c.masque&&(soir?soir.ciel:c.masque),mc=o.epure&&masque&&agrandir(masque,r),me=o.epure&&(soir?soir.eau:eau),cher=o.epure?precieux(sub,rgb,mc,me&&agrandir(me,r)):null;if(cher&&mc)balayer(rgb,cher,mc,o.epure/10);
  art={sub,...Moteur.dessiner(rgb,W,H,sub,{teintes:o.teintes,simple:o.simple,trait:o.trait,finesse:o.finesse,riche:!!o.riche,objets:L.objets?Uint8Array.from({length:N},(_,p)=>L.objets[p*4]):null,plume:o.plume,ombres:!!o.ombres,eau:o.ombres&&me?agrandir(me,r):null,tri:o.tri||0,touches:!!o.touches,ajout:Math.floor(haut),loupe:o.loupe||1,voulu:L.detail&&Float32Array.from({length:N},(_,p)=>L.detail[p*4+3]>128?(L.detail[p*4]>128?1:0):-1),epure:(o.epure||0)/10,precieux:cher,precis:o.detail,detail:carteDetail(o.plume?0:o.detail/10)})};
  art.net=o.plume;art.riche=!!o.riche;art.soleil=astre||null;art.haut=haut;art.vrai=null;art.decoupe=null;art.aDecouper={r,brut,fixe:fix,trait:o.plume?o.trait:0};
  if(art.traits){const g=Math.max(W,H)/1400,x=cx2(toile(W,H));x.strokeStyle='#000';Plume.dessiner(x,art.traits,1,(.75+o.trait*.65)*g);const a=x.getImageData(0,0,W,H).data,d=art.detail;for(let p=0;p<N;p++)art.line[p]=Math.max(art.line[p],a[p*4+3]*(d?1-d[p]*.92:1));art.traits=null;
    if(art.contour){x.clearRect(0,0,W,H);Plume.dessiner(x,art.contour,1,(1.5+o.trait*.95)*g);const b=x.getImageData(0,0,W,H).data;for(let p=0;p<N;p++)if(b[p*4+3]>art.line[p])art.line[p]=b[p*4+3];art.contour=null}}
  if(art.touches&&art.touches.length&&art.fin){const x=cx2(toile(W,H));Touche.peindre(x,art.touches,Moteur.calme);const a=x.getImageData(0,0,W,H).data,f=art.fin,D=art.detail; // les touches se posent par-dessus le dessin, sous le trait
    for(let p=0;p<N;p++){const k=a[p*4+3]/255;if(!k)continue;const d=D[p]*(1-k),t=k+d;for(let i=0;i<3;i++)f[p*3+i]=(a[p*4+i]*k+f[p*3+i]*d)/t;D[p]=t}}
  art.touches=null;
  const lum=new Float32Array(N);for(let p=0;p<N;p++)lum[p]=lumi(rgb,p*4);
  const v=art.pal.map(c=>lumi(c,0));art.lum=lum;art.tone=flou(lum,5,2);art.range=[Math.min(...v),Math.max(o.touches?236:0,...v)];
  art.ciel=c&&c.masque&&agrandir(c.masque,r);
  if(c&&c.objet){const fils=agrandir(c.objet.map((v,p)=>v===2&&!(soir&&soir.ciel[p])?1:0),r);for(let p=0;p<N;p++)if(fils[p]&&art.line[p]<215)art.line[p]=215} // mâts et fils : un trait d'encre
  // la lumière du soir se garde : nuages et reflets de la photo restent, sans traits noirs en travers
  art.teintes=art.ciel?Ciel.teintes(r.rgb,r.w,r.h,soir?soir.ciel:c.masque):null;art.reflet=null;
  if(art.riche&&art.ciel){const f=new Float32Array(N);for(let p=0;p<N;p++)f[p]=art.ciel[p];art.voile=flou(f,2*Math.max(W,H)/1400,1)}else art.voile=null;
  if(refl&&art.riche){const m=agrandir(refl,r),f=new Float32Array(N);for(let p=0;p<N;p++)f[p]=m[p];art.reflet=flou(f,4*Math.max(W,H)/1400,2);poserNappe(rgb,m,art.reflet,9,16)}
  if(art.voile)poserNappe(rgb,art.ciel,art.voile,16,0);
  art.soir=!!soir;art.eau=(eau||refl)&&agrandir(eau||soir.eau,r);
  if(soir){art.ciel=agrandir(soir.ciel,r);const v=[];for(let p=0;p<N;p+=11)if(!art.eau[p]&&!(art.ciel&&art.ciel[p]))v.push(lum[p]);v.sort((a,b)=>a-b);art.terre=[v[v.length*.02|0]||0,Math.max(90,v[v.length*.985|0]||200)]}if(art.eau&&art.ciel)for(let p=0;p<N;p++)if(art.ciel[p])art.eau[p]=0;art.bleuEau=null;
  if(art.eau){const s=[0,0,0];let n=0;for(let p=0;p<N;p+=7)if(art.eau[p]){n++;for(let k=0;k<3;k++)s[k]+=rgb[p*4+k]}art.bleuEau=s.map(v=>v/n)}
if(cher&&art.ciel&&!art.riche){const g=Math.max(W,H)/1400;for(let p=0;p<Math.min(N,Math.floor(haut)*W);p++)art.ciel[p]=1;const x=cx2(toile(W,H));x.strokeStyle='#000';const h=horizon(cher,g,c.objet&&agrandir(c.objet.map((v,p)=>v&&!(soir&&soir.ciel[p])?1:0),r));
  // les petits traits qui bordaient l'ancienne dentelle s'effacent sous le nouveau
  const z=new Float32Array(N);for(let p=0;p<N;p++)z[p]=art.ciel[p];const pres=flou(z,5*g,1);for(let p=0;p<N;p++)if(pres[p]>.04&&cher[p]<.35)art.line[p]*=Math.max(0,1-pres[p]*4*(1-cher[p]/.35));
  Plume.dessiner(x,h,1,(.95+o.trait*.65)*g);const b=x.getImageData(0,0,W,H).data;for(let p=0;p<N;p++)if(b[p*4+3]>art.line[p])art.line[p]=b[p*4+3]}
if(art.ciel&&haut>0)art.ciel.fill(1,0,Math.min(N,Math.floor(haut)*W))}

function ouvrirOmbres(rgb,ciel,eau,r){ // la photo garde des maisons et des arbres dans ses noirs : on les éclaire, ciel et eau restent comme ils sont
  const g=Math.max(W,H)/1400,c=ciel&&agrandir(ciel,r),e=eau&&agrandir(eau,r),t=new Float32Array(N),l=new Float32Array(N);for(let p=0;p<N;p++)if(!(c&&c[p])&&!(e&&e[p])){t[p]=1;l[p]=Math.min(110,lumi(rgb,p*4))}
  const ft=flou(t,34*g,2),fl=flou(l,34*g,2),bord=flou(t,2*g,1);
  for(let p=0;p<N;p++){if(bord[p]<=0)continue;const o=p*4,m=fl[p]/Math.max(.02,ft[p]),k=1+(Math.max(1,Math.min(9,Math.pow(84/(m+5),.95)))-1)*bord[p];if(k<=1)continue;const v=lumi(rgb,o),n=v*k<150?v*k:150+95*(1-Math.exp(-(v*k-150)/95)),q=n/Math.max(v,.5),z=1/Math.sqrt(q); // la couleur monte moins vite que la lumière : pas de taches dans les noirs
    if(q<=1)continue;for(let i=0;i<3;i++)rgb[o+i]=n+(rgb[o+i]-v)*q*Math.max(.35,z)}}
function poserNappe(rgb,masque,bord,k,large){ // ciel ou eau redessinés en formes découpées, fondus au bord dans le reste du dessin
  const n=Moteur.nappe(rgb,W,H,masque,k,large),f=art.fin,d=art.detail;if(!f||!d)return;
  for(let p=0;p<N;p++){const v=bord[p];if(v<=0)continue;const t=v+d[p]*(1-v);for(let i=0;i<3;i++)f[p*3+i]=(n[p*3+i]*v+f[p*3+i]*d[p]*(1-v))/t;d[p]=t}}

/* ---------- le vrai ciel ---------- */
const vraiCiel=()=>C.ciel==='photo'||C.ciel==='accorde'; // aux couleurs de la photo, ou passé par l'ambiance
function boucher(f,m,w,h){ // remplit ce qui manque avec les couleurs voisines : de proche en proche, à des échelles de plus en plus larges
  if(w<3||h<3){let s=[0,0,0],n=0;for(let p=0;p<w*h;p++)if(m[p]>0){n+=m[p];for(let k=0;k<3;k++)s[k]+=f[p*3+k]*m[p]}for(let p=0;p<w*h;p++)for(let k=0;k<3;k++)f[p*3+k]=n?s[k]/n:0;return}
  const W2=w+1>>1,H2=h+1>>1,g=new Float32Array(W2*H2*3),n=new Float32Array(W2*H2);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=y*w+x,q=(y>>1)*W2+(x>>1);n[q]+=m[p];for(let k=0;k<3;k++)g[q*3+k]+=f[p*3+k]*m[p]}
  for(let q=0;q<W2*H2;q++){if(n[q])for(let k=0;k<3;k++)g[q*3+k]/=n[q];n[q]=Math.min(1,n[q])}
  boucher(g,n,W2,H2);
  for(let y=0;y<h;y++){const v=Math.max(0,Math.min(H2-1,(y+.5)/2-.5)),j=v|0,b=v-j,J=Math.min(H2-1,j+1);for(let x=0;x<w;x++){const p=y*w+x;if(m[p]>=1)continue;const u=Math.max(0,Math.min(W2-1,(x+.5)/2-.5)),i=u|0,a=u-i,I=Math.min(W2-1,i+1);
    for(let k=0;k<3;k++){const c=(g[(j*W2+i)*3+k]*(1-a)+g[(j*W2+I)*3+k]*a)*(1-b)+(g[(J*W2+i)*3+k]*(1-a)+g[(J*W2+I)*3+k]*a)*b;f[p*3+k]=f[p*3+k]*m[p]+c*(1-m[p])}}}}
// Autour de la terre, une photo compressée laisse des halos : là, on prend un ciel lissé, et seuls les détails francs (rambarde, antenne, branches) restent
function nettoyerBords(f,m,w,h){
  const g=Math.max(w,h)/1400,n=w*h,terre=new Float32Array(n);for(let p=0;p<n;p++)terre[p]=1-m[p];
  const pres=Moteur.flou(terre,w,h,16*g,2),bande=new Float32Array(n),lisser=(src,r)=>[0,1,2].map(i=>{const c=new Float32Array(n);for(let p=0;p<n;p++)c[p]=src[p*3+i];return Moteur.flou(c,w,h,r,2)});
  for(let p=0;p<n;p++)bande[p]=m[p]?Math.min(1,pres[p]/.06):1;
  const gros=lisser(f,12*g),objet=new Float32Array(n);for(let p=0;p<n;p++)if(m[p]&&bande[p]>.05&&Math.abs(lumi([gros[0][p],gros[1][p],gros[2][p]],0)-lumi(f,p*3))>10)objet[p]=1;
  const large=Moteur.flou(objet,w,h,3*g,1),c=Float32Array.from(f),sain=new Float32Array(n);for(let p=0;p<n;p++)sain[p]=m[p]&&large[p]<.02?1:0;
  boucher(c,sain,w,h);return{bande,net:lisser(c,5*g)}}
function lireVraiCiel(){ // le ciel de la photo, continu : ni aplats ni traits. Au-dessus de la photo, ses nuages se fondent dans un ciel dégagé de la même couleur
  const haut=Math.floor(art.haut||0),k=Math.max(1,Math.max(W,H)/1400),w=Math.round(W/k),h=Math.round((H-haut)/k),f=new Float32Array(w*h*3),m=new Float32Array(w*h),e=Math.max(1,Math.round(5*Math.max(W,H)/1400));
  const sur=p=>{const x=p%W;return art.ciel[p]&&art.ciel[p-e*W]!==0&&art.ciel[p+e*W]!==0&&(x<e||art.ciel[p-e])&&(x>=W-e||art.ciel[p+e])}; // loin des bords : la terre ne déteint pas
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=Math.min(W-1,(x+.5)*k|0),Y=Math.min(H-1,haut+((y+.5)*k|0)),p=Y*W+X;if(sur(p)&&(Y>=haut+2||!haut)){m[y*w+x]=1;for(let i=0;i<3;i++)f[(y*w+x)*3+i]=L.rgb[p*4+i]}}
  boucher(f,m,w,h);
  const propre=nettoyerBords(f,m,w,h);
  let bas=0;for(let y=0;y<h;y++)for(let x=0;x<w;x+=3)if(m[y*w+x]){bas=y;break}
  const doux=[0,1,2].map(i=>{const c=new Float32Array(w*h);for(let p=0;p<w*h;p++)c[p]=f[p*3+i];return Moteur.flou(c,w,h,Math.round(w*.15),2)}),o=new Uint8ClampedArray(N*3);
  const lireF=(x,y,i,src)=>{const u=Math.max(0,Math.min(w-1.001,x)),v=Math.max(0,Math.min(h-1.001,y)),a=u|0,b=v|0,s=u-a,t=v-b,q=b*w+a,g=src?p=>src[p]:p=>f[p*3+i];return(g(q)*(1-s)+g(q+1)*s)*(1-t)+(g(q+w)*(1-s)+g(q+w+1)*s)*t};
  // tout en haut, la couleur du ciel dégagé : les endroits les plus colorés comptent plus que les nuages gris ou blancs
  const lot=Math.max(4,Math.round(bas*.6)),clair=[0,0,0];let poids=0;for(let p=0;p<w*lot;p+=3){const q=p*3,e=(Math.max(f[q],f[q+1],f[q+2])-Math.min(f[q],f[q+1],f[q+2])+3)**2;poids+=e;for(let i=0;i<3;i++)clair[i]+=f[q+i]*e}for(let i=0;i<3;i++)clair[i]/=poids;
  const fondu=haut?Math.min(H*.1/k,bas*.4):0,monte=Math.min(H*.3,haut)/k,lisse=v=>v*v*(3-2*v),vu=[0,0,0];
  for(let y=0;y<H;y++)for(let x=0,p=y*W;x<W;x++,p++){if(!art.ciel[p])continue;const u=(x+.5)/k-.5;
    if(y>=haut){const v=(y-haut+.5)/k-.5,t=v<fondu?lisse(Math.max(0,v/fondu)):1,q=Math.min(h-1,(y-haut)/k|0)*w+Math.min(w-1,x/k|0),b=propre.bande[q];let g=1;
      if(b>0){const n=[0,1,2].map(i=>lireF(u,v,i,propre.net[i])),e=lumi(n,0)-lumi(L.rgb,p*4);g=Math.max(1-b,lisse(Math.max(0,Math.min(1,e>0?(e-26)/12:(-e-26)/14))));for(let i=0;i<3;i++)vu[i]=n[i]*(1-g)+L.rgb[p*4+i]*g}
      for(let i=0;i<3;i++){const c=b>0?vu[i]:L.rgb[p*4+i];o[p*3+i]=t<1?lireF(u,v,i,doux[i])*(1-t)+c*t:c}}
    else{const z=lisse(Math.min(1,(haut-y)/k/monte));for(let i=0;i<3;i++){const c=lireF(u,0,i,doux[i]);o[p*3+i]=c+(clair[i]-c)*z}}}
  art.vrai=o}

/* ---------- détourer (fond remplacé) ---------- */
// Le sujet est repéré sur une carte de 320 points : son bord est cranté et emporte un peu du fond. Ici chaque point du bord
// rejoint le sujet ou le fond selon sa couleur, puis la silhouette est reprise d'un seul trait. Calculé à la première demande
function decouper(){
  const{r,brut,fixe,trait}=art.aDecouper,w=r.w,h=r.h,n=w*h,g=Math.max(w,h)/1400,fl=(f,q,k=1)=>Moteur.flou(f,w,h,q,k),b=new Float32Array(n),K=[0,1,2].map(()=>new Float32Array(n)),x0=new Float32Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=y*w+x,q=Math.min(H-1,(y+.5)*H/h|0)*W+Math.min(W-1,(x+.5)*W/w|0),k=Moteur.versOk(r.rgb[p*4],r.rgb[p*4+1],r.rgb[p*4+2]);b[p]=brut[q];x0[p]=fixe&&fixe[q*4+3]>128?1:0;for(let i=0;i<3;i++)K[i][p]=k[i]*(i?1.5:1)}
  const pres=fl(b,14*g,2),coeur=v=>{const m=new Float32Array(n);for(let p=0;p<n;p++)m[p]=(v?pres[p]>.97:pres[p]<.03)?1:0;const d=fl(m,24*g,2),c=K.map(f=>fl(f.map((q,p)=>q*m[p]),24*g,2));return{d,c}},S=coeur(1),F=coeur(0);
  const a=new Float32Array(n),sale=new Float32Array(n); // a : part de sujet ; sale : point gardé qui a encore la couleur du fond
  for(let p=0;p<n;p++){if(pres[p]>.97||pres[p]<.03||x0[p]||S.d[p]<.002||F.d[p]<.002){a[p]=x0[p]?b[p]:pres[p];continue}
    let e=0,v=0;for(let i=0;i<3;i++){const s=S.c[i][p]/S.d[p],f=F.c[i][p]/F.d[p];e+=(s-f)**2;v+=(K[i][p]-f)*(s-f)}
    const part=Math.max(0,Math.min(1,v/(e||1))),sur=Math.min(1,Math.sqrt(e)/16);a[p]=pres[p]+(part*.75+pres[p]*.25-pres[p])*sur;sale[p]=sur*Math.max(0,Math.min(1,(.95-part)/.35))}
  const u=fl(a,2.2*g,2),m=new Uint8Array(n);for(let p=0;p<n;p++)m[p]=u[p]>.55?1:0;
  // un seul morceau : ni miettes de fond autour, ni trous dans le sujet, sauf ceux qui étaient déjà nets
  const vu=new Uint8Array(n);for(let s=0;s<n;s++){if(vu[s])continue;const v=m[s],t=[s];vu[s]=1;let net=0;for(let i=0;i<t.length;i++){const p=t[i],x=p%w;if(v?pres[p]>.97:pres[p]<.03)net++;for(const q of[x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<n&&!vu[q]&&m[q]===v){vu[q]=1;t.push(q)}}if(!net&&t.length<2500*g*g)for(const p of t)m[p]=1-v}
  const G=Math.max(W,H)/1400,plat=Float32Array.from(agrandir(m,{w,h})),lis=flou(plat,1.6*G,2),alpha=new Uint8Array(N),bord=new Float32Array(N),net=new Float32Array(N),z=new Uint8Array(N);
  for(let p=0;p<N;p++){alpha[p]=Math.max(0,Math.min(1,(lis[p]-.5)*2.4+.5))*255;z[p]=lis[p]>.5?1:0}
  const dedans=flou(plat,6*G,1);for(let y=0;y<H;y++)for(let x=0,p=y*W;x<W;x++,p++){const q=Math.min(h-1,(y+.5)*h/H|0)*w+Math.min(w-1,(x+.5)*w/W|0);net[p]=dedans[p]<.985?sale[q]:0;if(z[p]&&x&&y&&x<W-1&&y<H-1&&!(z[p-1]&&z[p+1]&&z[p-W]&&z[p+W]))bord[p]=1}
  let ligne=null;if(trait>0){const x=cx2(toile(W,H));x.strokeStyle='#000';Plume.dessiner(x,Plume.tracer(bord,W,H,{poids:bord,u:G,mini:26*G,ecart:7*G,lisse:2.4*G,bas:.5,haut:.9}),1,(1.3+trait*.8)*G);const d=x.getImageData(0,0,W,H).data;ligne=new Uint8Array(N);for(let p=0;p<N;p++)ligne[p]=d[p*4+3]}
  art.decoupe={alpha,ligne,sale:flou(net,1.5*G,1),pres:Uint8Array.from(dedans,v=>v*255)};art.aDecouper=null}
function silhouette(d,encre,libre){ // pose la découpe sur l'image colorée
  const{alpha,ligne,sale,pres}=art.decoupe,G=Math.max(W,H)/1400,m=new Float32Array(N);for(let p=0;p<N;p++)m[p]=alpha[p]>250&&sale[p]<.05?1:0;
  const fm=flou(m,7*G,2),c=[0,1,2].map(k=>{const f=new Float32Array(N);for(let p=0;p<N;p++)f[p]=m[p]*d[p*4+k];return flou(f,7*G,2)});
  for(let p=0;p<N;p++){const o=p*4;if(libre[p])continue;const t=fm[p]>.01?sale[p]:0;if(t>0)for(let k=0;k<3;k++)d[o+k]+=(c[k][p]/fm[p]-d[o+k])*t;
    let a=alpha[p];if(ligne&&ligne[p]){const l=ligne[p]/255;for(let k=0;k<3;k++)d[o+k]=a?d[o+k]+(encre[k]-d[o+k])*l:encre[k];a=Math.max(a,ligne[p])}d[o+3]=a}}

/* ---------- colorer ---------- */
function tourner([r,g,b],deg){const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),k=(1-c)/3,q=Math.sqrt(1/3)*s;
  return[r*(c+k)+g*(k-q)+b*(k+q),r*(k+q)+g*(c+k)+b*(k-q),r*(k-q)+g*(k+q)+b*(c+k)]}
// Couleurs d'affiche imprimée : ombres claires, gris réchauffés, verts jaunis, bleus tirés vers la teinte de mer
function adoucir([r,g,b],l,range,mer,soir){
  let u=Math.max(0,Math.min(1,(l-range[0])/(range[1]-range[0]||1))),n=art.net?108-34*(art.nature||0)+(141+34*(art.nature||0))*Math.pow(u,.95):110+137*Math.pow(u,.75);
  let o=[r-l,g-l,b-l].map(v=>v*.72);
  if(soir){ // à contre-jour : les coques et les murs clairs redeviennent blancs, les arbres noirs retrouvent un vert de pin
    const clair=Math.max(0,Math.min(1,(u-.62)/.25)),vif=Math.max(...o)-Math.min(...o),pin=Math.max(0,Math.min(1,(.64-u)/.3))*Math.max(0,1-vif/40),t=[-32,12,-3];o=[o[0]+7,o[1]+1,o[2]-9];n+=clair*14-pin*10;o=o.map((v,k)=>(v*(1-pin*.8)+t[k]*pin)*(1-clair*.8));if(clair||pin)return o.map((v,k)=>n+v+[6,1,-7][k]*clair)}
  const bleu=Math.max(0,Math.min(.85,(b-r-4)/45)),vert=Math.max(0,Math.min(1,(g-Math.max(r*.97,b)-2)/25));
  const lm=lumi(mer,0),m=mer.map(v=>v-lm);
  o=o.map((v,k)=>v+(m[k]*(1.1-.35*u)-v)*bleu+vert*[4,4,-9][k]+bleu*12+(1-bleu)*(art.net?[9,1,-11]:[5,0,-11])[k]);
  return o.map(v=>n+v)}
let soir=false; // scène à contre-jour dont ciel et eau sont redessinés
function teinter(c,qui,range){
  const t=C.theme,f=C.force/100;let[r,g,b]=c,l=lumi(c,0),o=[r,g,b];
  if(t.doux)o=adoucir(c,l,range,hex(t.mer||'#a4d6d6'),soir);
  else if(t.ramp){const u=Math.max(0,Math.min(1,(l-range[0])/(range[1]-range[0]||1)))*(t.ramp.length-1),i=Math.min(t.ramp.length-2,u|0),a=hex(t.ramp[i]),z=hex(t.ramp[i+1]);o=a.map((v,k)=>v+(z[k]-v)*(u-i))}
  else{o=o.map(v=>l+(v-l)*(t.sat||1));if(t.con)o=o.map(v=>128+(v-128)*t.con);if(t.mix){const m=hex(t.mix[0]);o=o.map((v,k)=>v+(m[k]-v)*t.mix[1])}}
  o=o.map((v,k)=>c[k]+(v-c[k])*f);
  for(const a of[C.adj.all,C.adj[qui]]){
    if(a.hue)o=tourner(o,a.hue);
    const M=lumi(o,0),s=1+(a.sat||0)/100,k=1+(a.contrast||0)/100;
    o=o.map(v=>128+(M+(v-M)*s-128)*k+(a.light||0));
    if(a.warm){o[0]+=a.warm;o[2]-=a.warm}}
  return o.map(v=>Math.max(0,Math.min(255,v)))}
function table(qui,range){ // teinter() précalculé sur une grille, pour colorer chaque point d'un dessin détaillé
  const n=17,t=new Float32Array(n*n*n*3);for(let r=0,i=0;r<n;r++)for(let g=0;g<n;g++)for(let b=0;b<n;b++){const c=teinter([r*255/16,g*255/16,b*255/16],qui,range);t[i++]=c[0];t[i++]=c[1];t[i++]=c[2]}
  return(r,g,b,o)=>{r/=15.9376;g/=15.9376;b/=15.9376;const R=r|0,G=g|0,B=b|0,x=r-R,y=g-G,z=b-B,i=((R*n+G)*n+B)*3,A=n*n*3,E=n*3;
    for(let k=0;k<3;k++){const j=i+k;o[k]=((t[j]*(1-z)+t[j+3]*z)*(1-y)+(t[j+E]*(1-z)+t[j+E+3]*z)*y)*(1-x)+((t[j+A]*(1-z)+t[j+A+3]*z)*(1-y)+(t[j+A+E]*(1-z)+t[j+A+E+3]*z)*y)*x}}}
// matières de remplacement : 1 ciel, 2 mer, 3 rochers, 4 sable, 5 herbe, 6 « pas du ciel »
const MAT={1:['#8cc4cd','#f2e9c3'],2:['#4f98a0','#6fb6ba','#9fd0cc','#dcebdd'],3:['#6f645f','#948780','#b7a89b','#d6c8b7'],4:['#cbb9a0','#dccbb2','#eaddc6','#f3e9d5'],5:['#6f7f55','#93a26b','#b6bf82','#d5d79c']};
function cielDePhoto(){ // le ciel redessiné garde les couleurs du vrai, un peu éclaircies, passées par l'ambiance
  const h=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join(''),clair=(c,k)=>c.map(v=>v+(255-v)*k),t=art.teintes.map(c=>teinter(c,'back',art.range));
  const n=clair(t[4],.45);return{degrade:t.slice(0,4).map((c,i)=>h(clair(c,.12+.09*i))),nuage:h([n[0]+4,n[1],n[2]-6]),ombre:'rgba(50,45,70,.2)'}}
function eauDuCiel(){ // au couchant, l'eau répond au ciel redessiné, en plus profond
  const c=C.ciel==='teintes'&&art.teintes?cielDePhoto():Ciel.CIELS[C.ciel]||Ciel.CIELS.glaz,h=hex(c.degrade[0]),g=hex(c.degrade[1]);return h.map((v,k)=>(v*.6+g[k]*.4)*.8+[4,12,30][k])}
function forme(depart,cle){ // forme connexe de même teinte
  const m=new Uint8Array(N),pile=[depart],l=cle[depart];m[depart]=1;
  while(pile.length){const p=pile.pop(),x=p%W;for(const q of[x?p-1:-1,x<W-1?p+1:-1,p-W,p+W])if(q>=0&&q<N&&!m[q]&&cle[q]===l){m[q]=1;pile.push(q)}}
  return m}
function colorer(){
  if(vraiCiel()&&art.ciel&&!art.vrai)lireVraiCiel();
  if(C.detoure&&art.aDecouper)decouper();const coupe=C.detoure&&art.decoupe,libre=coupe&&new Uint8Array(N);
  const merDessinee=C.mer??(art.soir&&!vraiCiel()); // au couchant, une eau rose sous un ciel repeint jure : elle suit le ciel
  soir=art.soir&&!!C.theme.doux&&!vraiCiel()&&merDessinee;const range=soir?art.terre:art.range;
  const{sub,lab,pal,nf,line,tone,nuance:nu}=art,th=C.theme,cols=pal.map((c,i)=>teinter(c,i<nf?'sub':'back',range)),g0=Math.max(W,H)/1400;
  const img=new ImageData(W,H),d=img.data,mat=new Uint8Array(N);
  if(L.mat)for(let p=0;p<N;p++)if(L.mat[p*4+3]>128)mat[p]=Math.round(L.mat[p*4]/40);
  const repeint=!vraiCiel()||!!art.vrai;let bord=null,peint=null;
  if(repeint&&art.ciel)for(let p=0;p<N;p++)if(!mat[p]&&art.ciel[p])mat[p]=1;
  if(merDessinee&&art.eau)for(let p=0;p<N;p++)if(!mat[p]&&art.eau[p])mat[p]=2;
  for(let p=0;p<N;p++)if(mat[p]===6)mat[p]=0;
  const eau=dessinerMer(mat,g0);
  const q={},mc={};for(let m=2;m<=5;m++){const v=[];for(let p=0;p<N;p+=23)if(mat[p]===m)v.push(tone[p]);v.sort((a,b)=>a-b);q[m]=[.25,.6,.9].map(f=>v[v.length*f|0]||0);mc[m]=MAT[m].map(h=>teinter(hex(h),'back',[90,230]))}
  const g=MAT[1].map(h=>teinter(hex(h),'back',[90,230]));
  let bas=1;for(let p=0;p<N;p++)if(mat[p]===1)bas=p/W|0;
  const det=art.fin&&art.detail,tS=det&&table('sub',range),tF=det&&table('back',range),pt=[0,0,0];
  if(repeint&&bas>1){const v=new Uint32Array(H);let n=0,a=0;for(let p=0;p<N;p++)if(mat[p]===1){v[p/W|0]++;n++}for(bas=0;bas<H-1&&a<n*.995;bas++)a+=v[bas];
    if(vraiCiel()){const s=art.vrai,t=C.ciel==='accorde'&&table('back',art.range),c=[0,0,0];peint=new Uint8ClampedArray(N*4);for(let p=0;p<N;p++)if(mat[p]===1&&art.ciel[p]){if(t)t(s[p*3],s[p*3+1],s[p*3+2],c);else for(let k=0;k<3;k++)c[k]=s[p*3+k];for(let k=0;k<3;k++)peint[p*4+k]=c[k]}}
    else{const x=cx2(toile(W,H));Ciel.peindre(x,W,H,bas,{teinte:C.ciel==='teintes'&&art.teintes?cielDePhoto():C.ciel,nuages:C.nuages,oiseaux:C.oiseaux,graine:C.graine,soleil:C.soleil!==false&&art.soleil});peint=x.getImageData(0,0,W,H).data}
    const f=new Float32Array(N);for(let p=0;p<N;p++)f[p]=mat[p]===1?1:0;bord=flou(f,4*g0,2)}
  for(let p=0;p<N;p++){const o=p*4,m=mat[p];let r,v,b;
    if(m===2&&eau){r=eau.d[o];v=eau.d[o+1];b=eau.d[o+2]}
    else if(m===1&&peint){r=peint[o];v=peint[o+1];b=peint[o+2]}
    else if(m===1){const u=Math.min(1,(p/W|0)/bas);r=g[0][0]+(g[1][0]-g[0][0])*u;v=g[0][1]+(g[1][1]-g[0][1])*u;b=g[0][2]+(g[1][2]-g[0][2])*u}
    else if(m){const t=q[m],z=tone[p];[r,v,b]=mc[m][z>t[2]?3:z>t[1]?2:z>t[0]?1:0]}
    else{const c=cols[lab[p]],j=p*3;r=c[0];v=c[1];b=c[2];
      if(nu){const l=.3*nu[j]+.59*nu[j+1]+.11*nu[j+2];
        if(th.doux){r+=nu[j]*.75-l*.45;v+=nu[j+1]*.75-l*.45;b+=nu[j+2]*.75-l*.45}else if(th.ramp){r+=l;v+=l;b+=l}else{r+=nu[j];v+=nu[j+1];b+=nu[j+2]}}
      if(det&&det[p]>.004){const f=art.fin,k=det[p];(sub[p]?tS:tF)(f[j],f[j+1],f[j+2],pt);r+=(pt[0]-r)*k;v+=(pt[1]-v)*k;b+=(pt[2]-b)*k}}
    d[o]=r;d[o+1]=v;d[o+2]=b;d[o+3]=C.detoure&&!coupe&&!sub[p]&&!m?0:255;if(coupe&&m)libre[p]=1}
  for(const rc of C.recolors){const X=Math.round(rc.x*W),Y=Math.round(rc.y*H);if(X<0||Y<0||X>=W||Y>=H)continue; // recolorations à la main
    const s=Y*W+X,c=hex(rc.color),m=rc.all?null:forme(s,lab),l=lab[s];
    for(let p=0;p<N;p++)if(m?m[p]:lab[p]===l){d[p*4]=c[0];d[p*4+1]=c[1];d[p*4+2]=c[2];d[p*4+3]=255;if(coupe&&!sub[p])libre[p]=1}}
  if(L.paint)for(let p=0;p<N;p++)if(L.paint[p*4+3]>128){for(let k=0;k<3;k++)d[p*4+k]=L.paint[p*4+k];d[p*4+3]=255;if(coupe)libre[p]=1}
  const voile=!repeint&&art.voile;if(art.riche)adoucirBords(d);
  const encre=hex(C.encre).map(v=>art.riche?v*.55:v); // encre riche : presque noire, à peine teintée
  for(let p=0;p<N;p++){const a=line[p]/255*(voile?1-voile[p]:1)*(art.reflet?1-.6*art.reflet[p]:1)*(coupe&&coupe.ligne?Math.max(0,Math.min(1,(coupe.pres[p]-190)/45)):1);if(!a||mat[p]===1&&!(bord&&bord[p]<.98)||mat[p]===2&&eau&&eau.dedans[p]>.9)continue;const o=p*4;if(!d[o+3]){if(!sub[p])continue;d[o+3]=255}
    for(let k=0;k<3;k++)d[o+k]+=(encre[k]-d[o+k])*a}
  if(coupe)silhouette(d,encre,libre);
  const image=toile(W,H),x=cx2(image);x.putImageData(img,0,0);
  let sol=null;if(bord){const c=new ImageData(new Uint8ClampedArray(d),W,H);for(let p=0;p<N;p++)c.data[p*4+3]=mat[p]===1?line[p]:255;sol=toile(W,H);cx2(sol).putImageData(c,0,0)} // décor sans ciel, pour glisser le titre derrière
  matieres(x,mat,g0);
  return{image:livrer(image),sol:sol&&livrer(sol)}}
function adoucirBords(d){ // sans marches d'escalier : chaque point prend un peu de ses voisins, le trait vient après et reste net
  const s=new Uint8ClampedArray(d),l=W*4;for(let y=1;y<H-1;y++)for(let o=(y*W+1)*4,z=(y*W+W-1)*4;o<z;o++)d[o]=(4*s[o]+2*(s[o-4]+s[o+4]+s[o-l]+s[o+l])+s[o-l-4]+s[o-l+4]+s[o+l-4]+s[o+l+4])/16}
function dessinerMer(mat,g){ // l'eau redessinée, avec un liseré d'écume autour de ce qui y trempe
  let haut=H,n=0;const f=new Float32Array(N);for(let p=0;p<N;p++)if(mat[p]===2){n++;f[p]=1;if(p/W<haut)haut=p/W|0}
  if(n<N*.003)return null;
  const o=art.bleuEau||hex('#6fb6ba'),b=soir?hex(C.theme.mer||'#a4d6d6').map((v,k)=>v*.84+[36,80,92][k]*.16):art.soir&&!vraiCiel()&&!C.theme.ramp?eauDuCiel():teinter(o,'back',art.range),x=cx2(toile(W,H)),ecume='#fbf3dd';Mer.peindre(x,W,H,haut,{graine:C.graine,calme:art.soir,base:b,ecume,encre:C.encre});
  const d=x.getImageData(0,0,W,H).data,e=hex(ecume),i=hex(C.encre),obj=new Float32Array(N);for(let p=0;p<N;p++)obj[p]=mat[p]!==2&&mat[p]!==1&&p>=(haut+6*g)*W?1:0;
  const pres=flou(obj,(art.soir?4:9)*g,2),D=H-haut;
  for(let y=haut;y<H;y++)for(let X=0;X<W;X++){const p=y*W+X;if(!f[p]||pres[p]<.02)continue;const t=.25+.9*(y-haut)/D,z=X/g,k=pres[p]-((art.soir?.4:.2)+.09*Math.sin(z*.071+y/g*.05)+.06*Math.sin(z*.19+2)+.03*Math.sin(z*.41))/Math.min(1,.55+t*.6);
    if(k>0){const c=k<.035?i:e;for(let q=0;q<3;q++)d[p*4+q]=c[q]}}
  return{d,dedans:flou(f,2.5*g,2)}}
function matieres(x,mat,g){ // vaguelettes, grains, brins
  if(!L.mat)return;const r=rng(99),e=Math.round(18*g);x.lineCap='round';
  for(let i=0;i<N/200/(g*g);i++){const X=r()*W|0,Y=r()*H|0,m=mat[Y*W+X],k=r();if(m<3||X<e+2||X>W-e-2||mat[Y*W+X-e]!==m||mat[Y*W+X+e]!==m)continue;
    x.save();x.translate(X,Y);x.scale(g,g);x.beginPath();
    if(m===4&&i%4===0){x.strokeStyle='rgba(120,100,80,.45)';x.lineWidth=2.5;x.moveTo(-8,0);x.quadraticCurveTo(0,k<.5?4:-3,8,0)}
    else if(m===5){x.strokeStyle='rgba(58,60,40,.7)';x.lineWidth=2;x.moveTo(0,0);x.quadraticCurveTo(3,-12,(k-.5)*26,-16-k*14)}
    else if(m===3&&i%12===0){x.strokeStyle='rgba(50,44,48,.55)';x.lineWidth=2.5;x.moveTo(-15,-5);x.bezierCurveTo(-4,2,4,-5,15,5+k*7)}
    x.stroke();x.restore()}}

/* ---------- réduire (brouillon, vignettes) ---------- */
const entrer=c=>{({W,H,L,art}=c);N=W*H},contexte=()=>({W,H,L,art});
function moyenner(a,n,k,w,h,Type){const o=new Type(w*h*n);for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<n;c++){let s=0,q=0;for(let j=y*k;j<Math.min(H,y*k+k);j++)for(let i=x*k;i<Math.min(W,x*k+k);i++){s+=a[(j*W+i)*n+c];q++}o[(y*w+x)*n+c]=s/q}return o}
function piquer(a,n,k,w,h){const o=new a.constructor(w*h*n),m=k>>1;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=(Math.min(H-1,y*k+m)*W+Math.min(W-1,x*k+m))*n,t=(y*w+x)*n;for(let c=0;c<n;c++)o[t+c]=a[s+c]}return o}
function reduire(k,avecDessin){const w=Math.ceil(W/k),h=Math.ceil(H/k),l={},a=art;
  for(const n in L)if(L[n]&&(!avecDessin||n==='mat'||n==='paint'))l[n]=n==='rgb'?moyenner(L[n],4,k,w,h,Uint8ClampedArray):piquer(L[n],4,k,w,h);
  if(!avecDessin)return{W:w,H:h,L:l,art:null};
  const p=(x,n=1)=>x&&piquer(x,n,k,w,h),m=(x,n,T)=>x&&moyenner(x,n,k,w,h,T);
  return{W:w,H:h,L:l,art:{decoupe:a.decoupe&&{alpha:p(a.decoupe.alpha),ligne:m(a.decoupe.ligne,1,Uint8Array),sale:p(a.decoupe.sale),pres:p(a.decoupe.pres)},soleil:a.soleil,vrai:p(a.vrai,3),haut:a.haut/k,teintes:a.teintes,soir:a.soir,terre:a.terre,net:a.net,riche:a.riche,nature:a.nature,pal:a.pal,nf:a.nf,range:a.range,sub:p(a.sub),lab:p(a.lab),ciel:p(a.ciel),eau:p(a.eau),voile:p(a.voile),reflet:p(a.reflet),bleuEau:a.bleuEau,tone:p(a.tone),detail:p(a.detail),line:m(a.line,1,Uint8Array),nuance:m(a.nuance,3,Int8Array),fin:m(a.fin,3,Uint8ClampedArray)}}}

/* ---------- propositions de bord de mer ---------- */
function mer(){ // horizon = plus forte rupture horizontale ; sombre sous l'horizon = rochers
  const lum=art.lum,rang=[],e=Math.max(1,Math.round(6*Math.max(W,H)/1400));for(let y=0;y<H;y++){let s=0,n=0;for(let x=0;x<W;x+=6){s+=lum[y*W+x];n++}rang.push(s/n)}
  let mieux=0,hor=H*.55|0;for(let y=H*.3|0;y<H*.75;y++){const d=Math.abs(rang[y+e]-rang[y-e]);if(d>mieux){mieux=d;hor=y}}
  let som=0,n=0;for(let p=hor*W;p<N;p+=7){som+=lum[p];n++}const s=som/n*.75,l=flou(lum,3),mat=new Uint8ClampedArray(N*4);
  for(let p=0;p<N;p++){const y=p/W|0,m=l[p]<(y<hor?s*.8:s)?3:y<hor?1:y<hor+H*.09?2:4;mat[p*4]=mat[p*4+1]=mat[p*4+2]=m*40;mat[p*4+3]=255}
  return{mat,W,H}}

let cle='';
function traiter(m,rendre){
  C=m.couleur||C;
  if(m.type==='dessin'){
    if(plein)entrer(plein);
    if(m.W!==W||m.H!==H){W=m.W;H=m.H;N=W*H;L={}}else L={...L};
    Object.assign(L,m.couches);
    if(m.cle!==cle){cle='';plein=null;reduits={};
      if(m.brouillon){const c={W,H,L,art:null};entrer(reduire(2,false));dessiner(m.dessin,m.haut/2,m.ciel);rendre({id:m.id,etape:'brouillon',...colorer()});entrer(c)}
      dessiner(m.dessin,m.haut,m.ciel);cle=m.cle}
    plein=contexte();reduits={};rendre({id:m.id,etape:'final',...colorer()})}
  else if(m.type==='couleur'){const k=m.reduire||1;entrer(plein);if(C.detoure&&art.aDecouper){decouper();reduits={}}if(vraiCiel()&&art.ciel&&!art.vrai){lireVraiCiel();reduits={}}if(k>1){reduits[k]=reduits[k]||reduire(k,true);entrer(reduits[k])}rendre({id:m.id,etape:'final',...colorer()});entrer(plein)}
  else if(m.type==='mer'){entrer(plein);rendre({id:m.id,etape:'final',...mer()})}}
return{traiter}
})();
if(typeof document==='undefined'){
  onmessage=e=>{try{Atelier.traiter(e.data,r=>postMessage(r,[r.image,r.sol,r.mat&&r.mat.buffer].filter(Boolean)))}catch(err){postMessage({id:e.data.id,erreur:String(err&&err.message||err)})}};
  postMessage({pret:true})}
