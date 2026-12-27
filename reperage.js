/* Repérage des objets : chaque rocher, tronc ou chose de la photo reçoit un numéro (réseau MobileSAM).
   Tourne dans un Web Worker, ou dans la page si les workers sont refusés. Rien ne quitte l'appareil.
   Message : {rgba, W, H} (grand côté : 1024)  ->  {avance: 0-1} pendant le calcul, puis {carte, W, H} : un numéro par pixel, 0 = rien de net. */
const Reperage=(()=>{
let reseau=null;const octets=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
async function charger(script){
  if(!self.ort)await script('ort.js');if(!self.ORT_WASM){self.window=self;await script('wasm.js')}
  await script('objets-regard.js');await script('objets-contour.js');
  ort.env.wasm.numThreads=1;const wasm=octets(self.ORT_WASM),net=self.fetch.bind(self);
  self.fetch=(u,o)=>String(u&&u.url||u).endsWith('.wasm')?Promise.resolve(new Response(wasm,{headers:{'Content-Type':'application/wasm'}})):net(u,o);
  const ouvrir=t=>ort.InferenceSession.create(octets(t),{executionProviders:['wasm']}),regard=await ouvrir(self.OBJETS_REGARD);self.OBJETS_REGARD=null;
  const contour=await ouvrir(self.OBJETS_CONTOUR);self.OBJETS_CONTOUR=null;return{regard,contour}}
async function reperer({rgba,W,H},script,avance){
  reseau=reseau||charger(script);let r;try{r=await reseau}catch(e){reseau=null;throw e}
  const T=(d,f)=>new ort.Tensor('float32',d,f),img=new Float32Array(W*H*3);for(let p=0;p<W*H;p++)for(let c=0;c<3;c++)img[p*3+c]=rgba[p*4+c];
  const vu=Object.values(await r.regard.run({[r.regard.inputNames[0]]:T(img,[H,W,3])}))[0];
  const Z=256,w=W>>2,h=H>>2,pas=40,l=[],deja=new Uint8Array(w*h),points=[];for(let y=pas/2;y<H;y+=pas)for(let x=pas/2;x<W;x+=pas)points.push([x,y]);
  // un point sur trois d'abord : ceux qui tombent dans un objet déjà bien cerné sont ensuite passés
  points.map((q,i)=>[i*7%3,q]).sort((a,b)=>a[0]-b[0]).forEach((q,i)=>points[i]=q[1]);
  const vide=T(new Float32Array(Z*Z),[1,1,Z,Z]);
  for(let i=0;i<points.length;i++){const[x,y]=points[i];if(deja[(y>>2)*w+(x>>2)]>1)continue;
    if(i%4===0){avance(i/points.length);await new Promise(ok=>setTimeout(ok))}
    const s=await r.contour.run({image_embeddings:vu,point_coords:T([x,y,0,0],[1,2,2]),point_labels:T([1,-1],[1,2]),mask_input:vide,has_mask_input:T([0],[1]),orig_im_size:T([16,16],[2])}),note=s.iou_predictions.data,m=s.low_res_masks.data;
    for(let k=1;k<4;k++){if(note[k]<.84)continue;let a=0,b=0,c=0;const f=new Float32Array(w*h);
      for(let Y=0;Y<h;Y++)for(let X=0;X<w;X++){const v=m[(k*Z+Y)*Z+X];f[Y*w+X]=v;if(v>0)a++;if(v>1)b++;if(v>-1)c++}
      if(a<40||b/c<.86)continue; // un objet dont le bord hésite n'est pas un objet
      l.push({f,a,n:note[k]*b/c});if(a<w*h*.2)for(let p=0;p<w*h;p++)if(f[p]>0)deja[p]++}}
  l.sort((a,b)=>b.n-a.n);const g=[];
  for(const q of l)if(g.every(o=>{if(Math.min(o.a,q.a)<.7*Math.max(o.a,q.a))return true;let i=0;for(let p=0;p<w*h;p++)if(o.f[p]>0&&q.f[p]>0)i++;return i<.7*(o.a+q.a-i)}))g.push(q);
  g.sort((a,b)=>b.a-a.a);const L=w*4,K=h*4,carte=new Uint8Array(L*K); // du plus grand au plus petit : le détail reste devant
  g.slice(0,254).forEach(({f},n)=>{for(let y=0;y<K;y++){const v=Math.max(0,Math.min(h-1.001,(y+.5)/4-.5)),j=v|0,b=v-j;for(let x=0;x<L;x++){const u=Math.max(0,Math.min(w-1.001,(x+.5)/4-.5)),i=u|0,a=u-i,p=j*w+i;
    if((f[p]*(1-a)+f[p+1]*a)*(1-b)+(f[p+w]*(1-a)+f[p+w+1]*a)*b>0)carte[y*L+x]=n+1}}});
  return{carte,W:L,H:K}}
return{reperer}
})();
if(typeof document==='undefined'){
  onmessage=e=>Reperage.reperer(e.data,s=>importScripts(s),avance=>postMessage({avance})).then(r=>postMessage(r,[r.carte.buffer]),x=>postMessage({erreur:String(x&&x.message||x)}));
  postMessage({pret:true})}
