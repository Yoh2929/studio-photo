# Studio photo en affiche

Page web : ouvrir index.html via un serveur local (python3 -m http.server).

index.html : les ecrans. style.css : l'apparence.
app.js : l'application (reglages, historique, bibliotheque, gestes, export). Tout l'etat d'une photo tient dans un objet « e ».
rendu.js : ambiances, textes, decors, cadres, composition finale.
atelier.js : le calcul lourd, dans un Web Worker (ou dans la page si le navigateur les refuse).
biblio.js : la bibliotheque, gardee dans le navigateur (IndexedDB).
sujet.js : detection du sujet.
gomme.js et gomme-modele.js : gomme intelligente. Reseau MI-GAN (Picsart AI Research, licence MIT), poids recuperes dans le paquet npm migan-onnx 1.0.0 puis compresses en 8 bits.

Ajouter une ambiance : une ligne dans AMBIANCES (rendu.js), des couleurs seulement.
Ajouter un reglage : une valeur dans DEFAUT (app.js) et un controle data-c="nom" dans index.html.

moteur.js : le dessin « Encre et aplats » (couleurs, lissage, aplats, trait), independant de la page.
ciel.js : reperage du ciel et ciel d'affiche (degrade, nuages, oiseaux).
mer.js : reperage de l'eau et mer d'affiche (aplats, vagues, ecume).
plume.js : trait de plume (axe des traits, courbes lissees, epaisseur constante) ; niveau Dessinateur.
touche.js : feuillages decoupes en quatre tons, mousses et lichens reduits a de grandes masses ; niveau Dessinateur.
foret.js : reperage du sous-bois et foret d'affiche (plans de brume, troncs, canopee).
ort.js, wasm.js et model.js : moteur et modele de detection du sujet (u2netp, onnxruntime-web).
dessin-rue/ : scripts du dessin de la rue de Plouescat (chemins locaux a adapter).
