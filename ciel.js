/* Ciel d'affiche : repère le ciel d'une photo, puis le repeint (dégradé, nuages découpés, oiseaux).
   Indépendant de la page, comme moteur.js dont il reprend les couleurs perceptuelles.            */
const Ciel=(()=>{
const borne=(v,a,b)=>v<a?a:v>b?b:v,alea=g=>()=>(g=g*16807%2147483647)/2147483647;

/* ---------- repérer ---------- */
function reduireCanal(l,W,H,k){ // une carte de la lecture du paysage, ramenée à 320 points de large, de 0 à 1
  const w=320,s=W/w,h=Math.round(H/s),o=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)o[y*w+x]=l[(Math.min(H-1,(y+.5)*s|0)*W+Math.min(W-1,(x+.5)*s|0))*4+k]/255;return o}
function deLecture(lu,m,w,h){ // garde les zones dont le cœur est sûr. Renvoie la largeur de ciel en haut de l'image
  const n=w*h,vu=new Uint8Array(n);for(let s=0;s<n;s++){if(vu[s]||lu[s]<=.5)continue;const t=[s];vu[s]=1;let sur=0;
    for(let i=0;i<t.length;i++){const p=t[i],x=p%w;if(lu[p]>.85)sur++;for(const q of[x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<n&&!vu[q]&&lu[q]>.5){vu[q]=1;t.push(q)}}
    if(sur>t.length*.45&&t.length>n*.0004)for(const p of t)m[p]=1}
  let c=0;for(let x=0;x<w;x++)c+=m[x];return c}
// L'horizon marin est une ligne droite. Là où la lecture hésite entre ciel et mer de même couleur, on cherche cette ligne :
// au-dessus c'est du ciel, au-dessous de l'eau. Corrige lieux sur place ; ne fait rien si aucune ligne nette ne se dégage
function redresser(rgb,W,H,lieux){
  const w=320,s=W/w,h=Math.round(H/s),R=reduireCanal(lieux,W,H,0),G=reduireCanal(lieux,W,H,1),K=[0,1,2].map(()=>new Float32Array(w*h)),pas=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,g=0,b=0,c=0;const x1=Math.min(W,(x+1)*s),y1=Math.min(H,(y+1)*s);for(let Y=y*s|0;Y<y1;Y++)for(let X=x*s|0;X<x1;X+=2){const o=(Y*W+X)*4;r+=rgb[o];g+=rgb[o+1];b+=rgb[o+2];c++}
    const k=Moteur.versOk(r/c,g/c,b/c);for(let i=0;i<3;i++)K[i][y*w+x]=k[i]}
  // les endroits où la lecture passe du ciel à l'eau disent à peu près où chercher
  for(let x=0;x<w;x++)for(let y=2;y<h-3;y++)if(R[y*w+x]>.5&&(G[(y+1)*w+x]>.5||G[(y+2)*w+x]>.5||G[(y+3)*w+x]>.5)){pas.push(y);break}
  if(pas.length<w*.06)return null;pas.sort((a,b)=>a-b);
  const y0=Math.max(4,pas[pas.length*.1|0]-h*.03),y1=Math.min(h-5,pas[pas.length*.9|0]+h*.03);let top=null;
  for(let y=y0|0;y<=y1;y++)for(let d=-6;d<=6;d++){let n=0;const v=[0,0,0],u=[];
    for(let x=0;x<w;x++){const Y=Math.round(y+d*(x/w-.5));if(Y<4||Y>h-5)continue;const p=Y*w+x;if(R[p-2*w]+G[p-2*w]<.6||R[p+2*w]+G[p+2*w]<.6)continue;
      const e=K.map((f,i)=>((f[p+w]+f[p+2*w])-(f[p-w]+f[p-2*w]))/2*(i?1.5:1));if(Math.abs(e[0])>25)continue;n++;for(let i=0;i<3;i++)v[i]+=e[i];u.push(e)}
    if(n<w*.25)continue;const m=v.map(q=>q/n),f=Math.hypot(...m);let ok=0;for(const e of u)if(e[0]*m[0]+e[1]*m[1]+e[2]*m[2]>f*f*.35)ok++;const note=f*ok/n;
    if(!top||note>top.note)top={note,y,d,f,ok:ok/n,n}}
  if(!top||top.f<2.2||top.ok<.6)return null;
  for(let x=0;x<W;x++){const Y=(top.y+.5+top.d*(x/W-.5))*s;for(let y=0;y<H;y++){const o=(y*W+x)*4,t=lieux[o]+lieux[o+1];if(y<Y){lieux[o]=t;lieux[o+1]=0}else{lieux[o]=0;lieux[o+1]=t}}}
  return top}
// Le soleil dans le cadre : un point très clair, entouré d'une lueur chaude, dans le ciel ou contre lui. Renvoie sa place (0 à 1) ou null.
// Sa lueur mord sur ce qui est devant : elle est rendue au ciel dans lieux
function soleil(rgb,W,H,lieux){
  const w=320,s=W/w,h=Math.round(H/s),n=w*h,R=reduireCanal(lieux,W,H,0),K=[0,1,2].map(()=>new Float32Array(n));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=(Math.min(H-1,(y+.5)*s|0)*W+Math.min(W-1,(x+.5)*s|0))*4,k=Moteur.versOk(rgb[o],rgb[o+1],rgb[o+2]);for(let i=0;i<3;i++)K[i][y*w+x]=k[i]}
  const [l,a,b]=K.map(f=>Moteur.flou(f,w,h,2,1)),pres=Moteur.flou(R,w,h,5);let m=-1;for(let p=0;p<n;p++)if(pres[p]>.3&&(m<0||l[p]>l[m]))m=p;
  if(m<0||l[m]<93||a[m]+b[m]<2)return null;
  const X=m%w,Y=m/w|0,anneau=r=>{let c=0,L=0,T=0;for(let i=0;i<24;i++){const x=X+r*Math.cos(i*Math.PI/23)|0,y=Y-r*Math.sin(i*Math.PI/23)|0;if(x<0||y<0||x>=w||R[y*w+x]<.5)continue;c++;L+=l[y*w+x];T+=a[y*w+x]+b[y*w+x]}return c>7?[L/c,T/c]:null},u=anneau(9),v=anneau(24);
  if(!u||!v||l[m]-u[0]<7||l[m]-v[0]<12||u[1]<5)return null;
  const t=[m],vu=new Uint8Array(n);vu[m]=1;while(t.length){const p=t.pop(),x=p%w,y=p/w|0;for(const q of[x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<n&&!vu[q]&&l[q]>76&&Math.hypot(q%w-X,(q/w|0)-Y)<26){vu[q]=1;t.push(q)}}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(vu[Math.min(h-1,y/s|0)*w+Math.min(w-1,x/s|0)]){const o=(y*W+x)*4;if(lieux[o+1]<128){lieux[o]=255;lieux[o+1]=lieux[o+2]=0}}
  return{x:(X+.5)/w,y:(Y+.5)/h}}
// Renvoie un masque (1 = ciel) ou null si la photo n'en montre pas clairement.
// lieux : lecture du paysage (canal 0 = ciel, 0 à 255), à la taille W x H ; sans elle, seules les couleurs décident
function reperer(rgb,W,H,lieux,astre){ // astre : place du soleil, sa lueur n'est pas un objet
  const lu=lieux&&reduireCanal(lieux,W,H,0);
  const w=320,s=W/w,h=Math.round(H/s),n=w*h,L=new Float32Array(n),A=new Float32Array(n),B=new Float32Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){ // réduction par moyenne
    let r=0,g=0,b=0,c=0;const x1=Math.min(W,(x+1)*s),y1=Math.min(H,(y+1)*s);for(let Y=y*s|0;Y<y1;Y+=2)for(let X=x*s|0;X<x1;X+=2){const o=(Y*W+X)*4;r+=rgb[o];g+=rgb[o+1];b+=rgb[o+2];c++}
    const k=Moteur.versOk(r/c,g/c,b/c),p=y*w+x;L[p]=k[0];A[p]=k[1];B[p]=k[2]}
  const l2=Moteur.flou(L,w,h,1,1),a2=Moteur.flou(A,w,h,1,1),b2=Moteur.flou(B,w,h,1,1);
  const grain=Moteur.flou(L.map((v,p)=>Math.abs(v-l2[p])),w,h,2,1);
  const m=new Uint8Array(n),hors=[null,null,null];let haut=0,seuil=38;const large=lu?4:2;
  if(lu)haut=deLecture(lu,m,w,h);else{
  // un ciel sombre reste un ciel : le seuil de clarté suit le haut de la photo
  const haut0=Array.from(l2.subarray(0,w*Math.ceil(h*.06))).sort((a,b)=>a-b);
  seuil=borne(haut0[haut0.length*.4|0]-14,38,60);const possible=new Uint8Array(n);
  for(let p=0;p<n;p++){const l=l2[p],a=a2[p],b=b2[p],vert=a<-2&&b>0,bleu=b<1.5;
    possible[p]=!vert&&grain[p]<2.6&&(bleu?l>seuil:l>74&&b<13&&a>-1.5)?1:0}
  // ligne d'horizon : le plus long bord droit presque horizontal, sinon le ciel coulerait dans la mer
  const saut=(x,y)=>{const p=y*w+x;return y<3||y>=h-3?0:Math.hypot(l2[p-2*w]-l2[p+2*w],1.5*(a2[p-2*w]-a2[p+2*w]),1.5*(b2[p-2*w]-b2[p+2*w]))*Math.sign(l2[p-2*w]-l2[p+2*w])};
  const top=[0,0,0]; // meilleur bord à gauche, au centre, à droite
  for(let y=h*.2|0;y<h*.85;y++)for(let d=-4;d<=4;d+=2){let deb=0,som=0;
    const fin=x=>{const c=x-deb;if(c>=w*.1){const v=som/c*Math.sqrt(c);const z=borne((deb+x)/2/w*3|0,0,2);if(v>top[z]){top[z]=v;hors[z]={y,d,x0:deb,x1:x-1}}}};
    for(let x=0;x<=w;x++){const Y=Math.round(y+d*x/w),v=x<w?saut(x,Y):-1,net=v>1.6&&v>=Math.max(saut(x,Y-3),saut(x,Y+3));if(net){if(!som)deb=x;som+=v}else{if(som)fin(x);som=0}}}
  const mur=new Uint8Array(n);
  for(const hor of hors)if(hor){let{x0,x1}=hor;const v=x=>saut(x,Math.round(hor.y+hor.d*x/w));while(x0>0&&v(x0-1)>.5)x0--;while(x1<w-1&&v(x1+1)>.5)x1++;
    if(x0<w*.05)x0=0;if(x1>w*.95)x1=w-1;
    for(let x=x0;x<=x1;x++){const Y=Math.round(hor.y+hor.d*x/w);mur[Y*w+x]=1;if(Y+1<h)mur[(Y+1)*w+x]=1}}
  // le ciel est ce qui touche le haut de l'image sans franchir de bord franc vers plus sombre, ni vers plus chaud sans être plus clair (un mur ; un nuage, lui, est plus clair)
  const pile=[];
  for(let x=0;x<w;x++)if(possible[x]){m[x]=1;pile.push(x);haut++}
  const mural=(p,q)=>{const u=q-4*(q-p);return u>=0&&u<n&&m[u]&&b2[q]-b2[u]>3.5&&l2[q]<l2[u]+5};
  while(pile.length){const p=pile.pop(),x=p%w;for(const q of[x?p-1:-1,x<w-1?p+1:-1,p-w,p+w]){if(q<0||q>=n||m[q]||mur[q]||!possible[q]||l2[p]-l2[q]>7||mural(p,q))continue;m[q]=1;pile.push(q)}}
  // rebouche les petits trous (nuage sombre, grain), garde les vrais objets
  const vu=new Uint8Array(n);for(let s0=0;s0<n;s0++){if(m[s0]||vu[s0])continue;const t=[s0];vu[s0]=1;let bord=false,sombre=0;for(let i=0;i<t.length;i++){const p=t[i],x=p%w;if(l2[p]<seuil-4)sombre++;if(p>=n-w)bord=true;for(const q of[x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<n&&!m[q]&&!vu[q]){vu[q]=1;t.push(q)}}
    if(!bord&&t.length<n*.02&&sombre<t.length*.2)for(const p of t)m[p]=1}
  }
  const med=(f,y)=>{const v=[];for(let x=0;x<w;x++)if(m[y*w+x])v.push(f[y*w+x]);v.sort((a,b)=>a-b);return v.length?v[v.length*.35|0]:null};
  if(!lu){
  // un mur clair n'est pas du ciel : on rend les zones plus chaudes et pas plus claires que le ciel de leur rangée, si leur bord est franc
  const suspect=new Uint8Array(n);
  for(let y=0;y<h;y++){const mb=med(b2,y),ml=med(l2,y);if(mb===null)continue;for(let x=0;x<w;x++){const p=y*w+x;if(m[p]&&b2[p]>mb+3.5&&l2[p]<ml+6)suspect[p]=1}}
  const fait=new Uint8Array(n);for(let s0=0;s0<n;s0++){if(!suspect[s0]||fait[s0])continue;const t=[s0];fait[s0]=1;let franc=0,bc=0,mur2=0;
    for(let i=0;i<t.length;i++){const p=t[i],x=p%w;for(const[q,u]of[[x?p-1:-1,x>3?p-4:-1],[x<w-1?p+1:-1,x<w-4?p+4:-1],[p-w,p-4*w],[p+w,p+4*w]]){if(q<0||q>=n)continue;if(suspect[q]){if(!fait[q]){fait[q]=1;t.push(q)}}else if(!m[q])mur2++;else{bc++;if(u>=0&&u<n)franc+=Math.hypot(a2[p]-a2[u],b2[p]-b2[u])}}}
    if(mur2>(mur2+bc)*.25&&(!bc||franc/bc>4))for(const p of t)m[p]=0}
  // un îlot qui ne tient plus au haut de l'image reste du ciel seulement s'il en a la couleur
  const ilot=(s0,vu)=>{const t=[s0];vu[s0]=1;for(let i=0;i<t.length;i++){const p=t[i],x=p%w;for(const q of[x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<n&&m[q]&&!vu[q]){vu[q]=1;t.push(q)}}return t};
  const lie=new Uint8Array(n);for(let x=0;x<w;x++)if(m[x]&&!lie[x])ilot(x,lie);
  for(let s0=w;s0<n;s0++)if(m[s0]&&!lie[s0]){const t=ilot(s0,lie),b=t.reduce((v,p)=>v+b2[p],0)/t.length,ref=med(b2,Math.min(s0/w|0,h-1));if(b>-3||ref!==null&&b>ref+3)for(const p of t)m[p]=0}
  }
  let aire=0,couleur=0,bleu=0;for(let p=0;p<n;p++)if(m[p]){aire++;couleur+=Math.hypot(a2[p],b2[p]);if(b2[p]<-1.5)bleu++}
  const info={aire:aire/n,haut:haut/w,couleur:couleur/(aire||1),bleu:bleu/(aire||1),hors};
  // ciel de brume ou de couchant, à peine teinté : il occupe tout le haut de l'image et reste un rien froid, là où un mur gris est neutre ou chaud
  let froid=0;for(let p=0;p<n;p++)if(m[p]&&b2[p]<-.3)froid++;const pale=haut>w*.95&&aire>n*.25&&froid>aire*.2;
  if(lu?aire<n*.004:aire<n*.06||haut<w*.4||bleu<aire*.3&&!pale)return{masque:null,info};
  // bord précis : dans une bande étroite, chaque pixel rejoint le côté dont il a la couleur
  const N=W*H,out=new Uint8Array(N),moy=(f,k)=>{const a=new Float32Array(n),c=new Float32Array(n);for(let p=0;p<n;p++)if(m[p]===k){a[p]=f[p];c[p]=1}const u=Moteur.flou(a,w,h,3+large),v=Moteur.flou(c,w,h,3+large);return u.map((q,p)=>v[p]>.001?q/v[p]:-999)};
  const C=[moy(L,1),moy(A,1),moy(B,1)],T=[moy(L,0),moy(A,0),moy(B,0)],dens=Moteur.flou(Float32Array.from(m),w,h,large,1);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=y*W+x,q=Math.min(h-1,y/s|0)*w+Math.min(w-1,x/s|0);
    if(dens[q]>.99){out[p]=1;continue}if(dens[q]<.01)continue;
    const o=p*4,k=Moteur.versOk(rgb[o],rgb[o+1],rgb[o+2]),d=F=>(k[0]-F[0][q])**2+2*(k[1]-F[1][q])**2+2*(k[2]-F[2][q])**2;const u=lu?lu[q]:.5;out[p]=d(C)*(1.15-u)<d(T)*(.15+u)?1:0} // une lecture sûre pèse plus que la couleur : la lueur du soleil n'est pas un rocher
  // mâts, drapeaux, fils : ce qui se détache net du ciel et tient à un objet reste
  const e=Math.max(2,Math.round(W/210)),cand=new Uint8Array(N),fil=new Uint8Array(N),LL=new Float32Array(N),BB=new Float32Array(N);
  for(let p=0;p<N;p++)if(out[p]){const o=p*4,k=Moteur.versOk(rgb[o],rgb[o+1],rgb[o+2]);LL[p]=k[0];BB[p]=k[1]+k[2]}
  const rang=[];for(let y=0;y<h;y++){const a=med(a2,y),b=med(b2,y);rang.push(a===null?999:a+b)}
  for(let y=0;y<H;y++)for(let x=e;x<W-e;x++){const p=y*W+x;if(!out[p]||astre&&LL[p]>70&&Math.hypot(x-astre.x*W,y-astre.y*H)<W*.1)continue;const q=Math.min(h-1,y/s|0)*w+Math.min(w-1,x/s|0),g=p-e,d=p+e;
    const mince=fil[p]=out[g]&&out[d]&&Math.abs(LL[g]-LL[d])<4&&Math.abs(BB[g]-BB[d])<4&&(Math.abs(LL[p]-(LL[g]+LL[d])/2)>9||BB[p]-(BB[g]+BB[d])/2>7);
    const f=x-3*e,j=x+3*e,drapeau=f>=0&&j<W&&out[p-3*e]&&out[p+3*e]&&Math.abs(LL[p-3*e]-LL[p+3*e])<4&&LL[p]-(LL[p-3*e]+LL[p+3*e])/2>9;
    if(mince||drapeau||C[0][q]>-900&&(LL[p]<C[0][q]-13||BB[p]>Math.min(C[1][q]+C[2][q],rang[q/w|0])+(m[q]?6.5:4)&&LL[p]<C[0][q]+(m[q]?10:14)))cand[p]=1}
  // un objet est petit et net ; un nuage est large ou fondu
  const vus=new Uint8Array(N);for(let s0=0;s0<N;s0++){if(!cand[s0]||vus[s0])continue;const t=[s0];vus[s0]=1;let bc=0,franc=0,fins=0,plein=0;
    for(let i=0;i<t.length;i++){const p=t[i],x=p%W;fins+=fil[p];if(cand[p-3]&&cand[p+3]&&cand[p-3*W]&&cand[p+3*W])plein++;for(const[q,u]of[[x?p-1:-1,x>=e?p-e:-1],[x<W-1?p+1:-1,x<W-e?p+e:-1],[p-W,p-e*W],[p+W,p+e*W]]){if(q<0||q>=N)continue;if(cand[q]){if(!vus[q]){vus[q]=1;t.push(q)}}else if(out[q]&&u>=0&&u<N&&out[u]){bc++;franc+=Math.abs(LL[p]-LL[u])+Math.abs(BB[p]-BB[u])}}}
    if(t.length>N*.006||!fins&&t.length<16*(W/1050)**2||bc&&franc/bc<7||!plein&&fins<t.length*.3)for(const p of t)cand[p]=0}
  const tas=[],pris=new Uint8Array(N),g=5;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=y*W+x;if(!out[p]&&(y&&out[p-W]||x&&out[p-1]||x<W-1&&out[p+1])){pris[p]=1;tas.push(p)}}
  while(tas.length){const p=tas.pop(),x=p%W,y=p/W|0;for(let j=-g;j<=g;j++)for(let i=-g;i<=g;i++){const X=x+i,Y=y+j,q=Y*W+X;if(X>=0&&Y>=0&&X<W&&Y<H&&cand[q]&&!pris[q]){pris[q]=1;tas.push(q)}}}
  const objet=new Uint8Array(N);for(let p=0;p<N;p++)if(pris[p]&&cand[p]){out[p]=0;objet[p]=fil[p]?2:1}
  // les éclats de ciel coincés contre un objet (entre les barreaux, le long d'un mur sombre) rejoignent le ciel s'ils en ont exactement la couleur
  let front=[];for(let p=W;p<N-W;p++)if(out[p]&&!(out[p-1]&&out[p+1]&&out[p-W]&&out[p+W]))front.push(p);
  for(let t=0;t<12*W/1050&&front.length;t++){const suite=[];for(const p of front){const x=p%W;for(const r of[x?p-1:-1,x<W-1?p+1:-1,p-W,p+W]){if(r<0||r>=N||out[r]||objet[r]===2)continue;
      const q=Math.min(h-1,(r/W|0)/s|0)*w+Math.min(w-1,(r%W)/s|0),o=r*4,k=Moteur.versOk(rgb[o],rgb[o+1],rgb[o+2]);if(C[0][q]<-900||(k[0]-C[0][q])**2/2+2*(k[1]-C[1][q])**2+2*(k[2]-C[2][q])**2>14)continue;out[r]=1;objet[r]=0;suite.push(r)}}front=suite}
  // le ciel passe un peu sous le trait de contour : pas de liseré clair entre les deux
  for(let y=0;y<H;y++)for(let x=e;x<W-e;x++){const p=y*W+x;if(!out[p]&&!objet[p]&&out[p-e]&&out[p+e])objet[p]=2} // rien de fin ne s'efface
  // les petites coupures d'un mât ou d'un drapeau pâle se referment
  const trou=Math.round(9*W/1050),fermer=(p,pas,n)=>{let der=-99;for(let i=0;i<n;i++,p+=pas){if(!objet[p])continue;if(i-der>1&&i-der<=(pas>1?trou:trou>>1))for(let j=1;j<i-der;j++){const q=p-j*pas;if(out[q]){out[q]=0;objet[q]=pas>1&&objet[p]===2?2:1}}der=i}};
  for(let x=0;x<W;x++)fermer(x,W,H);for(let y=0;y<H;y++)fermer(y*W,1,W);
  const lis=Moteur.flou(Float32Array.from(out),W,H,2.2*Math.max(W,H)/1400);for(let p=0;p<N;p++)out[p]=lis[p]>.2&&!objet[p]?1:0;
  return{masque:out,objet,info}}

