/* Détection du sujet (u2netp, onnxruntime-web). Chargée seulement à la première photo. */
const Sujet=(()=>{
let moteur=null;
const script=src=>new Promise((ok,ko)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=()=>ko(new Error('chargement de '+src));document.head.append(e)});
const octets=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
async function charger(){
  await script('ort.js');await script('wasm.js');await script('model.js');
  ort.env.wasm.numThreads=1;const wasm=octets(window.ORT_WASM),net=window.fetch.bind(window);
  window.fetch=(u,o)=>String(u&&u.url||u).endsWith('.wasm')?Promise.resolve(new Response(wasm,{headers:{'Content-Type':'application/wasm'}})):net(u,o);
  return ort.InferenceSession.create(octets(window.MODEL),{executionProviders:['wasm']})}
async function detecter(img){ // carte 320 x 320, blanc = sujet
  try{moteur=moteur||charger();const session=await moteur,Z=320,c=mk(Z,Z),x=cx2(c);x.drawImage(img,0,0,Z,Z);
    const d=x.getImageData(0,0,Z,Z).data,t=new Float32Array(3*Z*Z),m=[.485,.456,.406],sd=[.229,.224,.225];
    for(let p=0;p<Z*Z;p++)for(let k=0;k<3;k++)t[k*Z*Z+p]=(d[p*4+k]/255-m[k])/sd[k];
    const res=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',t,[1,3,Z,Z])}),o=res[session.outputNames[0]].data;
    let lo=1e9,hi=-1e9;for(const v of o){lo=Math.min(lo,v);hi=Math.max(hi,v)}
    const im=x.createImageData(Z,Z);for(let p=0;p<Z*Z;p++){const v=(o[p]-lo)/(hi-lo||1)*255;im.data.set([v,v,v,255],p*4)}x.putImageData(im,0,0);return c}
  catch(e){moteur=null;throw e}}
function centre(c){const d=cx2(c).getImageData(0,0,320,320).data;let n=0,a=0,b=0;for(let p=0;p<102400;p++)if(d[p*4]>128){n++;a+=p%320;b+=p/320|0}return n?[a/n/320,b/n/320]:[.5,.5]}
return{detecter,centre}
})();
