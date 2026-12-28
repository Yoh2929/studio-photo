/* Rendu : assemble l'affiche à partir de l'image coloriée par l'atelier.
   Contient tout ce qui se règle à l'œil : ambiances, éléments décoratifs, textes, fonds, cadres. */
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const cx2=c=>c.getContext('2d',{willReadFrequently:true});
const rng=a=>()=>(a=(a*16807)%2147483647)/2147483647;

/* ---------- ambiances ---------- */
// Une ambiance ne porte que des couleurs. Le niveau de détail, le trait, le cadrage et les textes n'y sont jamais.
const T={
 'Affiche douce':{doux:1},
 'Douce et rosée':{doux:1,mer:'#aeb6cb'},
 'Affiche rétro':{mix:['#f9ead6',.16],sat:1.25},
 'Naturel':{sat:1.1},
 'Bande dessinée':{sat:1.6,con:1.2},
 'Pastel':{mix:['#fff4ec',.4],sat:.95},
 'Bretagne':{ramp:['#1f3550','#2f6f86','#6fb0b0','#d9c9a8','#f6efd8']},
 'Couchant':{ramp:['#2d2a4a','#7a4a6b','#d0696a','#f2a56b','#fbe3b0']},
 'Pop':{ramp:['#23195c','#d81e6f','#ff7a1a','#ffd21f','#fff7d6']},
 'Sépia':{ramp:['#2e2018','#6e5038','#a98a66','#d8c3a0','#f6ecd8']},
 'Noir et blanc':{ramp:['#141414','#555555','#999999','#d0d0d0','#fafafa']},
 'Riso bleu':{ramp:['#16306b','#2b57b8','#7f9fe0','#f4a6a0','#fdf3e6']},
 'Jungle':{ramp:['#13261f','#2f5a3f','#7b9a4a','#d9b65a','#f5ecc4']},
 'Néon nuit':{ramp:['#0d0b24','#3a1c71','#b0239a','#20d3c2','#f4f7c5']}
};
const AMBIANCES={
 'Glaz':{theme:'Affiche douce',ciel:'glaz'},
 'Bleu ciel':{theme:'Affiche douce',ciel:'azur'},
 'Rose':{theme:'Douce et rosée',ciel:'rose'},
 'Bleu du soir':{theme:'Douce et rosée',ciel:'bleu'},
 'Grand bleu':{theme:'Affiche douce',ciel:'pur',titre:'#ffffff'},
 'Couleurs photo':{theme:'Affiche rétro',ciel:'teintes',encre:'#3a3234'},
 'Naturel':{theme:'Naturel',ciel:'teintes',encre:'#3a3234'},
 'Bande dessinée':{theme:'Bande dessinée',ciel:'vif',encre:'#1d1a22'},
 'Pastel':{theme:'Pastel',ciel:'pastel'},
 'Bretagne':{theme:'Bretagne',ciel:'large',encre:'#1f3550'},
 'Couchant':{theme:'Couchant',ciel:'couchant',encre:'#2d2a4a'},
 'Pop':{theme:'Pop',ciel:'pop',encre:'#23195c'},
 'Jungle':{theme:'Jungle',ciel:'jungle',encre:'#13261f'},
 'Riso bleu':{theme:'Riso bleu',ciel:'riso',encre:'#16306b'},
 'Néon nuit':{theme:'Néon nuit',ciel:'neon',encre:'#0d0b24'},
 'Sépia':{theme:'Sépia',ciel:'sepia',encre:'#2e2018'},
 'Noir et blanc':{theme:'Noir et blanc',ciel:'gris',encre:'#141414',titre:'#ffffff'}
};
const ENCRE='#474247',CREME='#fbeecb';

