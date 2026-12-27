/* Encre riche : tout le détail de la photo, dessiné. Des couleurs franches en petites formes nettes,
   et une encre noire qui s'épaissit du côté de l'ombre, comme à la plume. Indépendant de la page.
     1. eclairer()   ouvre les ombres et relève le relief, sans voile gris
     2. former()     chaque feuille, chaque facette devient une petite forme nette
     3. encrer()     trait à l'encre, noirs pleins dans les creux ; ni anneaux ni poussières          */
const Gravure=(()=>{
const borne=(v,a,b)=>v<a?a:v>b?b:v;
function eclairer([L,A,B],W,H,g,flou){
  const N=W*H,b=flou(L,W,H,38*g),m=flou(L,W,H,7*g),l=new Float32Array(N),a=new Float32Array(N),c=new Float32Array(N);
  for(let p=0;p<N;p++){const base=b[p]+(64-b[p])*.4,v=borne(base+(m[p]-b[p])*1.05+(L[p]-m[p])*1.3,0,100),k=1.12*(v+18)/(L[p]+18);l[p]=v;const s=borne(k,.9,B[p]<0?1.45-Math.min(1,-B[p]/3)*.4:1.45);a[p]=A[p]*s;c[p]=B[p]*s}
  return[l,a,c]}
function former(c,W,H,u,outils){
  const{courant,lisser,trancher}=outils,N=W*H;let s=lisser(c,W,H,courant(c,W,H,u),1.9*u+.6,6,1);
  s=trancher(s,W,H,Math.max(1,.8*u),Math.round(2+1.5*u),new Float32Array(N));return lisser(s,W,H,courant(s,W,H,1.2*u),1.6*u+.6,5,1)}
// l'image moins son flou, relue le long du trait ; force : épaisseur ; quantite 0-10
function encrer(s,W,H,u,force,quantite,outils){
  const{courant,flou,dog}=outils,N=W*H,fl=courant(s,W,H,1.8*u),ep=(.62+force*.13)*u,fin=dog(s[0],W,H,fl,ep,ep*7),gros=dog(flou(s[0],W,H,2.2*u),W,H,courant(s,W,H,5*u),ep*2.4,ep*9);
  const t=new Float32Array(N),l=flou(s[0],W,H,2.5*u),s1=2.6-quantite*.15;
  for(let y=1;y<H-1;y++)for(let x=1,p=y*W+1;x<W-1;x++,p++){
    // lumière en haut à gauche : trait mince de ce côté, plein de l'autre
    const gx=l[p+1]-l[p-1],gy=l[p+W]-l[p-W],n=Math.hypot(gx,gy)+.15,cote=(-gx*.6-gy*.8)/n,w=.72+.42*cote,noir=borne((17-l[p])/9,0,1);
    t[p]=Math.max(borne((-fin[p]*w-s1*.62)/1.3,0,1),borne((-gros[p]*(.85+.25*cote)-s1*.8)/1.6,0,1),noir)}
  return t}
function nettoyer(t,W,H,u){ // un trait est long ; un point ou un petit anneau n'est que du grain
  const N=W*H,vu=new Uint8Array(N),pile=new Int32Array(N);
  for(let s=0;s<N;s++){if(vu[s]||t[s]<.3)continue;let n=1,i=0,x0=W,x1=0,y0=H,y1=0;pile[0]=s;vu[s]=1;
    while(i<n){const p=pile[i++],x=p%W,y=p/W|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const X=x+a,Y=y+b,q=Y*W+X;if(X>=0&&Y>=0&&X<W&&Y<H&&!vu[q]&&t[q]>=.3){vu[q]=1;pile[n++]=q}}}
    const d=Math.hypot(x1-x0,y1-y0);if(d<9*u){const k=borne((d/u-5)/4,0,1)*.7;for(let j=0;j<n;j++)t[pile[j]]*=k}}
  return t}
function dessiner(brut,W,H,g,u,o,outils){
  const N=W*H,c=former(eclairer(brut,W,H,g,outils.flou),W,H,u,outils),fin=new Uint8ClampedArray(N*3),pas=7;
  const t=o.trait?nettoyer(encrer(c,W,H,u,o.trait,o.finesse,outils),W,H,u):new Float32Array(N);
  for(let p=0;p<N;p++){const l=c[0][p],q=Math.round(l/pas)*pas,v=q+pas/2*Math.tanh(2.6*(l-q)/pas),k=outils.versRgb(l*.3+v*.7,c[1][p],c[2][p]);fin[p*3]=k[0];fin[p*3+1]=k[1];fin[p*3+2]=k[2]}
  return{fin,trait:t}}
return{dessiner}
})();
