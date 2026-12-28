/* Moteur de dessin « Encre et aplats ».
   Entrée : pixels RGBA d'une photo. Sortie : des aplats (étiquette + palette) et un trait à l'encre.
   Aucune dépendance à la page : ce fichier peut être testé ou remplacé seul.
     1. teintes()      photo -> couleurs perceptuelles (OKLab), ciel et ombres rééquilibrés
     2. courant()      sens local des formes, pour lisser et tracer « dans le fil »
     3. lisser()       efface la matière photo sans toucher aux bords
     4. aplatir()      petit nombre de teintes, sans miettes
     5. encrer()       trait continu, d'épaisseur variable, sans points isolés              */
const Moteur=(()=>{
const borne=(v,a,b)=>v<a?a:v>b?b:v;

/* ---------- couleurs ---------- */
const LIN=new Float32Array(256);for(let i=0;i<256;i++){const c=i/255;LIN[i]=c<=.04045?c/12.92:((c+.055)/1.055)**2.4}
const versOk=(r,g,b)=>{r=LIN[r|0];g=LIN[g|0];b=LIN[b|0];
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return[100*(.2104542553*l+.793617785*m-.0040720468*s),100*(1.9779984951*l-2.428592205*m+.4505937099*s),100*(.0259040371*l+.7827717662*m-.808675766*s)]};
const gam=c=>255*(c<=.0031308?12.92*Math.max(0,c):1.055*c**(1/2.4)-.055);
const versRgb=(L,a,b)=>{L/=100;a/=100;b/=100;
  const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
  return[gam(4.0767416621*l-3.3077115913*m+.2309699292*s),gam(-1.2684380046*l+2.6097574011*m-.3413193965*s),gam(-.0041960863*l-.7034186147*m+1.707614701*s)].map(v=>borne(v,0,255))};

// réveille les couleurs éteintes sans saturer celles qui sont déjà vives
const vif=(L,a,b)=>{const k=1+.6*Math.exp(-Math.hypot(a,b)/7)*(1-(L/100)**4);return versRgb(L,a*k,b*k)};

// encre riche : pareil, mais un blanc à l'ombre ou au crépuscule ne vire pas au bleu électrique
const franc=(L,a,b)=>{const c=Math.hypot(a,b),g=borne((c-1.2)/3.4,0,1),k=.45+.55*g+.6*g*Math.exp(-c/7)*(1-(L/100)**4)*borne(1+b/3,0,1),f=1-.55*borne(-b/3,0,1)*borne((L-40)/25,0,1)*borne((24-c)/9,0,1);return versRgb(L,a*k*f,b*k*f)};
// un gris reste gris (pas de taches rosées ou verdâtres sur la pierre), une vraie couleur est réveillée
const calme=(L,a,b)=>{const g=borne((Math.hypot(a,b)-1.2)/3.4,0,1),k=.45+.55*g+.6*g*Math.exp(-Math.hypot(a,b)/7)*(1-(L/100)**4);return versRgb(L,a*k,b*k)};

/* ---------- flou ---------- */
function flou(a,W,H,r,n=2){ // flou moyen, n passages
  r=Math.max(1,Math.round(r));const k=1/(2*r+1);let s=a;const t=new Float32Array(W*H);
  for(let q=0;q<n;q++){const o=new Float32Array(W*H);
    for(let y=0;y<H;y++){const b=y*W;let v=s[b]*r;for(let i=0;i<=r;i++)v+=s[b+Math.min(W-1,i)];
      const g=Math.min(W,r),d=Math.max(g,W-r-1);let x=0; // le milieu de la ligne se passe de tests de bord
      for(;x<g;x++){t[b+x]=v*k;v+=s[b+Math.min(W-1,x+r+1)]-s[b]}
      for(let p=b+x,e=b+d;p<e;p++){t[p]=v*k;v+=s[p+r+1]-s[p-r]}
      for(x=d;x<W;x++){t[b+x]=v*k;v+=s[b+W-1]-s[b+x-r]}}
    const v=new Float32Array(W);for(let x=0;x<W;x++){v[x]=t[x]*r;for(let i=0;i<=r;i++)v[x]+=t[Math.min(H-1,i)*W+x]}
    for(let y=0;y<H;y++){const b=y*W,p=Math.min(H-1,y+r+1)*W,m=Math.max(0,y-r)*W;for(let x=0;x<W;x++){o[b+x]=v[x]*k;v[x]+=t[p+x]-t[m+x]}}
    s=o}
  return s}

/* ---------- 1. teintes ---------- */
function teintes(rgb,W,H,sobre){ // sobre : une photo sans vrai blanc n'en reçoit pas, ses pierres claires gardent leur relief
  const N=W*H,L=new Float32Array(N),A=new Float32Array(N),B=new Float32Array(N),h=new Uint32Array(101);
  for(let p=0,o=0;p<N;p++,o+=4){const c=versOk(rgb[o],rgb[o+1],rgb[o+2]);L[p]=c[0];A[p]=c[1];B[p]=c[2];h[borne(c[0],0,100)|0]++}
  const pct=f=>{let s=0;for(let i=0;i<101;i++){s+=h[i];if(s>=f*N)return i}return 100};
  // étale doucement la lumière, jamais au point de dénaturer une photo claire ou brumeuse
  const lo=Math.min(38,pct(.01)),hi=Math.max(75,pct(.99)),haut=sobre?Math.min(97,hi+5):97,k=Math.min(1.35,(haut-20)/(hi-lo));
  for(let p=0;p<N;p++)L[p]=borne(haut-(hi-L[p])*k,0,100);
  return[L,A,B]}

/* ---------- 2. courant ---------- */
function courant(c,W,H,r){
  const N=W*H,E=new Float32Array(N),F=new Float32Array(N),G=new Float32Array(N);
  for(const a of c)for(let y=1;y<H-1;y++)for(let p=y*W+1,e=p+W-2;p<e;p++){
    const gx=a[p+1-W]+2*a[p+1]+a[p+1+W]-a[p-1-W]-2*a[p-1]-a[p-1+W],gy=a[p+W-1]+2*a[p+W]+a[p+W+1]-a[p-W-1]-2*a[p-W]-a[p-W+1];
    E[p]+=gx*gx;F[p]+=gx*gy;G[p]+=gy*gy}
  const e=flou(E,W,H,r),f=flou(F,W,H,r),g=flou(G,W,H,r),tx=new Float32Array(N),ty=new Float32Array(N),force=new Float32Array(N);
  for(let p=0;p<N;p++){const a=.5*Math.atan2(2*f[p],e[p]-g[p]);tx[p]=-Math.sin(a);ty[p]=Math.cos(a);force[p]=Math.sqrt(Math.max(0,e[p]+g[p]))/8}
  return{tx,ty,force}}

/* ---------- 3. lisser ---------- */
function lisser(c,W,H,fl,rayon,ecart,tours){ // filtre bilatéral en travers puis le long du courant
  const N=W*H,{tx,ty}=fl,k=64/(ecart*ecart),EXP=new Float32Array(1025);for(let i=0;i<1025;i++)EXP[i]=Math.exp(-i/128);
  // 64 directions précalculées sur un demi-tour, 31 pas au plus
  const OX=new Int32Array(2048),OY=new Int32Array(2048),dir=new Uint8Array(N);
  for(let d=0;d<64;d++)for(let i=0;i<32;i++){OX[d*32+i]=Math.round(Math.cos(d*Math.PI/64)*i);OY[d*32+i]=Math.round(Math.sin(d*Math.PI/64)*i)}
  for(let p=0;p<N;p++)dir[p]=(Math.round(Math.atan2(ty[p],tx[p])*64/Math.PI)+128)%64;
  let[L,A,B]=c;
  for(let t=0;t<tours*2;t++){const l=new Float32Array(N),a=new Float32Array(N),b=new Float32Array(N),R=Math.min(31,Math.round(rayon*(t%2?1.4:1)));
    for(let y=0,p=0;y<H;y++)for(let x=0;x<W;x++,p++){
      const v=t%2?dir[p]:(dir[p]+32)%64,l0=L[p],a0=A[p],b0=B[p],sur=x>=R&&y>=R&&x<W-R&&y<H-R;let w=1,sl=l0,sa=a0,sb=b0;
      if(sur)for(let i=1,j=v*32+1;i<=R;i++,j++){const o=OY[j]*W+OX[j];let q=p+o,e=L[q]-l0,f=A[q]-a0,h=B[q]-b0,u=(e*e+2*(f*f+h*h))*k;
        if(u<1024){const g=EXP[u|0];w+=g;sl+=g*L[q];sa+=g*A[q];sb+=g*B[q]}
        q=p-o;e=L[q]-l0;f=A[q]-a0;h=B[q]-b0;u=(e*e+2*(f*f+h*h))*k;if(u<1024){const g=EXP[u|0];w+=g;sl+=g*L[q];sa+=g*A[q];sb+=g*B[q]}}
      else       for(let i=1,j=v*32+1;i<=R;i++,j++){const ox=OX[j],oy=OY[j],o=oy*W+ox;
        for(let s=0;s<2;s++){const X=s?x-ox:x+ox,Y=s?y-oy:y+oy;if(X<0||Y<0||X>=W||Y>=H)continue;
          const q=s?p-o:p+o,e=L[q]-l0,f=A[q]-a0,h=B[q]-b0,u=(e*e+2*(f*f+h*h))*k;if(u>=1024)continue;const g=EXP[u|0];w+=g;sl+=g*L[q];sa+=g*A[q];sb+=g*B[q]}}
      l[p]=sl/w;a[p]=sa/w;b[p]=sb/w}
    L=l;A=a;B=b}
  return[L,A,B]}

function trancher(c,W,H,r,tours,net){ // filtre de choc : un bord flou redevient net, donc un seul aplat de chaque côté.
  // net (0 à 1) : là où la photo est déjà précise (visages, yeux), on s'arrête tôt pour ne pas empâter
  const N=W*H;let[L,A,B]=c;
  for(let t=0;t<tours;t++){const f=flou(L,W,H,r),l=L.slice(),a=A.slice(),b=B.slice();
    for(let y=2;y<H-2;y++)for(let x=2,p=y*W+2;x<W-2;x++,p++){if(t>=tours*(1-.8*net[p]))continue;
      const gx=(f[p+1]-f[p-1])/2,gy=(f[p+W]-f[p-W])/2,g=gx*gx+gy*gy;if(g<.004)continue;
      const v=(gx*gx*(f[p+1]+f[p-1]-2*f[p])+2*gx*gy*(f[p+W+1]+f[p-W-1]-f[p+W-1]-f[p-W+1])/4+gy*gy*(f[p+W]+f[p-W]-2*f[p]))/g;if(Math.abs(v)<.01)continue;
      const n=1/Math.sqrt(g),o=Math.round(gx*n)+Math.round(gy*n)*W,q=v<0?p+o:p-o;
      if(v<0?L[q]>L[p]:L[q]<L[p]){l[p]=L[q];a[p]=A[q];b[p]=B[q]}}
    L=l;A=a;B=b}
  return[L,A,B]}

/* ---------- 4. aplatir ---------- */
const PC=2.2; // poids de la couleur face à la lumière : garde les petites touches vives
function palette([L,A,B],N,sub,k){
  const pts=[],pas=Math.max(7,N/16000|0);for(let p=pas>>1;p<N;p+=pas){pts.push([L[p],A[p]*PC,B[p]*PC,sub[p]?1.6:1])}
  const d2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
  const pal=[pts.reduce((m,p)=>p[0]>m[0]?p:m).slice(0,3)],D=pts.map(p=>d2(p,pal[0]));
  let g=1234567;const rnd=()=>(g=g*16807%2147483647)/2147483647;
  while(pal.length<k){let s=0;for(let i=0;i<pts.length;i++)s+=D[i]*pts[i][3];if(s<1)break;let u=rnd()*s,i=0;while(i<pts.length-1&&(u-=D[i]*pts[i][3])>0)i++;
    const c=pts[i].slice(0,3);pal.push(c);for(let j=0;j<pts.length;j++)D[j]=Math.min(D[j],d2(pts[j],c))}
  for(let t=0;t<14;t++){const s=pal.map(()=>[0,0,0,0]);for(const p of pts){let b=0,bd=1e9;for(let i=0;i<pal.length;i++){const d=d2(p,pal[i]);if(d<bd){bd=d;b=i}}const q=s[b],w=p[3];q[0]+=p[0]*w;q[1]+=p[1]*w;q[2]+=p[2]*w;q[3]+=w}
    s.forEach((q,i)=>{if(q[3])pal[i]=[q[0]/q[3],q[1]/q[3],q[2]/q[3]]})}
  return pal.sort((a,b)=>a[0]-b[0])}
function etiqueter([L,A,B],N,pal){const z=new Uint8Array(N),k=pal.length;
  for(let p=0;p<N;p++){let b=0,bd=1e9;const l=L[p],a=A[p]*PC,c=B[p]*PC;for(let i=0;i<k;i++){const q=pal[i],d=(l-q[0])**2+(a-q[1])**2+(c-q[2])**2;if(d<bd){bd=d;b=i}}z[p]=b}return z}
function arrondir(z,W,H,k,r){ // vote local : bords souples, comme coupés aux ciseaux
  const N=W*H,o=new Uint8Array(N),best=new Float32Array(N).fill(-1);
  for(let c=0;c<k;c++){const m=new Float32Array(N);let n=0;for(let p=0;p<N;p++)if(z[p]===c){m[p]=1;n++}if(!n)continue;const b=flou(m,W,H,r);for(let p=0;p<N;p++)if(b[p]>best[p]){best[p]=b[p];o[p]=c}}
  return o}
function miettes(z,W,H,pal,aire,garde=null,tri=0){ // rattache chaque petite tache à la voisine la plus proche en teinte
  const N=W*H,vu=new Uint8Array(N),pile=new Int32Array(N);
  for(let s=0;s<N;s++){if(vu[s])continue;const l=z[s];let n=1,i=0;pile[0]=s;vu[s]=1;const bord=new Map();
    while(i<n){const p=pile[i++],x=p%W;for(let j=0;j<4;j++){const q=j===0?(x?p-1:-1):j===1?(x<W-1?p+1:-1):j===2?p-W:p+W;if(q<0||q>=N)continue;
        if(z[q]===l){if(!vu[q]){vu[q]=1;pile[n++]=q}}else if(n<aire)bord.set(z[q],(bord.get(z[q])||0)+1)}}
    if(!bord.size)continue;if(garde){let g=0;for(let j=0;j<n;j++)g+=garde[pile[j]];if(n>=aire/9*(1+tri*.8*(1-g/n)))continue}else if(n>=aire)continue;
    let b=-1,bs=-1;for(const[m,c]of bord){const d=Math.hypot(pal[m][0]-pal[l][0],pal[m][1]-pal[l][1],pal[m][2]-pal[l][2]),v=c/(6+d);if(v>bs){bs=v;b=m}}
    // une petite tache très contrastée (œil, fenêtre) mérite de rester
    const d=Math.hypot(pal[b][0]-pal[l][0],pal[b][1]-pal[l][1],pal[b][2]-pal[l][2]);if(d>32&&n>aire*.3)continue;
    for(let j=0;j<n;j++)z[pile[j]]=b}
  return z}

function fusionner(z,c,W,H,pal,force,ecart,garde=null,tri=0){ // réunit les aplats voisins presque pareils que ne sépare aucun vrai bord : deux ou trois tons par objet
  const N=W*H,id=new Int32Array(N).fill(-1),pile=new Int32Array(N),reg=[];
  for(let s=0;s<N;s++){if(id[s]>=0)continue;const k=reg.length,l=z[s];let n=1,i=0,g=0;pile[0]=s;id[s]=k;const m=[0,0,0];
    while(i<n){const p=pile[i++],x=p%W;if(garde)g+=garde[p];for(let q=0;q<3;q++)m[q]+=c[q][p];for(let j=0;j<4;j++){const q=j===0?(x?p-1:-1):j===1?(x<W-1?p+1:-1):j===2?p-W:p+W;if(q>=0&&q<N&&id[q]<0&&z[q]===l){id[q]=k;pile[n++]=q}}}
    reg.push({n,m,g:garde?1+tri*.14*(1-g/n):1})}
  const K=reg.length,bords=new Map();
  for(let p=0;p<N-W;p++)for(const q of[p%W<W-1?p+1:p,p+W]){const a=id[p],b=id[q];if(a===b)continue;const k=Math.min(a,b)*K+Math.max(a,b);let e=bords.get(k);if(!e)bords.set(k,e=[0,0]);e[0]+=force[p];e[1]++}
  const chef=Int32Array.from(reg,(_,i)=>i),tete=i=>{while(chef[i]!==i)i=chef[i]=chef[chef[i]];return i};
  const ecartDe=(a,b)=>{const u=reg[a],v=reg[b];return Math.hypot(u.m[0]/u.n-v.m[0]/v.n,1.3*(u.m[1]/u.n-v.m[1]/v.n),1.3*(u.m[2]/u.n-v.m[2]/v.n))};
  const liste=[...bords].map(([k,e])=>[Math.floor(k/K),k%K,e[0]/e[1]]).filter(e=>e[2]<2.6).map(e=>[...e,ecartDe(e[0],e[1])+e[2]*1.5]).sort((a,b)=>a[3]-b[3]);
  for(const[a0,b0,f]of liste){let a=tete(a0),b=tete(b0);if(a===b||ecartDe(a,b)+f*1.5>ecart*Math.min(reg[a].g,reg[b].g))continue;if(reg[a].n<reg[b].n)[a,b]=[b,a];chef[b]=a;reg[a].n+=reg[b].n;for(let q=0;q<3;q++)reg[a].m[q]+=reg[b].m[q]}
  const teinte=new Int16Array(K).fill(-1);
  for(let p=0;p<N;p++){const t=tete(id[p]);if(teinte[t]<0){const g=reg[t],l=g.m[0]/g.n,a=g.m[1]/g.n*PC,b=g.m[2]/g.n*PC;let bd=1e9;pal.forEach((q,i)=>{const d=(l-q[0])**2+(a-q[1])**2+(b-q[2])**2;if(d<bd){bd=d;teinte[t]=i}})}z[p]=teinte[t]}
  return z}

/* ---------- 5. encrer ---------- */
function encrer(L,W,H,fl,ep,quantite){
  const N=W*H,{tx,ty}=fl,sc=ep,ss=ep*1.6,R=Math.ceil(ss*2.2),wc=[],ws=[];let nc=0,ns=0;
  for(let i=0;i<=R;i++){wc[i]=Math.exp(-i*i/(2*sc*sc));ws[i]=Math.exp(-i*i/(2*ss*ss));nc+=i?2*wc[i]:wc[i];ns+=i?2*ws[i]:ws[i]}
  const w=wc.map((v,i)=>v/nc-ws[i]/ns),dog=new Float32Array(N);
  const lire=(X,Y)=>{X=borne(X,0,W-1.001);Y=borne(Y,0,H-1.001);const x=X|0,y=Y|0,u=X-x,v=Y-y,p=y*W+x;return(L[p]*(1-u)+L[p+1]*u)*(1-v)+(L[p+W]*(1-u)+L[p+W+1]*u)*v};
  for(let y=0,p=0;y<H;y++)for(let x=0;x<W;x++,p++){if(fl.force[p]<.12)continue;const dx=-ty[p],dy=tx[p];let s=w[0]*L[p];for(let i=1;i<=R;i++)s+=w[i]*(lire(x+dx*i,y+dy*i)+lire(x-dx*i,y-dy*i));dog[p]=s}
  // on suit le courant : un trait continu ressort, un grain isolé disparaît
  const M=Math.round(ep*6),out=new Float32Array(N),seuil=1.9-quantite*.17;
  for(let y=0,p=0;y<H;y++)for(let x=0;x<W;x++,p++){if(fl.force[p]<.12)continue;let s=dog[p],n=1;
    for(let sens=-1;sens<2;sens+=2){let X=x,Y=y,vx=tx[p]*sens,vy=ty[p]*sens;
      for(let i=1;i<=M;i++){X+=vx;Y+=vy;const a=Math.round(X),b=Math.round(Y);if(a<0||b<0||a>=W||b>=H)break;const q=b*W+a,g=1-i/(M+1);s+=dog[q]*g;n+=g;let ux=tx[q],uy=ty[q];if(ux*vx+uy*vy<0){ux=-ux;uy=-uy}vx=ux;vy=uy}}
    out[p]=borne((-s/n-seuil)/1.1+.5,0,1)}
  return out}

// différence de deux flous en travers du trait, relue le long du courant sur M pixels
function dog(L,W,H,fl,ep,M){
  const N=W*H,{tx,ty}=fl,ss=ep*1.6,R=Math.ceil(ss*2.2),wc=[],ws=[];let nc=0,ns=0;for(let i=0;i<=R;i++){wc[i]=Math.exp(-i*i/(2*ep*ep));ws[i]=Math.exp(-i*i/(2*ss*ss));nc+=i?2*wc[i]:wc[i];ns+=i?2*ws[i]:ws[i]}
  const w=wc.map((v,i)=>v/nc-ws[i]/ns),d=new Float32Array(N),o=new Float32Array(N);M=Math.round(M);
  const lire=(X,Y)=>{X=borne(X,0,W-1.001);Y=borne(Y,0,H-1.001);const x=X|0,y=Y|0,u=X-x,v=Y-y,p=y*W+x;return(L[p]*(1-u)+L[p+1]*u)*(1-v)+(L[p+W]*(1-u)+L[p+W+1]*u)*v};
  for(let y=0,p=0;y<H;y++)for(let x=0;x<W;x++,p++){if(fl.force[p]<.12)continue;const dx=-ty[p],dy=tx[p];let s=w[0]*L[p];for(let i=1;i<=R;i++)s+=w[i]*(lire(x+dx*i,y+dy*i)+lire(x-dx*i,y-dy*i));d[p]=s}
  for(let y=0,p=0;y<H;y++)for(let x=0;x<W;x++,p++){if(fl.force[p]<.12)continue;let s=d[p],n=1;
    for(let sens=-1;sens<2;sens+=2){let X=x,Y=y,vx=tx[p]*sens,vy=ty[p]*sens;for(let i=1;i<=M;i++){X+=vx;Y+=vy;const a=Math.round(X),b=Math.round(Y);if(a<0||b<0||a>=W||b>=H)break;const q=b*W+a,g=1-i/(M+1);s+=d[q]*g;n+=g;let ux=tx[q],uy=ty[q];if(ux*vx+uy*vy<0){ux=-ux;uy=-uy}vx=ux;vy=uy}}
    o[p]=s/n}
  return o}

// contour des grandes formes : là où deux aplats se touchent sur un vrai bord, y compris entre deux couleurs de même clarté
function contours([L,A,B],z,W,H,fl,ep,seuil,loin=0){
  const N=W*H,m=new Float32Array(N),e=Math.max(3,Math.round(ep*2),Math.round(loin));
  for(let y=e;y<H-e;y++)for(let x=e,p=y*W+e;x<W-e;x++,p++){if(z[p]===z[p+1]&&z[p]===z[p+W])continue;
    const o=Math.round(-fl.ty[p]*e)+Math.round(fl.tx[p]*e)*W,a=p+o,b=p-o,d=Math.hypot(L[a]-L[b],1.6*(A[a]-A[b]),1.6*(B[a]-B[b]));
    m[p]=borne((d-seuil)/14,0,1)}
  // l'épaisseur suit le contraste, avec une légère respiration de la main
  const o=new Float32Array(N),R=ep*.95,n=Math.ceil(R+1);
  for(let y=n;y<H-n;y++)for(let x=n,p=y*W+n;x<W-n;x++,p++){if(!m[p])continue;
    const t=R*(.45+.55*m[p])*(1+.22*Math.sin(x*.021+y*.013)*Math.sin(y*.027-x*.009));
    for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){const v=borne(t+.5-Math.hypot(i,j),0,1)*Math.min(1,.35+m[p]);if(v>o[p+j*W+i])o[p+j*W+i]=v}}
  return o}
function sansBouts(out,W,H,mini){ // retire les bouts de trait trop courts
  const N=W*H,vu=new Uint8Array(N),pile=new Int32Array(N);
  for(let s=0;s<N;s++){if(vu[s]||out[s]<.35)continue;let n=1,i=0;pile[0]=s;vu[s]=1;let x0=W,x1=0,y0=H,y1=0;
    while(i<n){const p=pile[i++],x=p%W,y=p/W|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=W||Y>=H)continue;const q=Y*W+X;if(!vu[q]&&out[q]>=.35){vu[q]=1;pile[n++]=q}}}
    if(Math.hypot(x1-x0,y1-y0)<mini)for(let j=0;j<n;j++)out[pile[j]]=0}
  return out}

