/* DIV.version : couche réseau (Firebase) des pages d'accueil, de mise en place, joueur et arbitre.
   Wargame : comptes nominatifs comme Raspoutitsa (BleuAlpha, RougeAlpha, ArbitreAlpha… parties Alpha à Echo),
   adresse <rôle><partie>@diversion.example, connexion gardée le temps de l'onglet.
   Arbre : wargame/<partie>/session (numéro ouvert par l'arbitre), wargame/<partie>/s/<session>/boite/<B|R>/Tnn (ordres, T00 = déploiement),
           wargame/<partie>/s/<session>/cr/<B|R>/Tnn (compte rendu + SYNCHRO ; Tnnr1… = renvoi), wargame/<partie>/arbitre/sauvegarde.
   Sans connexion, les pages restent en copier-coller. */
(function () {
  'use strict';
  const PAGE = (document.currentScript && document.currentScript.dataset.page) || 'joueur';
  // plateau de la page (azov = Tokmak, prut) ; celui de la partie est dans le numéro de session (« prut… » ou « azov… »)
  const PLATEAU = (document.currentScript && document.currentScript.dataset.plateau) || 'azov';
  const SUFFIXE = { azov: '', prut: '-prut' }, NOM_PLATEAU = { azov: 'Tokmak', prut: 'Prut' };
  const url = (page, pl = PLATEAU) => page + SUFFIXE[pl] + '.html';
  const plateauDe = s => /^prut/.test(s || '') ? 'prut' : 'azov';
  const SLUG = PLATEAU === 'prut' ? 'prut' : 'tokmak';
  // Duel : code de partie (6 caractères), gardé le temps de l'onglet ; la page du créateur arbitre automatiquement
  const Q = new URLSearchParams(location.search);
  const CODE_OK = c => /^[A-HJ-NP-Z2-9]{6}$/.test(c || '');
  let DUEL = null;
  try { const q = (Q.get('duel') || '').toUpperCase(); if (CODE_OK(q)) sessionStorage.setItem('div-duel', q); const c = sessionStorage.getItem('div-duel'); if (CODE_OK(c) && PAGE !== 'accueil') DUEL = c; } catch (e) {}
  const AUTO = Q.get('auto') === '1' && window.top !== window;   // page arbitre cachée dans la page du créateur du duel
  // Solo : un duel local contre le général virtuel (bot.js), sans serveur ; la base est dans le navigateur (backendLocal)
  let SOLO = false;
  try { SOLO = !!DUEL && sessionStorage.getItem('div-solo') === DUEL; } catch (e) {}
  const K = { dep: `aigles-deploiement-${SLUG}-v1`, jPlateau: `aigles-partie-${SLUG}-plateau-v1`, arb: `aigles-arbitre-${SLUG}-v1` };
  const C = window.DIV_FB || null;
  const PARTIES = ['alpha', 'bravo', 'charlie', 'delta', 'echo'];
  const ROLES = { bleu: 'B', rouge: 'R', arbitre: 'A' };
  const NOM_ROLE = { B: 'Bleu', R: 'Rouge', A: 'Arbitre' };
  const CAMP = { B: 'bleu', R: 'rouge' };
  const DOMAINE = '@diversion.example';
  const tid = t => 'T' + String(t).padStart(2, '0');
  const nomPartie = p => p ? p[0].toUpperCase() + p.slice(1) : '';
  const parseId = id => {
    const m = String(id || '').trim().toLowerCase().replace(/@diversion\.example$/, '').replace(/[\s_.-]/g, '')
      .match(/^(bleu|rouge|arbitre)(alpha|bravo|charlie|delta|echo)$/);
    return m ? { role: ROLES[m[1]], partie: m[2], mail: m[1] + m[2] + DOMAINE } : null;
  };
  const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('délai dépassé'), { code: 'TIMEOUT' })), ms))]);

  // clés locales des pages, effacées quand la partie en ligne change (nouvelle session ouverte par l'arbitre)
  const CLES = {
    joueur: ['tokmak', 'prut'].flatMap(s => [`aigles-deploiement-${s}-v1`, `aigles-partie-${s}-plateau-v1`, `aigles-partie-${s}-v1`]).concat(['div-cr-appliques']),
    arbitre: ['tokmak', 'prut'].flatMap(s => [`aigles-arbitre-${s}-v1`, `aigles-arbitre-${s}-plateau-v1`, `aigles-arbitre-${s}-partie-v1`]).concat(['div-arb-refuses']),
  };

  // Prut (plateau ouvert) : la division choisie à l'accueil (et, côté bleu, la composition des brigades) passe à la page de mise en place.
  // Changer de division repart d'un déploiement vide pour ce camp ; sinon la composition déjà réglée sur la page est gardée.
  if (PAGE === 'deploiement' && PLATEAU === 'prut') try {
    const ch = JSON.parse(localStorage.getItem('div-choix') || 'null');
    if (ch && ch.plateau === 'prut' && ch.division) {
      const div = String(ch.division), c = div.startsWith('v') ? 'rouge' : 'bleu';   // divisions Vostok : v1 à v4
      const e = JSON.parse(localStorage.getItem(K.dep) || 'null') || { camp: c, bleu: { compo: {}, pions: {} }, rouge: { compo: {}, pions: {} } };
      const X = e[c] || (e[c] = { compo: {}, pions: {} }), cur = (X.compo && X.compo.div) || (c === 'bleu' ? '3' : 'v2');
      if (cur !== div) { X.compo = Object.assign({}, ch.compo || {}, { div }); X.pions = {}; }
      else if (!X.compo || !Object.keys(X.compo).some(k => k !== 'div')) X.compo = Object.assign({}, ch.compo || {}, { div });
      else X.compo.div = div;
      e.camp = c; localStorage.setItem(K.dep, JSON.stringify(e));
    }
  } catch (e) {}
  const GROUPE = PAGE === 'arbitre' ? 'arbitre' : 'joueur';

  const RN = { actif: false, role: null, partie: null, session: null, connecte: false, duel: DUEL, hote: false, PARTIES, parseId, tid, nomPartie, NOM_ROLE, plateauDe, url, NOM_PLATEAU };
  window.RN = RN;

  /* ---------------- Base locale du mode solo : même interface que Firebase, rangée dans le localStorage ---------------- */
  function backendLocal() {
    const CLE = 'div-solo-db', ecoute = [];
    const lire = () => { try { return JSON.parse(localStorage.getItem(CLE) || '{}') || {}; } catch (e) { return {}; } };
    const parts = p => String(p).split('/').filter(Boolean);
    const valeur = (db, p) => { const v = parts(p).reduce((o, k) => o == null ? null : (o[k] ?? null), db); return v === undefined ? null : v; };
    const prevenir = () => { const db = lire(); for (const x of ecoute.slice()) { const v = valeur(db, x.p), j = JSON.stringify(v); if (j !== x.j) { x.j = j; x.cb(v); } } };
    window.addEventListener('storage', e => { if (e.key === CLE) prevenir(); });
    return {
      init: () => Promise.resolve({ uid: 'solo', email: null }),
      anon: () => Promise.resolve('solo'),
      login: () => Promise.reject(Object.assign(new Error('partie solo'), { code: 'SOLO' })),
      logout: () => Promise.resolve(),
      set: (p, v) => {
        if (/arbitre\/sauvegarde$/.test(p)) return Promise.resolve();   // la page arbitre garde déjà sa sauvegarde locale
        const db = lire(), k = parts(p); let o = db;
        for (const x of k.slice(0, -1)) o = o[x] && typeof o[x] === 'object' ? o[x] : (o[x] = {});
        if (v == null) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = JSON.parse(JSON.stringify(v));
        localStorage.setItem(CLE, JSON.stringify(db)); setTimeout(prevenir, 0); return Promise.resolve();
      },
      get: p => Promise.resolve(valeur(lire(), p)),
      on: (p, cb) => { const x = { p, cb, j: undefined }; ecoute.push(x); setTimeout(prevenir, 0); return () => { const i = ecoute.indexOf(x); if (i >= 0) ecoute.splice(i, 1); }; },
      onConn: cb => setTimeout(() => cb(true), 0),
      vider: () => localStorage.removeItem(CLE),
    };
  }
  const BL = backendLocal();
  RN.solo = SOLO;
  // accueil : nouvelle partie solo (le joueur prend son camp, le bot l'autre)
  RN.soloCreer = async ({ camp, plateau, division }) => {
    const r = camp === 'rouge' ? 'R' : 'B', bot = r === 'B' ? 'R' : 'B';
    const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
    BL.vider();
    await BL.set('duel/' + code, { cree: 'solo', meta: { plateau: plateau || 'azov', hote: r, solo: true, division: division || null, quand: Date.now() }, membres: { [r]: 'solo', [bot]: 'bot' } });
    sessionStorage.setItem('div-duel', code); sessionStorage.setItem('div-solo', code);
    return code;
  };

  /* ---------------- Sauvegarde d'une partie solo : un fichier qui emporte toute la partie ----------------
     base locale (déploiements, ordres, comptes rendus), état de l'arbitre, mémoire du bot et pages du joueur */
  const CLE_SOLO = k => /^aigles-/.test(k) || /^div-(solo-db|bot-|session-|cr-appliques|arb-refuses|choix)/.test(k);
  // fichier de sauvegarde : solo (toute la partie) ou duel (le code, le camp et les données de ce navigateur ; la partie elle-même est sur le serveur)
  const tourLocal = cles => { for (const k of [K.arb, `aigles-partie-${SLUG}-v1`]) try { const x = JSON.parse(cles[k] || 'null'); const t = x && (x.S0 ? x.S0.tour : x.tour); if (t) return t; } catch (e) {} return 0; };
  RN.sauverPartie = () => {
    const cles = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (CLE_SOLO(k) && (SOLO || k !== 'div-solo-db')) cles[k] = localStorage.getItem(k); }
    const tour = tourLocal(cles), quand = new Date().toISOString();
    const d = SOLO ? { app: 'div-solo', version: 1, plateau: PLATEAU, code: DUEL, tour, quand, cles }
      : { app: 'div-duel', version: 1, plateau: PLATEAU, code: DUEL, role: RN.role, hote: !!RN.hote, tour, quand, cles };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' }));
    a.download = `${SOLO ? 'partie-solo' : 'duel-' + DUEL}-${NOM_PLATEAU[PLATEAU].toLowerCase()}-tour${String(tour).padStart(2, '0')}.json`; document.body.appendChild(a); a.click(); a.remove();
    return d;
  };
  RN.soloSauver = RN.sauverPartie;
  RN.estSauvegardeSolo = d => !!(d && d.app === 'div-solo' && d.cles && CODE_OK(d.code));
  RN.estSauvegardeDuel = d => !!(d && d.app === 'div-duel' && CODE_OK(d.code) && (d.role === 'B' || d.role === 'R'));
  RN.estSauvegarde = d => RN.estSauvegardeSolo(d) || RN.estSauvegardeDuel(d);
  // reprise : on remplace les données locales par celles du fichier, puis on ouvre la mise en place (partie pas encore commencée) ou la page joueur
  RN.soloOuvrir = d => {
    if (!RN.estSauvegardeSolo(d)) throw Object.assign(new Error('Ce fichier n\'est pas une sauvegarde de partie solo.'), { code: 'FICHIER' });
    const f = document.getElementById('rn-arbitre'); if (f) f.remove();   // l'arbitre caché ne doit plus rien écrire
    const vieilles = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (CLE_SOLO(k)) vieilles.push(k); }
    for (const k of vieilles) localStorage.removeItem(k);
    for (const k in d.cles) localStorage.setItem(k, d.cles[k]);
    sessionStorage.setItem('div-duel', d.code); sessionStorage.setItem('div-solo', d.code);
    let commencee = false;
    try { const b = JSON.parse(d.cles['div-solo-db']).duel[d.code].boite || {}; commencee = !!(b.B && b.B.T00 && b.R && b.R.T00); } catch (e) {}
    location.href = url(commencee ? 'joueur' : 'deploiement', d.plateau === 'prut' ? 'prut' : 'azov');
  };
  // duel : la partie continue sur le serveur ; ce navigateur doit être celui qui l'a créée ou rejointe (identité gardée d'une visite à l'autre).
  // Les données locales du fichier ne remplacent celles du navigateur que si celui-ci a joué une autre partie depuis.
  RN.duelOuvrir = d => {
    if (!RN.estSauvegardeDuel(d)) throw Object.assign(new Error('Ce fichier n\'est pas une sauvegarde de duel.'), { code: 'FICHIER' });
    const f = document.getElementById('rn-arbitre'); if (f) f.remove();
    const cles = d.cles || {};
    for (const g of ['joueur', 'arbitre']) {
      const m = 'div-session-' + g; if (!cles[m] || localStorage.getItem(m) === cles[m]) continue;
      for (const k of CLES[g]) { localStorage.removeItem(k); if (cles[k] != null) localStorage.setItem(k, cles[k]); }
      localStorage.setItem(m, cles[m]);
    }
    try { sessionStorage.removeItem('div-solo'); } catch (e) {}
    sessionStorage.setItem('div-duel', d.code);
    location.href = url(cles[`aigles-partie-${d.plateau === 'prut' ? 'prut' : 'tokmak'}-v1`] ? 'joueur' : 'deploiement', d.plateau === 'prut' ? 'prut' : 'azov');
  };
  RN.ouvrirSauvegarde = d => RN.estSauvegardeSolo(d) ? RN.soloOuvrir(d) : RN.estSauvegardeDuel(d) ? RN.duelOuvrir(d)
    : (() => { throw Object.assign(new Error('Ce fichier n\'est pas une sauvegarde de partie (« Enregistrer la partie »).'), { code: 'FICHIER' }); })();
  const lireFichier = f => f.text().then(t => JSON.parse(t));
  // boutons Enregistrer / Charger des pages de mise en place et joueur : en solo et en duel, ils portent sur la partie
  function brancherSauvegardes() {
    const sv = document.getElementById('b-sauver'), ch = document.getElementById('b-charger'), inp = document.getElementById('f-charger');
    if (!inp) return;
    if (DUEL && sv) { sv.textContent = 'Enregistrer la partie'; sv.title = SOLO ? 'Télécharger un fichier de sauvegarde de toute la partie solo' : 'Télécharger un fichier pour reprendre ce duel plus tard'; sv.onclick = () => RN.sauverPartie(); }
    if (DUEL && ch) { ch.textContent = 'Ouvrir une sauvegarde'; ch.title = 'Reprendre une partie depuis un fichier de sauvegarde'; }
    const orig = inp.onchange;
    inp.onchange = function (e) {
      const fichier = e.target.files[0]; if (!fichier) return;
      lireFichier(fichier).then(d => {
        if (RN.estSauvegarde(d)) return RN.ouvrirSauvegarde(d);
        if (DUEL) { inp.value = ''; return message('Ce fichier n\'est pas une sauvegarde de partie (« Enregistrer la partie »).'); }
        return orig && orig.call(this, e);
      }).catch(() => orig ? orig.call(this, e) : message('Fichier illisible.'));
    };
  }
  if (PAGE === 'deploiement' || PAGE === 'joueur') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', brancherSauvegardes); else brancherSauvegardes(); }

  /* ---------------- Accès à Firebase (ou au faux Firebase des tests : window.RN_BACKEND) ---------------- */
  let B = SOLO ? BL : window.RN_BACKEND || null;
  if (!B && C && C.apiKey && window.firebase) {
    const app = firebase.initializeApp(C), auth = app.auth(), db = app.database(), P_ = firebase.auth.Auth.Persistence;
    if (C.emulateur) { auth.useEmulator('http://127.0.0.1:9099'); db.useEmulator('127.0.0.1', 9000); }   // tests seulement
    B = {
      // duel : l'identité anonyme est gardée sur l'appareil (LOCAL, comme Raspoutitsa), pour rouvrir un duel après avoir fermé l'onglet ;
      // les comptes du wargame restent liés à l'onglet (SESSION)
      init: () => new Promise(ok => { const off = auth.onAuthStateChanged(u => { off(); ok(u); }); })
        .then(u => auth.setPersistence(u && u.isAnonymous ? P_.LOCAL : P_.SESSION).then(() => u ? { email: u.email || null, uid: u.uid } : null)),
      anon: () => auth.currentUser && auth.currentUser.isAnonymous ? Promise.resolve(auth.currentUser.uid)
        : (auth.currentUser ? auth.signOut() : Promise.resolve()).then(() => auth.setPersistence(P_.LOCAL)).then(() => auth.signInAnonymously()).then(r => r.user.uid),
      login: (mail, pwd) => auth.setPersistence(P_.SESSION).then(() => auth.signInWithEmailAndPassword(mail, pwd)).then(r => r.user.email),
      logout: () => auth.signOut(),
      set: (p, v) => db.ref(p).set(v),
      get: p => db.ref(p).once('value').then(s => s.val()),
      on: (p, cb) => { const r = db.ref(p); const f = s => cb(s.val()); r.on('value', f, e => console.warn('lecture refusée', p, e && e.code)); return () => r.off('value', f); },
      onConn: cb => db.ref('.info/connected').on('value', s => cb(!!s.val())),
    };
  }
  if (!B) return;   // pas de configuration : copier-coller seulement
  RN.actif = true;
  const racine = () => DUEL ? 'duel/' + DUEL + '/' : 'wargame/' + RN.partie + '/';
  const sess = () => DUEL ? racine() : racine() + 's/' + RN.session + '/';
  RN.login = async (id, pwd) => {
    const w = parseId(id); if (!w) throw Object.assign(new Error('identifiant inconnu'), { code: 'BAD_ID' });
    await timeout(B.login(w.mail, pwd), 15000); RN.role = w.role; RN.partie = w.partie; return w.role;
  };
  RN.init = async () => { const u = await timeout(B.init(), 15000); RN.uid = u ? u.uid : null; const w = u && u.email ? parseId(u.email) : null; RN.role = w ? w.role : null; RN.partie = w ? w.partie : null; return RN.role; };
  RN.logout = async () => { await B.logout(); RN.role = null; RN.partie = null; };

  /* ---------------- Bandeau réseau (toutes les pages de jeu) ---------------- */
  const css = `#rn{position:fixed;right:10px;bottom:140px;z-index:9999;font:13px/1.35 system-ui,Segoe UI,Arial,sans-serif;color:#eee;background:rgba(20,24,20,.93);
      border:1px solid #6b7a5a;border-radius:6px;padding:7px 10px;max-width:330px;box-shadow:0 2px 10px rgba(0,0,0,.4)}
    #rn .l{display:inline-block;width:9px;height:9px;border-radius:50%;background:#888;margin-right:6px;vertical-align:middle}
    #rn .l.on{background:#3fcf5a}#rn .l.off{background:#d8442c}
    #rn input{width:130px;margin:3px 4px 3px 0;padding:3px 5px;font:inherit;color:#111}
    #rn button{margin:4px 4px 0 0;padding:3px 9px;font:inherit;cursor:pointer;background:#2f3a2a;color:#fff;border:1px solid #9fb08a;border-radius:3px}
    #rn button.fort{background:#4d6b2d;border-color:#c9e0a0;font-weight:700}
    #rn .msg{margin-top:4px;color:#f3d38a}#rn .petit{font-size:11px;color:#aab}#rn a{color:#cde3a8}
    #rn.replie .corps{display:none}#rn .tete{cursor:pointer;font-weight:600}
    body.rn-en-ligne .camp-btn[data-camp]{display:none}`;
  let el, corpsEl, teteEl;
  function bandeau() {
    if (el) return;
    // partie solo : pas d'encart (il cachait le plateau) ; les messages passent par une bulle éphémère, l'envoi du déploiement par la barre du haut
    if (AUTO || SOLO) { el = document.createElement('div'); el.innerHTML = '<div class="tete"><span class="l"></span><span class="t"></span></div><div class="corps"></div>'; corpsEl = el.querySelector('.corps'); teteEl = el.querySelector('.t'); return; }
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'rn';
    el.innerHTML = '<div class="tete"><span class="l"></span><span class="t">En ligne</span></div><div class="corps"></div>';
    document.body.appendChild(el); corpsEl = el.querySelector('.corps'); teteEl = el.querySelector('.t');
    el.querySelector('.tete').onclick = () => el.classList.toggle('replie');
  }
  const voyant = () => { if (!el) return; const l = el.querySelector('.l'); l.className = 'l ' + (RN.connecte ? 'on' : 'off'); };
  function titre(t) { bandeau(); teteEl.textContent = t; }
  function corps(html) { bandeau(); corpsEl.innerHTML = html; return corpsEl; }
  let bulleT = null;
  function bulle(t) {
    let b = document.getElementById('rn-bulle');
    if (!b) { b = document.createElement('div'); b.id = 'rn-bulle'; b.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:9999;max-width:520px;padding:9px 16px;border-radius:8px;background:rgba(20,24,20,.93);color:#f3d38a;font:13px/1.35 system-ui,Segoe UI,Arial,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.4);pointer-events:none;transition:opacity .4s'; document.body.appendChild(b); }
    b.textContent = t; b.style.opacity = '1'; clearTimeout(bulleT); bulleT = setTimeout(() => { b.style.opacity = '0'; }, 5000);
  }
  function message(t) { if (SOLO && !AUTO && document.body) bulle(t); bandeau(); let m = corpsEl.querySelector('.msg'); if (!m) { m = document.createElement('div'); m.className = 'msg'; corpsEl.appendChild(m); } m.textContent = t; }
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function formulaireConnexion(attendu) {
    titre('Hors ligne (copier-coller)');
    const c = corps(`<div>Connexion au wargame en ligne :</div>
      <input id="rn-id" placeholder="Identifiant (BleuAlpha…)" autocomplete="username"><input id="rn-mdp" type="password" placeholder="Mot de passe" autocomplete="current-password">
      <div><button class="fort" id="rn-ok">Se connecter</button></div><div class="petit">Sans connexion, la page fonctionne en copier-coller.</div>`);
    el.classList.remove('replie');
    const go = async () => {
      const id = c.querySelector('#rn-id').value, pwd = c.querySelector('#rn-mdp').value;
      const w = parseId(id); if (!w) return message('Identifiant inconnu : BleuAlpha, RougeBravo, ArbitreCharlie…');
      if (attendu && !attendu.includes(w.role)) return message(PAGE === 'arbitre' ? 'Cette page est celle de l\'arbitre : identifiant ArbitreAlpha…' : 'Cette page est celle des joueurs : identifiant BleuAlpha ou RougeAlpha…');
      message('Connexion…');
      try { await RN.login(id, pwd); demarrer(); }
      catch (e) { message(/TIMEOUT/.test(e.code) ? 'Pas de réponse du serveur : vérifiez la connexion.' : 'Identifiant ou mot de passe incorrect.'); }
    };
    c.querySelector('#rn-ok').onclick = go; c.querySelector('#rn-mdp').onkeydown = e => { if (e.key === 'Enter') go(); };
  }

  /* ---------------- Démarrage ---------------- */
  let demarre = false;
  async function demarrer() {
    if (demarre) return; demarre = true;
    B.onConn(v => { RN.connecte = v; voyant(); });
    titre(`${nomPartie(RN.partie)} · ${NOM_ROLE[RN.role]}`); voyant();
    if (RN.role !== 'A') document.body.classList.add('rn-en-ligne');
    B.on(racine() + 'session', s => surSession(s));
  }
  let sessionVue;
  function surSession(s) {
    if (s === sessionVue) return;
    const premiere = sessionVue === undefined; sessionVue = s; RN.session = s || null;
    if (!premiere) { location.reload(); return; }   // l'arbitre a ouvert une nouvelle partie
    if (s && plateauDe(s) !== PLATEAU) { location.replace(url(PAGE, plateauDe(s))); return; }   // la partie se joue sur l'autre plateau
    const marque = 'div-session-' + GROUPE, tag = RN.partie + '/' + s;
    if (s && localStorage.getItem(marque) !== tag) {
      // partie nouvelle pour cet appareil : on efface les données locales de la partie précédente
      for (const k of CLES[GROUPE]) localStorage.removeItem(k);
      localStorage.setItem(marque, tag); location.reload(); return;
    }
    ({ deploiement: brancherDeploiement, joueur: brancherJoueur, arbitre: brancherArbitre })[PAGE]();
  }

  /* ---------------- Duel : qui suis-je, quel plateau, page arbitre cachée chez le créateur ---------------- */
  async function demarrerDuel() {
    titre(SOLO ? 'Partie solo' : `Duel ${DUEL}`);
    if (!RN.uid) return corps(`<div>Duel ${DUEL} : ce navigateur n'est plus relié à la partie. Revenez à l'<a href="index.html">accueil</a> et rejoignez-la avec son code, ou ouvrez sa sauvegarde.</div>`);
    let cree, membres, meta;
    try { [cree, membres] = await Promise.all([B.get(racine() + 'cree'), B.get(racine() + 'membres')]); meta = await B.get(racine() + 'meta'); }
    catch (e) { return corps(`<div>Duel ${DUEL} introuvable ou inaccessible.</div>`); }
    membres = membres || {}; RN.hote = cree === RN.uid; RN.meta = meta || {};
    RN.role = membres.B === RN.uid ? 'B' : membres.R === RN.uid ? 'R' : null;
    if (PAGE === 'arbitre' ? !RN.hote : !RN.role) return corps(`<div>Duel ${DUEL} : ce navigateur n'est pas celui ${PAGE === 'arbitre' ? 'qui l\'a créé' : 'd\'un de ses joueurs'}. Une sauvegarde de duel se rouvre sur l'appareil et le navigateur où elle a été jouée.</div>`);
    const pl = (meta && meta.plateau) || 'azov';
    if (pl !== PLATEAU) { location.replace(url(PAGE, pl) + location.search); return; }
    const marque = 'div-session-' + GROUPE, tag = 'duel/' + DUEL + '/' + cree;
    if (localStorage.getItem(marque) !== tag) { for (const k of CLES[GROUPE]) localStorage.removeItem(k); localStorage.setItem(marque, tag); location.reload(); return; }
    RN.session = DUEL;
    B.onConn(v => { RN.connecte = v; voyant(); });
    titre(`${SOLO ? 'Solo' : 'Duel ' + DUEL} · ${PAGE === 'arbitre' ? 'arbitre automatique' : NOM_ROLE[RN.role] + (SOLO ? ' contre le général virtuel' : '')}`); voyant();
    if (PAGE !== 'arbitre') document.body.classList.add('rn-en-ligne');
    ({ deploiement: brancherDeploiement, joueur: brancherJoueur, arbitre: brancherArbitre })[PAGE]();
    if (PAGE !== 'arbitre' && RN.hote) arbitreCache();
  }
  // le créateur du duel arbitre : sa page arbitre tourne, cachée, dans sa page de mise en place ou de jeu
  function arbitreCache() {
    if (document.getElementById('rn-arbitre')) return;
    const f = document.createElement('iframe'); f.id = 'rn-arbitre'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.src = url('arbitre') + '?duel=' + DUEL + '&auto=1';
    f.style.cssText = 'position:fixed;left:-30000px;top:0;width:1400px;height:900px;border:0;visibility:hidden';
    document.body.appendChild(f);
    const n = document.createElement('div'); n.className = 'petit'; n.style.marginTop = '4px';
    n.textContent = SOLO ? 'Partie solo : l\'arbitre et le général virtuel jouent dans cette page. Gardez-la ouverte pendant les tours.' : 'Vous avez créé ce duel : votre page arbitre la partie. Gardez-la ouverte pendant les tours.';
    el.appendChild(n);
  }

  /* ---------------- Page de mise en place ---------------- */
  function brancherDeploiement() {
    if (RN.role === 'A') return corps(`<div>Compte arbitre : <a href="${url('arbitre')}">ouvrir la page arbitre</a>.</div>`);
    forcerCamp();
    if (!RN.session) return corps('<div>En attente de l\'arbitre : il n\'a pas encore ouvert la partie.</div>');
    const c = CAMP[RN.role];
    const code = DUEL && !SOLO && RN.hote ? `<div>Code à donner à votre adversaire : <b style="letter-spacing:.2em;font-size:1.2em">${DUEL}</b></div>` : '';
    const html = deja => `${code}<div>${deja ? 'Déploiement envoyé à l\'arbitre. Vous pouvez le corriger et le renvoyer tant que la partie n\'a pas commencé.' : 'Placez vos unités, puis envoyez votre déploiement à l\'arbitre.'}</div>
      <button class="fort" id="rn-dep">${deja ? 'Renvoyer le déploiement' : 'Envoyer le déploiement'}</button> <a href="${url('joueur')}">Page joueur →</a>`;
    let deja = false;
    const peindre = () => {
      // 10 déc. (Ben) : le bouton d'envoi est toujours dans la barre du haut, suivi du lien vers la page joueur une fois envoyé ; l'encadré ne garde que le texte
      const barre = document.getElementById('barre');
      if (!barre) { corps(html(deja)).querySelector('#rn-dep').onclick = envoyerDep; return; }
      if (!SOLO) corps(`${code}<div>${deja ? 'Déploiement envoyé à l\'arbitre. Vous pouvez le corriger et le renvoyer (bouton en haut) tant que la partie n\'a pas commencé.' : 'Placez vos unités, puis cliquez « Envoyer le déploiement » dans la barre du haut.'}</div><a href="${url('joueur')}">Page joueur →</a>`);
      let b = document.getElementById('rn-dep-barre');
      if (!b) { b = document.createElement('span'); b.id = 'rn-dep-barre'; b.style.cssText = 'margin-left:auto;display:flex;gap:8px;align-items:center;margin-right:44px'; barre.appendChild(b); }
      b.innerHTML = `<button id="rn-dep" class="camp-btn" style="background:#c62828;border-color:#ffcdd2;color:#fff;font-weight:700">${deja ? 'Renvoyer le déploiement' : 'Envoyer le déploiement'}</button>${deja ? `<a href="${url('joueur')}" class="camp-btn" style="background:#2e7d32;color:#fff;text-decoration:none;font-weight:700;padding:4px 12px">Page joueur →</a>` : ''}`;
      b.querySelector('#rn-dep').onclick = envoyerDep;
      if (window.majEnvoiDep) window.majEnvoiDep();   // mise-en-place.js : grisé tant qu'il reste des erreurs
    };
    const envoyerDep = async () => {
      const e = JSON.parse(localStorage.getItem(K.dep) || 'null');
      if (!e || !e[c] || !Object.values(e[c].pions || {}).some(p => p.hex)) return message('Aucune unité placée.');
      try { await timeout(B.set(sess() + 'boite/' + RN.role + '/T00', { texte: JSON.stringify({ [c]: e[c] }), quand: Date.now() }), 15000); deja = true; peindre(); message('Déploiement envoyé.'); }
      catch (err) { message('Envoi impossible : ' + (err.code || err.message) + '. Utilisez « Enregistrer (fichier) » et transmettez le fichier à l\'arbitre.'); }
    };
    B.get(sess() + 'boite/' + RN.role + '/T00').then(v => { deja = !!v; peindre(); }).catch(() => peindre());
  }
  function forcerCamp() {
    const c = CAMP[RN.role]; if (!c) return;
    const b = document.querySelector(`.camp-btn[data-camp="${c}"]`); if (b && !b.classList.contains('actif')) b.click();
    const autre = document.getElementById('o-autre'); if (autre) { if (autre.checked) autre.click(); const lab = autre.closest('label'); if (lab) lab.style.display = 'none'; }
  }

  /* ---------------- Page joueur ---------------- */
  function brancherJoueur() {
    if (RN.role === 'A') return corps(`<div>Compte arbitre : <a href="${url('arbitre')}">ouvrir la page arbitre</a>.</div>`);
    if (!RN.session) return corps('<div>En attente de l\'arbitre : il n\'a pas encore ouvert la partie.</div>');
    const c = CAMP[RN.role];
    // autre appareil que celui de la mise en place : on reprend le déploiement envoyé
    if (!localStorage.getItem(K.jPlateau) && !localStorage.getItem(K.dep)) {
      B.get(sess() + 'boite/' + RN.role + '/T00').then(v => {
        if (!v) { if (SOLO) message('Aucun déploiement envoyé : retournez à la page de mise en place.'); return corps(`<div>Aucun déploiement envoyé : <a href="${url('deploiement')}">page de mise en place</a>.</div>`); }
        const d = JSON.parse(v.texte); localStorage.setItem(K.dep, JSON.stringify({ camp: c, bleu: { compo: {}, pions: {} }, rouge: { compo: {}, pions: {} }, ...d }));
        location.reload();
      });
      return;
    }
    forcerCamp();
    const sb = document.getElementById('b-suivant'); if (sb) sb.style.display = 'none';
    corps('<div class="etat">Connecté. Vos ordres partent à l\'arbitre avec « Fin de tour », en haut à gauche.</div><div class="petit">Secours : « Coller le compte rendu » reste disponible.</div>');
    // envoi des ordres
    const orig = window.envoyer;
    if (typeof orig === 'function') window.envoyer = function () {
      const t = window.partie ? window.partie.tour : null;
      orig.apply(this, arguments);
      const texte = window.messageOrdres ? window.messageOrdres() : document.getElementById('m-texte').value;
      const tour = (texte.match(/"tour":(\d+)/) || [])[1] || t;
      B.set(sess() + 'boite/' + RN.role + '/' + tid(tour), { texte, quand: Date.now() })
        .then(() => { document.getElementById('modal').style.display = 'none'; message(`Ordres du tour ${tour} envoyés à l'arbitre.`); })
        .catch(err => message('Envoi impossible (' + (err.code || err.message) + ') : copiez le message et transmettez-le à l\'arbitre.'));
    };
    if (document.getElementById('m-envoyer')) { const b = document.getElementById('m-envoyer'); b.onclick = window.envoyer; }
    // réception des comptes rendus
    const faits = new Set(JSON.parse(localStorage.getItem('div-cr-appliques') || '[]'));
    // chaque compte rendu reçu s'ouvre en fenêtre ; le plateau se met à jour quand le joueur la ferme (dans l'ordre des tours)
    let recu = {}, ouvert = false;
    const appliquer = (k, tx) => {
      const i = tx.indexOf('SYNCHRO');
      if (typeof window.appliquerSynchro === 'function') window.appliquerSynchro(i >= 0 ? tx.slice(i) : tx);
      else { const ta = document.getElementById('m-texte'); ta.readOnly = false; ta.value = i >= 0 ? tx.slice(i) : tx; document.getElementById('m-appliquer').click(); }
      document.getElementById('modal').style.display = 'none';
      faits.add(k); localStorage.setItem('div-cr-appliques', JSON.stringify([...faits]));
      message(/r\d+$/.test(k) ? `Ordres du tour ${+k.slice(1, 3)} renvoyés par l'arbitre : corrigez-les et renvoyez-les.` : `Compte rendu du tour ${+k.slice(1, 3)} appliqué.`);
    };
    const suivant = () => {
      if (ouvert) return;
      const k = Object.keys(recu).sort().find(x => !faits.has(x)); if (!k) return;
      const tx = recu[k].texte;
      if (!window.afficherCR) { appliquer(k, tx); return suivant(); }
      ouvert = true;
      window.afficherCR(tx, () => appliquer(k, tx), { renvoi: /r\d+$/.test(k), plusTard: false, ensuite: () => { ouvert = false; setTimeout(suivant, 300); } });
    };
    B.on(sess() + 'cr/' + RN.role, v => { recu = v || {}; suivant(); });
  }

  /* ---------------- Page arbitre ---------------- */
  const choixPlateau = () => `<label>Plateau : <select id="rn-plateau" style="font:inherit">${['azov', 'prut'].map(p => `<option value="${p}" ${p === PLATEAU ? 'selected' : ''}>${p === 'prut' ? 'Prut (les ponts du Siret)' : 'Tokmak (Azov)'}</option>`).join('')}</select></label> `;
  function brancherArbitre() {
    if (RN.role !== 'A' && !(DUEL && RN.hote)) return corps(`<div>Compte joueur : <a href="${url('joueur')}">ouvrir la page joueur</a>.</div>`);
    const AR = window.ARBITRE;
    const nouvelle = async () => {
      const b = corpsEl.querySelector('#rn-neuf');
      if (RN.session && !b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Confirmer : les joueurs repartent de zéro ?'; return; }
      const pl = (corpsEl.querySelector('#rn-plateau') || {}).value || PLATEAU;
      const s = pl + Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, 'x').padEnd(8, '0');
      try { await B.set(racine() + 'arbitre/sauvegarde', null); await B.set(racine() + 'session', s); } catch (e) { message('Refusé : ' + (e.code || e.message)); }
    };
    if (!RN.session) {
      corps(`<div>Partie ${nomPartie(RN.partie)} : aucune partie ouverte.</div>${choixPlateau()}<button class="fort" id="rn-neuf">Ouvrir une nouvelle partie en ligne</button>`).querySelector('#rn-neuf').onclick = nouvelle;
      return;
    }
    const cle = K.arb;
    // reprise de la sauvegarde en ligne (autre ordinateur ou mémoire effacée)
    B.get(racine() + 'arbitre/sauvegarde').then(sv => {
      if (sv && sv.session === RN.session && sv.A && !localStorage.getItem(cle)) { localStorage.setItem(cle, sv.A); location.reload(); return; }
      suite();
    }).catch(suite);
    function suite() {
      const etat = { dep: {}, ordres: {} };
      const peindre = () => {
        const A = AR.A();
        const t = A ? A.S0.tour : null;
        let h = `<div>${SOLO ? 'Partie solo' : DUEL ? 'Duel ' + DUEL : 'Partie ' + nomPartie(RN.partie)} ouverte · plateau ${PLATEAU === 'prut' ? 'du Prut' : 'de Tokmak'}.</div>`;
        if (!A) h += `<div>Déploiements reçus : Bleu ${etat.dep.B ? '✔' : '—'} · Rouge ${etat.dep.R ? '✔' : '—'}</div>`;
        else h += `<div>Tour ${t} : ordres Bleu ${etat.ordres.B && etat.ordres.B[tid(t)] ? '✔' : '—'} · Rouge ${etat.ordres.R && etat.ordres.R[tid(t)] ? '✔' : '—'}</div>`;
        if (!DUEL) h += `<div>${choixPlateau()}<button id="rn-neuf">Nouvelle partie en ligne</button></div>`;
        const c = corps(h); if (!DUEL) c.querySelector('#rn-neuf').onclick = nouvelle;
      };
      // messages refusés (renvoi) : on ne les reprend pas ; le joueur renvoie un message (même identique) qui, lui, est repris
      const refuses = new Set(JSON.parse(localStorage.getItem('div-arb-refuses') || '[]'));
      const origModal = window.montrerModal;
      if (typeof origModal === 'function') window.montrerModal = function (titreM, texte) {
        const m = /^Renvoi au camp (bleu|rouge)/.exec(titreM);
        if (m) {
          const r = m[1] === 'bleu' ? 'B' : 'R', A = AR.A(), t = A.S0.tour;
          const anc = etat.ordres[r] && etat.ordres[r][tid(t)]; if (anc) { refuses.add(anc.quand); localStorage.setItem('div-arb-refuses', JSON.stringify([...refuses])); }
          const n = Date.now() % 1e6;
          B.set(sess() + 'cr/' + r + '/' + tid(t) + 'r' + n, { texte, quand: Date.now() }).then(() => message(`Renvoi transmis au camp ${m[1]}.`)).catch(e => { message('Renvoi non transmis (' + (e.code || e.message) + ') : copiez-le.'); origModal(titreM, texte); });
          return;
        }
        return origModal.apply(this, arguments);
      };
      // fin du tour : comptes rendus envoyés aux deux camps, puis sauvegarde
      const origConf = window.confirmerTour;
      if (typeof origConf === 'function') window.confirmerTour = function () {
        const A = AR.A(), R = AR.RES(), T = A.S0.tour;
        const cr = c => `${R.textes[c]}\n\nSYNCHRO ${JSON.stringify({ tour: T + 1, camps: { [c]: R.synchro[c] } })}`;
        const envois = [['B', cr('bleu')], ['R', cr('rouge')]];
        origConf.apply(this, arguments);
        Promise.all(envois.map(([r, texte]) => B.set(sess() + 'cr/' + r + '/' + tid(T), { texte, quand: Date.now() })))
          .then(() => { message(`Comptes rendus du tour ${T} envoyés.`); sauvegarder(true); })
          .catch(e => message('Comptes rendus non envoyés (' + (e.code || e.message) + ') : copiez-les depuis l\'onglet Historique.'));
      };
      if (document.getElementById('b-confirmer')) document.getElementById('b-confirmer').onclick = window.confirmerTour;
      // sauvegarde en ligne régulière
      let derniere = '';
      const sauvegarder = force => {
        const A = AR.A(); if (!A) return;
        const j = JSON.stringify(A); if (!force && j === derniere) return; derniere = j;
        B.set(racine() + 'arbitre/sauvegarde', { session: RN.session, A: j, quand: Date.now() }).catch(() => { derniere = ''; });
      };
      setInterval(sauvegarder, 15000);
      // déploiements et ordres reçus
      for (const r of ['B', 'R']) B.on(sess() + 'boite/' + r, v => {
        etat.ordres[r] = v || {}; etat.dep[r] = v && v.T00;
        const A = AR.A();
        if (!A && v && v.T00) { try { window.prendreDep(JSON.parse(v.T00.texte)); AR.onglet('partie'); } catch (e) { console.warn(e); } }
        if (A) prendreOrdres(r);
        peindre();
        if (DUEL && !A && etat.dep.B && etat.dep.R) setTimeout(() => { const b = document.getElementById('b-commencer'); if (!AR.A() && b && !b.disabled) b.click(); peindre(); }, 400);
      });
      const prendreOrdres = r => {
        const A = AR.A(); if (!A || A.gel) return;
        const c = CAMP[r], m = etat.ordres[r] && etat.ordres[r][tid(A.S0.tour)];
        if (!m || refuses.has(m.quand) || A.brouillons[c] === m.texte) return;
        A.brouillons[c] = m.texte; A.ecartes[c] = []; A.okTour[c] = false; A.renvois[c] = null;
        AR.maj();
        message(`Ordres ${NOM_ROLE[r].toLowerCase()}s du tour ${A.S0.tour} reçus.`);
        if (DUEL) resoudreAuto();
      };
      // duel : le tour se résout seul dès que les deux camps ont envoyé leurs ordres (ordres invalides ignorés)
      let enCours = false;
      const resoudreAuto = () => setTimeout(() => {
        const A = AR.A(); if (enCours || !A || A.S0.fin || !A.brouillons.bleu || !A.brouillons.rouge) return;
        enCours = true;
        try { A.okTour = { bleu: true, rouge: true }; A.gel = true; AR.maj(); window.confirmerTour(); } catch (e) { console.warn(e); message('Résolution automatique impossible : ' + e.message); }
        enCours = false;
      }, 300);
      // solo : le général virtuel (bot.js) se déploie, puis donne ses ordres à chaque tour, dans la boîte de son camp
      if (SOLO && window.BOT) {
        const rb = (RN.meta.hote || 'B') === 'B' ? 'R' : 'B', cb = CAMP[rb], cleMemo = 'div-bot-' + DUEL;
        let botOcc = false;
        const botJoue = async () => {
          if (botOcc) return; botOcc = true;
          try {
            const memo = JSON.parse(localStorage.getItem(cleMemo) || '{}'), A = AR.A(), boite = (await B.get(sess() + 'boite/' + rb)) || {};
            if (!A && !boite.T00) {
              const dep = window.BOT(PLATEAU, memo).deploiement(cb, {});
              await B.set(sess() + 'boite/' + rb + '/T00', { texte: JSON.stringify({ [cb]: JSON.parse(JSON.stringify(dep)) }), quand: Date.now() });
            } else if (A && !A.S0.fin && !boite[tid(A.S0.tour)]) {
              const texte = window.BOT(PLATEAU, memo).ordres(JSON.parse(JSON.stringify(A.S0)), cb);
              await B.set(sess() + 'boite/' + rb + '/' + tid(A.S0.tour), { texte, quand: Date.now() });
            }
            localStorage.setItem(cleMemo, JSON.stringify(memo));
          } catch (e) { console.warn('bot', e); message('Général virtuel : ' + e.message); }
          botOcc = false;
        };
        setInterval(botJoue, 1500); botJoue();
      }
      // nouveau tour ouvert : on reprend les ordres déjà arrivés
      let tourVu = AR.A() ? AR.A().S0.tour : null;
      setInterval(() => { const A = AR.A(); const t = A ? A.S0.tour : null; if (t !== tourVu) { tourVu = t; prendreOrdres('B'); prendreOrdres('R'); peindre(); } }, 1000);
      peindre();
    }
  }

  /* ---------------- Accueil : connexion au wargame ---------------- */
  RN.connexionAccueil = async (id, pwd) => {
    const r = await RN.login(id, pwd);
    const s = await timeout(B.get(racine() + 'session'), 15000).catch(() => null);
    return { role: r, partie: RN.partie, plateau: s ? plateauDe(s) : null };
  };

  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  RN.duelCreer = async ({ camp, plateau, division }) => {
    const uid = await timeout(B.anon(), 15000), r = camp === 'rouge' ? 'R' : 'B';
    for (let essai = 0; essai < 6; essai++) {
      const code = Array.from({ length: 6 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
      try { await B.set('duel/' + code + '/cree', uid); } catch (e) { continue; }   // code déjà pris
      await B.set('duel/' + code + '/meta', { plateau: plateau || 'azov', hote: r, division: division || null, quand: Date.now() });
      await B.set('duel/' + code + '/membres/' + r, uid);
      sessionStorage.setItem('div-duel', code); RN.role = r;
      return code;
    }
    throw Object.assign(new Error('pas de code libre'), { code: 'CODE' });
  };
  RN.duelRejoindre = async code => {
    code = String(code || '').trim().toUpperCase();
    if (!CODE_OK(code)) throw Object.assign(new Error('code'), { code: 'CODE' });
    const uid = await timeout(B.anon(), 15000);
    if (!(await B.get('duel/' + code + '/cree'))) throw Object.assign(new Error('inconnu'), { code: 'INCONNU' });
    const m = (await B.get('duel/' + code + '/membres')) || {};
    let r = m.B === uid ? 'B' : m.R === uid ? 'R' : !m.B ? 'B' : !m.R ? 'R' : null;
    if (!r) throw Object.assign(new Error('complet'), { code: 'COMPLET' });
    if (m[r] !== uid) await B.set('duel/' + code + '/membres/' + r, uid);
    const meta = (await B.get('duel/' + code + '/meta')) || {};
    sessionStorage.setItem('div-duel', code); RN.role = r;
    return { role: r, plateau: meta.plateau || 'azov' };
  };
  if (PAGE === 'accueil') { RN.init().catch(() => null); return; }
  const lancer = () => DUEL ? RN.init().then(demarrerDuel, () => corps('Connexion impossible.')) : RN.init().then(r => {
    const attendu = PAGE === 'arbitre' ? ['A'] : ['B', 'R'];
    if (r && attendu.includes(r)) demarrer(); else formulaireConnexion(attendu);
  }).catch(() => formulaireConnexion());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', lancer); else lancer();
})();
