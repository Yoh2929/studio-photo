/* Contours d'objets : un trait franc autour de chaque rocher, chaque tronc, chaque chose repérée dans la photo.
   Reçoit la carte des objets (un numéro par pixel) ; ne sait rien de la page.                       */
const Objets=(()=>{
const borne=(v,a,b)=>v<a?a:v>b?b:v;
function ranger(carte,W,H,g,flou){ // bords adoucis : chaque point rejoint l'objet le plus présent autour de lui
  const N=W*H;let n=0;for(let p=0;p<N;p++)if(carte[p]>n)n=carte[p];n++;
  const c=Array.from({length:n},()=>[W,H,-1,-1]);for(let y=0,p=0;y<H;y++)for(let x=0;x<W;x++,p++){const b=c[carte[p]];if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y}
  const best=new Float32Array(N).fill(-1),id=new Uint8Array(N),r=Math.max(1,2.6*g),m=Math.ceil(r*2.5);
  c.forEach((b,k)=>{if(b[2]<0)return;const x0=Math.max(0,b[0]-m),y0=Math.max(0,b[1]-m),w=Math.min(W-1,b[2]+m)-x0+1,h=Math.min(H-1,b[3]+m)-y0+1,a=new Float32Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(carte[(y+y0)*W+x+x0]===k)a[y*w+x]=1;const f=w>4*r&&h>4*r?flou(a,w,h,r):a,z=k?1:.75;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=(y+y0)*W+x+x0,v=f[y*w+x]*z;if(v>best[p]){best[p]=v;id[p]=k}}});
  return id}
// encre 0-1 posée sur les bords ; un bord que rien ne montre dans la photo n'est pas tracé, un bord entre deux feuillages non plus
function contourner(c,carte,W,H,g,flou,foison){
  const N=W*H,id=ranger(carte,W,H,g,flou),e=new Float32Array(N),D=Math.max(2,Math.round(5*g)),s=c.map(v=>flou(v,W,H,2.5*g)),force=new Map(),cle=(p,q)=>Math.min(id[p],id[q])*256+Math.max(id[p],id[q]);
  const voir=(p,q,o)=>{const u=p-o*D,v=q+o*D,d=Math.hypot(s[0][u]-s[0][v],1.6*(s[1][u]-s[1][v]),1.6*(s[2][u]-s[2][v]));let z=force.get(cle(p,q));if(!z)force.set(cle(p,q),z=[0,0,0]);z[0]+=d;z[1]++;z[2]+=foison?Math.min(foison[u],foison[v]):0};
  for(let y=D+1;y<H-D-2;y++)for(let x=D+1,p=y*W+D+1;x<W-D-2;x++,p++){if(id[p]!==id[p+1])voir(p,p+1,1);if(id[p]!==id[p+W])voir(p,p+W,W)}
  // et sur place : le réseau dessine large, un contour ne se trace que là où la photo montre vraiment un bord
  const v=new Float32Array(N),n=new Float32Array(N);for(let y=D+1;y<H-D-2;y++)for(let x=D+1,p=y*W+D+1;x<W-D-2;x++,p++)for(const o of[1,W])if(id[p]!==id[p+o]){const a=p-o*D,b=p+o+o*D;v[p]+=Math.hypot(s[0][a]-s[0][b],1.6*(s[1][a]-s[1][b]),1.6*(s[2][a]-s[2][b]));n[p]++}
  const vm=flou(v,W,H,9*g),nm=flou(n,W,H,9*g),ici=p=>nm[p]>1e-5?borne((vm[p]/nm[p]-7.5)/5,0,1):0;
  for(let y=1;y<H-1;y++)for(let x=1,p=y*W+1;x<W-1;x++,p++)for(const q of[p+1,p+W]){if(id[p]===id[q])continue;const z=force.get(cle(p,q));if(!z)continue;const d=z[0]/z[1],f=z[2]/z[1];e[p]=Math.max(e[p],ici(p)*(foison?borne((.68-foison[p])/.15,0,1):1)*borne((d-6-14*f)/11,0,1)*borne((.55-f)/.2,0,1))}
  return{id,trait:e}}
return{contourner}
})();