/* ---------- éléments décoratifs ---------- */
// les dessins sont dans decors.js. Ici, ceux qui ne sont plus proposés mais que d'anciens travaux utilisent encore
const S={
 'Étoile':x=>{x.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?20:48;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fill();x.stroke()},
 'Cœur':x=>{x.beginPath();x.moveTo(0,40);x.bezierCurveTo(-70,-8,-30,-58,0,-20);x.bezierCurveTo(30,-58,70,-8,0,40);x.fill();x.stroke()},
 'Verre':x=>{x.beginPath();x.moveTo(-24,-40);x.quadraticCurveTo(-24,6,0,6);x.quadraticCurveTo(24,6,24,-40);x.closePath();x.fill();x.stroke();x.lineWidth=4;x.beginPath();x.moveTo(0,6);x.lineTo(0,40);x.moveTo(-18,42);x.lineTo(18,42);x.stroke()}
};
const RENOMMES={'Herbes':'Oyats','Médaillon':'Tampon'};
// accorde une couleur à l'ambiance : les ambiances à palette la remplacent par la leur, de même clarté
function accorder(c,nom){const t=T[AMBIANCES[nom].theme],v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),l=.3*v[0]+.59*v[1]+.11*v[2],h=o=>'#'+o.map(q=>Math.round(Math.max(0,Math.min(255,q))).toString(16).padStart(2,'0')).join('');
  if(t.ramp){const R=t.ramp.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))),u=l/255*(R.length-1),i=Math.min(R.length-2,u|0);return h(R[i].map((q,k)=>q+(R[i+1][k]-q)*(u-i)))}
  return t.sat>1.4?h(v.map(q=>l+(q-l)*1.3)):t.mix&&t.mix[1]>.3?h(v.map(q=>q+(255-q)*.25)):c}
const decorDe=it=>Decors.D[RENOMMES[it.name]||it.name];

function drawText(x,it,w){
  const size=it.size/100*w;x.font=`${size}px "${it.font}",sans-serif`;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';
  const chars=[...it.text],sp=it.space/200*size,ws=chars.map(c=>x.measureText(c).width+sp),total=ws.reduce((a,b)=>a+b,0)-sp;
  const ang=it.curve/100*Math.PI*1.6,R=ang?total/ang:0;
  const draw=(dx,dy,mode)=>{
    const put=(t,a,b)=>{if(mode!=='edge')x.fillText(t,a,b);else x.strokeText(t,a,b)};
    if(!ang&&!sp){put(it.text,dx,dy);return}
    let u=-total/2;chars.forEach((c,i)=>{const m=u+(ws[i]-sp)/2;u+=ws[i];x.save();
      if(ang){const a=m/R;x.translate(dx+R*Math.sin(a),dy+R*(1-Math.cos(a)));x.rotate(a)}else x.translate(dx+m,dy);put(c,0,0);x.restore()})};
  if(it.fx==='bandeau'&&!ang){x.fillStyle=it.edge;x.fillRect(-total/2-size*.4,-size*.68,total+size*.8,size*1.36)}
  if(it.fx==='ombre'){x.save();x.shadowColor='rgba(20,30,45,.3)';x.shadowOffsetX=size*.025;x.shadowOffsetY=size*.045;x.shadowBlur=size*.02;x.fillStyle=it.color;draw(0,0);x.restore()}
  if(it.fx==='relief'){x.fillStyle=it.edge;for(let i=10;i>0;i--)draw(i*size*.008,i*size*.008)}
  if(it.stroke){x.strokeStyle=it.edge;x.lineWidth=it.stroke/100*size*1.4;draw(0,0,'edge')}
  x.fillStyle=it.color;draw(0,0);
  return{w:total,h:size*1.3+Math.abs(ang?R*(1-Math.cos(ang/2)):0)};
}

