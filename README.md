# DIV.version

Wargame de niveau division (plateau de Tokmak). Site : https://bravomike73.github.io/diversion/

- `index.html` : accueil (choix du mode, du camp, de la division), puis liens vers les pages.
- `deploiement.html` : mise en place du tour 0.
- `joueur.html` : page joueur.
- `arbitre.html` : page arbitre.
- `hex.js`, `plateaux.js` : géométrie et données du plateau ; `img/`, `cartes/` : images.

## En ligne (Firebase)

- `firebase-compat.js` : bibliothèque Firebase (app, auth, database) ; `firebase-config.js` : adresse du projet `diversion-2e812` (publique).
- `div-reseau.js` : connexion et échanges. Wargame : comptes `BleuAlpha`, `RougeAlpha`, `ArbitreAlpha`… (parties Alpha à Echo, adresses `<rôle><partie>@diversion.example`).
- `database.rules.json` : règles de sécurité, **à recopier dans la console Firebase** (Realtime Database > Règles > Publier) ; les pousser ici ne suffit pas.
- Sans connexion, les pages restent en copier-coller (blocs `ORDRES-JSON` et `SYNCHRO`).
