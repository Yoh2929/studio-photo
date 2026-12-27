/* Matière : feuillages, mousses, herbes, lichens. Suivre chaque bord y donne du bruit, et recopier la photo un effet de filtre.
   Un illustrateur pose de grandes masses, puis découpe les feuilles au bord des tons. Indépendant de la page.
     1. reperer()    où l'image n'est que matière foisonnante (carte 0-1)
     2. decouper()   feuillage en quatre tons, et feuilles à poser sur leurs bords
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
function reperer([L,A,B],W,H,g,flou,ajout=0){
  const N=W*H,l=flou(L,W,H,4*g),e=new Float32Array(N),a=new Float32Array(N),{accord}=sens(flou(L,W,H,g,1),W,H,5*g,flou);
  for(let p=0;p<N;p++){e[p]=Math.min(14,Math.abs(L[p]-l[p]));a[p]=e[p]*accord[p]}
  const d=flou(e,W,H,20*g),c=flou(a,W,H,20*g),m=new Float32Array(N);
  for(let p=0;p<N;p++)m[p]=borne((d[p]-2)/1.6,0,1)*borne((.62-c[p]/(d[p]+.01))/.14,0,1);
  const va=flou(A,W,H,12*g),vb=flou(B,W,H,12*g),vert=new Float32Array(N);let n=0;
  for(let p=0;p<N;p++){const c=Math.hypot(va[p],vb[p]),h=Math.atan2(vb[p],va[p])*180/Math.PI,k=borne((h-88)/14,0,1)*borne((165-h)/12,0,1);
    vert[p]=Math.max(k*borne((c-3)/2,0,1),borne((h-52)/8,0,1)*borne((100-h)/8,0,1)*borne((c-9)/3,0,1));if(p>=ajout*W)n+=vert[p]*m[p]}
  const nature=borne((n/(N-ajout*W)-.22)/.15,0,1);for(let p=0;p<N;p++)m[p]*=Math.max(nature,vert[p]);
  const f=flou(m,W,H,7*g);for(let p=0;p<N;p++)f[p]=borne(f[p]*2-.5,0,1);
  const fa=flou(A,W,H,4*g),fb=flou(B,W,H,4*g),v=new Float32Array(N);for(let p=0;p<N;p++){const h=Math.atan2(fb[p],fa[p])*180/Math.PI,c=Math.hypot(fa[p],fb[p]);v[p]=f[p]*(h>0&&h<170?borne((h-113)/6,0,1)*borne((c-2.5)/2,0,1):0)}
  f.feuille=flou(v,W,H,4*g);f.nature=nature;return f}
// un bord ne mérite un trait dans la matière que s'il sépare deux masses : on le cherche sur une image très adoucie
function masses(c,W,H,g,flou){
  const N=W*H,o=new Float32Array(N),D=Math.max(2,Math.round(6*g)),s=c.map(v=>flou(v,W,H,5*g));
  for(let y=D;y<H-D;y++)for(let x=D,p=y*W+D;x<W-D;x++,p++){let e=0;for(let i=0;i<3;i++){const k=i?2:1,v=s[i],a=v[p+D]-v[p-D],b=v[p+D*W]-v[p-D*W];e+=k*(a*a+b*b)}o[p]=borne((Math.sqrt(e)-10)/7,0,1)}
  return o}
// troncs et branches : longs, sombres, qui filent dans un seul sens ; l'axe est encré même en plein feuillage
function branches(L,W,H,g,carte,flou,noter){
  const N=W*H,a=flou(L,W,H,1.6*g),b=flou(L,W,H,9*g),{accord}=sens(a,W,H,7*g,flou);
  for(let p=0;p<N;p++){if(carte[p]<.3)continue;const v=borne((b[p]-a[p]-7)/6,0,1)*borne((accord[p]-.6)/.15,0,1);if(v>.2)noter(p,v)}}
// feuillage découpé : quatre verts francs, du creux à la lumière, et des feuilles qui dépassent à chaque changement de ton.
// remplace dans lisse les couleurs du feuillage ; renvoie les feuilles à poser
function decouper(c,lisse,W,H,g,carte,flou){
  const N=W*H,F=carte.feuille,l=flou(c[0],W,H,4.5*g),v=[],niv=new Int8Array(N).fill(-1),s=[0,1,2,3].map(()=>[0,0,0,0]),alea=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
  for(let p=0;p<N;p+=13)if(F[p]>.5)v.push(l[p]);if(v.length<N/13*.002)return[];v.sort((a,b)=>a-b);const q=[.22,.52,.8].map(f=>v[v.length*f|0]);
  for(let p=0;p<N;p++)if(F[p]>.5){const k=niv[p]=l[p]<q[0]?0:l[p]<q[1]?1:l[p]<q[2]?2:3,m=s[k];for(let i=0;i<3;i++)m[i]+=c[i][p];m[3]++}
  const ton=s.map(m=>m.slice(0,3).map(q=>q/(m[3]||1))),mL=(ton[1][0]+ton[2][0])/2;ton.forEach((t,k)=>{t[0]=mL+(k-1.5)*Math.max(9,(ton[3][0]-ton[0][0])/3)});
  for(let p=0;p<N;p++)if(niv[p]>=0)for(let i=0;i<3;i++)lisse[i][p]=ton[niv[p]][i];
  const out=[],pas=6.5*g,D=5*g;for(let j=1;j*pas<H-D;j++)for(let i=1;i*pas<W-D;i++){const x=Math.round((i+alea(i,j)*.7)*pas),y=Math.round((j+alea(j,i)*.7)*pas),p=y*W+x,k=niv[p];if(k<0||x>=W-D||y>=H-D)continue;
    let ox=0,oy=0;for(let a=0;a<8;a++){const u=Math.cos(a*Math.PI/4),w=Math.sin(a*Math.PI/4),n=niv[Math.round(y+w*D)*W+Math.round(x+u*D)];if(n<k){ox+=u;oy+=w}}
    if(!ox&&!oy){if(k<3&&k>0&&alea(x,y)<.06)out.push({x,y,a:alea(y,x)*3.1,l:13*g,e:5.5*g,k:k+.5,c:ton[k+1]});continue}
    const a=Math.atan2(oy,ox)+(alea(x+1,y)-.5)*1.5,L=(13+7*alea(x,y+1))*g;out.push({x:x+Math.cos(a)*L*.3,y:y+Math.sin(a)*L*.3,a,l:L,e:L*.42,k,c:ton[k]})}
  return out.sort((a,b)=>a.k-b.k)}
// feuille : une amande posée d'un geste, une couleur franche, sans dégradé
function peindre(x,liste,rgb){
  for(const q of liste){const v=rgb(...q.c),u=Math.cos(q.a),w=Math.sin(q.a),l=q.l/2,e=q.e;
    x.fillStyle=`rgb(${v.map(Math.round)})`;x.beginPath();x.moveTo(q.x-u*l,q.y-w*l);x.quadraticCurveTo(q.x-w*e,q.y+u*e,q.x+u*l,q.y+w*l);x.quadraticCurveTo(q.x+w*e,q.y-u*e,q.x-u*l,q.y-w*l);x.fill()}}
return{reperer,masses,branches,decouper,peindre}
})();
