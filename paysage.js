/* Lecture du paysage : où sont le ciel, l'eau, et ce qu'un dessinateur garderait précis (maisons, bateaux, gens, enseignes).
   Réseau DeepLab v3 MobileNetV2 entraîné sur ADE20K. Tourne dans la page, une fois par photo, en une ou deux secondes. */
const Paysage=(()=>{
let reseau=null;const octets=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0)),Z=513,S=129,K=151;
const script=src=>new Promise((ok,ko)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=()=>ko(new Error('chargement de '+src));document.head.append(e)});
const CIEL=[3],EAU=[22,27,61,110,114,129],PRECIS=[1,2,9,13,15,16,20,21,23,26,33,43,44,49,62,70,77,81,84,85,87,88,89,94,103,104,127,133,141,143,148,150];
const RANG=new Uint8Array(K);for(const[n,l]of[[1,CIEL],[2,EAU],[3,PRECIS]])for(const i of l)RANG[i]=n;
async function charger(){await script('paysage-modele.js');const s=await ort.InferenceSession.create(octets(self.PAYSAGE_MODELE),{executionProviders:['wasm']});self.PAYSAGE_MODELE=null;return s}
// à appeler après Sujet.detecter, qui prépare le moteur. Renvoie un canvas : rouge = ciel, vert = eau, bleu = à garder précis
// probable : les couleurs montrent déjà un ciel. Sinon il faut une lecture très nette : un mur gris derrière un chat n'est pas du ciel
async function lire(img,probable){
  reseau=reseau||charger();let s;try{s=await reseau}catch(e){reseau=null;throw e}
  const k=Z/Math.max(img.width,img.height),w=Math.round(img.width*k),h=Math.round(img.height*k),c=mk(Z,Z),x=cx2(c);x.fillStyle='#808080';x.fillRect(0,0,Z,Z);x.imageSmoothingQuality='high';x.drawImage(img,0,0,w,h);
  const d=x.getImageData(0,0,Z,Z).data,t=new Float32Array(Z*Z*3);for(let p=0;p<Z*Z;p++)for(let i=0;i<3;i++)t[p*3+i]=d[p*4+i]/127.5-1;
  const l=(await s.run({[s.inputNames[0]]:new ort.Tensor('float32',t,[1,Z,Z,3])}))[s.outputNames[0]].data;
  const a=Math.max(2,Math.round((w-1)/4)+1),b=Math.max(2,Math.round((h-1)/4)+1),o=mk(a,b),y=o.getContext('2d'),im=y.createImageData(a,b);
  for(let j=0;j<b;j++)for(let i=0;i<a;i++){const q=(j*S+i)*K,g=[0,0,0,0];let m=-1e9;for(let n=0;n<K;n++)if(l[q+n]>m)m=l[q+n];for(let n=0;n<K;n++)g[RANG[n]]+=Math.exp(l[q+n]-m);
    const z=g[0]+g[1]+g[2]+g[3];im.data.set([255*g[1]/z,255*g[2]/z,255*g[3]/z,255],(j*a+i)*4)}
  let n=0,sur=0;for(let p=0;p<a*b;p++)if(im.data[p*4]>127){n++;sur+=im.data[p*4]/255}
  if(!probable&&(n<a*b*.12||sur/n<.93))for(let p=0;p<a*b;p++)im.data[p*4]=im.data[p*4+1]=0;
  y.putImageData(im,0,0);return o}
return{lire}
})();