/* ---------- peindre ---------- */
function teintes(rgb,W,H,m){ // les couleurs du ciel de la photo, de haut en bas, puis celle de ses nuages clairs ; null sans ciel
  const v=[];for(let p=0;p<W*H;p+=7)if(m[p])v.push(p);if(v.length<200)return null;
  const moy=l=>{const s=[0,0,0];for(const p of l)for(let k=0;k<3;k++)s[k]+=rgb[p*4+k];return s.map(q=>q/l.length)},lum=p=>.3*rgb[p*4]+.59*rgb[p*4+1]+.11*rgb[p*4+2],o=[];
  // dans chaque bande, la teinte de fond : ni les nuages les plus clairs ni les plus sombres
  for(let i=0;i<4;i++){const l=v.slice(v.length*i/4|0,v.length*(i+1)/4|0).sort((a,b)=>lum(a)-lum(b));o.push(moy(l.slice(l.length*.3|0,Math.max(1+l.length*.3|0,l.length*.75|0))))}
  v.sort((a,b)=>lum(a)-lum(b));return[...o,moy(v.slice(v.length*.95|0))]}

const CIELS={
  glaz:{nom:'Glaz',degrade:['#a6d0ba','#bcdabd','#dce5c2','#f5ecc6'],nuage:'#fbeecb',ombre:'rgba(70,95,85,.22)'},
  rose:{nom:'Rose',degrade:['#ecbcbe','#f1cdbf','#f8dfc1','#fbecc9'],nuage:'#fdf0cd',ombre:'rgba(120,75,70,.2)'},
  bleu:{nom:'Bleu du soir',degrade:['#7c98ac','#a3b3bb','#d3cfc0','#f2d8b2'],nuage:'#fbeecb',ombre:'rgba(50,60,80,.25)'},
  azur:{nom:'Bleu ciel',degrade:['#aed3da','#bcdcdd','#d9e2cf','#f3e8c8'],nuage:'#fcefcd',ombre:'rgba(60,85,100,.22)'},
  pur:{nom:'Bleu pur',degrade:['#8db8e4','#a5d0ef','#c0e3f3','#d9eef0'],nuage:'#ffffff',ombre:null},
  vif:{nom:'Bleu vif',degrade:['#3f97e6','#6cb6f2','#a4d8f8','#e2f3f6'],nuage:'#ffffff',ombre:'rgba(20,50,110,.3)'},
  pastel:{nom:'Pastel',degrade:['#c9dcea','#dfe2ec','#f3e1e2','#fbeedf'],nuage:'#fffaf0',ombre:'rgba(110,100,130,.16)'},
  large:{nom:'Large breton',degrade:['#74b0b3','#9fc8bf','#d3d8be','#f3e8cf'],nuage:'#f8f1dc',ombre:'rgba(31,53,80,.25)'},
  couchant:{nom:'Couchant',degrade:['#7d4d70','#cf6a6c','#f2a56b','#fbdca4'],nuage:'#fbd9a8',ombre:'rgba(70,30,70,.3)',soleil:'#fff3cf'},
  pop:{nom:'Soleil pop',degrade:['#ff7a1a','#ff9d1c','#ffc81f','#ffec8a'],nuage:'#fff7d6',ombre:'rgba(216,31,111,.45)',soleil:'#fffbe6'},
  jungle:{nom:'Jungle',degrade:['#7fa053','#adb75c','#dcc371','#f5ecc4'],nuage:'#f8f1d2',ombre:'rgba(19,38,31,.25)'},
  riso:{nom:'Riso',degrade:['#7f9fe0','#b0b4de','#f3bdb7','#fdf0e2'],nuage:'#fdf3e6',ombre:'rgba(43,87,184,.4)'},
  neon:{nom:'Nuit néon',degrade:['#100d2c','#34196a','#8a2296','#e2589f'],nuage:'#c23fb0',ombre:'rgba(13,11,36,.45)',oiseau:'#f4f7c5',soleil:'#ffd7ec'},
  sepia:{nom:'Sépia',degrade:['#c2a47e','#d2b995','#e4d1b1','#f5ead4'],nuage:'#faf2e0',ombre:'rgba(46,32,24,.25)'},
  gris:{nom:'Gris',degrade:['#a9a9a9','#c0c0c0','#d9d9d9','#f1f1f1'],nuage:'#fbfbfb',ombre:'rgba(20,20,20,.28)',oiseau:'#141414',soleil:'#ffffff'}
};
// un nuage découpé dans du papier : long et plat, bosses de tailles très inégales, bouts effilés
function nuage(x,cx,cy,l,haut,r){
  const pic=.2+r()*.6,prof=(u,k)=>Math.pow(Math.max(0,u<pic?u/pic:(1-u)/(1-pic)),k);
  const bord=(sens,k,amp,min)=>{const pts=[[0,0]];let u=0;while(u<1){u=Math.min(1,u+(.035+.11*r()*r()+min));pts.push([u,u<1?amp*prof(u,k)*(.72+.4*r()):0])}
    return pts.map(([a,b])=>[cx+sens*l*(a-.5),cy-sens*haut*b])};
  const trace=pts=>{for(let i=1;i<pts.length;i++){const[a,b]=pts[i-1],[c,d]=pts[i],s=c>a?-1:1,g=Math.min(Math.abs(c-a)*(.08+.6*r()*r()+.12*r()),haut*.26);x.bezierCurveTo(a-(c-a)*.06,b+s*g,c-(c-a)*.12,d+s*g*1.1,c,d)}};
  const h=bord(1,1.3,1,.01),b=bord(-1,.6,.2,.09);x.beginPath();x.moveTo(...h[0]);trace(h);x.lineTo(...b[0]);trace(b);x.closePath();x.fill()}
