/* Sous-bois d'affiche : le fouillis d'arbres derrière le sujet devient une forêt dessinée en plans de brume.
   Même principe que le ciel (ciel.js) : repérer, puis peindre. Indépendant de la page.          */
const Foret=(()=>{
const borne=(v,a,b)=>v<a?a:v>b?b:v,alea=g=>()=>(g=g*16807%2147483647)/2147483647;

/* ---------- repérer ---------- */
// masque (1 = arbres du fond) ou null si le haut de la photo n'est pas un sous-bois
function reperer(rgb,W,H,ajout=0){ // ajout : rangées ajoutées au-dessus de la photo pour une affiche verticale
  const F=Moteur.flou,w=280,s=W/w,h=Math.round(H/s),n=w*h,L=new Float32Array(n),A=new Float32Array(n),B=new Float32Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,g=0,b=0,c=0;const x1=Math.min(W,(x+1)*s),y1=Math.min(H,(y+1)*s);for(let Y=y*s|0;Y<y1;Y++)for(let X=x*s|0;X<x1;X++){const o=(Y*W+X)*4;r+=rgb[o];g+=rgb[o+1];b+=rgb[o+2];c++}
    const k=Moteur.versOk(r/c,g/c,b/c),p=y*w+x;L[p]=k[0];A[p]=k[1];B[p]=k[2]}
  const sup=Math.ceil(ajout/s);
  // feuillage : vert franc, ou clair-obscur moucheté ; une roche, même moussue, est plus unie et plus jaune ou plus grise
  const a=F(A,w,h,2),b=F(B,w,h,2),l=F(L,w,h,1),l2=F(l,w,h,5),e=F(l.map((v,p)=>Math.abs(v-l2[p])),w,h,5),vert=new Float32Array(n),note=new Float32Array(n);
  for(let p=0;p<n;p++){const c=Math.hypot(a[p],b[p]),t=Math.atan2(b[p],a[p])*180/Math.PI;vert[p]=t<0||t>168||c<2.2?-.8:borne((t-117)/6,-1,1)*borne((c-1.5)/2,0,1)}
  let haut=0,vh=0,vb=0,nb=0,feuille=0;for(let p=0;p<n;p++){const c=Math.hypot(a[p],b[p]),t=Math.atan2(b[p],a[p])*180/Math.PI,y=((p/w|0)-sup)/(h-sup);if(y<0)continue;if(y<.12){haut++;if(t>50&&t<165&&c>3)feuille++;vh+=vert[p]>0}else if(y>.4){nb++;vb+=vert[p]>0}}
  const info={feuille:feuille/haut,vh:vh/haut,vb:vb/nb};
  if(feuille<haut*.6)return{masque:null,info};
  const franc=borne((vh/haut-vb/nb-.1)/.2,0,1); // le vert départage-t-il le fond du sujet ?
  const tri=Array.from(e).sort((x,y)=>x-y),m0=tri[n*.5|0];
  for(let p=0;p<n;p++)note[p]=franc*vert[p]+(1-franc)*borne((e[p]-m0)/(m0*.5),-1,1)+.35-.9*Math.max(0,(p/w|0)-sup)/(h-sup);
  note.fill(1,0,sup*w);
  // la lisière la plus plausible, colonne par colonne, sans zigzag inutile
  const cum=new Float32Array((h+1)*w);for(let x=0;x<w;x++)for(let y=0;y<h;y++)cum[(y+1)*w+x]=cum[y*w+x]+note[y*w+x];
  let V=new Float32Array(h+1),prov=[];for(let y=0;y<=h;y++)V[y]=2*cum[y*w];
  const pas=franc>.5?.45:3.5;
  for(let x=1;x<w;x++){const D=V.slice(),q=new Int16Array(h+1);for(let y=0;y<=h;y++)q[y]=y;
    for(let y=1;y<=h;y++)if(D[y-1]-pas>D[y]){D[y]=D[y-1]-pas;q[y]=q[y-1]}for(let y=h-1;y>=0;y--)if(D[y+1]-pas>D[y]){D[y]=D[y+1]-pas;q[y]=q[y+1]}
    prov.push(q);V=D.map((v,y)=>v+2*cum[y*w+x]-cum[h*w+x])}
  const bord=new Int16Array(w);let y=V.indexOf(Math.max(...V));for(let x=w-1;x>=0;x--){bord[x]=y;if(x)y=prov[x-1][y]}
  // une entaille étroite et profonde n'est pas une lisière
  {const R=Math.round(w*(franc>.5?.03:.13)),op=(t,f)=>t.map((_,x)=>{let v=t[x];for(let j=-R;j<=R;j++)if(x+j>=0&&x+j<w)v=f(v,t[x+j]);return v}),o=op(op(Array.from(bord),Math.min),Math.max);
    const l=o.map((_,x)=>{let s=0,c=0;for(let j=-6;j<=6;j++)if(o[x+j]!==undefined){s+=o[x+j];c++}return s/c});for(let x=0;x<w;x++)bord[x]=franc>.5?o[x]:l[x]}
  const m=new Float32Array(n);let aire=0;for(let x=0;x<w;x++)for(let y=0;y<bord[x];y++){m[y*w+x]=1;aire++}
  info.aire=aire/n;info.franc=franc;if(aire<n*.08)return{masque:null,info};
  // bord précis : près de la lisière, chaque point rejoint le côté dont il a la couleur
  const N=W*H,out=new Uint8Array(N),moy=(f,k)=>{const u=F(f.map((v,p)=>m[p]===k?v:0),w,h,6),v=F(m.map(q=>q===k?1:0),w,h,6);return u.map((q,p)=>v[p]>.002?q/v[p]:-999)},C=[L,A,B].map(f=>moy(f,1)),R=[L,A,B].map(f=>moy(f,0)),d=F(m,w,h,3),P=[0,1,2].map(()=>new Float32Array(N));
  for(let p=0;p<N;p++){const k=Moteur.versOk(rgb[p*4],rgb[p*4+1],rgb[p*4+2]);for(let i=0;i<3;i++)P[i][p]=k[i]}
  const g=Math.max(W,H)/1400,S=P.map(f=>F(f,W,H,2.5*g)),v=new Float32Array(N);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=y*W+x,q=Math.min(h-1,y/s|0)*w+Math.min(w-1,x/s|0);if(d[q]>.98){v[p]=1;continue}if(d[q]<.02)continue;
    const z=T=>.25*(S[0][p]-T[0][q])**2+3*(S[1][p]-T[1][q])**2+3*(S[2][p]-T[2][q])**2;v[p]=borne(.5+(z(R)-z(C))/60*franc+(d[q]-.5)*(1.4-franc),0,1)}
  const lis=F(v,W,H,5*g);for(let p=0;p<N;p++)out[p]=lis[p]>.5?1:0;
  // seul ce qui tient au haut de l'image est du fond ; les îlots rejoignent ce qui les entoure
  const lie=new Uint8Array(N),t=[];for(let x=0;x<W;x++)if(out[x]){lie[x]=1;t.push(x)}
  while(t.length){const p=t.pop(),x=p%W;for(const q of[x?p-1:-1,x<W-1?p+1:-1,p-W,p+W])if(q>=0&&q<N&&out[q]&&!lie[q]){lie[q]=1;t.push(q)}}
  const vu=lie.slice();for(let s0=0;s0<N;s0++){if(vu[s0])continue;const t=[s0];vu[s0]=1;for(let i=0;i<t.length;i++){const p=t[i],x=p%W;for(const q of[x?p-1:-1,x<W-1?p+1:-1,p-W,p+W])if(q>=0&&q<N&&!vu[q]){vu[q]=1;t.push(q)}}if(t.length<N*.0008)for(const p of t)lie[p]=1}
  return{masque:lie,info}}