/* ---------- composition ---------- */
function fond(x,w,h,e,image){
  const m=e.bg,a=e.bg1,b=e.bg2;if(m==='photo')return;
  x.fillStyle=a;x.fillRect(0,0,w,h);
  if(m==='degrade'||m==='affiche'){const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,a);g.addColorStop(.85,b);x.fillStyle=g;x.fillRect(0,0,w,h)}
  x.fillStyle=b;x.strokeStyle=b;
  if(m==='rayons'){const R=w+h;for(let i=0;i<24;i+=2){x.beginPath();x.moveTo(w/2,h*.55);x.arc(w/2,h*.55,R,i*Math.PI/12,(i+1)*Math.PI/12);x.fill()}}
  if(m==='pois')for(let j=0;j*w*.09<h+w*.1;j++)for(let i=0;i<13;i++){x.beginPath();x.arc(i*w*.09+(j%2)*w*.045,j*w*.09,w*.018,0,7);x.fill()}
  if(m==='rayures')for(let i=-h;i<w;i+=w*.14){x.beginPath();x.moveTo(i,0);x.lineTo(i+w*.07,0);x.lineTo(i+w*.07+h,h);x.lineTo(i+h,h);x.fill()}
  if(m==='vagues'){x.lineWidth=w*.008;x.lineCap='round';for(let j=0;j*w*.08<h;j++)for(let i=-1;i<10;i++){const X=i*w*.12+(j%2)*w*.06,Y=j*w*.08;x.beginPath();x.arc(X,Y,w*.045,.15*Math.PI,.85*Math.PI);x.stroke()}}
  if(m==='affiche'){x.fillStyle='#f3c795';x.beginPath();x.arc(w/2,h*.44,Math.min(w,h)*.36,0,7);x.fill();x.fillStyle='#f6ecc6';x.strokeStyle='#f6ecc6';
    for(let i=0;i<8;i++){x.save();x.translate(((i*.618+.08)%1)*w,h*(.08+((i*.427)%1)*.75));x.scale(w*(.0017+(i%3)*.0007),w*(.0017+(i%3)*.0007));x.shadowColor='rgba(60,60,90,.2)';x.shadowOffsetY=w*.004;Decors.D['Nuage'].d(x,'#f6ecc6');x.restore()}}
  if(m==='image'&&image){const k=Math.max(w/image.width,h/image.height);x.drawImage(image,(w-image.width*k)/2,(h-image.height*k)/2,image.width*k,image.height*k)}
}
const grainTile=(()=>{const c=mk(200,200),x=cx2(c),d=x.createImageData(200,200),r=rng(3);for(let i=0;i<40000;i++){const v=r()*255;d.data.set([v,v,v,255],i*4)}x.putImageData(d,0,0);return c})();
// vue : {image, sol, ambiance} ; e : état de la photo ; aide : {sel} pour montrer l'élément choisi ; fichiers : images ajoutées
function composer(x,w,h,vue,e,fichiers,aide){
  const rond=e.format.endsWith('r'),amb=AMBIANCES[vue.ambiance];
  x.save();x.clearRect(0,0,w,h);
  if(rond){x.beginPath();x.arc(w/2,h/2,Math.min(w,h)/2,0,7);x.clip()}
  x.fillStyle='#f6f1e4';x.fillRect(0,0,w,h);fond(x,w,h,e,fichiers.fond);
  x.imageSmoothingQuality='high';x.drawImage(vue.image,0,0,w,h);
  if(e.grain){x.save();x.globalAlpha=e.grain/200;x.globalCompositeOperation='overlay';x.scale(w/225,w/900);x.fillStyle=x.createPattern(grainTile,'repeat');x.fillRect(0,0,225,900*h/w);x.restore()}
  const poser=it=>{x.save();x.translate(it.x*w,it.y*h);x.rotate(it.rot*Math.PI/180);let b=null;
    if(it.type==='text')b=drawText(x,it.color?it:{...it,color:amb.titre||CREME},w);
    else{const s=it.size/100*w;if(it.flip)x.scale(-1,1);
      if(it.type==='img'){const i=fichiers[it.fichier];if(i){const hh=s*i.height/i.width;x.drawImage(i,-s/2,-hh/2,s,hh);b={w:s,h:hh}}}
      else{x.scale(s/100,s/100);const d=decorDe(it),q=c=>accorder(c,vue.ambiance);if(d)d.d(x,it.color||q(d.c),q,amb.encre||ENCRE);else{x.fillStyle=it.color;x.strokeStyle='#3a3234';x.lineWidth=1.5;S[it.name](x,it.color)}b={w:s,h:s}}}
    x.restore();if(aide&&b)aide.boites[it.id]={w:b.w/w,h:b.h/h}};
  const cache=it=>vue.sol&&(it.role==='titre'?e.derriere:it.fond); // entre le ciel et la terre
  if(e.items.some(cache)){for(const it of e.items)if(cache(it))poser(it);x.drawImage(vue.sol,0,0,w,h)}
  if(+e.frame){const t=e.fw/100*Math.min(w,h),f=+e.frame,cadre=(marge,l,c)=>{x.strokeStyle=c;x.lineWidth=l;x.beginPath();if(rond)x.arc(w/2,h/2,Math.min(w,h)/2-marge-l/2,0,7);else x.rect(marge+l/2,marge+l/2,w-2*marge-l,h-2*marge-l);x.stroke()};
    x.save();if(f===1)cadre(0,t,'#fffdf6');if(f===3)cadre(0,t,e.fc);if(f===2){cadre(0,t,'#fffdf6');cadre(t*1.3,t*.18,e.fc);cadre(t*1.7,t*.08,e.fc)}x.restore()}
  for(const it of e.items)if(!cache(it))poser(it);
  x.restore();
  const it=aide&&e.items.find(i=>i.id===aide.sel),b=it&&aide.boites[it.id];
  if(b){x.save();x.translate(it.x*w,it.y*h);x.rotate(it.rot*Math.PI/180);x.setLineDash([12,8]);x.lineWidth=3;x.strokeStyle='#ff5a3c';x.strokeRect(-b.w*w/2,-b.h*h/2,b.w*w,b.h*h);x.restore()}
}
