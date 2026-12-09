/* DIV.version : jeu en français ou en anglais (9 déc.).
   Un petit drapeau en haut à droite bascule la langue (mémorisée dans localStorage « div-langue »).
   Le jeu est écrit en français ; en anglais, ce module traduit à la volée le texte affiché
   (nœuds texte, title, placeholder, aria-label, alt, valeur des boutons) grâce au dictionnaire
   window.I18N_EN (i18n-en.js) :
   1. phrase entière connue → sa traduction ;
   2. sinon, règles à motifs (window.I18N_EN_REGLES), puis remplacement des fragments connus,
      du plus long au plus court (les phrases fabriquées par le code sont faites de ces fragments) ;
   3. enfin, mise en forme anglaise (dates, décimales, espaces avant « : » et « % »).
   Le texte d'origine est gardé sur chaque nœud : revenir au français le restaure.
   Les zones de texte (messages d'ordres, blocs SYNCHRO), les scripts et les styles ne sont jamais touchés. */
(function () {
  'use strict';
  if (window.I18N) return;
  const CLE = 'div-langue';
  let langue = 'fr';
  try { langue = localStorage.getItem(CLE) === 'en' ? 'en' : 'fr'; } catch (e) {}
  const I18N = window.I18N = { langue: () => langue, manquants: new Set(), tr: s => s };

  /* ====== Dictionnaire ====== */
  let EXACT = null, FRAG = null, FRAG_RX = null, REGLES = [];
  const norm = s => s.replace(/\s+/g, ' ').trim();
  function charger() {
    if (EXACT) return;
    EXACT = new Map(); FRAG = new Map();
    const src = String(window.I18N_EN || '');
    for (const ligne of src.split('\n')) {
      const i = ligne.indexOf(' ⇒ ');
      if (i < 0 || ligne.startsWith('#')) continue;
      // « =phrase ⇒ … » : seulement pour une phrase entière, jamais comme fragment
      const seule = ligne.startsWith('='), fr = norm(ligne.slice(seule ? 1 : 0, i)), en = ligne.slice(i + 3).trim();
      if (!fr) continue;
      EXACT.set(fr, en);
      if (!seule && (fr.length >= 3 || /^[A-Z]{2}$/.test(fr) || /[^\x00-\x7f]/.test(fr)) && !FRAG.has(fr.toLowerCase())) FRAG.set(fr.toLowerCase(), [fr, en]);
    }
    const cles = [...FRAG.values()].map(x => x[0]).sort((a, b) => b.length - a.length);
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // bornes : un fragment qui commence (ou finit) par une lettre ne doit pas couper un mot
    const motif = cles.map(k => (/^[\p{L}\d]/u.test(k) ? '(?<![\\p{L}\\d])' : '') + esc(k) + (/[\p{L}\d]$/u.test(k) ? '(?![\\p{L}\\d])' : '')).join('|');
    FRAG_RX = cles.length ? new RegExp(motif, 'giu') : null;
    REGLES = (window.I18N_EN_REGLES || []).slice();
  }
  // casse du texte trouvé reportée sur la traduction : TOUT EN CAPITALES, Majuscule initiale ou minuscule
  const majuscule = (modele, t) => {
    if (!t) return t;
    if (modele.length > 1 && modele === modele.toUpperCase() && modele !== modele.toLowerCase()) return t.toUpperCase();
    if (modele[0] !== modele[0].toLowerCase()) return t[0].toUpperCase() + t.slice(1);
    if (modele[0] !== modele[0].toUpperCase() && t.slice(0, 2) !== t.slice(0, 2).toUpperCase()) return t[0].toLowerCase() + t.slice(1);
    return t;
  };
  function fragments(s) {
    if (!FRAG_RX) return s;
    return s.replace(FRAG_RX, m => {
      const x = FRAG.get(m.toLowerCase()); if (!x) return m;
      return x[0] === m ? x[1] : majuscule(m, x[1]);
    });
  }
  // mise en forme anglaise, appliquée à toute phrase traduite
  const MOIS = { 'déc.': 'Dec', 'DÉC.': 'DEC', 'décembre': 'December', 'nov.': 'Nov', 'janv.': 'Jan' };
  function forme(s) {
    return s
      .replace(/(\d{1,2}) (déc\.|DÉC\.|décembre|nov\.|janv\.)/g, (m, j, mo) => j + ' ' + MOIS[mo])
      .replace(/\b(\d{2})h(\d{2})\b/g, '$1:$2')
      .replace(/\bJ(\d{1,2})(?=\b| )/g, 'D$1')
      .replace(/(\d),(\d)/g, '$1.$2')
      .replace(/\b(\d{4}) à (\d{4})\b/g, '$1 to $2')
      .replace(/ à (?=\d)/g, ' at ')
      .replace(/ en (?=\d{4}\b)/g, ' at ')
      .replace(/ et (?=[\dA-Z])/g, ' and ')
      .replace(/(\d) %/g, '$1%')
      .replace(/(\d) h (\d{2})\b/g, '$1 h $2')
      .replace(/ ([:;!?])(?=\s|$)/g, '$1')
      .replace(/« ?/g, '“').replace(/ ?»/g, '”');
  }
  const RX_FR = /[éèêàâîôûçœÉÈÊÀÂÎÔÛÇ]|\b(le|la|les|des|du|une|et|sur|pour|avec|sans|est|sont|pas|aucun|aucune|vos|votre|nos|notre)\b/;
  function ligne(l) {
    const n = norm(l); if (!n || !/[A-Za-zÀ-ÿ]/.test(n)) return l;
    let r = EXACT.get(n);
    if (r === undefined) {
      // puces et marques en tête : « • », « ▸ », « ① », etc.
      const t = n.match(/^([•▸▾‹›→←✓✗①②③④⑤\-–—·*\s]+)(.+)$/u);
      if (t && EXACT.has(t[2])) r = t[1] + EXACT.get(t[2]);
    }
    if (r === undefined) {
      r = n;
      for (const [re, f] of REGLES) r = r.replace(re, typeof f === 'function' ? (...a) => f(I18N.tr, ...a) : f);
      r = fragments(r);
    }
    r = forme(r);
    if ((RX_FR.test(r) || r === n) && I18N.manquants.size < 2000) I18N.manquants.add(n);   // pour les essais : phrases restées telles quelles
    return r;
  }
  const cache = new Map();
  function tr(s) {
    if (langue !== 'en' || s == null) return s;
    s = String(s);
    if (!/[A-Za-zÀ-ÿ]/.test(s)) return /\d %/.test(s) ? s.replace(/(\d) %/g, '$1%') : s;
    let r = cache.get(s); if (r !== undefined) return r;
    charger();
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    r = m[1] + m[2].split('\n').map(ligne).join('\n') + m[3];
    if (cache.size > 20000) cache.clear();
    cache.set(s, r); return r;
  }
  I18N.tr = tr;

  /* ====== Traduction du document ====== */
  const SAUTER = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT', 'CODE']);
  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  const exclu = el => { for (let e = el; e; e = e.parentElement) { if (SAUTER.has(e.tagName) || (e.hasAttribute && (e.hasAttribute('data-i18n-non') || e.getAttribute('translate') === 'no'))) return true; } return false; };
  function texte(n) {
    if (n.__en !== undefined && n.data === n.__en) return;   // déjà traduit par nous
    const p = n.parentElement; if (!p || exclu(p)) return;
    const fr = n.data; if (!/[A-Za-zÀ-ÿ]/.test(fr)) { n.__fr = undefined; n.__en = undefined; return; }
    // une <option> sans valeur prend son texte comme valeur : on fige la valeur française
    if (p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.textContent);
    const en = tr(fr);
    n.__fr = fr; n.__en = en;
    if (en !== fr) n.data = en;
  }
  // images des cartes : version anglaise dans cartes/en/ (texte imprimé sur l'image)
  const IMG_EN = v => /(^|\/)cartes\/(?!en\/)[\w-]+\.webp(\?.*)?$/.test(v) ? v.replace(/(^|\/)cartes\//, '$1cartes/en/')
    : v.startsWith('data:image/svg+xml') && v.includes('SURVEILLANCE') ? v.replace(/SURVEILLANCE/g, 'OVERWATCH') : v;
  function attributs(el) {
    if (exclu(el)) return;
    if (el.tagName === 'IMG' && el.hasAttribute('src')) {
      const v = el.getAttribute('src'), m = (el.__frA = el.__frA || {});
      if (!(m.src && m.src[1] === v)) { const en = IMG_EN(v); m.src = [v, en]; if (en !== v) el.setAttribute('src', en); }
    }
    const liste = ATTRS.slice();
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type)) liste.push('value');
    for (const a of liste) {
      if (!el.hasAttribute(a)) continue;
      const v = el.getAttribute(a), m = (el.__frA = el.__frA || {});
      if (m[a] && m[a][1] === v) continue;
      const en = tr(v); m[a] = [v, en];
      if (en !== v) el.setAttribute(a, en);
    }
  }
  function parcourir(racine) {
    if (!racine) return;
    if (racine.nodeType === 3) { texte(racine); return; }
    if (racine.nodeType !== 1 && racine.nodeType !== 9 && racine.nodeType !== 11) return;
    if (racine.nodeType === 1) { if (SAUTER.has(racine.tagName)) return; attributs(racine); }
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.nodeType === 1 && SAUTER.has(n.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) texte(n); else attributs(n); }
  }
  function restaurer() {
    const w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = w.currentNode; n; n = w.nextNode()) {
      if (n.nodeType === 3) { if (n.__fr !== undefined && n.data === n.__en) n.data = n.__fr; n.__fr = n.__en = undefined; }
      else if (n.__frA) { for (const a in n.__frA) { const [fr, en] = n.__frA[a]; if (n.getAttribute(a) === en) n.setAttribute(a, fr); } n.__frA = null; }
    }
  }
  let obs = null;
  function observer() {
    if (obs) return;
    obs = new MutationObserver(ms => {
      if (langue !== 'en') return;
      for (const m of ms) {
        if (m.type === 'characterData') texte(m.target);
        else if (m.type === 'attributes') { if (m.target.nodeType === 1) attributs(m.target); }
        else for (const n of m.addedNodes) parcourir(n);
      }
    });
    obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['value', 'src']) });
  }

  /* ====== Boîtes de dialogue du navigateur ====== */
  for (const f of ['alert', 'confirm', 'prompt']) {
    const orig = window[f]; if (typeof orig !== 'function') continue;
    window[f] = function (msg, ...rest) { return orig.call(window, langue === 'en' ? tr(msg) : msg, ...rest); };
  }

  /* ====== Drapeau ====== */
  const FR_SVG = '<svg viewBox="0 0 30 20" width="30" height="20" aria-hidden="true"><rect width="10" height="20" fill="#002395"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ed2939"/></svg>';
  const US_SVG = (() => {
    let r = '<svg viewBox="0 0 30 20" width="30" height="20" aria-hidden="true"><rect width="30" height="20" fill="#fff"/>';
    for (let i = 0; i < 13; i += 2) r += `<rect y="${(i * 20 / 13).toFixed(2)}" width="30" height="${(20 / 13).toFixed(2)}" fill="#b22234"/>`;
    r += '<rect width="13" height="10.77" fill="#3c3b6e"/>';
    for (let y = 0; y < 5; y++) for (let x = 0; x < (y % 2 ? 5 : 6); x++) r += `<circle cx="${(y % 2 ? 2.2 : 1.1) + x * 2.2}" cy="${1.1 + y * 2.1}" r=".55" fill="#fff"/>`;
    return r + '</svg>';
  })();
  let bouton = null;
  function majBouton() {
    if (!bouton) return;
    bouton.innerHTML = langue === 'en' ? US_SVG : FR_SVG;
    bouton.title = langue === 'en' ? 'English — click for French' : 'Français — cliquez pour passer en anglais';
    bouton.setAttribute('aria-label', bouton.title);
    if (document.documentElement) document.documentElement.lang = langue;
  }
  function poserBouton() {
    if (bouton || !document.body || window.top !== window || window.I18N_SANS_DRAPEAU) return;
    const st = document.createElement('style');
    st.textContent = '#i18n-drapeau{position:fixed;top:5px;right:6px;z-index:100000;width:36px;height:26px;padding:2px;border:1px solid rgba(0,0,0,.35);border-radius:4px;background:rgba(255,255,255,.85);cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.3)}#i18n-drapeau:hover{background:#fff;transform:scale(1.08)}#i18n-drapeau svg{display:block;border-radius:2px;box-shadow:0 0 0 .5px rgba(0,0,0,.3)}';
    document.head.appendChild(st);
    bouton = document.createElement('button');
    bouton.id = 'i18n-drapeau'; bouton.type = 'button'; bouton.setAttribute('data-i18n-non', '');
    bouton.addEventListener('click', () => I18N.changer(langue === 'en' ? 'fr' : 'en'));
    document.body.appendChild(bouton);
    majBouton();
  }
  I18N.changer = function (l) {
    l = l === 'en' ? 'en' : 'fr';
    if (l === langue) return;
    langue = l;
    try { localStorage.setItem(CLE, l); } catch (e) {}
    if (l === 'en') { charger(); parcourir(document.documentElement); observer(); }
    else restaurer();
    majBouton();
    try { window.dispatchEvent(new CustomEvent('div-langue', { detail: l })); } catch (e) {}
  };
  // un autre onglet a changé de langue
  window.addEventListener('storage', e => { if (e.key === CLE) I18N.changer(e.newValue === 'en' ? 'en' : 'fr'); });

  /* ====== Démarrage ====== */
  function demarrer() {
    if (!document.documentElement) {   // script injecté avant la création du document
      new MutationObserver((ms, o) => { if (document.documentElement) { o.disconnect(); demarrer(); } }).observe(document, { childList: true });
      return;
    }
    if (langue === 'en') { observer(); parcourir(document.documentElement); }
    document.documentElement.lang = langue;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { poserBouton(); if (langue === 'en') parcourir(document.documentElement); });
    else poserBouton();
  }
  demarrer();
})();