/* ---------- peindre ---------- */
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mele=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),css=(c,o=1)=>`rgba(${c.map(v=>Math.round(borne(v,0,255)))},${o})`;
// houppier ou buisson découpé dans du papier : un ovale aux bosses inégales
function touffe(x,cx,cy,rx,ry,r){
  const n=Math.max(9,Math.round(11+r()*5)),pts=[];for(let i=0;i<n;i++){const a=(i+(r()-.5)*.6)/n*Math.PI*2,k=.82+r()*.3;pts.push([cx+Math.cos(a)*rx*k,cy+Math.sin(a)*ry*k,a])}
  x.beginPath();x.moveTo(pts[0][0],pts[0][1]);for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1])*(.42+r()*.2),e=(p[2]+(q[2]<p[2]?q[2]+Math.PI*2:q[2]))/2,ox=Math.cos(e)*l,oy=Math.sin(e)*l;x.bezierCurveTo(p[0]+ox,p[1]+oy,q[0]+ox,q[1]+oy,q[0],q[1])}
  x.fill();
  // des feuilles pointues dépassent du bord : on lit du feuillage, pas un nuage
  const t=Math.min(rx,ry)*.3;for(let i=0;i<n*4;i++){const j=i/4|0,f=(i%4)/4,p=pts[j],q=pts[(j+1)%n],a=Math.atan2(p[1]+(q[1]-p[1])*f-cy,p[0]+(q[0]-p[0])*f-cx)+(r()-.5)*.25,R=.98+r()*.22;feuille(x,cx+Math.cos(a)*rx*R,cy+Math.sin(a)*ry*R,a+(r()-.5)*1.5,t*(.7+r()*.6))}}
