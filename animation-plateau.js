/* DIV.version : animation du plateau quand le joueur ferme le compte rendu (9 déc. ; 10 déc. : une action à la fois, caméra sur chacune).
   Le tour est rejoué par phases, avec un bandeau et un bouton « Passer » ; la caméra se porte sur ce qui se passe :
   1. Renseignement : reconnaissances (drone qui tourne, avion, zone fouillée), ennemis nouvellement repérés
   2. Frappes : LRU (trait qui fuse droit), drone (chevron qui louvoie et s'écrase), hélicoptères (vol, stationnaire, roquettes), avions
   3. Mouvements : les pions glissent de leur ancienne place à la nouvelle
   4. Appuis et combats : éclairs au contact, pertes de CAPOPS (barre qui descend, petits symboles des sections, compagnies, bataillons détruits), pions détruits qui clignotent puis s'effacent
   Les événements viennent du moteur (synchro.anim) ; mouvements, pertes et repérages se lisent en comparant le plateau avant et après.
   Utilise les globales de la page joueur : appliquerSynchro, camp, pions, unites, P_, ctr, R, VUE, vueW, appliquerVue, CADRE. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = `
  #anim-bandeau { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); z-index: 30; display: none; align-items: center; gap: 12px;
    background: rgba(29,34,22,.92); color: #fff; padding: 8px 10px 8px 16px; border-radius: 999px; box-shadow: 0 6px 22px rgba(0,0,0,.35); font-size: 14px; white-space: nowrap; }
  #anim-bandeau.ouvert { display: flex; animation: animBand .3s ease-out; }
  #anim-bandeau .ph { font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
  #anim-bandeau .n { opacity: .7; font-size: 12px; }
  #anim-bandeau button { font: inherit; font-size: 12.5px; padding: 3px 12px; border-radius: 999px; border: 1px solid #c9d6b0; background: transparent; color: #fff; cursor: pointer; }
  #anim-bandeau button:hover { background: #4b5a32; }
  @keyframes animBand { from { opacity: 0; transform: translateX(-50%) translateY(-8px); } }
  #jeu.anim-avant > g > polygon, #jeu.anim-avant > g > path, #jeu.anim-avant > g > line, #jeu.anim-avant > g > circle, #jeu.anim-avant > g > text { opacity: 0; }
  #jeu.anim-fondu > g > polygon, #jeu.anim-fondu > g > path, #jeu.anim-fondu > g > line, #jeu.anim-fondu > g > circle, #jeu.anim-fondu > g > text { transition: opacity .9s ease-in; }
  .anim-lbl { font: 700 15px 'Roboto Condensed', Arial Narrow, sans-serif; paint-order: stroke; stroke: #fff; stroke-width: 4px; text-anchor: middle; }`;
  let st = null, bandeau = null, couche = null, jeton = 0, enCours = null;

  // ---------- outils ----------
  const el = (n, a = {}, parent) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (parent) parent.appendChild(e); return e; };
  const pt = h => ctr(h);
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const doux = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const attendre = ms => new Promise(ok => { const j = jeton; setTimeout(() => ok(j === jeton), reduit() ? Math.min(ms, 60) : ms); });
  // tween : f(t) appelée de 0 à 1 ; s'arrête si l'animation est passée
  const tween = (ms, f) => new Promise(ok => {
    const j = jeton, t0 = performance.now(), d = reduit() ? 1 : ms;
    const pas = now => { if (j !== jeton) return ok(false); const t = Math.min(1, (now - t0) / d); f(t); if (t < 1) requestAnimationFrame(pas); else ok(true); };
    requestAnimationFrame(pas);
  });
  const couleur = c => c === 'bleu' ? '#1565c0' : '#c62828';
  const enn = c => c === 'bleu' ? 'rouge' : 'bleu';
  const transf = e => { const m = (e.getAttribute('transform') || '').match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)(.*)$/); return m ? { x: +m[1], y: +m[2], reste: m[3] } : null; };

  // ---------- bandeau et caméra ----------
  function monter() {
    if (st) return;
    st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    bandeau = document.createElement('div'); bandeau.id = 'anim-bandeau';
    bandeau.innerHTML = '<span class="ph"></span><span class="n"></span><button type="button">Passer</button>';
    bandeau.querySelector('button').onclick = () => finir();
    (window.CADRE || document.getElementById('cartecadre')).appendChild(bandeau);
  }
  const annoncer = (txt, n, N) => { bandeau.querySelector('.ph').textContent = txt; bandeau.querySelector('.n').textContent = `${n}/${N}`; bandeau.classList.add('ouvert'); };
  let vueJoueur = null;
  function camera(points) {
    if (!points.length || typeof VUE === 'undefined') return Promise.resolve(true);
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    // assez près pour voir les armes, assez loin pour garder tous les points de la phase dans le champ
    const r = ratio(), h1 = Math.min(vueJoueur ? vueJoueur.h : VUE.h, Math.max(R * 20, (Math.max(...ys) - Math.min(...ys)) + R * 8, ((Math.max(...xs) - Math.min(...xs)) + R * 8) / r));
    const h0 = VUE.h, cx0 = VUE.x + vueW() / 2, cy0 = VUE.y + VUE.h / 2;
    // la vue reste sur le plateau (pas de bande vide au bord)
    const w1 = h1 * r, cl = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi);
    const cxT = cl(cx, w1 / 2, W - w1 / 2), cyT = cl(cy, h1 / 2, H - h1 / 2);
    if (Math.abs(h1 - h0) < h0 * .05 && Math.abs(cxT - cx0) < h0 * r * .2 && Math.abs(cyT - cy0) < h0 * .2) return Promise.resolve(true);
    return tween(700, t => { const k = doux(t); VUE.h = h0 + (h1 - h0) * k; const X = cx0 + (cxT - cx0) * k, Y = cy0 + (cyT - cy0) * k; VUE.x = X - vueW() / 2; VUE.y = Y - VUE.h / 2; appliquerVue(); });
  }
  function rendreVue() {
    if (!vueJoueur || typeof VUE === 'undefined') return; const v = vueJoueur; vueJoueur = null;
    const a = { x: VUE.x, y: VUE.y, h: VUE.h }, t0 = performance.now();
    const pas = now => { const t = Math.min(1, (now - t0) / 600), k = doux(t); VUE.x = a.x + (v.x - a.x) * k; VUE.y = a.y + (v.y - a.y) * k; VUE.h = a.h + (v.h - a.h) * k; appliquerVue(); if (t < 1) requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  }

  // ---------- état du plateau avant / après ----------
  function capturer() {
    const pos = new Map();
    document.querySelectorAll('#jeu [data-u]').forEach(e => { const t = transf(e); if (!t) return; const cf = e.querySelector('.capf'); pos.set(e.dataset.u, { ...t, html: e.outerHTML, cap: cf ? +cf.dataset.cap : NaN }); });
    const connus = new Map(((P_() || {}).connus || []).map(k => [k.hex, k.nom || '']));
    return { pos, connus, c: camp() };
  }

  // ---------- armes ----------
  const etages = new Map();
  function etiquette(p, txt, coul, ms = 1600) {
    const cle = Math.round(p[0] / R) + ',' + Math.round(p[1] / R), n = etages.get(cle) || 0; etages.set(cle, n + 1);
    const y0 = p[1] - R * .9 - n * 19, t = el('text', { class: 'anim-lbl', x: p[0], y: y0, fill: coul }, couche); t.textContent = txt;
    tween(ms, k => { t.setAttribute('opacity', k < .8 ? 1 : 1 - (k - .8) / .2); t.setAttribute('y', y0 - 10 * k); }).then(() => { t.remove(); etages.set(cle, Math.max(0, (etages.get(cle) || 1) - 1)); });
  }
  async function boum(p, coul = '#ff7a00', taille = 1, rate = false) {
    const g = el('g', {}, couche);
    const flash = el('circle', { cx: p[0], cy: p[1], r: 4, fill: rate ? '#9e9e9e' : '#fff3c4' }, g);
    const anneau = el('circle', { cx: p[0], cy: p[1], r: 4, fill: 'none', stroke: rate ? '#757575' : coul, 'stroke-width': 5 }, g);
    const rayons = rate ? null : el('path', { d: Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `M${p[0] + Math.cos(a) * 6} ${p[1] + Math.sin(a) * 6}L${p[0] + Math.cos(a) * 22 * taille} ${p[1] + Math.sin(a) * 22 * taille}`; }).join(''), stroke: '#ffd54f', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    await tween(650, t => {
      flash.setAttribute('r', (6 + 26 * taille * t).toFixed(1)); flash.setAttribute('opacity', (1 - t).toFixed(2));
      anneau.setAttribute('r', (6 + 44 * taille * t).toFixed(1)); anneau.setAttribute('opacity', (1 - t).toFixed(2));
      if (rayons) { rayons.setAttribute('opacity', (1 - t).toFixed(2)); rayons.setAttribute('transform', `translate(${p[0] * (1 - (1 + t * .6))} ${p[1] * (1 - (1 + t * .6))}) scale(${1 + t * .6})`); }
    });
    g.remove();
  }
  // origine d'une action ennemie dont on ne connaît pas le tireur : loin, du côté de l'ennemi
  function origineEnnemie(vers) {
    // vers les ennemis repérés ; à défaut, dans le prolongement de notre PC vers l'objectif
    const c = camp(), eni = ((P_() || {}).connus || []).map(k => pt(k.hex)), pc = unites(c).find(u => u.type === 'pc'), ppc = pc && pions(c)[pc.id] && pions(c)[pc.id].hex;
    let dx, dy;
    if (eni.length) { const m = [eni.reduce((s, p) => s + p[0], 0) / eni.length, eni.reduce((s, p) => s + p[1], 0) / eni.length]; dx = m[0] - vers[0]; dy = m[1] - vers[1]; }
    else if (ppc) { const m = pt(ppc); dx = vers[0] - m[0]; dy = vers[1] - m[1]; } else { dx = 1; dy = 0; }
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    return [vers[0] + dx * R * 9 + dy * R * 2, vers[1] + dy * R * 9 - dx * R * 2];
  }
  // LRU : un trait qui fuse droit vers l'objectif (trois roquettes)
  async function lru(a, b, ok, coul) {
    const vol = Math.max(450, dist(a, b) * .9);
    const tirs = [0, 1, 2].map(i => {
      const off = [(i - 1) * 5, (i - 1) * -4], A = [a[0] + off[0], a[1] + off[1]], B = [b[0] + off[0] * 2, b[1] + off[1] * 2];
      const trace = el('line', { x1: A[0], y1: A[1], x2: A[0], y2: A[1], stroke: coul, 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .85 }, couche);
      const tete = el('circle', { cx: A[0], cy: A[1], r: 4.5, fill: '#fff8e1', stroke: '#ff9800', 'stroke-width': 2 }, couche);
      return attendre(i * 140).then(() => tween(vol, t => {
        const q = lerp(A, B, t * t), q0 = lerp(A, B, Math.max(0, t * t - .25));
        trace.setAttribute('x1', q0[0]); trace.setAttribute('y1', q0[1]); trace.setAttribute('x2', q[0]); trace.setAttribute('y2', q[1]);
        tete.setAttribute('cx', q[0]); tete.setAttribute('cy', q[1]);
      })).then(() => { trace.remove(); tete.remove(); return boum(B, '#ff6d00', .7, !ok); });
    });
    await Promise.all(tirs);
  }
  // drone : un chevron qui louvoie jusqu'à l'objectif et s'y écrase (reconnaissance : il tourne au-dessus puis repart)
  async function drone(a, b, ok, coul, reco) {
    const g = el('g', {}, couche), chev = el('path', { d: 'M9 0 L-7 -8 L-3 0 L-7 8 Z', fill: coul, stroke: '#fff', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }, g);
    const L = dist(a, b), ux = (b[0] - a[0]) / (L || 1), uy = (b[1] - a[1]) / (L || 1), amp = Math.min(R * .7, L * .12), ondes = Math.max(2, Math.round(L / (R * 2.2)));
    const fin = reco ? .82 : (ok ? 1 : .6);
    const pos = t => { const s = Math.sin(t * Math.PI * ondes) * amp * (1 - t * .7); return [a[0] + ux * L * t - uy * s, a[1] + uy * L * t + ux * s]; };
    let prev = a;
    await tween(Math.max(1100, L * 2.2) * fin, t => { const q = pos(t * fin), ang = Math.atan2(q[1] - prev[1], q[0] - prev[0]) * 180 / Math.PI; prev = q; g.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)}) rotate(${ang.toFixed(1)})`); });
    if (reco) {   // orbite au-dessus de la zone
      const c0 = b, r0 = R * 1.3; let a0 = Math.atan2(prev[1] - c0[1], prev[0] - c0[0]);
      const zone = el('circle', { cx: b[0], cy: b[1], r: R * 1.7, fill: coul, 'fill-opacity': .1, stroke: coul, 'stroke-dasharray': '6 6', 'stroke-width': 2 }, couche);
      await tween(1300, t => { const ang = a0 + t * Math.PI * 2, q = [c0[0] + Math.cos(ang) * r0, c0[1] + Math.sin(ang) * r0]; g.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)}) rotate(${(ang * 180 / Math.PI + 90).toFixed(1)})`); g.setAttribute('opacity', t > .8 ? (1 - t) / .2 : 1); zone.setAttribute('opacity', 1 - t * .6); });
      zone.remove(); g.remove(); return;
    }
    if (!ok) {   // abattu en route : il tombe en vrille
      const q = prev; await tween(450, t => { g.setAttribute('transform', `translate(${q[0]} ${q[1] + t * 18}) rotate(${t * 540}) scale(${1 - t * .6})`); g.setAttribute('opacity', 1 - t); });
      g.remove(); await boum([q[0], q[1] + 18], '#9e9e9e', .4, true); return;
    }
    g.remove(); await boum(b, '#ff6d00', .8);
  }
  // hélicoptère vu de dessus : fuselage, poutre de queue, rotor qui tourne
  function helico(coul) {
    const g = el('g', {}, couche);
    el('path', { d: 'M-26 0 L-10 0', stroke: coul, 'stroke-width': 3.5, 'stroke-linecap': 'round' }, g);
    el('path', { d: 'M-28 -5 L-24 5', stroke: coul, 'stroke-width': 2.5, 'stroke-linecap': 'round' }, g);
    el('ellipse', { cx: 0, cy: 0, rx: 13, ry: 6.5, fill: coul, stroke: '#fff', 'stroke-width': 1.6 }, g);
    el('ellipse', { cx: 7, cy: 0, rx: 4, ry: 3.4, fill: '#cfe8ff', opacity: .9 }, g);
    el('circle', { cx: 0, cy: 0, r: 21, fill: '#fff', opacity: .12 }, g);
    const rotor = el('path', { d: 'M-21 0 L21 0 M0 -21 L0 21', stroke: '#263238', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: .8 }, g);
    let ang = 0; const j = jeton; const tourne = () => { if (j !== jeton || !g.isConnected) return; ang = (ang + 38) % 360; rotor.setAttribute('transform', `rotate(${ang})`); requestAnimationFrame(tourne); }; tourne();
    return g;
  }
  async function heli(a, b, ok, coul, carte) {
    const g = helico(coul), L = dist(a, b), ux = (b[0] - a[0]) / (L || 1), uy = (b[1] - a[1]) / (L || 1);
    const porte = /h[ée]liport/i.test(carte), appui = /engagement/i.test(carte);
    const arret = porte ? b : [b[0] - ux * R * 1.6, b[1] - uy * R * 1.6], ang = Math.atan2(uy, ux) * 180 / Math.PI;
    const place = (q, s = 1, o = 1) => { g.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)}) rotate(${ang.toFixed(1)}) scale(${s})`); g.setAttribute('opacity', o); };
    const vol = Math.max(1100, dist(a, arret) * 1.6);
    if (!ok) {   // repoussé : il fait demi-tour à mi-chemin
      const mi = lerp(a, arret, .55);
      await tween(vol * .55, t => place(lerp(a, mi, doux(t)), 1.2));
      await tween(700, t => { g.setAttribute('transform', `translate(${mi[0]} ${mi[1]}) rotate(${ang + 180 * t}) scale(1.2)`); g.setAttribute('opacity', 1 - t * .9); });
      g.remove(); etiquette(mi, 'échec', '#616161'); return;
    }
    await tween(vol, t => place(lerp(a, arret, doux(t)), 1.2));
    if (porte) {   // posé : il dépose le SGRM et repart
      await tween(500, t => place(arret, 1.2 - t * .3)); const m = el('circle', { cx: b[0], cy: b[1], r: 7, fill: coul, stroke: '#fff', 'stroke-width': 2 }, couche);
      await tween(700, t => place(lerp(arret, a, t * .4), .9 + t * .3, 1 - t)); g.remove(); await tween(500, t => m.setAttribute('opacity', 1 - t)); m.remove(); return;
    }
    // stationnaire, puis salve de roquettes (appui : passage au-dessus de la brigade amie)
    await tween(450, t => place([arret[0], arret[1] + Math.sin(t * Math.PI * 2) * 2], 1.2));
    if (!appui) {
      const salve = [0, 1].map(i => attendre(i * 180).then(() => {
        const A = [arret[0] - uy * (i ? 8 : -8), arret[1] + ux * (i ? 8 : -8)], tr = el('line', { x1: A[0], y1: A[1], x2: A[0], y2: A[1], stroke: '#ff9800', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, couche);
        return tween(320, t => { const q = lerp(A, b, t), q0 = lerp(A, b, Math.max(0, t - .35)); tr.setAttribute('x1', q0[0]); tr.setAttribute('y1', q0[1]); tr.setAttribute('x2', q[0]); tr.setAttribute('y2', q[1]); }).then(() => { tr.remove(); return boum(b, '#ff6d00', .6); });
      }));
      await Promise.all(salve);
    } else await tween(500, t => place(lerp(arret, b, t), 1.2));
    await tween(800, t => place(lerp(appui ? b : arret, a, doux(t) * .45), 1.2, 1 - t));
    g.remove();
  }
  // avion : passe au-dessus de l'objectif (bombardement, frappe, appui aérien, reconnaissance)
  async function avion(a, b, ok, coul, reco) {
    const g = el('g', {}, couche); el('path', { d: 'M22 0 L8 -3 L-2 -20 L-8 -20 L-4 -3 L-16 -3 L-21 -10 L-25 -10 L-22 0 L-25 10 L-21 10 L-16 3 L-4 3 L-8 20 L-2 20 L8 3 Z', fill: coul, stroke: '#fff', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }, g);
    const L = dist(a, b), ux = (b[0] - a[0]) / (L || 1), uy = (b[1] - a[1]) / (L || 1), fin = [b[0] + ux * R * 6, b[1] + uy * R * 6], ang = Math.atan2(uy, ux) * 180 / Math.PI;
    let largue = false; const zone = reco ? el('circle', { cx: b[0], cy: b[1], r: R * 2.6, fill: coul, 'fill-opacity': .08, stroke: coul, 'stroke-width': 2, 'stroke-dasharray': '8 6', opacity: 0 }, couche) : null;
    await tween(Math.max(1300, (L + R * 6) * 1.1), t => {
      const tt = L / (L + R * 6), q = t < tt ? lerp(a, b, t / tt) : lerp(b, fin, (t - tt) / (1 - tt));
      g.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)}) rotate(${ang.toFixed(1)}) scale(1.1)`); g.setAttribute('opacity', t > .85 ? (1 - t) / .15 : 1);
      if (zone) zone.setAttribute('opacity', Math.max(0, 1 - Math.abs(t - tt) * 3));
      if (!largue && t >= tt) { largue = true; if (!reco) boum(b, '#ff6d00', 1.1, !ok); }
    });
    g.remove(); if (zone) zone.remove();
  }
  async function zone(b, coul) {
    const cs = [0, 1, 2].map(i => el('circle', { cx: b[0], cy: b[1], r: 4, fill: 'none', stroke: coul, 'stroke-width': 3 }, couche));
    await tween(1300, t => cs.forEach((c, i) => { const k = Math.max(0, Math.min(1, t * 1.5 - i * .25)); c.setAttribute('r', 4 + k * R * 2.2); c.setAttribute('opacity', (1 - k).toFixed(2)); }));
    cs.forEach(c => c.remove());
  }
  async function jouerAction(x) {
    const c = camp(), acteur = x.eni ? enn(c) : c, coul = couleur(acteur), b = pt(x.vers), a = x.de ? pt(x.de) : origineEnnemie(b);
    etiquette(b, (x.eni ? 'ENI : ' : '') + x.carte + (x.ok ? '' : ' (échec)'), x.ok ? coul : '#616161', 2200);
    if (x.arme === 'lru') return lru(a, b, x.ok, coul);
    if (x.arme === 'drone' || x.arme === 'drone-reco') return drone(a, b, x.ok, coul, x.arme === 'drone-reco');
    if (x.arme === 'heli') return heli(a, b, x.ok, coul, x.carte);
    if (x.arme === 'avion' || x.arme === 'avion-reco') return avion(x.de ? a : origineEnnemie(b), b, x.ok, coul, x.arme === 'avion-reco');
    return zone(b, coul);
  }

  // ---------- combats, pertes, repérages ----------
  async function combat(x) {
    const b = pt(x.hex), c = camp();
    if (x.de) { const a = pt(x.de), fl = el('line', { x1: a[0], y1: a[1], x2: a[0], y2: a[1], stroke: couleur(x.att ? c : enn(c)), 'stroke-width': 7, 'stroke-linecap': 'round', opacity: .75 }, couche);
      await tween(450, t => { const q = lerp(a, b, doux(t)); fl.setAttribute('x2', q[0]); fl.setAttribute('y2', q[1]); }); setTimeout(() => fl.remove(), 900); }
    await Promise.all([0, 1, 2].map(i => attendre(i * 170).then(() => boum([b[0] + (i - 1) * R * .35, b[1] + (i % 2 ? -1 : 1) * R * .25], '#ff3d00', .9))));
    etiquette(b, x.res || 'Combat', '#bf360c', 2200);
  }
  function pertes(avant, apres) {
    const L = [];
    for (const [id, a] of avant.pos) {
      const n = apres.pos.get(id); if (!n || isNaN(a.cap) || isNaN(n.cap) || Math.abs(n.cap - a.cap) < .05 || id.includes('/')) continue;
      L.push({ id, a: a.cap, n: n.cap, p: [n.x, n.y] });
    }
    return L;
  }
  /* Ben, 11 déc. : plus de pourcentage de CAPOPS sur le plateau ; à la place, les petits symboles des unités perdues
     (ou reconstituées) : 1 % = une section (•••), 5 % = une compagnie (I), 20 % = un bataillon (II) */
  function volumes(x) {
    const n = Math.round(Math.abs(x)); return { bn: Math.floor(n / 20), cie: Math.floor((n % 20) / 5), sec: n % 5 };
  }
  function symbolesPertes(p, d, ms = 2200) {
    const v = volumes(d); if (!v.bn && !v.cie && !v.sec) return;
    const L = [].concat(Array(v.bn).fill('bn'), Array(v.cie).fill('cie'), Array(v.sec).fill('sec')), bas = d < 0;
    const coul = bas ? '#c62828' : '#2e7d32', w = 15, h = 10, gap = 4, n = L.length, parLigne = Math.min(n, 5);
    const cle = Math.round(p[0] / R) + ',' + Math.round(p[1] / R), et = etages.get(cle) || 0; etages.set(cle, et + 1);
    const lignes = Math.ceil(n / parLigne), y0 = p[1] - R * .95 - et * 22 - (lignes - 1) * (h + 9);
    const g = el('g', { class: 'anim-pertes' }, couche);
    L.forEach((t, i) => {
      const col = i % parLigne, lig = Math.floor(i / parLigne), nl = Math.min(parLigne, n - lig * parLigne);
      const x = p[0] - (nl * w + (nl - 1) * gap) / 2 + col * (w + gap), y = y0 + lig * (h + 9);
      const s = el('g', { transform: `translate(${x} ${y})` }, g);
      el('rect', { x: 0, y: 0, width: w, height: h, rx: 1, fill: '#fff', stroke: coul, 'stroke-width': 1.6 }, s);
      if (t === 'sec') for (const cx of [w / 2 - 3.5, w / 2, w / 2 + 3.5]) el('circle', { cx, cy: -3, r: 1.3, fill: coul }, s);
      else for (const cx of t === 'cie' ? [w / 2] : [w / 2 - 2, w / 2 + 2]) el('path', { d: `M${cx} -6V-1`, stroke: coul, 'stroke-width': 1.6 }, s);
      if (bas) el('path', { d: `M1 1L${w - 1} ${h - 1}M${w - 1} 1L1 ${h - 1}`, stroke: coul, 'stroke-width': 1.6 }, s);
      else el('path', { d: `M${w / 2} 2V${h - 2}M${w / 2 - 3.5} ${h / 2}H${w / 2 + 3.5}`, stroke: coul, 'stroke-width': 1.6 }, s);
    });
    tween(ms, k => { g.setAttribute('opacity', k < .8 ? 1 : 1 - (k - .8) / .2); g.setAttribute('transform', `translate(0 ${(-8 * k).toFixed(1)})`); }).then(() => { g.remove(); etages.set(cle, Math.max(0, (etages.get(cle) || 1) - 1)); });
  }
  async function animerCap(x) {
    const e = document.querySelector(`#jeu [data-u="${CSS.escape(x.id)}"] .capf`);
    symbolesPertes([x.p[0], x.p[1] - R * .1], x.n - x.a);
    if (e) await tween(900, t => { const v = x.a + (x.n - x.a) * doux(t); e.setAttribute('width', (34 * v / 100).toFixed(1)); });
  }
  async function detruit(html) {
    const g = el('g', {}, couche); g.innerHTML = html; const k = g.firstElementChild; if (!k) return g.remove();
    await tween(1200, t => { k.setAttribute('opacity', t < .6 ? (Math.floor(t * 10) % 2 ? .25 : 1) : (1 - t) / .4); });
    g.remove();
  }
  async function repere(h) {
    const b = pt(h), c = couleur(enn(camp()));
    const r1 = el('circle', { cx: b[0], cy: b[1], r: 6, fill: 'none', stroke: c, 'stroke-width': 4 }, couche);
    etiquette(b, 'repéré', c, 1700);
    await tween(1100, t => { r1.setAttribute('r', 6 + R * 1.1 * (t * 2 % 1)); r1.setAttribute('opacity', 1 - (t * 2 % 1)); });
    r1.remove();
  }

  // ---------- la séquence ----------
  function finir() {
    jeton++; if (!enCours) return;
    const { jeu } = enCours; enCours = null;
    document.querySelectorAll('#jeu [data-u]').forEach(e => { if (e.dataset.fin) { e.setAttribute('transform', e.dataset.fin); delete e.dataset.fin; } });
    document.querySelectorAll('#jeu .capf').forEach(e => e.setAttribute('width', (34 * (+e.dataset.cap) / 100).toFixed(1)));
    if (jeu) jeu.classList.remove('anim-avant', 'anim-fondu');
    if (couche) couche.innerHTML = '';
    if (bandeau) bandeau.classList.remove('ouvert');
    rendreVue();
  }
  async function jouer(avant, d) {
    monter(); finir();
    const c = avant.c, A = (d.camps && d.camps[c]) || {}, ev = A.anim || [];
    const svg = document.getElementById('carte'), jeu = document.getElementById('jeu');
    couche = document.getElementById('anim-couche') || el('g', { id: 'anim-couche', style: 'pointer-events:none' }, svg); svg.appendChild(couche);
    const apres = capturer();
    // le plateau redessiné repart de l'état d'avant : pions à leur ancienne place, barres de CAPOPS d'avant, détruits encore là
    const bouges = [];
    for (const [id, n] of apres.pos) { const a = avant.pos.get(id); if (a && dist([a.x, a.y], [n.x, n.y]) > 1.5) bouges.push({ id, a, n }); }
    const pl = pertes(avant, apres), disparus = [...avant.pos.keys()].filter(id => !apres.pos.has(id) && (A.retirer || []).some(r => id === c + ':' + r || id.startsWith(c + ':' + r + '/')));
    // 9 déc. : pas d'animation « repéré » pour une unité déjà repérée au tour d'avant, dans le même hexagone ou à côté
    // (une brigade qui glisse d'un hexagone reste la même unité : on compare le type, sans la mission entre parenthèses)
    const typeVu = n => String(n || '').replace(/\s*\(.*\)\s*$/, '').replace(/\s*\?$/, '');
    const dejaVu = (h, n) => [...avant.connus].some(([h0, n0]) => typeVu(n0) === typeVu(n) && HEX.distance(h0, h) <= 1);
    const neufs = [...apres.connus].filter(([h, n]) => !avant.connus.has(h) && !dejaVu(h, n)).map(([h]) => h);
    const actions = ev.filter(x => !x.combat), combats = ev.filter(x => x.combat);
    const P = [
      { nom: 'Renseignement', L: actions.filter(x => x.ph === 1), plus: neufs },
      { nom: 'Frappes', L: actions.filter(x => x.ph === 2 || x.ph === 3) },
      { nom: 'Mouvements', L: actions.filter(x => x.ph === 4), bouge: bouges.length > 0 },
      { nom: 'Appuis et combats', L: actions.filter(x => x.ph === 6 || x.ph === 5 || x.ph === 9), combats, pertes: pl, disparus },
    ].filter(p => p.L.length || (p.plus || []).length || p.bouge || (p.combats || []).length || (p.pertes || []).length || (p.disparus || []).length);
    if (!P.length || reduit()) return;
    const j = ++jeton; enCours = { jeu }; vueJoueur = typeof VUE !== 'undefined' ? { x: VUE.x, y: VUE.y, h: VUE.h } : null; etages.clear();
    for (const b of bouges) { const e = document.querySelector(`#jeu [data-u="${CSS.escape(b.id)}"]`); if (e) { e.dataset.fin = e.getAttribute('transform'); e.setAttribute('transform', `translate(${b.a.x} ${b.a.y})${b.n.reste}`); } }
    for (const x of pl) { const e = document.querySelector(`#jeu [data-u="${CSS.escape(x.id)}"] .capf`); if (e) e.setAttribute('width', (34 * x.a / 100).toFixed(1)); }
    const fantomes = el('g', {}, couche); for (const id of disparus) { const g = el('g', {}, fantomes); g.innerHTML = avant.pos.get(id).html; }
    if (bouges.length) jeu.classList.add('anim-avant');
    // 10 déc. (Ben) : les actions passent une à une, dans l'ordre du tour, la caméra centrée sur chacune
    const reste = new Set(pl);
    const pertesPres = async (p0, rayon) => {   // pertes de CAPOPS des unités proches de l'action qui vient d'être montrée
      const L = [...reste].filter(x => dist(x.p, p0) <= rayon); L.forEach(x => reste.delete(x));
      if (L.length) await Promise.all(L.map((x, k) => attendre(k * 120).then(ok => ok && animerCap(x))));
    };
    for (let i = 0; i < P.length; i++) {
      if (j !== jeton) return;
      const p = P[i], items = [...p.L.map(x => ({ t: 'a', x })), ...(p.plus || []).map(h => ({ t: 'r', h })), ...(p.bouge ? bouges.filter(b => !b.id.includes('/') || !bouges.some(m => b.id.startsWith(m.id + '/'))).map(b => ({ t: 'm', b, suite: bouges.filter(m => m.id.startsWith(b.id + '/')) })) : []), ...(p.combats || []).map(x => ({ t: 'c', x }))];
      for (let k = 0; k < items.length; k++) {
        if (j !== jeton) return;
        const it = items[k];
        if (it.t === 'a') {
          const x = it.x, b = pt(x.vers);
          annoncer(`${p.nom} · ${x.eni ? 'ENI : ' : ''}${x.carte || 'action'}`, k + 1, items.length);
          if (!(await camera(x.de ? [b, pt(x.de)] : [b]))) return;
          await jouerAction(x); await pertesPres(b, R * 1.6);
        } else if (it.t === 'r') {
          annoncer(`${p.nom} · ennemi repéré`, k + 1, items.length);
          if (!(await camera([pt(it.h)]))) return;
          await repere(it.h);
        } else if (it.t === 'm') {
          const G = [it.b, ...it.suite];   // la brigade et ses régiments bougent ensemble
          annoncer(`${p.nom}`, k + 1, items.length);
          if (!(await camera(G.flatMap(b => [[b.a.x, b.a.y], [b.n.x, b.n.y]])))) return;
          await tween(900, t => { const q = doux(t); for (const b of G) { const e = document.querySelector(`#jeu [data-u="${CSS.escape(b.id)}"]`); if (e) e.setAttribute('transform', `translate(${(b.a.x + (b.n.x - b.a.x) * q).toFixed(1)} ${(b.a.y + (b.n.y - b.a.y) * q).toFixed(1)})${b.n.reste}`); } });
          if (k === items.length - 1 || items[k + 1].t !== 'm') { jeu.classList.add('anim-fondu'); jeu.classList.remove('anim-avant'); }
        } else {
          const x = it.x, b = pt(x.hex);
          annoncer(`${p.nom} · combat en ${x.hex}`, k + 1, items.length);
          if (!(await camera(x.de ? [b, pt(x.de)] : [b]))) return;
          await combat(x); await pertesPres(b, R * 3.2);
        }
        if (!(await attendre(350))) return;
      }
      if (p.nom === 'Appuis et combats' || i === P.length - 1) {
        const L = [...reste]; reste.clear();
        if (L.length) { annoncer('Pertes', 1, 1); if (!(await camera(L.map(x => x.p)))) return; await Promise.all(L.map((x, k) => attendre(k * 120).then(ok => ok && animerCap(x)))); }
        if (disparus.length) { annoncer('Unités détruites', 1, 1); if (!(await camera(disparus.map(id => { const a = avant.pos.get(id); return [a.x, a.y]; })))) return; fantomes.remove(); await Promise.all(disparus.map(id => detruit(avant.pos.get(id).html))); disparus.length = 0; }
      }
      if (!(await attendre(400))) return;
    }
    if (j === jeton) finir();
  }

  // ---------- branchement : la mise à jour du plateau (compte rendu lu) lance l'animation ----------
  function brancher() {
    if (typeof window.appliquerSynchro !== 'function' || window.appliquerSynchro.anime) return;
    const orig = window.appliquerSynchro;
    const f = function (t) {
      let avant = null; try { avant = capturer(); } catch (e) { console.warn('animation', e); }
      const r = orig.apply(this, arguments);
      try {
        const s = String(t), i = s.indexOf('{'), d = JSON.parse(s.slice(i, s.lastIndexOf('}') + 1));
        if (avant && d && !d.renvoi && d.camps) jouer(avant, d);
      } catch (e) { console.warn('animation', e); }
      return r;
    };
    f.anime = true; window.appliquerSynchro = f;
  }
  window.ANIMATION_PLATEAU = { brancher, jouer, capturer, finir };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', brancher); else brancher();
})();
