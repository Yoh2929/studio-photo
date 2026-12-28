/* Trait de plume : l'encre repérée dans la photo est réduite à son axe, suivie d'un bout à l'autre,
   lissée comme un geste de la main, puis tracée d'une épaisseur constante. Indépendant de la page.
     1. squelette()   axe d'un pixel de large
     2. suivre()      de l'axe aux courbes ; aux croisements on continue tout droit
     3. relier()      deux bouts qui se font face deviennent un seul trait
     4. polir()       le tremblement disparaît, les angles restent
     5. couvrir()     courbes -> couverture 0-255, à n'importe quelle taille                          */
const Plume=(()=>{
function squelette(m,W,H){ // amincissement de Zhang et Suen
  const o=Uint8Array.from(m);for(let x=0;x<W;x++)o[x]=o[(H-1)*W+x]=0;for(let y=0;y<H;y++)o[y*W]=o[y*W+W-1]=0;
  let l=[];for(let p=0;p<W*H;p++)if(o[p])l.push(p);
  for(let change=true;change;){change=false;for(let t=0;t<2;t++){const oter=[];
    for(const p of l){const a=o[p-W],b=o[p-W+1],c=o[p+1],d=o[p+W+1],e=o[p+W],f=o[p+W-1],g=o[p-1],h=o[p-W-1],n=a+b+c+d+e+f+g+h;if(n<2||n>6)continue;
      if((!a&&b)+(!b&&c)+(!c&&d)+(!d&&e)+(!e&&f)+(!f&&g)+(!g&&h)+(!h&&a)!==1)continue;
      if(t?a&&c&&g||a&&e&&g:a&&c&&e||c&&e&&g)continue;oter.push(p)}
    if(oter.length){change=true;for(const p of oter)o[p]=0;l=l.filter(p=>o[p])}}}
  return o}
function suivre(s,W,H){ // renvoie des suites de points [x,y]
  const V=[-W,1,W,-1,-W+1,W+1,W-1,-W-1],vu=new Uint8Array(W*H),deg=p=>{let n=0;for(const v of V)n+=s[p+v];return n},traits=[];
  const aller=(p,q)=>{const t=[p,q];vu[q]=1;for(;;){const c=t.at(-1),k=Math.max(0,t.length-7),dx=c%W-t[k]%W,dy=(c/W|0)-(t[k]/W|0);let m=-1,ms=-9;
      for(const v of V){const r=c+v;if(!s[r]||vu[r])continue;const ex=r%W-c%W,ey=(r/W|0)-(c/W|0),u=(ex*dx+ey*dy)/Math.hypot(ex,ey)/(Math.hypot(dx,dy)||1);if(u>ms){ms=u;m=r}}
      if(m<0||ms<-.2)return t;vu[m]=1;t.push(m)}};
  const partir=p=>{vu[p]=1;let q=-1;for(const v of V)if(s[p+v]&&!vu[p+v]){q=p+v;break}if(q<0)return;let t=aller(p,q);
    q=-1;const dx=p%W-t[Math.min(6,t.length-1)]%W,dy=(p/W|0)-(t[Math.min(6,t.length-1)]/W|0);let ms=.2;for(const v of V){const r=p+v;if(!s[r]||vu[r])continue;const ex=r%W-p%W,ey=(r/W|0)-(p/W|0),u=(ex*dx+ey*dy)/Math.hypot(ex,ey)/(Math.hypot(dx,dy)||1);if(u>ms){ms=u;q=r}}
    if(q>=0)t=[...aller(p,q).reverse(),...t.slice(1)];traits.push(t.map(p=>[p%W,p/W|0]))};
  for(let p=0;p<W*H;p++)if(s[p]&&!vu[p]&&deg(p)===1)partir(p);
  for(let p=0;p<W*H;p++)if(s[p]&&!vu[p])partir(p);
  return traits}
const longueur=t=>{let l=0;for(let i=1;i<t.length;i++)l+=Math.hypot(t[i][0]-t[i-1][0],t[i][1]-t[i-1][1]);return l};
function relier(traits,W,ecart){
  const G=Math.max(4,ecart),cases=new Map(),bouts=[],dir=(t,fin)=>{const n=Math.min(9,t.length-1),a=fin?t.at(-1):t[0],b=fin?t[t.length-1-n]:t[n],l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;return[(a[0]-b[0])/l,(a[1]-b[1])/l]};
  traits.forEach((t,i)=>{if(t.length<4)return;for(const f of[0,1]){const p=f?t.at(-1):t[0],b={i,f,p,d:dir(t,f)};bouts.push(b);const k=(p[0]/G|0)+','+(p[1]/G|0);(cases.get(k)||cases.set(k,[]).get(k)).push(b)}});
  const paires=[];for(const a of bouts)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)for(const b of cases.get(((a.p[0]/G|0)+i)+','+((a.p[1]/G|0)+j))||[]){
    if(b.i<=a.i)continue;const dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1],l=Math.hypot(dx,dy)||1;if(l>ecart)continue;
    const face=-(a.d[0]*b.d[0]+a.d[1]*b.d[1]),ax=l<2.5?1:Math.min(a.d[0]*dx+a.d[1]*dy,-(b.d[0]*dx+b.d[1]*dy))/l;if(face>.75&&ax>.8)paires.push([l*(2-face)*(2-ax),a,b])}
  paires.sort((a,b)=>a[0]-b[0]);
  const lien=new Map(),cle=b=>b.i*2+b.f;for(const[,a,b]of paires)if(!lien.has(cle(a))&&!lien.has(cle(b))){lien.set(cle(a),cle(b));lien.set(cle(b),cle(a))}
  const fait=new Uint8Array(traits.length),out=[];
  const chaine=(i,f)=>{const r=[];for(;;){if(fait[i])break;fait[i]=1;r.push(...(f?[...traits[i]].reverse():traits[i]));const s=lien.get(i*2+(f?0:1));if(s===undefined)break;i=s>>1;f=s&1}return r};
  for(let i=0;i<traits.length;i++)if(!fait[i]&&!(lien.has(i*2)&&lien.has(i*2+1)))out.push(lien.has(i*2)?chaine(i,1):chaine(i,0));
  for(let i=0;i<traits.length;i++)if(!fait[i])out.push(chaine(i,0));
  return out}