/* ---------- 6. détailler ---------- */
// Second dessin, très fidèle : matière à peine lissée, clarté rangée en paliers doux, trait fin sans contour ajouté (les lettres restent lisibles)
function detailler(brut,W,H,o,u){
  const N=W*H,fl=courant(brut,W,H,1),c=lisser(brut,W,H,fl,1.6*u+.6,3.5,1),fin=new Uint8ClampedArray(N*3),pas=8;
  for(let p=0;p<N;p++){const l=c[0][p],q=Math.round(l/pas)*pas,v=q+pas/2*Math.tanh(3*(l-q)/pas),k=o.plume?calme(l*.35+v*.65,c[1][p],c[2][p]):vif(l*.35+v*.65,c[1][p],c[2][p]);fin[p*3]=k[0];fin[p*3+1]=k[1];fin[p*3+2]=k[2]}
  const t=o.trait?encrer(c[0],W,H,fl,(.55+o.trait*.05)*u,o.finesse-1):null;if(t)sansBouts(t,W,H,7*u);
  return{fin,trait:t}}

/* ---------- ensemble ---------- */
/* ---------- 7. plume ---------- */
function aplanir(z,c,W,H,rvb,nuance){ // un aplat = une seule couleur, la sienne, sans dégradé ni tache
  const N=W*H,vu=new Uint8Array(N),pile=new Int32Array(N),clair=new Float32Array(N);
  for(let s=0;s<N;s++){if(vu[s])continue;const l=z[s],m=[0,0,0];let n=1,i=0;pile[0]=s;vu[s]=1;
    while(i<n){const p=pile[i++],x=p%W;for(let q=0;q<3;q++)m[q]+=c[q][p];for(let j=0;j<4;j++){const q=j===0?(x?p-1:-1):j===1?(x<W-1?p+1:-1):j===2?p-W:p+W;if(q>=0&&q<N&&!vu[q]&&z[q]===l){vu[q]=1;pile[n++]=q}}}
    const v=calme(m[0]/n,m[1]/n,m[2]/n);for(let q=0;q<3;q++)v[q]=borne(v[q]-rvb[l][q],-120,120);for(i=0;i<n;i++){clair[pile[i]]=m[0]/n;for(let q=0;q<3;q++)nuance[pile[i]*3+q]=v[q]}}
  return clair}
