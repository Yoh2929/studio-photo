/* Mer d'affiche : repère l'eau sous l'horizon, puis la redessine (aplats, reflets, écume, vagues au premier plan).
   Indépendant de la page, comme ciel.js.                                                                      */
const Mer=(()=>{
const alea=g=>()=>(g=g*16807%2147483647)/2147483647;
const versHex=c=>'#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const meler=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

/* ---------- repérer ---------- */
// ciel : masque du ciel. Renvoie un masque (1 = eau) ou null. L'eau est bleue ou verte, et commence sur une ligne d'horizon droite.
function reperer(rgb,W,H,ciel){
  if(!ciel)return null;const w=320,s=W/w,h=Math.round(H/s),n=w*h,L=new Float32Array(n),A=new Float32Array(n),B=new Float32Array(n),m=new Uint8Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,g=0,b=0,c=0;const x1=Math.min(W,(x+1)*s),y1=Math.min(H,(y+1)*s);for(let Y=y*s|0;Y<y1;Y+=2)for(let X=x*s|0;X<x1;X+=2){const o=(Y*W+X)*4;r+=rgb[o];g+=rgb[o+1];b+=rgb[o+2];c++}
    const k=Moteur.versOk(r/c,g/c,b/c),p=y*w+x;L[p]=k[0];A[p]=k[1];B[p]=k[2];m[p]=ciel[Math.min(H-1,(y+.5)*s|0)*W+Math.min(W-1,(x+.5)*s|0)]}
  const a=Moteur.flou(A,w,h,1,1),b=Moteur.flou(B,w,h,1,1),bleu=p=>!m[p]&&(b[p]<-2||a[p]<-3.5&&b[p]<1.5);
  // horizon : là où le ciel s'arrête sur du bleu, à la même hauteur sur une bonne largeur
  const bas=new Int16Array(w).fill(-1),compte=new Uint16Array(h+8);for(let x=0;x<w;x++){let y=0;while(y<h&&m[y*w+x])y++;if(y>h*.1&&y<h-6&&bleu((y+4)*w+x)){bas[x]=y;compte[y]++}}
  let hor=0,mieux=0;for(let y=2;y<h;y++){let c=0;for(let j=-3;j<=3;j++)c+=compte[y+j]||0;if(c>mieux){mieux=c;hor=y}}
  const eau=new Uint8Array(n),t=[],semer=p=>{if(!eau[p]){eau[p]=1;t.push(p)}};
  if(mieux>w*.05)for(let x=0;x<w;x++)if(bas[x]>=0&&Math.abs(bas[x]-hor)<4)semer((bas[x]+4)*w+x);
  let large=0;for(let x=0;x<w;x++)if(bleu((h-3)*w+x))large++; // horizon caché : l'eau occupe tout le bas
  if(large>w*.7){if(mieux<=w*.05){hor=0;for(let p=0;p<n;p++)if(m[p])hor=p/w|0}for(let x=0;x<w;x++)if(bleu((h-3)*w+x))semer((h-3)*w+x)}
  if(!t.length||hor>h-8)return null;
  while(t.length){const p=t.pop(),x=p%w;for(const q of[x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(q>=(hor-4)*w&&q<n&&!eau[q]&&bleu(q)){eau[q]=1;t.push(q)}}
  // le reflet du rivage est moins bleu : l'eau remonte un peu, tant que c'est sombre et sans teinte chaude
  const Lf=Moteur.flou(L,w,h,2),grain=Moteur.flou(L.map((v,p)=>Math.abs(v-Lf[p])),w,h,1,1);let Le=0,ne=0;for(let p=0;p<n;p++)if(eau[p]){Le+=L[p];ne++}Le/=ne;
  for(let pas=0;pas<h*.035;pas++){const plus=[];for(let p=(hor+3)*w;p<n-w;p++)if(!eau[p]&&!m[p]&&eau[p+w]&&(b[p]<0||b[p]<2.6&&grain[p]<2.2)&&L[p]<Le+4)plus.push(p);if(!plus.length)break;for(const p of plus)eau[p]=1}
  // rebouche les reflets et les moutons, garde bouées, bateaux et rochers
  const vu=new Uint8Array(n);for(let s0=(hor+3)*w;s0<n;s0++){if(eau[s0]||vu[s0]||m[s0])continue;const g=[s0];vu[s0]=1;let bord=false,vif=0;for(let i=0;i<g.length;i++){const p=g[i],x=p%w;if(b[p]>4||L[p]>88)vif++;if(p>=n-w||!x||x===w-1)bord=true;for(const q of[x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<n&&!eau[q]&&!vu[q]){vu[q]=1;g.push(q)}}
    if(g.length<n*.004)for(const p of g)if(!vif||!(b[p]>3||L[p]>Le+14))eau[p]=1}
  // un quai ou une coque sombre près de la rive n'est pas de l'eau
  for(let p=hor*w;p<(hor+(h-hor)*.3|0)*w;p++)if(eau[p]&&L[p]<Le-11)eau[p]=0;
  let aire=0,x0=w,x1=0;for(let p=0;p<n;p++)if(eau[p]){aire++;const x=p%w;if(x<x0)x0=x;if(x>x1)x1=x}
  if(aire<n*.02||x1-x0<w*.4)return null;
  const N=W*H,out=new Uint8Array(N),dens=Moteur.flou(Float32Array.from(eau),w,h,2,1);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=y*W+x,q=Math.min(h-1,y/s|0)*w+Math.min(w-1,x/s|0);if(ciel[p]||dens[q]<.01)continue;if(dens[q]>.99){out[p]=1;continue}
    const o=p*4,k=Moteur.versOk(rgb[o],rgb[o+1],rgb[o+2]);out[p]=k[2]<-1.5||k[1]<-3.5&&k[2]<1.5||eau[q]&&k[2]<3.5&&k[0]<Le+8?1:0}
  const lis=Moteur.flou(Float32Array.from(out),W,H,2.4*Math.max(W,H)/1400);for(let p=0;p<N;p++)out[p]=lis[p]>.45&&!ciel[p]?1:0;
  return out}

/* ---------- peindre ---------- */
// une tache allongée au bord ondulé, posée à plat sur l'eau
function tache(x,cx,cy,l,e,r){const n=5+(r()*4|0),P=[];
  for(let i=0;i<=n;i++){const u=i/n;P.push([cx+l*(u-.5),cy-e*Math.sin(Math.PI*u)*(.35+.9*r())])}for(let i=n-1;i>0;i--){const u=i/n;P.push([cx+l*(u-.5)+l*.04*(r()-.5),cy+e*Math.sin(Math.PI*u)*(.25+.7*r())])}
  x.beginPath();x.moveTo(...P[0]);for(let i=1;i<=P.length;i++){const[a,b]=P[i-1],[c,d]=P[i%P.length],k=(c-a)*.5;x.bezierCurveTo(a+k,b,c-k,d,c,d)}x.closePath()}
// une crête : la mousse festonnée, l'ombre du creux et ses filets
function vague(x,W,y,g,c,r){const pas=W/26,A=g*(9+9*r()),f=r()*7,k=1.4+1.6*r(),cy=X=>y+A*Math.sin(X/W*k*6.28+f)+A*.5*Math.sin(X/W*k*15+f*2),ampl=X=>Math.max(0,1.25*Math.abs(Math.sin(X/W*k*3.1+f*.7))-.25);
  x.beginPath();x.moveTo(-9,cy(-9));for(let X=0;X<=W+pas;X+=pas)x.lineTo(X,cy(X));for(let X=W+pas;X>=-pas;X-=pas)x.lineTo(X,cy(X)+g*48*ampl(X));x.closePath();x.fillStyle=c.creux;x.fill();
  x.strokeStyle=c.clair;x.lineCap='round';for(let X=0;X<W;X+=pas*.42){const h=g*48*ampl(X),v=r();if(v<.2||h<g*9)continue;x.lineWidth=g*(1.5+4.5*r());x.beginPath();x.moveTo(X,cy(X)+g*7);x.quadraticCurveTo(X-g*(4+8*v),cy(X)+h*.5,X+g*(6+14*v),cy(X)+h*(.6+.5*v));x.stroke()}
  const haut=[],basm=[];for(let X=-pas;X<=W+pas;X+=g*(9+13*r())){const e=ampl(X);haut.push([X,cy(X)-g*(1+15*r()*e)]);basm.push([X,cy(X)+g*(1+(3+20*r()*r())*e)])}
  x.beginPath();x.moveTo(...haut[0]);const bosses=(p,s)=>{for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[d,e]=p[i];x.quadraticCurveTo((a+d)/2,(b+e)/2+s*g*(1+9*r()*ampl(a)),d,e)}};bosses(haut,-1);x.lineTo(...basm.at(-1));bosses(basm.reverse(),1);x.closePath();x.fillStyle=c.ecume;x.fill();x.strokeStyle=c.encre;x.lineWidth=g*1.3;x.stroke()}
// horizon et bas de l'eau en pixels ; base : couleur de l'eau, déjà teintée par l'ambiance
function peindre(x,W,H,horizon,o){
  const g=Math.max(W,H)/1400,r=alea(500+o.graine*3571),D=H-horizon,b=o.base,c={clair:versHex(meler(b,[238,240,240],.38)),fonce:versHex(meler(b,[70,82,104],.3)),creux:versHex(meler(b,[70,82,104],.42)),ecume:o.ecume,encre:o.encre};
  x.fillStyle=versHex(b);x.fillRect(0,0,W,H);x.lineJoin='round';
  const ou=k=>horizon+D*(.012+.98*Math.pow(k,1.7)),ech=y=>.16+1.15*(y-horizon)/D;
  const lot=(n,f)=>{const l=[];for(let i=0;i<n;i++)l.push(ou((i+r())/n));l.forEach(f)};
  const m=Math.min(1,D/(H*.45))*.6+.4;
  lot(Math.round(26*m),(y,i)=>{const e=ech(y),l=W*(.16+.34*r())*(.45+e*.75);x.fillStyle=i%3?c.fonce:c.clair;tache(x,W*r(),y,l,g*(4+22*e*(.5+r()*.6)),r);x.fill()});
  lot(Math.round(34*m),y=>{const e=ech(y);x.fillStyle=c.clair;tache(x,W*r(),y,W*(.04+.12*r())*(.4+e),g*(1+4.5*e),r);x.fill()});
  const vagues=[];if(D>H*.12)vagues.push(horizon+D*.46);if(D>H*.16)vagues.push(horizon+D*.8);
  lot(Math.round(30*m),y=>{if(vagues.some(v=>Math.abs(y-v)<g*42))return;const e=ech(y);x.fillStyle=c.ecume;tache(x,W*r(),y,W*(.025+.1*r())*(.4+e),g*(.9+4*e),r);x.fill();if(e>.35){x.strokeStyle=c.encre;x.lineWidth=g*1.1;x.stroke()}});
  x.strokeStyle=c.encre;x.lineCap='round';lot(Math.round(46*m),y=>{const e=ech(y);if(e<.3)return;const X=W*r(),l=W*(.015+.05*r())*(.5+e);x.lineWidth=g*(.7+.7*e);x.beginPath();x.moveTo(X-l,y);x.bezierCurveTo(X-l*.3,y-g*7*e*(r()-.3),X+l*.3,y+g*7*e*(r()-.3),X+l,y);x.stroke()});
  for(const v of vagues)vague(x,W,v,g*(.55+.6*(v-horizon)/D),c,r)}
return{reperer,peindre}
})();
