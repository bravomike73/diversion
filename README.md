# DIV.version

Wargame de niveau division (plateaux de Tokmak et du Prut). Site : https://bravomike73.github.io/diversion/

- `index.html` : accueil (choix du mode, du camp, du front). Tokmak : divisions et brigades imposées, pas de choix. Prut : 3e Division (composition au choix) contre 2e Division de la Garde.
- Tokmak : `deploiement.html` (mise en place du tour 0), `joueur.html`, `arbitre.html`, données `plateaux.js`.
- Prut (« Les ponts du Siret », 36 tours, nuit de 20h à 06h) : `deploiement-prut.html`, `joueur-prut.html`, `arbitre-prut.html`, données `plateaux-prut.js`.
- Plateaux **ouverts** (Prut) et **fermés** (Tokmak) : voir les fiches plateau du projet. Sur le Prut, chaque camp choisit sa division (1re ou 3e DIV, 2e ou 42e DIV de la Garde) ; les ordres de bataille jouables sont dans `odb-prut.js` et la division choisie est rangée dans `compo.div` du déploiement.
- `hex.js` : géométrie des hexagones ; `img/`, `cartes/` : images.
- `mgrs.js` : coordonnées MGRS (au km) du centre de chaque hexagone des deux plateaux. Sur les pages joueur et déploiement, tout numéro d'hexagone affiché est remplacé par sa coordonnée MGRS (les données et les blocs à copier-coller gardent les numéros ; la page arbitre aussi). Table calculée à partir du calage géographique des fonds (`construire-plateau.py`).

## En ligne (Firebase)

- `firebase-compat.js` : bibliothèque Firebase (app, auth, database) ; `firebase-config.js` : adresse du projet `diversion-2e812` (publique).
- `div-reseau.js` : connexion et échanges. Wargame : comptes `BleuAlpha`, `RougeAlpha`, `ArbitreAlpha`… (parties Alpha à Echo, adresses `<rôle><partie>@diversion.example`). L'arbitre choisit le plateau en ouvrant la partie ; il est inscrit dans le numéro de session (`prut…` ou `azov…`) et chaque page renvoie vers celle du bon plateau.
- Duel : le créateur reçoit un code à 6 caractères, l'adversaire le saisit à l'accueil (« Rejoindre une partie ») et prend le camp restant. La page du créateur arbitre seule, dans une page arbitre cachée : le tour se résout dès que les deux camps ont envoyé leurs ordres. Connexion anonyme Firebase (à activer dans la console : Authentication > Sign-in method > Anonyme).
- `database.rules.json` : règles de sécurité, **à recopier dans la console Firebase** (Realtime Database > Règles > Publier) ; les pousser ici ne suffit pas.
- Sans connexion, les pages restent en copier-coller (blocs `ORDRES-JSON` et `SYNCHRO`).
- Français / anglais : drapeau en haut à droite de chaque page (langue gardée dans `localStorage` « div-langue »). `i18n.js` traduit le texte affiché à la volée avec le dictionnaire `i18n-en.js`, produit par `outils-i18n/construire.py` à partir des fichiers `outils-i18n/d*.txt` (une ligne « français ⇒ anglais »). Les cartes anglaises sont dans `cartes/en/`, refaites avec `outils-i18n/generer-en.js` sur le gabarit des cartes françaises. Les blocs à copier-coller (ORDRES-JSON, SYNCHRO) restent en français.