// lettres, visages, petits motifs : là où l'aplat trahit la photo, on revient au dessin fidèle
function lisible(L,clair,deja,precis,W,H,u){
  const N=W*H,e=new Float32Array(N),l=flou(L,W,H,2.5*u); // un arrière-plan flou n'a rien à lire : seul le net compte
  for(let p=0;p<N;p++)e[p]=Math.min(30,Math.abs(L[p]-clair[p]),2.2*Math.abs(L[p]-l[p]));const f=flou(e,W,H,3*u),d=new Float32Array(N),s=12.6-precis*.7;
  for(let p=0;p<N;p++)d[p]=borne((f[p]-s)/2.5,0,1);const g=flou(d,W,H,3*u);for(let p=0;p<N;p++)d[p]=Math.max(borne(g[p]*2-.3,0,1),deja?deja[p]:0);return d}
// ce que l'œil regarde : le sujet, puis ce qui tranche avec son entourage. voulu : pinceaux « garder » (1) et « simplifier » (0), -1 ailleurs
function importance([L,A,B],sub,voulu,W,H,u){
  const N=W*H,g=new Float32Array(N),c=new Float32Array(N),R=70*u,l=flou(L,W,H,R),a=flou(A,W,H,R),b=flou(B,W,H,R);let part=0;
  for(let p=0;p<N;p++){if(sub[p])part++;c[p]=Math.hypot(L[p]-l[p],2*(A[p]-a[p]),2*(B[p]-b[p]))}
  const d=flou(c,W,H,14*u),tri=[];for(let p=0;p<N;p+=61)tri.push(d[p]);tri.sort((x,y)=>x-y);const h=tri[tri.length*.93|0]||1,s=flou(Float32Array.from(sub),W,H,10*u);
  part/=N;const ps=part<.02||part>.92?0:.55; // sans sujet net, seuls les contrastes décident
  for(let p=0;p<N;p++){const k=borne(d[p]/h,0,1);g[p]=borne(ps*s[p]+(1-ps)*k+.12,0,1);if(voulu&&voulu[p]>=0)g[p]=voulu[p]}
  return flou(g,W,H,6*u)}
