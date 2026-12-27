/* Bibliothèque : garde les photos et leur travail dans le navigateur (IndexedDB), rien n'est envoyé.
   Une fiche : {id, nom, ajout, photo:Blob, vignette, etat, masques:{nom:Blob}, sujet:Blob, fichiers:{id:dataURL}, versions:[…]}
   Si le navigateur refuse le stockage, tout marche quand même jusqu'à la fermeture de la page. */
const Biblio=(()=>{
let base=null,durable=true;const memoire=new Map();
const promesse=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
async function ouvrir(){
  try{const r=indexedDB.open('studio-photo',1);r.onupgradeneeded=()=>{r.result.createObjectStore('photos',{keyPath:'id'})};base=await promesse(r);
    for(const f of await promesse(base.transaction('photos').objectStore('photos').getAll()))memoire.set(f.id,f);
    navigator.storage?.persist?.().catch(()=>{})}
  catch{base=null;durable=false}
  return liste()}
const liste=()=>[...memoire.values()].sort((a,b)=>b.ajout-a.ajout);
async function ecrire(f){memoire.set(f.id,f);if(!base)return;
  try{const t=base.transaction('photos','readwrite');t.objectStore('photos').put(f);await new Promise((ok,ko)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>ko(t.error)});durable=true}catch(e){durable=false;throw e}}
async function retirer(id){memoire.delete(id);if(base)await promesse(base.transaction('photos','readwrite').objectStore('photos').delete(id)).catch(()=>{})}
return{ouvrir,liste,ecrire,retirer,lire:id=>memoire.get(id),estDurable:()=>durable}
})();