function polir(t,force){ // moyenne glissante le long du trait, moins forte sur les vrais angles
  const n=t.length;if(n<5)return t;const R=Math.ceil(force*2),k=[];for(let i=0;i<=R;i++)k.push(Math.exp(-i*i/(2*force*force)));
  const ferme=n>12&&Math.hypot(t[0][0]-t[n-1][0],t[0][1]-t[n-1][1])<2,A=Math.round(force*2);
  const coin=t.map((p,i)=>{if(i<A||i>=n-A)return 0;const a=t[i-A],b=t[i+A],u=[p[0]-a[0],p[1]-a[1]],v=[b[0]-p[0],b[1]-p[1]],c=(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v)||1);return c<.35?1:0});
  const o=t.map((p,i)=>{const r=ferme?R:Math.min(R,i,n-1-i);let x=p[0],y=p[1],w=1,s=coin[i]?.35:1;for(let j=1;j<=r;j++){const a=t[(i-j+n)%n],b=t[(i+j)%n],g=k[j]*s;x+=(a[0]+b[0])*g;y+=(a[1]+b[1])*g;w+=2*g}return[x/w,y/w]});
  if(ferme)o.push(o[0]);
  else{ // entre deux angles, ce qui est presque droit devient droit : murs, toits, mâts
    const c=[0];for(let i=1;i<n-1;i++)if(coin[i]&&i-c.at(-1)>A){let j=i;while(coin[j+1])j++;c.push((i+j)>>1);i=j}c.push(n-1);const r=[];let droit=false;
    for(let k=1;k<c.length;k++){const a=o[c[k-1]],b=o[c[k]],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let e=0;for(let i=c[k-1];i<=c[k];i++)e=Math.max(e,Math.abs((o[i][0]-a[0])*(b[1]-a[1])-(o[i][1]-a[1])*(b[0]-a[0]))/l);
      if(l>force*7&&e<Math.min(force*1.3,l*.03)){droit=true;for(let i=0;i<4;i++)r.push([a[0]+(b[0]-a[0])*i/4,a[1]+(b[1]-a[1])*i/4])}else for(let i=c[k-1];i<c[k];i++)if((i-c[k-1])%Math.max(1,Math.round(force*.8))===0)r.push(o[i])}
    r.push(o[n-1]);return r}
  const pas=Math.max(1,Math.round(force*.8)),q=o.filter((p,i)=>i%pas===0||i===o.length-1);return q}