// finesse : quantité de traits ; precis (0-10) : jusqu'où descendre dans la matière
// le bord du sujet, même quand il se confond presque avec le fond ; rien là où l'image ne montre aucune différence
function silhouette(c,sub,e,poids,W,H,u){
  const N=W*H,f=flou(Float32Array.from(sub),W,H,5*u),[L,A,B]=c.map(v=>flou(v,W,H,3*u,1)),fort=new Float32Array(N),D=9*u,ok=new Uint8Array(N);
  for(let p=0;p<N;p++)fort[p]=e[p]>.6?1:0;const deja=flou(fort,W,H,5*u,1);
  for(let y=Math.ceil(D)+1;y<H-D-1;y++)for(let x=Math.ceil(D)+1;x<W-D-1;x++){const p=y*W+x;if((f[p]>.5)===(f[p+1]>.5)&&(f[p]>.5)===(f[p+W]>.5))continue;
    const gx=f[p+2]-f[p-2],gy=f[p+2*W]-f[p-2*W],n=Math.hypot(gx,gy)||1,o=Math.round(gx/n*D)+Math.round(gy/n*D)*W,d=Math.hypot(L[p+o]-L[p-o],1.6*(A[p+o]-A[p-o]),1.6*(B[p+o]-B[p-o]));if(d>4.5&&deja[p]<.06)ok[p]=1}
  for(let p=W;p<N-W;p++)if(ok[p])for(const q of[p,p+1,p+W]){e[q]=1;poids[q]=.75}}
