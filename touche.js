/* Touches : feuillages, mousses, herbes, lichens. Suivre chaque bord y donne du bruit, et recopier la photo un effet de filtre.
   Un illustrateur pose des masses, puis des touches de pinceau là où la lumière accroche. Indépendant de la page.
     1. reperer()    où l'image n'est que matière foisonnante (carte 0-1)
     2. poser()      liste de touches : place, sens, taille, couleur
     3. peindre()    touches -> calque, à n'importe quelle taille                          */
const Touche=(()=>{
const borne=(v,a,b)=>v<a?a:v>b?b:v;
// sens local des formes et accord entre voisins (1 : tout va dans le même sens, 0 : fouillis)
function sens(L,W,H,r,flou){
  const N=W*H,E=new Float32Array(N),F=new Float32Array(N),G=new Float32Array(N);
  for(let y=1;y<H-1;y++)for(let p=y*W+1,e=p+W-2;p<e;p++){const x=L[p+1]-L[p-1],v=L[p+W]-L[p-W];E[p]=x*x;F[p]=x*v;G[p]=v*v}
  const e=flou(E,W,H,r),f=flou(F,W,H,r),g=flou(G,W,H,r),angle=new Float32Array(N),accord=new Float32Array(N);
  for(let p=0;p<N;p++){angle[p]=.5*Math.atan2(2*f[p],e[p]-g[p])+Math.PI/2;accord[p]=Math.min(1,Math.hypot(e[p]-g[p],2*f[p])/(Math.abs(e[p]+g[p])+.05))}
  return{angle,accord}}
// la couleur départage une haie d'un toit d'ardoise ; en pleine nature, tout ce qui foisonne compte (lichen, roche moussue)
function reperer([L,A,B],W,H,g,flou){
  const N=W*H,l=flou(L,W,H,4*g),e=new Float32Array(N),a=new Float32Array(N),{accord}=sens(flou(L,W,H,g,1),W,H,5*g,flou);
  for(let p=0;p<N;p++){e[p]=Math.min(14,Math.abs(L[p]-l[p]));a[p]=e[p]*accord[p]}
  const d=flou(e,W,H,20*g),c=flou(a,W,H,20*g),m=new Float32Array(N);
  for(let p=0;p<N;p++)m[p]=borne((d[p]-2)/1.6,0,1)*borne((.62-c[p]/(d[p]+.01))/.14,0,1);
  const va=flou(A,W,H,12*g),vb=flou(B,W,H,12*g),vert=new Float32Array(N);let n=0;
  for(let p=0;p<N;p++){const c=Math.hypot(va[p],vb[p]),h=Math.atan2(vb[p],va[p])*180/Math.PI,k=borne((h-88)/14,0,1)*borne((165-h)/12,0,1);
    vert[p]=Math.max(k*borne((c-3)/2,0,1),borne((h-52)/8,0,1)*borne((100-h)/8,0,1)*borne((c-9)/3,0,1));n+=vert[p]*m[p]}
  const nature=borne((n/N-.3)/.2,0,1);for(let p=0;p<N;p++)m[p]*=Math.max(nature,vert[p]);
  const f=flou(m,W,H,7*g);for(let p=0;p<N;p++)f[p]=borne(f[p]*2-.5,0,1);f.feuille=flou(vert,W,H,4*g);f.nature=nature;return f}
// un bord ne mérite un trait dans la matière que s'il sépare deux masses : on le cherche sur une image très adoucie
function masses(c,W,H,g,flou){
  const N=W*H,o=new Float32Array(N),D=Math.max(2,Math.round(6*g)),s=c.map(v=>flou(v,W,H,5*g));
  for(let y=D;y<H-D;y++)for(let x=D,p=y*W+D;x<W-D;x++,p++){let e=0;for(let i=0;i<3;i++){const k=i?2:1,v=s[i],a=v[p+D]-v[p-D],b=v[p+D*W]-v[p-D*W];e+=k*(a*a+b*b)}o[p]=borne((Math.sqrt(e)-10)/7,0,1)}
  return o}
// troncs et branches : longs, sombres, qui filent dans un seul sens ; l'axe est encré même en plein feuillage
function branches(L,W,H,g,carte,flou,noter){
  const N=W*H,a=flou(L,W,H,1.6*g),b=flou(L,W,H,9*g),{accord}=sens(a,W,H,7*g,flou);
  for(let p=0;p<N;p++){if(carte[p]<.3)continue;const v=borne((b[p]-a[p]-7)/6,0,1)*borne((accord[p]-.6)/.15,0,1);if(v>.2)noter(p,v)}}
// carte : matière ; garde (0-1) : importance ; tri (0-10) : sobriété. Tailles liées à l'image : aperçu et fichier final montrent les mêmes touches
function poser(c,fond,W,H,g,carte,garde,tri,flou){
  const[L,A,B]=c,out=[],alea=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
  for(const[t,part]of[[15,1],[9.5,.85],[6,.6]]){const s=t*g,a=flou(L,W,H,s*.25),b=flou(L,W,H,s*1.2),ca=flou(A,W,H,s*.3),cb=flou(B,W,H,s*.3),{angle,accord}=sens(a,W,H,s*.8,flou),pas=s*1.05;
    for(let j=0;j*pas<H;j++)for(let i=0;i*pas<W;i++){ // dans chaque case, le point le plus clair et le plus sombre de la photo
      const x0=Math.round(i*pas),y0=Math.round(j*pas),x1=Math.min(W,Math.round((i+1)*pas)),y1=Math.min(H,Math.round((j+1)*pas)),m=Math.min(H-1,(y0+y1)>>1)*W+Math.min(W-1,(x0+x1)>>1);if(carte[m]<.5)continue;
      let h=-1,hv=0,n=-1,nv=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const p=y*W+x,d=a[p]-b[p];if(d>hv){hv=d;h=p}if(d<nv){nv=d;n=p}}
      const f=carte.feuille[m]>.45,seuil=(2.6+tri*.3*(1-(garde?garde[m]:1)))/part*(f?1:1.5);
      for(const[p,v,ombre]of[[n,-nv,1],[h,hv,0]]){if(p<0||v<seuil*(ombre?1.5:1)||carte[p]<.5)continue;
        // la couleur est celle de la masse, montée ou descendue d'un ou deux tons : quelques teintes qui se répètent, comme au pot de gouache
        const x=p%W,y=p/W|0,k=accord[p],e=a[p]-fond[0][p],ton=ombre?-Math.min(2,Math.round(-e/8)):Math.min(3,Math.round(e/8));if(!ton)continue;
        const q=f?1:.72,l=s*q*(1.05+.8*k);
        out.push({x,y,a:angle[p]+(alea(x,y)-.5)*(1.3-k),l:l*(ombre?.9:1),e:s*q*(.56-.26*k),t,ombre,c:[Math.round(fond[0][p]/5)*5+ton*8,ca[p],cb[p]]})}}}
  return out.sort((a,b)=>b.ombre-a.ombre||a.c[0]-b.c[0])}
// feuille : une amande posée d'un geste, une couleur franche, sans dégradé
function peindre(x,liste,rgb){
  for(const q of liste){const v=rgb(...q.c),u=Math.cos(q.a),w=Math.sin(q.a),l=q.l/2,e=q.e;
    x.fillStyle=`rgb(${v.map(Math.round)})`;x.beginPath();x.moveTo(q.x-u*l,q.y-w*l);x.quadraticCurveTo(q.x-w*e,q.y+u*e,q.x+u*l,q.y+w*l);x.quadraticCurveTo(q.x+w*e,q.y-u*e,q.x-u*l,q.y-w*l);x.fill()}}
return{reperer,masses,branches,poser,peindre}
})();
