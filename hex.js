/* Aigles de l'est : géométrie de la grille d'hexagones.
 *
 * Aucune règle du jeu ici : seulement la grille. Marche dans le navigateur
 * (objet global HEX) comme sous Node (require('./hex.js')).
 *
 * Conventions (voir LISEZMOI.md) :
 * - Hexagones « pointe en haut », en rangées horizontales.
 * - Un hexagone s'appelle par 4 chiffres CCLL : colonne puis ligne, à partir de 01.
 *   « 1510 » = colonne 15, ligne 10. La colonne 01 est à l'ouest, la ligne 01 au nord.
 * - Les lignes paires sont décalées d'un demi-hexagone vers l'est.
 * - Les 6 côtés sont numérotés dans le sens des aiguilles d'une montre :
 *   0 NE, 1 E, 2 SE, 3 SO, 4 O, 5 NO.
 * - Les 6 angles aussi : 0 N (pointe du haut), 1 NE, 2 SE, 3 S, 4 SO, 5 NO.
 *   Le côté k va de l'angle k à l'angle k+1.
 */
(function (racine) {
  'use strict';

  const NOMS_COTES = ['NE', 'E', 'SE', 'SO', 'O', 'NO'];
  const NOMS_ANGLES = ['N', 'NE', 'SE', 'S', 'SO', 'NO'];

  const pad = n => (n < 10 ? '0' : '') + n;
  const id = (c, l) => pad(c) + pad(l);
  const lire = h => ({ c: +h.slice(0, 2), l: +h.slice(2, 4) });

  // Décalage des voisins selon la parité de la ligne (lignes paires décalées vers l'est).
  const VOISINS_IMPAIRE = [[0, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const VOISINS_PAIRE = [[1, -1], [1, 0], [1, 1], [0, 1], [-1, 0], [0, -1]];

  /** Hexagone voisin par le côté k (peut être hors du plateau : à vérifier avec le plateau). */
  function voisin(h, k) {
    const { c, l } = lire(h);
    const d = (l % 2 === 0 ? VOISINS_PAIRE : VOISINS_IMPAIRE)[((k % 6) + 6) % 6];
    const c2 = c + d[0], l2 = l + d[1];
    if (c2 < 1 || l2 < 1 || c2 > 99 || l2 > 99) return null;
    return id(c2, l2);
  }

  /** Les 6 voisins, dans l'ordre des côtés (null hors limites 01-99). */
  const voisins = h => [0, 1, 2, 3, 4, 5].map(k => voisin(h, k));

  /** Numéro du côté de a qui touche b, ou -1 si a et b ne sont pas voisins. */
  function cote(a, b) {
    for (let k = 0; k < 6; k++) if (voisin(a, k) === b) return k;
    return -1;
  }

  /** Coordonnées cubiques, pour les distances. */
  function cube(h) {
    const { c, l } = lire(h);
    // lignes paires (l-1 impair) décalées vers l'est
    const q = (c - 1) - ((l - 1) - ((l - 1) & 1)) / 2;
    const r = l - 1;
    return { q, r, s: -q - r };
  }

  /** Distance en hexagones. */
  function distance(a, b) {
    const A = cube(a), B = cube(b);
    return Math.max(Math.abs(A.q - B.q), Math.abs(A.r - B.r), Math.abs(A.s - B.s));
  }

  /** Tous les hexagones à `rayon` ou moins de h (zone de 7 = rayon 1, zone de 19 = rayon 2). */
  function zone(h, rayon) {
    const vus = new Set([h]);
    let front = [h];
    for (let i = 0; i < rayon; i++) {
      const suivant = [];
      for (const x of front) for (const v of voisins(x)) if (v && !vus.has(v)) { vus.add(v); suivant.push(v); }
      front = suivant;
    }
    return [...vus];
  }

  /** Écart circulaire entre deux numéros d'angle ou de côté (0 à 3). */
  const ecart = (a, b) => { const d = Math.abs(a - b) % 6; return Math.min(d, 6 - d); };

  /**
   * Angle partagé : l'angle k de h est aussi l'angle (k+4)%6 du voisin par le côté k,
   * et l'angle (k+2)%6 du voisin par le côté k-1.
   * Renvoie les deux autres [hexagone, angle] qui touchent cet angle.
   */
  function angleVoisins(h, k) {
    return [[voisin(h, k), (k + 4) % 6], [voisin(h, k + 5), (k + 2) % 6]];
  }

  /** Position du centre (pour le dessin), rayon de l'hexagone = 1. */
  function centre(h, R = 1) {
    const { c, l } = lire(h);
    const W = Math.sqrt(3) * R;
    return [W * (c - 1 + (l % 2 === 0 ? 0.5 : 0)), 1.5 * R * (l - 1)];
  }
  /** Position de l'angle k. */
  function angle(h, k, R = 1) {
    const [x, y] = centre(h, R), a = Math.PI / 180 * (60 * k - 90);
    return [x + R * Math.cos(a), y + R * Math.sin(a)];
  }

  const HEX = { NOMS_COTES, NOMS_ANGLES, id, lire, voisin, voisins, cote, cube, distance, zone, ecart, angleVoisins, centre, angle };
  if (typeof module !== 'undefined' && module.exports) module.exports = HEX;
  else racine.HEX = HEX;
})(typeof window !== 'undefined' ? window : globalThis);