function plumer(brut,lisse,z,W,H,o,u,garde,sub,carte,g,photo){
  const N=W*H,fl=courant(brut,W,H,u),s=lisser(brut,W,H,fl,1.8*u,4,1),e=encrer(s[0],W,H,fl,.75*u,o.finesse);
  const petite=o.petite,force=flou(fl.force,W,H,2*u),poids=new Float32Array(N),tri=[];for(let p=0;p<N;p+=61)if(force[p]>.6)tri.push(force[p]);tri.sort((a,b)=>a-b);
  const f0=Math.max(1,Math.min(3.4-o.precis*.2,(tri[tri.length*.6|0]||9)*(.9-o.precis*.04))); // une photo douce (brume, contre-jour) a droit à ses traits aussi
  const b=contours(lisse,z,W,H,courant(lisse,W,H,2*u),.8*u,(14-o.precis*.5)*Math.min(1,.25+.75*f0/(3.4-o.precis*.2)),petite?Math.min(9,o.loupe*1.4):0);
  for(let p=0;p<N;p++){e[p]=force[p]<f0?(petite?b[p]:0):Math.max(e[p],b[p]);poids[p]=borne((force[p]-f0)/(5*f0/(3.4-o.precis*.2)),petite&&b[p]>.6?.5:0,1)}
  if(carte){const m=Touche.masses(photo,W,H,g,flou);for(let p=0;p<N;p++)e[p]*=1-carte[p]*(1-m[p]);
    Touche.branches(photo[0],W,H,g,carte,flou,(p,v)=>{if(v>e[p])e[p]=v;poids[p]=Math.max(poids[p],v*.8)})}
  if(garde)silhouette(brut,sub,e,poids,W,H,u);
  return Plume.tracer(e,W,H,{poids,garde,tri:o.tri,u,mini:(32-o.precis*2)*u,ecart:7*u,lisse:1.4*u,bas:.35,haut:.8})}

