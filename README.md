# DIV.version

Wargame de niveau division (plateau de Tokmak). Site : https://bravomike73.github.io/diversion/

- `index.html` : accueil (choix du mode, du camp, de la division), puis liens vers les pages.
- `deploiement.html` : mise en place du tour 0.
- `joueur.html` : page joueur.
- `arbitre.html` : page arbitre.
- `hex.js`, `plateaux.js` : géométrie et données du plateau ; `img/`, `cartes/` : images.

Pour l'instant, les échanges entre joueurs et arbitre se font par copier-coller (blocs `ORDRES-JSON` et `SYNCHRO`). La synchronisation par Firebase viendra ensuite.