function feuille(x,X,Y,a,l){const u=Math.cos(a)*l/2,w=Math.sin(a)*l/2;x.beginPath();x.moveTo(X-u,Y-w);x.quadraticCurveTo(X-w*.95,Y+u*.95,X+u,Y+w);x.quadraticCurveTo(X+w*.95,Y-u*.95,X-u,Y-w);x.fill()}
// ruban effilé : tronc ou branche, d'une courbe à l'autre
function ruban(x,p,e0,e1){ // p : 4 points de Bézier
  const n=18,g=[],d=[];for(let i=0;i<=n;i++){const t=i/n,u=1-t,q=k=>u*u*u*p[0][k]+3*u*u*t*p[1][k]+3*u*t*t*p[2][k]+t*t*t*p[3][k],v=k=>3*u*u*(p[1][k]-p[0][k])+6*u*t*(p[2][k]-p[1][k])+3*t*t*(p[3][k]-p[2][k]),X=q(0),Y=q(1),a=v(0),b=v(1),l=Math.hypot(a,b)||1,e=(e0+(e1-e0)*t)/2;g.push([X-b/l*e,Y+a/l*e]);d.push([X+b/l*e,Y-a/l*e])}
  x.beginPath();[...g,...d.reverse()].forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.closePath();x.fill();
  return t=>{const u=1-t;return[0,1].map(k=>u*u*u*p[0][k]+3*u*u*t*p[1][k]+3*u*t*t*p[2][k]+t*t*t*p[3][k])}}
function arbre(x,X,pied,haut,e,r,feuilles,ombre){ // ombre : le côté du tronc à l'opposé de la lumière
  const c=(r()-.5)*e*3.2,H=pied-haut,pt=[[X,pied],[X+c*.4,pied-H*.3],[X-c,pied-H*.65],[X+c*.6,haut]],q=ruban(x,pt,e,e*.42);
  ruban(x,[[X,pied+e*.4],[X,pied-e*.3],[X,pied-e*.9],[X+c*.05,pied-e*2.2]],e*1.9,e*.9);
  const n=3+(r()*3|0);let cote=r()<.5?-1:1;for(let i=0;i<n;i++){const t=.42+.5*(i+r()*.6)/n,[a,b]=q(t),l=H*(.13+.13*r())*(1.25-t*.7),mo=l*(.35+r()*.5);cote=-cote;
    const f=ruban(x,[[a,b],[a+cote*l*.35,b-mo*.1],[a+cote*l*.7,b-mo*.55],[a+cote*l,b-mo]],e*.36*(1.3-t*.7),e*.06),[u,v]=f(.55);
    ruban(x,[[u,v],[u+cote*l*.1,v-l*.12],[u+cote*l*.12,v-l*.25],[u+cote*l*(.1+r()*.2),v-l*.4]],e*.14,e*.04);if(feuilles)feuilles(...f(.96),l)}
  if(ombre){x.save();x.fillStyle=ombre;ruban(x,pt.map(([a,b],i)=>[a+e*(.27-.05*i),b]),e*.42,e*.16);x.restore()}}