function enMasses(c,W,H,t){ // de grandes formes n'ont pas besoin de la pleine taille : on les cherche à celle de l'aperçu, puis on agrandit
  const k=Math.max(1,t),w=Math.ceil(W/k),h=Math.ceil(H/k),n=w*h,s=t/k,m=c.map(v=>{const f=flou(v,W,H,2*t);if(k===1)return f;const o=new Float32Array(n);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)o[y*w+x]=f[Math.min(H-1,(y+.5)*k|0)*W+Math.min(W-1,(x+.5)*k|0)];return o});
  let g=lisser(m,w,h,courant(m,w,h,6*s),Math.min(31,8*s),13,2);g=trancher(g,w,h,2.4*s,Math.round(9*s),new Float32Array(n));if(k===1)return g;
  return g.map(v=>{const o=new Float32Array(W*H);for(let y=0;y<H;y++){const b=borne((y+.5)/k-.5,0,h-1),j=Math.min(h-2,b|0),e=b-j;for(let x=0;x<W;x++){const a=borne((x+.5)/k-.5,0,w-1),i=Math.min(w-2,a|0),d=a-i,p=j*w+i;
    o[y*W+x]=(v[p]*(1-d)+v[p+1]*d)*(1-e)+(v[p+w]*(1-d)+v[p+w+1]*d)*e}}return o})}

// un bois ou une lande sombres ne deviennent pas une tache noire : leur propre relief revient, en quelques tons plus clairs
function relief([L,A,B],ecart,clair,fin,o,W,H,u){
  const N=W*H,base=flou(clair,W,H,3*u),perdu=new Float32Array(N);for(let p=0;p<N;p++)perdu[p]=Math.max(0,ecart[p]-.35*Math.abs(clair[p]-base[p])); // ce que les aplats ont gommé
  const matiere=flou(perdu,W,H,10*u),noir=flou(clair,W,H,5*u),k=new Float32Array(N),pas=9;let n=0;
  for(let p=0;p<N;p++){k[p]=o.eau&&o.eau[p]?0:borne((50-noir[p])/14,0,1)*borne((matiere[p]-.7)/1.2,0,1);if(k[p]>.3)n++}
  if(n<N*.002)return;const part=flou(k,W,H,3*u,1),fond=flou(L,W,H,9*u),doux=flou(L,W,H,.8*u,1);
  for(let p=0;p<N;p++){const w=part[p];if(w<.02||o.eau&&o.eau[p])continue;const l=doux[p]+(doux[p]-fond[p])*.7*w+7*w,q=Math.round(l/pas)*pas,v=q+pas/2*Math.tanh(3*(l-q)/pas),c=calme(borne(v,0,100),A[p],B[p]),d=o.detail[p],t=Math.max(d,w);
    for(let i=0;i<3;i++)fin[p*3+i]+=(c[i]-fin[p*3+i])*w;o.detail[p]=t}}