// comme un dessinateur : les traits importants d'abord, puis seulement ceux qui ont la place de respirer.
// garde (0-1) : importance de chaque point ; deux traits parallèles se tiennent d'autant plus loin que l'endroit compte peu
function trier(l,W,H,garde,tri,mini,u){
  const occ=new Uint8Array(W*H),out=[],angle=(t,i)=>{const a=t[Math.max(0,i-4)],b=t[Math.min(t.length-1,i+4)];return Math.atan2(b[1]-a[1],b[0]-a[0])};
  for(const q of l){let s=0;for(const p of q.t)s+=garde[p[1]*W+p[0]];q.i=s/q.t.length;q.s=q.f*Math.sqrt(Math.min(q.g,160*u))*(.35+q.i)}
  l.sort((a,b)=>b.s-a.s);
  for(const q of l){if(q.g*(.35+q.f)<mini*(1+tri*.28*(1-q.i)))continue;
    const libre=q.t.map((p,i)=>{const o=occ[p[1]*W+p[0]];if(!o)return 1;const d=Math.abs(((angle(q.t,i)-(o-1)*Math.PI/32)%Math.PI+Math.PI*1.5)%Math.PI-Math.PI/2);return d<.6?0:1});
    // de petits recouvrements ne coupent pas le geste
    for(let i=0,d=-1;i<=libre.length;i++)if(libre[i]===0){if(d<0)d=i}else if(d>=0){if(i-d<9*u&&d>0&&i<libre.length)libre.fill(1,d,i);d=-1}
    let d=-1;for(let i=0;i<=libre.length;i++){if(libre[i]){if(d<0)d=i;continue}if(d<0)continue;const t=q.t.slice(d,i);d=-1;const entier=t.length===q.t.length,g=longueur(t);if(!entier&&g<Math.max(mini,q.g*.3))continue;
      out.push({f:q.f*(1-.05*tri*(1-q.i)),g,t});
      for(let j=0;j<t.length;j+=2){const[x,y]=t[j],r=Math.round(tri/10*(2.5+10*(1-garde[y*W+x])**1.3)*u),a=1+Math.round(((angle(t,j)+Math.PI)%Math.PI)*32/Math.PI)%32;
        for(let b=-r;b<=r;b++)for(let c=-r;c<=r;c++){const X=x+c,Y=y+b;if(X<0||Y<0||X>=W||Y>=H||b*b+c*c>r*r)continue;const p=Y*W+X;if(!occ[p])occ[p]=a}}}}
  return out}
// m : encre 0-1 ; bas, haut : seuils (un trait faible reste s'il prolonge un trait fort) ; mini : longueur gardée ; e : échelle
function tracer(m,W,H,{bas=.3,haut=.75,mini=12,ecart=9,lisse=2.2,poids=null,garde=null,tri=0,u=1}){
  const N=W*H,g=new Uint8Array(N),t=[];for(let p=0;p<N;p++)if(m[p]>=haut&&!g[p]){g[p]=1;t.push(p);while(t.length){const p=t.pop(),x=p%W;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const X=x+i,q=p+i+j*W;if(X>=0&&X<W&&q>=0&&q<N&&!g[q]&&m[q]>=bas){g[q]=1;t.push(q)}}}}
  let l=suivre(squelette(g,W,H),W,H).filter(t=>t.length>2);l=relier(l,W,ecart);
  // chaque trait garde sa force : les contours sont pleins, la matière est plus fine
  const l2=l.map(t=>{const f=poids?t.reduce((v,p)=>v+poids[p[1]*W+p[0]],0)/t.length:1,g=longueur(t);return{f:Math.min(1,f*(.6+.4*Math.min(1,g/(mini*6)))),g,t}}).filter(q=>q.g*(.35+q.f)>=mini);
  return(tri&&garde?trier(l2,W,H,garde,tri,mini,u):l2).map(q=>({f:q.f,p:polir(q.t,lisse)}))}
// trace les courbes à l'échelle k ; ep : épaisseur ; les bouts libres s'affinent comme une plume qu'on lève
function dessiner(x,traits,k,ep){
  x.lineCap=x.lineJoin='round';
  for(const{f,p}of traits){const P=p.map(p=>[(p[0]+.5)*k,(p[1]+.5)*k]),n=P.length;if(n<2)continue;
    x.lineWidth=ep*(.5+.5*f);x.beginPath();x.moveTo(...P[0]);for(let i=1;i<n-1;i++)x.quadraticCurveTo(P[i][0],P[i][1],(P[i][0]+P[i+1][0])/2,(P[i][1]+P[i+1][1])/2);x.lineTo(...P[n-1]);x.stroke()}}
return{tracer,dessiner,squelette}
})();