// lisiere(X) : hauteur où commence le premier plan. o : degrade (4 teintes du haut vers le bas), feuille (couleur du feuillage), graine, oiseaux
function peindre(x,w,h,lisiere,o){
  const r=alea(500+o.graine*6151),u=Math.min(w,h*.9),d=o.degrade.map(hex),bas=Math.max(...Array.from({length:21},(_,i)=>lisiere(i/20*w))),g=x.createLinearGradient(0,0,0,bas);r();r();
  d.forEach((q,i)=>g.addColorStop(i/3,css(q)));x.fillStyle=g;x.fillRect(0,0,w,h);
  const clair=mele(d[3],[255,250,228],.45),lx=w*(.42+r()*.16),halo=x.createRadialGradient(lx,bas*.42,0,lx,bas*.42,u*.62);halo.addColorStop(0,css(clair,.95));halo.addColorStop(.45,css(clair,.55));halo.addColorStop(1,css(clair,0));x.fillStyle=halo;x.fillRect(0,0,w,h);
  // du plus loin au plus près : la brume avale les couleurs, la bande du titre reste claire
  const plans=[{t:.16,n:15,e:.011,b:.16,c:.05},{t:.32,n:9,e:.019,b:.1,c:.055},{t:.56,n:5,e:.034,b:.055,c:.06}];
  for(const[i,q]of plans.entries()){const c=mele(d[2],o.feuille,q.t),tronc=mele(d[2],o.tronc,q.t*1.12);
    const L=X=>Math.min(lisiere(borne(X,0,w)),bas);
    for(let j=0;j<q.n;j++){let X=w*((j+.15+r()*.7)/q.n);if(i===2){X=[.05,.93,.2,.8,.995][j]*w+(r()-.5)*u*.05;if(j===3&&r()<.5)continue}
      const pied=L(X)+u*.02;x.fillStyle=css(tronc);arbre(x,X,pied,-h*.03,u*q.e*(.7+r()*.6),r,null,i?css(mele(tronc,o.tronc,.22)):null)}
    // la canopée borde le haut et retombe sur les côtés ; la plus proche est assez profonde pour porter le titre
    const k0=mele(d[2],o.feuille,[.3,.55,1][i]),cc=i===2?mele(k0,o.tronc,.5):k0,prof=h*[.27,.245,.205][i],m=11-i;
    for(let j=0;j<=m;j++){const v=j/m,cote=Math.abs(v-.5)*2,R=u*(.075+.035*r()),Y=prof*(1+.5*cote**2.6)-R*(.4+.5*r());x.fillStyle=css(cc);x.fillRect(w*v-R*1.2,-9,R*2.4,Y+9);touffe(x,w*v,Y,R*1.3,R*(.75+.3*cote),r)}
    if(i===2){ // quelques bouquets un ton plus clair, sauf derrière le titre
      for(let j=0;j<34;j++){const X=w*r(),Y=prof*(1.25*r()-.05),R=u*(.02+.025*r());if(Math.abs(X/w-.5)<.4&&Y>h*.06&&Y<h*.2)continue;x.fillStyle=css(mele(cc,o.feuille,.22+.2*r()));for(let q=0;q<9;q++){const a=r()*6.3,z=R*r();feuille(x,X+Math.cos(a)*z*1.3,Y+Math.sin(a)*z,a,R*(.5+.3*r()))}}}
    x.fillStyle=css(c);
    // sous-bois au pied, posé sur la lisière du premier plan
const k=13-i*2,c0=[];for(let j=-1;j<=k+1;j++){const X=w*(j+(r()-.5)*.6)/k,R=u*(.05+.045*r())*(1-.12*i);c0.push([X,L(X)-u*q.b*(.35+.5*r())+R*.55,R])}
    // là où la lisière plonge, des buissons intermédiaires suivent la pente
    const c1=c0.flatMap((a,j)=>{const b=c0[j+1];if(!b)return[a];const m=Math.max(1,Math.ceil(Math.abs(b[1]-a[1])/(a[2]*.8)));return Array.from({length:m},(_,z)=>[0,1,2].map(q=>a[q]+(b[q]-a[q])*z/m))});
    x.beginPath();x.moveTo(c1[0][0],h);for(const[X,Y]of c1)x.lineTo(X,Y);x.lineTo(c1.at(-1)[0],h);x.closePath();x.fill();for(const[X,Y,R]of c1)touffe(x,X,Y,R*1.5,R,r)
    if(i<2){const f=x.createLinearGradient(0,bas-u*.55,0,bas);f.addColorStop(0,css(clair,0));f.addColorStop(1,css(clair,.42-.16*i));x.fillStyle=f;x.fillRect(0,0,w,h)}}
  if(o.oiseaux){let ox=lx,ov=0;for(let i=4;i<17;i++){const X=i/20*w,v=lisiere(X)-Math.abs(X-lx)*.15;if(v>ov){ov=v;ox=X}}const oy=(h*.3+lisiere(ox))/2; // là où la trouée est la plus haute
    x.fillStyle=css(mele(o.tronc,[40,40,48],.5));for(let i=0;i<5;i++){const a=i*2.4,q=u*(.03+.014*i);Ciel.oiseau(x,ox+Math.cos(a)*q*1.4,oy+Math.sin(a)*q*.8,u*(.0006+r()*.0006),(r()-.5)*.7)}}}
return{reperer,peindre,touffe}
})();