const encreRiche=(t,d,N)=>{const o=new Uint8Array(N);for(let p=0;p<N;p++)o[p]=255*t[p]*borne(d[p]*1.6-.25,0,1);return o};
// o : teintes (4-40), simple (1-10), trait (0-10 épaisseur), finesse (0-10 quantité), detail (null ou carte 0-1 : part du dessin fidèle en chaque point)
function dessiner(rgb,W,H,sub,o){
  // à la plume, un fichier deux fois plus grand montre des détails plus fins au lieu des mêmes en plus gros
  const N=W*H,t0=Math.max(W,H)/1400,u=o.plume&&t0>1?Math.max(t0**.35,Math.min(t0,(o.loupe||1)*.8)):t0; // ... tant que la photo a vraiment ces détails
  let brut=teintes(rgb,W,H,o.touches||o.riche);
  // photo trop petite, donc agrandie : ses bords étalés sont resserrés avant de dessiner
  o.petite=o.plume&&o.loupe/Math.max(1,t0)>1.6;
  if(o.petite){const k=Math.min(12,o.loupe);brut=trancher(brut,W,H,Math.max(1,k*.45),Math.round(k*1.6),new Float32Array(N))}
  const doux=brut.map(a=>flou(a,W,H,1,1)),fl=courant(doux,W,H,2*u);
  let lisse=lisser(doux,W,H,fl,3+o.simple*.6*u,5+o.simple*1.1,2);
  const fonds=flou(brut[0],W,H,3*u),ecart=new Float32Array(N);for(let p=0;p<N;p++)ecart[p]=Math.abs(brut[0][p]-fonds[p]);
  const net=flou(ecart,W,H,9*u);for(let p=0;p<N;p++)net[p]=borne((net[p]-1)/3,0,1);
  lisse=trancher(lisse,W,H,(1+o.simple*.35)*u,Math.round((3+o.simple*1.4)*u),net);
  lisse=lisser(lisse,W,H,courant(lisse,W,H,2*u),3+o.simple*.5*u,4+o.simple,1);
  // feuillages et mousses : des touches de pinceau, sauf là où l'on a demandé de garder la photo au plus près
  const carte=o.plume&&o.touches?Touche.reperer(brut,W,H,t0,flou,o.ajout||0):null;if(carte&&o.voulu)for(let p=0;p<N;p++)if(o.voulu[p]===1)carte[p]=0;
  const garde=o.plume&&o.tri?importance(brut,sub,o.voulu,W,H,u):null,cher=o.plume&&o.epure?o.precieux:null;
  if(garde&&cher)for(let p=0;p<N;p++)if(!(o.voulu&&o.voulu[p]>=0))garde[p]=borne(garde[p]*(1-.6*o.epure*(1-cher[p]))+.35*o.epure*cher[p],0,1);let touches=null,encre=brut;
  if(carte&&carte.some(v=>v>.5)){ // dessous, de grandes masses franches ; dessus, les touches
    const g=enMasses(brut,W,H,t0);
    encre=brut.map((v,i)=>v.map((x,p)=>x+(g[i][p]-x)*carte[p])); // l'encre suit le bord des masses, plus le grain de la mousse
    for(let i=0;i<3;i++)for(let p=0;p<N;p++)lisse[i][p]+=(g[i][p]-lisse[i][p])*carte[p];
    touches=Touche.decouper(brut,lisse,W,H,t0,carte,flou)}
  const pal=palette(lisse,N,sub,o.teintes),k=pal.length;
  let z=arrondir(etiqueter(lisse,N,pal),W,H,k,Math.max(1,o.simple*.4*u));
  const aire=(20+o.simple**2*11)*u*u;z=miettes(miettes(z,W,H,pal,aire),W,H,pal,aire);
  if(garde)z=miettes(z,W,H,pal,aire*9,garde,o.tri);
  z=fusionner(z,lisse,W,H,pal,fl.force,2+o.simple*1.5,garde,o.tri);
  const net2=o.plume&&o.riche?Gravure.dessiner(brut,W,H,t0,Math.max(u,t0**.7),o,{flou,courant,lisser,trancher,dog,versRgb:franc}):null;
  const fidele=net2||(o.detail||o.plume&&o.precis)?net2||detailler(brut,W,H,o.plume?{...o,trait:0}:o,u):null,line=new Uint8Array(N);
  if(o.trait&&!o.plume){const ep=(o.trait<1?.36:.6+o.trait*.16)*u,mini=(34-o.finesse*2.4)*u;
    const fort=courant(lisse,W,H,3*u),gros=encrer(flou(lisse[0],W,H,1,1),W,H,fort,ep*1.35,o.finesse),fin=o.finesse?encrer(doux[0],W,H,fl,ep*.75,o.finesse-2):null;
    const bord=contours(lisse,z,W,H,fort,ep*1.35,24-o.finesse*1.9),t=new Float32Array(N);
    for(let p=0;p<N;p++)t[p]=Math.max(bord[p],gros[p]*.95,fin?fin[p]*.75:0);
    sansBouts(t,W,H,mini);
    if(fidele){ // là où l'on garde le détail, seuls les grands contours du dessin simplifié restent
      const longs=sansBouts(t.slice(),W,H,110*u),d=o.detail;for(let p=0;p<N;p++)if(d[p])t[p]=t[p]*(1-d[p])+d[p]*Math.max(longs[p]*.55,fidele.trait[p]*.8)}
    const net=flou(t,W,H,1);for(let p=0;p<N;p++)line[p]=255*borne((net[p]-.16)*1.75,0,1)}
  // zones calmes (ciel, mer) : l'aplat garde une part du dégradé réel, comme un lavis ;
  const g=flou(fl.force,W,H,4*u),rvb=pal.map(c=>(o.riche?franc:vif)(c[0],c[1]/PC,c[2]/PC)),nuance=new Int8Array(N*3);
  // ailleurs seule la couleur est nuancée, pas la clarté : l'aplat reste franc mais un œil bleu reste bleu
  for(let p=0;p<N;p++){const f=borne((1.6-g[p])/1.2,0,1)*.6,q=pal[z[p]],a=q[1]/PC,b=q[2]/PC,m=rvb[z[p]];
    const c=(o.riche?franc:vif)(q[0]+(lisse[0][p]-q[0])*f,a+(lisse[1][p]-a)*.7,b+(lisse[2][p]-b)*.7);for(let i=0;i<3;i++)nuance[p*3+i]=borne(c[i]-m[i],-60,60)}
  const lab=new Uint8Array(N);for(let p=0;p<N;p++)lab[p]=z[p]+(sub[p]?0:k);
  let traits=null,contour=null;if(o.plume){const clair=aplanir(z,lisse,W,H,rvb,nuance);const ombre=v=>v<40?40-(40-v)*1.8:v;o.detail=lisible(o.riche?brut[0].map(ombre):brut[0],o.riche?clair.map(ombre):clair,o.detail,o.precis+(o.riche?2:0),W,H,u);if(carte)for(let p=0;p<N;p++)o.detail[p]*=1-carte[p];
    if(cher)for(let p=0;p<N;p++)o.detail[p]*=1-Math.min(1,o.epure*1.25)*(1-cher[p]); // arbres, rochers, sols : de grandes formes au lieu de la matière
    if(o.ombres&&fidele&&!net2)relief(brut,ecart,clair,fidele.fin,o,W,H,u);
    if(o.trait)traits=plumer(encre,lisse,z,W,H,o,u,garde,sub,carte,t0,brut);
    if(cher&&traits)traits=traits.filter(q=>{let l=0,c=0;q.p.forEach(([x,y],i)=>{if(i)l+=Math.hypot(x-q.p[i-1][0],y-q.p[i-1][1]);c+=cher[Math.min(H-1,Math.max(0,y|0))*W+Math.min(W-1,Math.max(0,x|0))]});return l>(1-c/q.p.length)*o.epure*(210-160*q.f)*u});
    if(net2){const D=o.detail,foison=flou(D,W,H,12*t0);line.set(encreRiche(net2.trait,D,N));
      // un trait court au milieu d'une pierre lisse n'est qu'une griffure ; dans le feuillage, l'encre riche suffit
      const autour=q=>{let s=0;for(const[x,y]of q.p)s+=foison[Math.min(H-1,Math.max(0,y|0))*W+Math.min(W-1,Math.max(0,x|0))];return s/q.p.length},long=q=>{let s=0;for(let i=1;i<q.p.length;i++)s+=Math.hypot(q.p[i][0]-q.p[i-1][0],q.p[i][1]-q.p[i-1][1]);return s};
      if(traits)traits=traits.filter(q=>{const f=autour(q),l=long(q),a=q.p[0],b=q.p.at(-1),droit=Math.hypot(a[0]-b[0],a[1]-b[1])/(l||1);return l>(f<.3?58-24*q.f:60+60*f)*t0**.6*(droit<.55?1.9:1)});
      if(o.objets){const c=Objets.contourner(brut,o.objets,W,H,t0,flou,foison);contour=Plume.tracer(c.trait,W,H,{poids:c.trait,u,mini:75*t0,ecart:9*t0,lisse:2.4*t0,bas:.12,haut:.35});
        // le contour remplace les traits de plume qui le longent
        const m=new Float32Array(N);for(const q of contour)for(const[x,y]of q.p)m[Math.min(H-1,Math.max(0,y|0))*W+Math.min(W-1,Math.max(0,x|0))]=1;const pres=flou(m,W,H,3*t0);
        if(traits)traits=traits.filter(q=>q.p.filter(([x,y])=>pres[Math.min(H-1,Math.max(0,y|0))*W+Math.min(W-1,Math.max(0,x|0))]>.004).length<q.p.length*.5)}}}
  return{traits,contour,touches,nature:carte?carte.nature:0,lab,pal:[...rvb,...rvb],nf:k,line,nuance,detail:o.detail,fin:fidele&&fidele.fin}}