function oiseau(x,cx,cy,t,a){x.save();x.translate(cx,cy);x.rotate(a);x.scale(t,t);x.beginPath();x.moveTo(-10,-3);x.quadraticCurveTo(-5,-6,-1,-1);x.quadraticCurveTo(3,-8,10,-7);x.quadraticCurveTo(5,-4,2,2);x.quadraticCurveTo(0,4,-2,2);x.quadraticCurveTo(-5,-2,-10,-3);x.fill();x.restore()}
// horizon : bas du ciel, en pixels. nuages : 0 à 10. graine : change la disposition
function peindre(x,w,h,horizon,o){
  const c=typeof o.teinte==='object'?o.teinte:CIELS[o.teinte]||CIELS.glaz,g=x.createLinearGradient(0,0,0,horizon),r=alea(1000+o.graine*7919),u=Math.min(w,h*.9);
  c.degrade.forEach((q,i)=>g.addColorStop(i/3,q));x.fillStyle=g;x.fillRect(0,0,w,h);
  if(o.soleil){const X=o.soleil.x*w,Y=o.soleil.y*h,k=borne(Y/horizon,0,1)*3,i=Math.min(2,k|0),v=[1,3,5].map(j=>{const f=q=>parseInt(c.degrade[q].slice(j,j+2),16);return f(i)+(f(i+1)-f(i))*(k-i)}),clair=.3*v[0]+.59*v[1]+.11*v[2]>195;
    x.fillStyle=c.soleil||(clair?'#f8b873':'#fff0c4');for(const[r,t]of[[.105,.16],[.078,.22],[.052,1]]){x.globalAlpha=t;x.beginPath();x.arc(X,Y,u*r,0,7);x.fill()}x.globalAlpha=1}
  x.fillStyle=c.nuage;r();r();
  if(o.nuages){
    if(c.ombre){ // grand banc clair posé sur l'horizon
      x.save();x.globalAlpha=.75;for(let i=0;i<3;i++)nuage(x,w*(i*.42+.08+r()*.12),horizon+u*.03,u*(.6+r()*.25),u*(.08+r()*.1),r);x.fillRect(0,horizon+u*.02,w,h);x.restore();
      x.shadowColor=c.ombre;x.shadowOffsetX=u*.003;x.shadowOffsetY=u*.004;x.shadowBlur=u*.002}
    else{x.globalAlpha=.55;x.filter=`blur(${u*.006}px)`}
    // rangées alternées ; la bande du titre reste dégagée au centre
    const n=Math.round(o.nuages*1.2);for(let i=0;i<n;i++){const v=(i+.2+r()*.5)/n,cote=(i+(i>>1))%2,Y=horizon*(.01+.84*v),titre=Y>h*.08&&Y<h*.27,l=u*(.17+.26*r())*(1-.2*v);
      const X=titre?(cote?w*(.88+.08*r())+l/2:w*(.12-.08*r())-l/2):cote?w*(1-.42*r()):w*.42*r();nuage(x,X,Y,l,l*(.12+.13*r()),r)}
    x.shadowColor='transparent';x.globalAlpha=1;x.filter='none'}
  if(o.oiseaux){x.fillStyle=c.oiseau||'#33343c';const X=w*(.3+r()*.4),Y=horizon*(.62+r()*.08);for(let i=0;i<8;i++){const a=i*2.4,d=u*(.03+.012*i);oiseau(x,X+Math.cos(a)*d*1.3,Y+Math.sin(a)*d*.8,u*(.0006+r()*.0007),(r()-.5)*.7)}}
}
return{reperer,redresser,soleil,teintes,nuage,reduireCanal,deLecture,peindre,oiseau,CIELS}
})();
