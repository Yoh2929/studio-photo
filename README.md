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
gravure.js : encre riche, tout le detail de la photo en petites formes nettes ; niveau Grand detail.
ombres (atelier.js) : eclaire la terre restee dans le noir, sans toucher au ciel ni a l'eau ; niveau Affiche dessinee.
mer.js, soir() : au couchant, complete le ciel et l'eau jusqu'a la rive avant de les redessiner.
objets.js : trait franc autour de chaque objet repere.
reperage.js, objets-regard.js et objets-contour.js : reperage des objets. Reseau MobileSAM (licence Apache 2.0), poids recuperes dans le paquet npm liyu_sam 1.0.0 (licence MIT) puis mis en demi-precision ; charges seulement au premier besoin.
paysage.js et paysage-modele.js : reconnait le ciel, l'eau et ce qui doit rester precis (batiments, bateaux, personnes, panneaux). Reseau DeepLab v3 MobileNetV2 entraine sur ADE20K (TensorFlow, licence Apache 2.0), converti en ONNX demi-precision ; une lecture par photo, gardee dans la bibliotheque.
epure (moteur.js, precieux() dans atelier.js) : « Eliminer le superflu », simplifie arbres, rochers et sol, garde precis ce que paysage.js a reconnu.
decouper() (atelier.js) : silhouette nette du sujet quand le fond est remplace.
lireVraiCiel() (atelier.js) : ciel de la photo garde tel quel, prolonge au-dessus de la photo (choix « photo » et « accorde »).
decors.js : les formes du decor. Ajouter une forme : une ligne dans Decors.D.
toucher (app.js, reperage.js) : toucher un objet de la photo pour le selectionner, puis l'effacer.
ort.js, wasm.js et model.js : moteur et modele de detection du sujet (u2netp, onnxruntime-web).
dessin-rue/ : scripts du dessin de la rue de Plouescat (chemins locaux a adapter).