// un ciel ou une eau de la photo, redessinés en formes découpées. masque : 1 = à redessiner ; large : étirement à plat (eau) ; k teintes
function nappe(rgb,W,H,masque,k,large){
  const N=W*H,t=Math.max(W,H)/1400;let c=teintes(rgb,W,H,true).map(v=>flou(v,W,H,1.2*t,1));
  if(large)c=c.map(v=>{const r=Math.round(large*t),o=new Float32Array(N);for(let y=0;y<H;y++){let s=0,b=y*W;for(let i=-r;i<=r;i++)s+=v[b+borne(i,0,W-1)];for(let x=0;x<W;x++){o[b+x]=s/(2*r+1);s+=v[b+Math.min(W-1,x+r+1)]-v[b+Math.max(0,x-r)]}}return o});
  if(large){let s=0,n=0;for(let p=0;p<N;p++)if(masque[p]){s+=c[0][p];n++}s/=n||1;c=[c[0].map(v=>borne(s+6+(v-s)*1.35,0,97)),c[1].map(v=>v*1.3),c[2].map(v=>v*1.3)]} // l'eau rend un peu plus de lumière que la photo n'en a gardé
  c=lisser(c,W,H,courant(c,W,H,3*t),4*t+1,6,1);c=trancher(c,W,H,1.6*t,Math.round(4*t),new Float32Array(N));
  let n=0;for(let p=0;p<N;p++)if(masque[p])n++;const q=c.map(v=>{const o=new Float32Array(n);for(let p=0,i=0;p<N;p++)if(masque[p])o[i++]=v[p];return o});
  const pal=palette(q,n,new Uint8Array(n),k),z=miettes(arrondir(etiqueter(c,N,pal),W,H,pal.length,Math.max(1,t)),W,H,pal,(large?14:22)*t*t),out=new Uint8ClampedArray(N*3);
  const cl=pal.map(v=>calme(v[0],v[1]/PC*1.05,v[2]/PC*1.05));for(let p=0;p<N;p++){const v=cl[z[p]];out[p*3]=v[0];out[p*3+1]=v[1];out[p*3+2]=v[2]}
  return out}
return{dessiner,nappe,flou,versOk,calme}
})();
