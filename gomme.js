/* Gomme intelligente : retire un objet et reconstitue ce qu'il cachait d'après le décor autour (réseau MI-GAN).
   Tourne dans un Web Worker, ou dans la page si les workers sont refusés. Rien ne quitte l'appareil.
   Message : {rgba, W, H, trou}  (trou : 1 = à effacer)  ->  {propositions:[rgba…]}, la plus sobre d'abord, où seuls les pixels du trou ont changé. */
const Gomme=(()=>{
let session=null;const octets=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
async function charger(script){
  if(!self.ort)await script('ort.js');if(!self.ORT_WASM){self.window=self;await script('wasm.js')}await script('gomme-modele.js');
  ort.env.wasm.numThreads=1;const wasm=octets(self.ORT_WASM),net=self.fetch.bind(self);
  self.fetch=(u,o)=>String(u&&u.url||u).endsWith('.wasm')?Promise.resolve(new Response(wasm,{headers:{'Content-Type':'application/wasm'}})):net(u,o);
  const s=await ort.InferenceSession.create(octets(self.GOMME),{executionProviders:['wasm']});self.GOMME=null;return s}
function morceaux(trou,W,H){ // sépare les zones éloignées : chacune est refaite avec toute la finesse du réseau
  const c=8,w=Math.ceil(W/c),h=Math.ceil(H/c),m=new Uint8Array(w*h),vu=new Uint8Array(w*h),l=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(trou[y*W+x])m[(y/c|0)*w+(x/c|0)]=1;
  for(let s=0;s<w*h;s++){if(!m[s]||vu[s])continue;const p=[s],g=[];vu[s]=1;while(p.length){const q=p.pop(),x=q%w,y=q/w|0;g.push(q);
      for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const X=x+a,Y=y+b,r=Y*w+X;if(X>=0&&Y>=0&&X<w&&Y<h&&m[r]&&!vu[r]){vu[r]=1;p.push(r)}}}
    l.push(new Set(g))}
  return l.sort((a,b)=>b.size-a.size).map(g=>(x,y)=>g.has((y/c|0)*w+(x/c|0)))}
async function effacer({rgba,W,H,trou},script){
  session=session||charger(script);let s;try{s=await session}catch(e){session=null;throw e}
  const N=W*H,ESSAIS=[[0,0],[1,0],[1,8]],sorties=ESSAIS.map(()=>new Uint8ClampedArray(rgba)); // [miroir, débord] : trois lectures du même décor
  for(const dans of morceaux(trou,W,H)){
    const zone=new Uint8Array(N);for(let p=0;p<N;p++)if(trou[p]&&dans(p%W,p/W|0))zone[p]=1;
    const essais=[];
    for(const[miroir,bord]of ESSAIS){
      const m=new Uint8Array(N).fill(255),img=new Uint8Array(N*3),src=sorties[0],ou=p=>miroir?p-p%W+W-1-p%W:p;
      for(let p=0;p<N;p++){const q=ou(p);for(let c=0;c<3;c++)img[c*N+q]=src[p*4+c];if(zone[p]){m[q]=0;if(bord){const x=p%W,y=p/W|0;for(const[a,b]of[[bord,0],[-bord,0],[0,bord],[0,-bord]]){const X=x+a,Y=y+b;if(X>=0&&Y>=0&&X<W&&Y<H)m[ou(Y*W+X)]=0}}}}
      const r=await s.run({image:new ort.Tensor('uint8',img,[1,3,H,W]),mask:new ort.Tensor('uint8',m,[1,1,H,W])}),d=r.result.data;
      let relief=0,n=0;for(let p=0;p<N-W;p++)if(zone[p]&&p%W<W-1&&p%W){const q=ou(p);for(let c=0;c<3;c++)relief+=Math.abs(d[c*N+q]-d[c*N+q+1])+Math.abs(d[c*N+q]-d[c*N+q+W]);n++}
      essais.push({d,ou,relief:relief/(n||1)})}
    essais.sort((a,b)=>a.relief-b.relief); // le plus sobre d'abord : c'est celui qui invente le moins
    essais.forEach(({d,ou},i)=>{for(let p=0;p<N;p++)if(zone[p]){const q=ou(p);for(let c=0;c<3;c++)sorties[i][p*4+c]=d[c*N+q]}})}
  return{propositions:sorties}}
return{effacer}
})();
if(typeof document==='undefined'){
  onmessage=e=>Gomme.effacer(e.data,s=>importScripts(s)).then(r=>postMessage(r,r.propositions.map(a=>a.buffer)),x=>postMessage({erreur:String(x&&x.message||x)}));
  postMessage({pret:true})}
