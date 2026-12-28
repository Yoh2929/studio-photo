/* Décors : dessins maison, à l'encre et en aplats comme le reste de l'affiche.
   Chacun tient dans un carré de -50 à 50. c : sa couleur principale ; q : accorde les autres couleurs à l'ambiance ; e : l'encre.
   Pour en ajouter un : une ligne dans Decors.D. fond : posé par défaut derrière le paysage. */
const Decors=(()=>{
const hasard=a=>()=>(a=(a*16807)%2147483647)/2147483647,rvb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hexa=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
const vers=(h,b,k)=>{const a=rvb(h),z=rvb(b);return hexa(a.map((v,i)=>v+(z[i]-v)*k))},ombre=(h,k=.2)=>vers(h,'#3c3a52',k),clair=(h,k=.4)=>vers(h,'#fffdf4',k);
function forme(x,d,plein,trait,ep=1.1){const p=new Path2D(d);if(plein){x.fillStyle=plein;x.fill(p)}if(trait){x.strokeStyle=trait;x.lineWidth=ep;x.lineCap=x.lineJoin='round';x.stroke(p)}}
function dans(x,d,faire){x.save();x.clip(new Path2D(d));faire();x.restore()}
function lame(x,x0,y0,x1,y1,courbe,l,plein){ // brin effilé : large au pied, pointu au bout
  const mx=(x0+x1)/2+courbe,my=(y0+y1)/2,dx=x1-x0,dy=y1-y0,n=Math.hypot(dx,dy)||1,a=-dy/n*l/2,b=dx/n*l/2;x.fillStyle=plein;x.beginPath();x.moveTo(x0+a,y0+b);x.quadraticCurveTo(mx+a*.8,my+b*.8,x1,y1);x.quadraticCurveTo(mx-a*.8,my-b*.8,x0-a,y0-b);x.fill()}
function houppe(x,cx,cy,rx,ry,r,plein,trait){ // masse de feuillage : bosses inégales, dessous aplati
  const n=11,p=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2+r()*.25,k=.86+r()*.22;p.push([cx+Math.cos(a)*rx*k,cy+Math.sin(a)*(Math.sin(a)>0?ry*.55:ry)*k])}
  x.beginPath();x.moveTo(...p[0]);for(let i=1;i<=n;i++){const a=p[i-1],b=p[i%n],m=[(a[0]+b[0])/2,(a[1]+b[1])/2],d=[m[0]-cx,m[1]-cy],l=Math.hypot(...d)||1;x.quadraticCurveTo(m[0]+d[0]/l*rx*.3,m[1]+d[1]/l*ry*.34,b[0],b[1])}
  x.closePath();x.fillStyle=plein;x.fill();if(trait){x.strokeStyle=trait;x.lineWidth=1;x.lineJoin='round';x.stroke()}}
const cercle=(x,a,b,r,plein,trait,ep=1.1)=>{x.beginPath();x.arc(a,b,r,0,7);if(plein){x.fillStyle=plein;x.fill()}if(trait){x.strokeStyle=trait;x.lineWidth=ep;x.stroke()}};

const D={
 'Oiseaux':{c:'#33343c',taille:18,d(x,c){x.fillStyle=c;for(const[a,b,s]of[[-28,-10,16],[8,-30,11],[24,4,20],[-10,26,9]]){x.beginPath();x.moveTo(a-s,b-s*.3);x.quadraticCurveTo(a-s*.4,b-s*.7,a,b);x.quadraticCurveTo(a+s*.4,b-s*.7,a+s,b-s*.3);x.quadraticCurveTo(a+s*.3,b-s*.25,a,b+s*.3);x.quadraticCurveTo(a-s*.3,b-s*.25,a-s,b-s*.3);x.fill()}}},
 'Goéland':{c:'#fdfaf0',taille:20,d(x,c,q,e){
  const g=q('#a9b7c0'),n=q('#3b3f4a');
  const loin='M-3 2C-9 -10 -20 -20 -46 -23C-41 -19 -36 -17 -33 -13C-27 -11 -24 -7 -20 -3C-15 3 -9 6 -1 7Z';forme(x,loin,ombre(g,.12),e,.9);dans(x,loin,()=>forme(x,'M-50 -26L-34 -24L-30 -9L-50 -14Z',n));
  const corps='M-30 19C-21 12 -14 4 -2 0C9 -4 18 -5 25 -2C28 -1 30 1 30 3C27 9 14 15 1 16C-9 17 -18 18 -30 19Z';forme(x,corps,c,e);dans(x,corps,()=>forme(x,'M-30 20C-10 14 12 14 30 4L30 22L-30 24Z',ombre(c,.16)));
  forme(x,'M29.5 .5C33 1 36 2.4 37.5 4.6C34 5 31.5 5 29 4.4Z',q('#e9a93c'),e,.8);cercle(x,24.6,.6,1,n);
  const pres='M12 2C13 -14 21 -30 47 -42C45 -37 46 -33 42 -29C42 -25 38 -22 36 -18C32 -8 22 3 4 8C2 6 6 4 12 2Z';forme(x,pres,g,e);dans(x,pres,()=>{forme(x,'M30 -45L50 -45L42 -20L34 -27Z',n);forme(x,'M4 9C20 5 30 -4 37 -20L46 -20L30 14Z',c)});
  forme(x,'M14 -2C18 -13 25 -23 35 -30M20 -3C25 -10 30 -16 36 -20',null,e,.6)}},
 'Nuage':{c:'#fbeecb',taille:34,fond:true,d(x,c){x.fillStyle=c;Ciel.nuage(x,0,6,98,27,hasard(29))}},
 'Gros nuage':{c:'#fbeecb',taille:44,fond:true,d(x,c){const b=[[-36,14,10],[-24,6,14],[-9,-6,18],[9,-12,20],[25,0,16],[37,12,11],[-14,12,14],[8,10,16],[24,13,12]],masse=(dx,dy,k)=>{x.beginPath();for(const[a,o,r]of b){x.moveTo(a+dx+r*k,o+dy);x.arc(a+dx,o+dy,r*k,0,7)}x.rect(-40+dx,12+dy,80,11*k);x.fill()};
   const p=new Path2D();for(const[a,o,r]of b){p.moveTo(a+r,o);p.arc(a,o,r,0,7)}p.roundRect(-46,8,94,16,8);x.save();x.beginPath();x.rect(-60,-60,120,84);x.clip();x.fillStyle=ombre(c,.13);x.fill(p);x.clip(p);x.fillStyle=c;masse(-3,-4.5,.97);x.fillStyle=clair(c,.6);for(const[a,o,r]of[[-13,-11,11],[5,-18,12],[23,-5,9]]){x.beginPath();x.arc(a,o,r,0,7);x.arc(a+3,o+4,r,0,7,true);x.fill('evenodd')}x.restore()}},
 'Soleil':{c:'#f6c885',taille:30,fond:true,d(x,c){x.globalAlpha=.22;cercle(x,0,0,50,c);x.globalAlpha=.4;cercle(x,0,0,43,c);x.globalAlpha=1;cercle(x,0,0,36,c)}},
 'Soleil rétro':{c:'#ef9b62',taille:46,fond:true,d(x,c){x.save();x.beginPath();x.rect(-50,-50,100,58);for(let i=0,y=8;y<38;i++){const v=2+i*1.15,p=Math.max(2,8.5-i*.95);y+=v;x.rect(-50,y,100,p);y+=p}x.clip();const g=x.createLinearGradient(0,-46,0,46);g.addColorStop(0,clair(c,.45));g.addColorStop(1,c);cercle(x,0,0,46,g);x.restore()}},
 'Lune':{c:'#fbeecb',taille:20,fond:true,d(x,c){x.globalAlpha=.16;cercle(x,0,0,49,c);x.globalAlpha=1;cercle(x,0,0,37,c);const o=ombre(c,.13);dans(x,'M-37 0A37 37 0 1 0 37 0A37 37 0 1 0 -37 0Z',()=>{for(const[a,b,r]of[[-13,-12,9],[10,-17,5],[13,9,11],[-14,16,6],[-26,4,4],[1,25,4],[27,-8,4]])cercle(x,a,b,r,o);x.globalAlpha=.5;x.beginPath();x.arc(0,0,40,0,7);x.arc(-12,-8,41,0,7,true);x.fillStyle=o;x.fill('evenodd')})}},
 'Phare':{c:'#fdf6e3',taille:34,d(x,c,q,e){
  const r=q('#c9574b'),n=q('#4a4d57'),pierre=q('#b9a48f'),roc='M-37 50C-36 43 -31 42 -28 38C-24 33 -17 36 -13 32L14 32C18 35 24 34 27 39C32 42 36 44 38 50Z';
  forme(x,roc,pierre,e);dans(x,roc,()=>{forme(x,'M-20 50L-14 40L-2 43L4 50ZM12 50L18 41L30 43L34 50Z',ombre(pierre,.28));forme(x,'M-30 44L-24 41M-8 38L-3 41L-5 46M20 38L17 43M29 45L25 48',null,e,.7)});
  const tour='M-11 33L-7 -18L7 -18L11 33Z';forme(x,tour,c,e);dans(x,tour,()=>{forme(x,'M-14 -8L14 -8L14 3L-14 3ZM-14 15L14 15L14 25L-14 25Z',r);forme(x,'M3 -20L14 -20L14 36L5.5 36Z',ombre(e,0)+'2e')});
  forme(x,tour,null,e);for(const y of[-13.5,7.5])forme(x,`M-1.6 ${y+4}V${y+1}A1.6 1.6 0 0 1 1.6 ${y+1}V${y+4}Z`,n);forme(x,'M-3 33V28A3 3 0 0 1 3 28V33Z',n,e,.7);
  forme(x,'M-10.5 -18H10.5L9 -21.5H-9Z',ombre(c,.22),e);forme(x,'M-10.5 -21.5V-26.5H10.5V-21.5M-7 -26V-22M-3.5 -26V-22M0 -26V-22M3.5 -26V-22M7 -26V-22',null,e,.7);
  forme(x,'M-5.5 -22V-34H5.5V-22Z',q('#fbe08a'),e);forme(x,'M-1.8 -34V-22M1.8 -34V-22M-5.5 -28H5.5',null,e,.6);forme(x,'M-7.5 -34C-6 -41 -2 -42.5 0 -43C2 -42.5 6 -41 7.5 -34Z',r,e);forme(x,'M0 -43V-50',null,e,1.2);cercle(x,0,-44,1.4,r,e,.7)}},
 'Voilier':{c:'#d98a5b',taille:28,d(x,c,q,e){
  const n=q('#3f5763'),b=q('#fdf6e3'),bois=q('#8a6a50'),coque='M-37 27C-24 30 12 30 40 23C37 32 31 38 24 41L-26 41C-31 38 -35 33 -37 27Z';
  forme(x,'M-1.2 28V-49H1.2V28Z',bois,e,.7);
  const gv='M-3.5 21L-32 19C-29 2 -23 -17 -15 -34L-3.5 -43Z';forme(x,gv,c,e);dans(x,gv,()=>{forme(x,'M-3 22L-14 21C-10 0 -8 -20 -8 -42L-2 -44Z',ombre(c,.17));forme(x,'M-31 11C-22 13 -12 13 -3 12M-28 -2C-20 0 -11 0 -3 -1M-22 -17C-16 -15 -9 -15 -3 -16',null,ombre(c,.38),.7)});
  const foc='M3 -40C12 -20 24 2 37 18C26 20 13 21 3.5 20Z';forme(x,foc,b,e);dans(x,foc,()=>forme(x,'M2 -42C5 -20 7 2 12 22L2 22Z',ombre(b,.16)));
  forme(x,'M-34 21L-2 22.5M0 -49L39 22',null,e,.7);forme(x,'M1 -49L13 -46L1 -43Z',q('#c9574b'),e,.6);
  forme(x,coque,n,e);dans(x,coque,()=>{forme(x,'M-40 24C-20 31 15 31 42 22L42 26.5C15 34.5 -20 34.5 -38 30Z',b);forme(x,'M-34 38.5H30L24 44H-28Z',q('#c9574b'))});forme(x,coque,null,e);
  forme(x,'M-46 45H-18M-10 47H22M30 44.5H46',null,e,.7)}},
 'Canot':{c:'#5b8ea3',taille:26,d(x,c,q,e){
  const b=q('#fdf6e3'),n=q('#4a4d57'),r=q('#c9574b');forme(x,'M-3 -4V-36M-3 -34L-27 5M-3 -30L22 2',null,e,.8);forme(x,'M-3 -35L9 -31.5L-3 -28Z',r,e,.6);
  const cab='M-13 9L-11 -9H11L15 9Z';forme(x,cab,b,e);forme(x,'M-14.5 -9L-12 -13H12L14.5 -9Z',r,e);forme(x,'M-8.5 -5.5H-1.5V2H-9.3ZM2 -5.5H9L10.3 2H2Z',q('#a9cbd0'),e,.7);
  const coque='M-42 5C-24 11 12 12 45 0C43 12 36 23 28 28H-30C-37 22 -41 14 -42 5Z';forme(x,coque,c,e);dans(x,coque,()=>{forme(x,'M-44 4C-24 12 12 13 47 -1L47 4C12 18 -24 17 -42 9Z',b);forme(x,'M-40 22H40V32H-40Z',ombre(c,.35));forme(x,'M-36 16C-14 20 14 20 38 12',null,ombre(c,.4),.7)});forme(x,coque,null,e);
  for(const[a,o]of[[-24,16],[-4,18],[16,16]]){forme(x,`M${a} ${o-7}V${o-3}`,null,e,.7);cercle(x,a,o,3.3,q('#e9a93c'),e,.7)}forme(x,'M-46 32H-14M-6 34H26M33 31.5H47',null,e,.7)}},
 'Maison':{c:'#fdf6e3',taille:34,d(x,c,q,e){
  const t=q('#5f7180'),p=q('#c3ae97'),v=q('#4f8a9b'),mur='M-40 34V2H40V34Z';for(const a of[-39,29]){forme(x,`M${a} -14V-36H${a+10}V-14Z`,p,e);forme(x,`M${a-1.5} -36H${a+11.5}V-39H${a-1.5}Z`,ombre(p,.2),e,.8);forme(x,`M${a+3} -39V-43H${a+7}V-39`,q('#c9775b'),e,.7)}
  forme(x,mur,c,e);dans(x,mur,()=>{forme(x,'M-42 1H42V7H-42Z',ombre(c,.2));x.fillStyle=p;for(const[a,b,l]of[[-40,8,7],[-40,14,5],[-40,20,8],[-40,26,5],[33,8,7],[35,14,5],[32,20,8],[35,26,5]])x.fillRect(a,b,l,4.6)});forme(x,mur,null,e);
  const toit='M-44 3L-36 -26H36L44 3Z';forme(x,toit,t,e);dans(x,toit,()=>{for(let i=0;i<5;i++)forme(x,`M-46 ${-20+i*5}H46`,null,ombre(t,.4),.6);const r=hasard(7);for(let i=0;i<46;i++){const y=-25+(i%6)*5,a=-42+r()*84;forme(x,`M${a} ${y}V${y+5}`,null,ombre(t,.4),.5)}});
  for(const a of[-19,19]){const l=`M${a-5.5} 1V-11L${a} -17L${a+5.5} -11V1Z`;forme(x,l,c,e);forme(x,`M${a-7.5} -9.5L${a} -18.5L${a+7.5} -9.5`,null,e,1.8);forme(x,`M${a-3} 0V-9H${a+3}V0Z`,q('#a9cbd0'),e,.7);forme(x,`M${a} -9V0M${a-3} -4.5H${a+3}`,null,e,.5)}
  for(const a of[-22,22]){forme(x,`M${a-5} 24V11H${a+5}V24Z`,q('#a9cbd0'),e,.8);forme(x,`M${a} 11V24M${a-5} 17.5H${a+5}`,null,e,.6);for(const o of[a-10.5,a+5.5])forme(x,`M${o} 24.5V10.5H${o+5}V24.5Z`,v,e,.8)}
  forme(x,'M-5.5 34V15A5.5 5.5 0 0 1 5.5 15V34Z',v,e);forme(x,'M0 10V34',null,e,.6);const r=hasard(31);for(const a of[-34,-27,-13,12,29,36])houppe(x,a,34,6+r()*2,6+r()*3,r,q(a%2?'#7f9a6a':'#94ab74'),e);for(let i=0;i<20;i++)cercle(x,-37+r()*26+(i%2)*48,29+r()*5,1.2,q(i%3?'#8fa3d3':'#d58aa5'))}},
 'Pin':{c:'#6f8f68',taille:44,d(x,c,q,e){
  const b=q('#8d6f5c'),r=hasard(12);forme(x,'M-6 50C-3 30 -9 16 -2 2C2 -7 9 -13 13 -24L16.5 -23C14 -11 8 -5 5 4C1 18 6 32 5 50Z',b,e);forme(x,'M-3 12C-9 4 -18 2 -24 -5L-22 -7C-15 -2 -7 0 0 6ZM5 2C12 0 20 -1 27 -6L28.5 -4C21 2 13 4 4 8Z',b,e,.8);forme(x,'M-2 44C0 34 -2 26 -1 18M2 36C2 28 0 20 3 10',null,ombre(b,.4),.7);
  const m=[[-27,-12,19,10],[29,-11,18,9],[-9,-24,23,12],[20,-27,22,12],[4,-37,20,10]];for(const[a,o,l,h]of m){houppe(x,a,o+2,l,h,r,ombre(c,.26),e);houppe(x,a-1,o-1.2,l*.86,h*.72,r,c);houppe(x,a-l*.22,o-h*.42,l*.48,h*.34,r,clair(c,.24))}}},
 'Oyats':{c:'#d9c48a',taille:36,d(x,c,q,e){const r=hasard(8),v=['#6f8159','#8c9a63','#566a4d'].map(q);for(let i=0;i<46;i++){const b=(r()-.5)*44,p=b/22,t=b*1.1+p*18+(r()-.5)*26;lame(x,b,50,t,50-24-r()*50,(r()-.5)*10-p*5,2.6,v[i%3])}
  for(let i=0;i<9;i++){const b=(r()-.5)*30,t=b*1.5+(r()-.5)*22,y=-46+r()*26,k=(t-b)/110;x.strokeStyle=ombre(c,.35);x.lineWidth=.9;x.beginPath();x.moveTo(b,50);x.quadraticCurveTo(b,10,t,y+10);x.stroke();x.save();x.translate(t,y+10);x.rotate(k);forme(x,'M0 0C-3.4 -5 -2.8 -13 .4 -20C3.4 -13 3.2 -5 0 0Z',c,e,.6);forme(x,'M0 0V-16M0 -4L-2 -7M0 -4L2 -7M0 -9L-1.8 -12M0 -9L1.8 -12',null,ombre(c,.4),.5);x.restore()}}},
 'Hortensia':{c:'#8fa3d3',taille:36,d(x,c,q,e){const r=hasard(21),v=q('#6f8f68');
  const feuille=(a,b,s,k)=>{x.save();x.translate(a,b);x.rotate(k);x.scale(s,s);forme(x,'M0 0C-13 -6 -13 -24 0 -36C13 -24 13 -6 0 0Z',v,e,.8);forme(x,'M0 0C5 -10 5 -24 0 -36C13 -24 13 -6 0 0Z',ombre(v,.2));forme(x,'M0 0V-32M0 -8L-7 -14M0 -8L7 -14M0 -16L-7.5 -22M0 -16L7.5 -22M0 -24L-5 -28M0 -24L5 -28',null,ombre(v,.45),.6);x.restore()};
  forme(x,'M-2 50C-2 36 -14 26 -20 12M0 50C1 34 8 24 20 8M-1 50C-1 30 0 10 1 -12',null,ombre(v,.3),2);
  for(const[a,b,s,k]of[[-12,36,.95,-1.5],[12,36,.95,1.5],[-22,20,.8,-2.1],[24,18,.8,2.1],[-3,20,.75,-.7],[6,22,.75,.8]])feuille(a,b,s,k);
  for(const[a,b,R,k]of[[-23,-2,18,.1],[23,-4,17,0],[0,-24,21,-.05]]){cercle(x,a,b,R+.6,ombre(c,.34),e,1);for(let i=0;i<70;i++){const t=i*2.39996,d=R*.93*Math.sqrt(1-i/70),X=a+Math.cos(t)*d,Y=b+Math.sin(t)*d,l=(Y-b)/R,s=R*(.13+.05*r()),h=l<-.25?clair(c,.42):l<.3?clair(c,.14):ombre(c,.08);x.save();x.translate(X,Y);x.rotate(r()*3);for(let j=0;j<4;j++){x.rotate(Math.PI/2);x.beginPath();x.ellipse(0,-s*.72,s*.6,s*.72,0,0,7);x.fillStyle=h;x.fill();x.strokeStyle=ombre(c,.42);x.lineWidth=.35;x.stroke()}cercle(x,0,0,s*.2,q('#fbeecb'));x.restore()}}}},
 'Fougère':{c:'#7d9a63',taille:34,d(x,c,q,e){for(const[k,s,o]of[[-.36,.8,.24],[.4,.76,.3],[0,.98,0]]){x.save();x.translate(0,50);x.rotate(k);x.scale(s,s);const f=ombre(c,o),P=t=>[14*Math.sin(t*1.5)*(k?Math.sign(k):-.6),-98*t];
   for(let i=1;i<24;i++){const t=.1+i/24*.88,[a,b]=P(t),l=17*Math.sin(Math.PI*Math.min(1,.16+t*.86))**.9+1.5;for(const z of[-1,1]){lame(x,a,b,a+z*l*.95,b-l*.42,0,5.2-t*2,f);x.strokeStyle=ombre(f,.35);x.lineWidth=.35;x.beginPath();x.moveTo(a,b);x.lineTo(a+z*l*.8,b-l*.36);x.stroke()}}
   x.beginPath();for(let i=0;i<=20;i++)x.lineTo(...P(i/20));x.strokeStyle=ombre(c,.45);x.lineWidth=1.3;x.stroke();x.restore()}}},
 'Vague':{c:'#5f9ea6',taille:60,d(x,c,q,e){const b=q('#fdf6e3'),o='M-50 26C-38 22 -28 10 -16 -4C-4 -19 14 -26 28 -17C37 -11 38 1 29 6C24 9 17 7 17 1C10 10 16 22 28 24C36 25 44 25 50 26C30 33 -30 33 -50 26Z';forme(x,o,c,e);
  dans(x,o,()=>{forme(x,'M-50 30C-30 26 -14 10 0 0C-2 14 8 28 30 28L30 40H-50Z',ombre(c,.22));forme(x,'M-36 22C-22 14 -12 0 0 -10M-24 25C-12 18 -4 8 3 -2M-8 27C-2 22 2 16 6 8',null,clair(c,.5),1)});
  forme(x,'M-21 2C-12 -14 2 -26 18 -26C34 -26 43 -12 37 0C39 4 35 9 31 7C29 12 22 12 20 8C15 9 12 4 15 0C12 -3 16 -8 20 -6C21 -11 28 -11 29 -6C31 -12 24 -18 16 -18C2 -18 -10 -8 -21 2Z',b,e);for(const[a,y,r]of[[44,-8,1.8],[40,-20,1.4],[47,2,1.2],[33,-31,1.3],[8,-31,1]])cercle(x,a,y,r,b,e,.6);forme(x,'M-48 34H-20M-10 37H18M28 33.5H48',null,e,.8)}},
 'Ancre':{c:'#3f5763',taille:22,d(x,c,q,e){const p='M-2.8 -30V29C-14 28 -24 20 -27 8L-20 11L-31 -7L-41 10L-34 8C-31 28 -16 40 0 47C16 40 31 28 34 8L41 10L31 -7L20 11L27 8C24 20 14 28 2.8 29V-30Z';forme(x,p,c,e);forme(x,'M-17 -25H17A3 3 0 0 1 17 -19H-17A3 3 0 0 1 -17 -25Z',c,e);x.beginPath();x.arc(0,-38,9,0,7);x.arc(0,-38,4.6,0,7,true);x.fillStyle=c;x.fill('evenodd');x.strokeStyle=e;x.lineWidth=1;x.stroke();
  forme(x,'M3 -41C16 -46 24 -36 14 -28C4 -20 -12 -14 -9 -2C-6 8 12 4 12 15C12 24 0 26 -10 33',null,e,4.6);forme(x,'M3 -41C16 -46 24 -36 14 -28C4 -20 -12 -14 -9 -2C-6 8 12 4 12 15C12 24 0 26 -10 33',null,q('#ead9b0'),3);x.setLineDash([.7,2.2]);forme(x,'M3 -41C16 -46 24 -36 14 -28C4 -20 -12 -14 -9 -2C-6 8 12 4 12 15C12 24 0 26 -10 33',null,ombre('#ead9b0',.4),2.4);x.setLineDash([])}},
 'Triskell':{c:'#3f5763',taille:22,d(x,c){x.strokeStyle=c;x.lineCap='round';for(let k=0;k<3;k++){x.save();x.rotate(k*Math.PI*2/3);let a0=[0,0];for(let i=1;i<=110;i++){const t=i/110,a=Math.PI/2+t*Math.PI*4.1,R=22.5*(1-t)**.85+1.2,p=[Math.cos(a)*R,-23.7+Math.sin(a)*R];x.lineWidth=6.6-3.6*t;x.beginPath();x.moveTo(...a0);x.lineTo(...p);x.stroke();a0=p}x.restore()}cercle(x,0,0,5,c)}},
 'Hermine':{c:'#33343c',taille:14,d(x,c){x.fillStyle=c;for(const[a,b,r]of[[0,-35,0],[-19,-18,-Math.PI/2],[19,-18,Math.PI/2]]){x.save();x.translate(a,b);x.rotate(r);x.fill(new Path2D('M0 -13C6 -8 9 -3 6 2C4 5 1 5 0 9C-1 5 -4 5 -6 2C-9 -3 -6 -8 0 -13Z'));x.restore()}x.fill(new Path2D('M0 -19C3 0 8 16 27 42C18 38 13 38 9 45C7 40 3 39 0 49C-3 39 -7 40 -9 45C-13 38 -18 38 -27 42C-8 16 -3 0 0 -19Z'))}},
 'Rose des vents':{c:'#c9574b',taille:26,d(x,c,q,e){const b=q('#fdf6e3');cercle(x,0,0,33,null,e,1);cercle(x,0,0,30.5,null,e,.6);for(let i=0;i<48;i++){const a=i*Math.PI/24;forme(x,`M${Math.cos(a)*30.5} ${Math.sin(a)*30.5}L${Math.cos(a)*33} ${Math.sin(a)*33}`,null,e,.6)}
  for(const[n,o,L,l]of[[4,Math.PI/4,29,6.5],[4,0,48,8.5]])for(let i=0;i<n;i++){x.save();x.rotate(o+i*Math.PI/2);forme(x,`M0 ${-L}L${l} ${-l}L0 0Z`,o?ombre(b,.25):ombre(c,.35),e,.8);forme(x,`M0 ${-L}L${-l} ${-l}L0 0Z`,o?b:c,e,.8);x.restore()}cercle(x,0,0,3.4,b,e,.9)}},
 'Cartouche':{c:'#fbeecb',taille:52,d(x,c,q,e){const p=(m)=>{const a=50-m,b=19-m,r=7;return`M${-a+r} ${-b}H${a-r}A${r} ${r} 0 0 0 ${a} ${-b+r}V${b-r}A${r} ${r} 0 0 0 ${a-r} ${b}H${-a+r}A${r} ${r} 0 0 0 ${-a} ${b-r}V${-b+r}A${r} ${r} 0 0 0 ${-a+r} ${-b}Z`};forme(x,p(0),c,e,1.2);forme(x,p(2.8),null,e,.6)}},
 'Ruban':{c:'#d98a5b',taille:52,d(x,c,q,e){forme(x,'M-33 -3L-50 -1L-43 8L-50 18L-30 15Z',ombre(c,.18),e);forme(x,'M33 -3L50 -1L43 8L50 18L30 15Z',ombre(c,.18),e);forme(x,'M-37 9L-29 15L-29 6ZM37 9L29 15L29 6Z',ombre(c,.5),e,.8);const m='M-37 -9C-14 -16 14 -16 37 -9V9C14 2 -14 2 -37 9Z';forme(x,m,c,e);forme(x,'M-35 -6.4C-13 -13 13 -13 35 -6.4M-35 5.6C-13 -.9 13 -.9 35 5.6',null,clair(c,.55),.7)}},
 'Tampon':{c:'#fbeecb',taille:36,d(x,c,q,e){x.beginPath();for(let i=0;i<=240;i++){const a=i/240*Math.PI*2,r=47+1.9*Math.cos(a*32);x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fillStyle=c;x.fill();x.strokeStyle=e;x.lineWidth=1;x.stroke();cercle(x,0,0,41.5,null,e,1.6);cercle(x,0,0,38.8,null,e,.6)}}
};
return{D,ombre,clair}
})();
