/* DIV.version : général virtuel du mode solo (bot très simple).
   Repris tel quel des généraux du simulateur (en-ligne/outils/simuler.js, version qui trace les fuseaux et joue Recueil) :
   - Rouge : chaque brigade attaque le but le moins servi (ponts du Siret au Prut, PL2 à Tokmak), réserve engagée au tour 6 (Prut) ou 4 (Tokmak),
     une brigade arrivée tient en Défense ferme, une brigade sous 35 % s'arrête ;
   - Bleu : garde son dispositif, contre-attaque un ennemi repéré à 3 hexagones d'un but, puis se rétablit en Défense ferme ;
   - les deux camps jouent aussi leurs autres cartes (renseignement, frappes, appuis, génie, logistique) selon des règles simples.
   Chargé par les pages arbitre ; la page arbitre cachée du joueur solo l'appelle à chaque tour (div-reseau.js).
   BOT(plateau, memo) : memo est la mémoire du bot entre les tours (objet sérialisable, gardé par la page).
   .deploiement(camp, compo) -> { compo, pions } ; .ordres(S, camp) -> message ORDRES-JSON du tour S.tour. */
(function () {
  'use strict';
  window.BOT = function (plateau, memo) {
    memo = memo || {};
    const CAMPS = ['bleu', 'rouge'];
    const out = { plans: [], cartesJouees: [] };
    let S = null, D = { bleu: { compo: {}, pions: {} }, rouge: { compo: {}, pions: {} } };
    // ---------- déploiement automatique ----------
    function placer(c) {
      const pions = D[c].pions = {}, pris = new Set(), k = c === 'rouge' ? 4 : 1;
      const zone = PL.hexagones.filter(h => zoneDe(h) === c).sort((a, b2) => distPrut(a) - distPrut(b2) || HEX.lire(a).l - HEX.lire(b2).l);
      const libre = L => L.every(h => h && PL.dans(h) && zoneDe(h) === c && !pris.has(h));
      const brig = unites(c).filter(u => u.type === 'brigade'), lignes = [...new Set(zone.map(h => HEX.lire(h).l))].sort((a, b2) => a - b2);
      brig.forEach((u, i) => {
        const lCible = lignes[Math.round((i + 0.5) * lignes.length / brig.length - 0.5)];
        const cand = zone.filter(h => distPrut(h) >= 1).sort((a, b2) => Math.abs(HEX.lire(a).l - lCible) - Math.abs(HEX.lire(b2).l - lCible) || distPrut(a) - distPrut(b2));
        for (const h of cand) { const E = empriseBrigade(h, k, 'Défense ferme', []).cases; if (libre(E)) { E.forEach(x => pris.add(x)); pions[u.id] = { hex: h, k, mission: 'Défense ferme' }; break; } }
      });
      for (const u of unites(c).filter(u => u.type !== 'brigade' && u.type !== 'fort')) {
        const loin = u.type === 'pc' || u.type === 'bsd' ? 5 : 3;
        for (const h of zone.filter(h => distPrut(h) >= loin)) { const E = u.type === 'bsd' ? empriseBSD(h) : [h]; if (libre(E)) { E.forEach(x => pris.add(x)); pions[u.id] = { hex: h }; if (['rid', 'rbd'].includes(u.type)) pions[u.id].mission = 'Défense'; break; } }
      }
    }
    // ---------- fuseaux : chaque brigade engagée reçoit une bande de lignes du plateau, perpendiculaire à l'axe est-ouest ----------
    // les bandes sont découpées entre les brigades selon la ligne moyenne entre leur position et leur objectif (les axes ne se croisent pas), la réserve n'a pas de fuseau
    const ligneDe = h => HEX.lire(h).l, LARGEUR_MIN = 2;
    const jouable = h => h && PL.dans(h) && !horsJeu(h);
    function bandes(c, pions, surcharge) {
      const L = Object.entries(pions).filter(([id, p]) => p && p.hex && unites(c).some(u => u.id === id && u.type === 'brigade') && !S0mort(c, id) && (surcharge[id] !== undefined ? surcharge[id].mission : p.mission) !== 'Réserve' && !(surcharge[id] && surcharge[id].libre))
        .map(([id, p]) => { const o = surcharge[id] !== undefined ? surcharge[id].objectif : p.objectif; return { id, ref: (ligneDe(o || p.hex) + ligneDe(p.hex)) / 2, ici: ligneDe(p.hex) }; })
        .sort((a, b2) => a.ref - b2.ref || a.ici - b2.ici);
      const R = {};
      L.forEach((x, i) => {
        let bas = i ? (L[i - 1].ref + x.ref) / 2 : -99, haut = i < L.length - 1 ? (x.ref + L[i + 1].ref) / 2 : 99;
        if (i && L[i - 1].ref === x.ref) bas = x.ref - 0.5 + 0.01;   // même objectif : la brigade la plus au sud prend la moitié sud
        if (i < L.length - 1 && L[i + 1].ref === x.ref) haut = x.ref - 0.5;
        while (Math.min(haut, 99) - Math.max(bas, -99) < LARGEUR_MIN && (bas > -99 || haut < 99)) { if (bas > -99) bas -= 0.5; if (haut < 99) haut += 0.5; }
        R[x.id] = PL.hexagones.filter(h => jouable(h) && ligneDe(h) > bas && ligneDe(h) <= haut).sort();
      });
      return R;
    }
    // chemin praticable (même règle d'eau que le moteur : on ne traverse un cours d'eau que par un pont), dans F si F est donné
    function cheminLibre(dep, but, F) {
      const Fs = F && F.length ? new Set(F.concat([dep, but])) : null, prec = { [dep]: null }, entree = { [dep]: -1 }, file = [dep];
      while (file.length) { const h = file.shift(); if (h === but) break;
        for (let k = 0; k < 6; k++) { const v = HEX.voisin(h, k); if (!jouable(v) || (Fs && !Fs.has(v)) || v in prec) continue;
          const e = entree[h]; if (e >= 0 && PL.franchit(h, e, k) && !PL.relie(h, e, k)) continue;
          prec[v] = h; entree[v] = (k + 3) % 6; file.push(v); } }
      if (!(but in prec)) return null; const ch = [but]; while (ch[0] !== dep) ch.unshift(prec[ch[0]]); return ch;
    }
    // fuseau praticable : si la bande ne permet pas d'atteindre l'objectif (cours d'eau sans pont), on l'élargit au couloir du chemin
    const avecCouloir = (F, dep, o) => { if (!o || !F.length || cheminLibre(dep, o, F)) return F; const ch = cheminLibre(dep, o, null); if (!ch) return []; const X = new Set(F); for (const h of ch) for (const v of [h, ...HEX.voisins(h)]) if (jouable(v)) X.add(v); return [...X].sort(); };
    const S0mort = (c, id) => typeof S !== 'undefined' && S && S.camps ? S.camps[c].morts.includes(id) : false;
    // objectif ramené dans le fuseau (hexagone du fuseau le plus proche, hors eau)
    const dansFuseau = (F, o) => !o || !F.length || F.includes(o) ? o : F.filter(h => !PL.eau(h)).sort((a, b2) => HEX.distance(a, o) - HEX.distance(b2, o))[0];
    const nomU2 = (c, id) => (unites(c).find(u => u.id === id) || {}).nom || id;
    let BUTS;
    if (plateau === 'prut') {
      const ouest = h => { const g = PL.pont(h)[0], xs = r => g.cotes.filter(k => PL.rive(h, k) === r).map(k => HEX.voisin(h, k)).filter(v => v && PL.dans(v)); const m = L => L.reduce((s, v) => s + HEX.lire(v).c, 0) / (L.length || 1); return (m(xs(0)) <= m(xs(1)) ? xs(0) : xs(1))[0]; };
      BUTS = [['0605', 'pont de Pașcani'], ['0707', 'pont nord de Roman'], ['0710', 'pont de Roman']].map(([h, n]) => ({ hex: ouest(h), pont: h, nom: n }));
    } else {
      // Tokmak : atteindre l'ouest de PL2 ; un but par tiers du fuseau
      const PL2 = P.lignesCoordination.PL2.trim().split(/\s+/).filter(h => PL.dans(h) && !horsJeu(h));
      const ouestDe = h => { for (let k = 0; k < 6; k++) { const v = HEX.voisin(h, k); if (v && PL.dans(v) && !horsJeu(v) && HEX.lire(v).c < HEX.lire(h).c && !PL2.includes(v)) return v; } return h; };
      const tri = PL2.slice().sort((a, b2) => HEX.lire(a).l - HEX.lire(b2).l);
      BUTS = [0.2, 0.5, 0.8].map(f => tri[Math.floor(f * (tri.length - 1))]).map((h, i) => ({ hex: ouestDe(h), pont: h, nom: `PL2 ${['nord', 'centre', 'sud'][i]} (${h})` }));
    }
    out.buts = BUTS;
    const dirVers = (h, but) => { let best = 0, d0 = 1e9; for (let k = 0; k < 6; k++) { const v = HEX.voisin(h, k); if (!v) continue; const d = HEX.distance(v, but); if (d < d0) { d0 = d; best = k; } } return best; };
    const enAttente = (c, id) => S.actions.some(a => a.camp === c && a.pion === id && a.carte === 'frago' && a.statut === 'attente');
    const vivantB = (c, id) => { const p = S.camps[c].pions[id]; return p && p.hex && !S.camps[c].morts.includes(id) && (p.cap ?? 100) > 0; };
    const OFF = new Set(['Attaque', 'Raid', 'Percée', 'Exploitation', 'Conquête de zone', 'Reconnaissance offensive', 'Mouvement']);
    const affecte = Object.fromEntries(Object.entries(memo.affecte || {}).map(([k, h]) => [k, BUTS.find(b2 => b2.hex === h)]).filter(x => x[1]));   // brigade rouge -> but
    // FRAGO : le fuseau est tracé à la fin des ordres du camp (finaliser), avec toutes les nouvelles missions du tour à la fois
    const frago = (c, id, mission, objectif, pourquoi, libre) => {
      const plan = { tour: S.tour, camp: c, brigade: nomU2(c, id), mission, objectif: objectif || '', pourquoi };
      out.plans.push(plan);
      return { carte: 'frago', pion: id, mission, objectif: objectif || null, fuseau: [], ligne: [], _plan: plan, _libre: !!libre };
    };
    function finaliser(c, O) {
      const sur = {}; for (const o of O) sur[o.pion] = { mission: o.mission, objectif: o.objectif, libre: o._libre };
      const B = bandes(c, S.camps[c].pions, sur);
      for (const o of O) {
        const p = S.camps[c].pions[o.pion], F0 = o._libre || o.mission === 'Réserve' ? [] : (B[o.pion] || []);
        const ob = dansFuseau(F0, o.objectif), F = avecCouloir(F0, p.hex, ob);
        Object.assign(o, { objectif: ob || null, fuseau: F, k: ob ? dirVers(p.hex, ob) : p.k, tete: p.hex });
        o._plan.objectif = ob || ''; o._plan.pourquoi += F.length ? ` (fuseau de ${F.length} hex., lignes ${Math.min(...F.map(ligneDe))} à ${Math.max(...F.map(ligneDe))})` : o._libre ? ' (sans fuseau)' : '';
        delete o._plan; delete o._libre;
      }
      return O;
    }
    // ---------- général rouge : saisir les buts ----------
    function ordresRouges() {
      const O = [], T = S.tour;
      const brig = unites('rouge').filter(u => u.type === 'brigade' && vivantB('rouge', u.id));
      for (const u of brig) {
        const p = S.camps.rouge.pions[u.id]; if (enAttente('rouge', u.id)) continue;
        const but = affecte[u.id];
        if (but && empriseBrigade(p.hex, p.k, p.mission, p.fuseau, p.etire).cases.includes(but.hex)) { if (p.mission !== 'Défense ferme') O.push(frago('rouge', u.id, 'Défense ferme', null, `tient ${but.nom}`)); continue; }
        if (OFF.has(p.mission) && p.objectif && but && (p.objectif === but.hex || p.objectif === dansFuseau(p.fuseau || [], but.hex))) { if (HEX.distance(p.hex, p.objectif) <= 1 && p.objectif !== but.hex && p.mission !== 'Défense ferme') O.push(frago('rouge', u.id, 'Défense ferme', null, `tient son fuseau devant ${but.nom}`)); continue; }
        if (p.mission === 'Réserve' && T < (plateau === 'prut' ? 6 : 4)) continue;   // réserve engagée au tour 6 (Prut) ou 4 (Tokmak)
        if ((p.cap ?? 100) < 35 && but) { if (p.mission !== 'Défense ferme') O.push(frago('rouge', u.id, 'Défense ferme', null, 'trop usée pour attaquer')); continue; }
        if (OFF.has(p.mission) && p.objectif && !but && HEX.distance(p.hex, p.objectif) > 1) continue;   // mission du tour 0 pas encore finie
        // but le moins servi, puis le plus proche
        const n = b2 => Object.entries(affecte).filter(([id, x]) => x === b2 && id !== u.id && vivantB('rouge', id)).length;
        const choix = BUTS.slice().sort((a, b2) => n(a) - n(b2) || HEX.distance(p.hex, a.hex) - HEX.distance(p.hex, b2.hex))[0];
        affecte[u.id] = choix; O.push(frago('rouge', u.id, 'Attaque', choix.hex, `attaque vers ${choix.nom}`));
      }
      return O;
    }
    // ---------- général bleu : tenir, contre-attaquer l'ennemi repéré près d'un but ----------
    const contre = memo.contre || (memo.contre = {});
    function ordresBleus() {
      const O = [], T = S.tour, vus = (S.camps.bleu.connus || []).filter(k => k.tour == null || k.tour >= T - 2);
      const menace = vus.map(k => ({ k, but: BUTS.find(b2 => HEX.distance(k.hex, b2.hex) <= 3) })).filter(x => x.but);
      for (const u of unites('bleu').filter(u => u.type === 'brigade' && vivantB('bleu', u.id))) {
        const p = S.camps.bleu.pions[u.id]; if (enAttente('bleu', u.id)) continue;
        if (contre[u.id]) {   // contre-attaque en cours
          if (p.mission === 'Attaque' && p.objectif && HEX.distance(p.hex, p.objectif) > 0 && (p.cap ?? 100) >= 40) continue;
          delete contre[u.id];
          const b2 = BUTS.slice().sort((a, c2) => HEX.distance(p.hex, a.hex) - HEX.distance(p.hex, c2.hex))[0];
          O.push(frago('bleu', u.id, 'Défense ferme', null, `se rétablit devant ${b2.nom}`)); continue;
        }
        // Ben, 10 déc. : une brigade fraîche loin du combat vient soutenir la brigade amie usée au contact, puis contre-attaque l'ennemi qui la presse
        const enemiVu = h => vus.some(k => (k.ech === 'X' || /brigade/i.test(k.nom || '')) && HEX.distance(k.hex, h) <= 2);
        const auContact = id => { const q = S.camps.bleu.pions[id]; return q && q.hex && vus.some(k => (k.ech === 'X' || /brigade/i.test(k.nom || '')) && HEX.distance(k.hex, q.hex) <= 2); };
        if ((p.cap ?? 100) >= 80 && !auContact(u.id) && !OFF.has(p.mission)) {
          const presse = unites('bleu').filter(x => x.type === 'brigade' && x.id !== u.id && vivantB('bleu', x.id) && auContact(x.id) && (S.camps.bleu.pions[x.id].cap ?? 100) < 70)
            .sort((a, b2) => (S.camps.bleu.pions[a.id].cap ?? 100) - (S.camps.bleu.pions[b2.id].cap ?? 100))[0];
          if (presse) {
            const q = S.camps.bleu.pions[presse.id], eni = vus.filter(k => (k.ech === 'X' || /brigade/i.test(k.nom || '')) && HEX.distance(k.hex, q.hex) <= 2).sort((a, b2) => HEX.distance(a.hex, p.hex) - HEX.distance(b2.hex, p.hex))[0];
            if (eni && HEX.distance(p.hex, eni.hex) <= 6 && !Object.values(contre).includes(eni.hex)) { contre[u.id] = eni.hex; O.push(frago('bleu', u.id, 'Attaque', eni.hex, `contre-attaque l'ennemi qui presse ${presse.nom} (${eni.hex})`, true)); continue; }
            if (HEX.distance(p.hex, q.hex) > 4 && p.mission !== 'Mouvement') {
              const occ = new Set(unites('bleu').filter(x => x.type === 'brigade' && x.id !== u.id && vivantB('bleu', x.id)).flatMap(x => cs(S, 'bleu', x.id)));
              const x = PL.hexagones.filter(h => PL.dans(h) && !horsJeu(h) && !PL.eau(h) && zoneDe(h) === 'bleu' && !occ.has(h) && HEX.distance(h, q.hex) >= 2 && HEX.distance(h, q.hex) <= 3 && !enemiVu(h)).sort((a, b2) => HEX.distance(a, p.hex) - HEX.distance(b2, p.hex))[0];
              if (x) { O.push(frago('bleu', u.id, 'Mouvement', x, `vient en soutien de ${presse.nom}, usée au contact`, true)); continue; }
            }
          }
        }
        if (p.mission === 'Mouvement' && p.objectif && HEX.distance(p.hex, p.objectif) <= 1) { O.push(frago('bleu', u.id, 'Défense ferme', null, 'arrivée en soutien : tient sur place')); continue; }
        const reserve = p.mission === 'Réserve' || (p.mission !== 'Défense ferme' && !OFF.has(p.mission) && (p.cap ?? 100) >= 60);
        if (!reserve || (p.cap ?? 100) < 50) continue;
        const cible = menace.sort((a, b2) => HEX.distance(p.hex, a.k.hex) - HEX.distance(p.hex, b2.k.hex))[0];
        if (cible && HEX.distance(p.hex, cible.k.hex) <= 6 && !Object.values(contre).includes(cible.k.hex)) {
          contre[u.id] = cible.k.hex; O.push(frago('bleu', u.id, 'Attaque', cible.k.hex, `contre-attaque l'ennemi repéré en ${cible.k.hex}, menace sur ${cible.but.nom}`, true));
        }
      }
      return O;
    }

    // ---------- cartes d'appui, de renseignement, de génie et de logistique (les deux camps) ----------
    const AVEC_CARTES = true, ordresDuTour = { bleu: [], rouge: [] };
    const cs = (S2, c, id) => { const p = S2.camps[c].pions[id]; if (!p || !p.hex) return []; const u = unites(c).find(x => x.id === id); return u.type === 'brigade' ? empriseBrigade(p.hex, p.k, p.mission, p.fuseau, p.etire).cases.filter(h => h && PL.dans(h)) : u.type === 'bsd' ? empriseBSD(p.hex) : [p.hex]; };
    const occupe = (c, id) => S.actions.some(a => a.camp === c && a.pion === id && (a.statut === 'attente' || (a.statut === 'active' && a.carte !== 'contre-batterie' && a.carte !== 'appui-lru' && a.carte !== 'brouillage-ge' && a.carte !== 'surveillance')));
    const ids = (c, type) => unites(c).filter(u => u.type === type).map(u => u.id).filter(id => { const p = S.camps[c].pions[id]; return p && p.hex && !S.camps[c].morts.includes(id) && (p.cap ?? 100) > 0; });
    const dejaJoue = memo.dejaJoue || (memo.dejaJoue = {}); const une = (c, k) => { const x = c + k; if (dejaJoue[x]) return false; dejaJoue[x] = 1; return true; };
    const portee = (id, c) => { const d = CARTES.find(x => x.id === id); return d.portee ? d.portee[c === 'bleu' ? 0 : 1] : 99; };
    const dist = (a, b2) => HEX.distance(a, b2);
    const SEUIL_VU = 2;
    function cartesCamp(c, dejaPions) {
      const e = c === 'bleu' ? 'rouge' : 'bleu', T = S.tour, O = [], J = S.camps[c].jauges, nuit = estNuit(T);
      const vus = (S.camps[c].connus || []).filter(k => k.tour == null || k.tour >= T - SEUIL_VU);
      const vusBrig = vus.filter(k => k.ech === 'X' || /brigade/i.test(k.nom || ''));
      const vusArt = vus.filter(k => /LRU|lance-roquettes|artillerie/i.test(k.nom || '') || k.sym === 'lru');
      const vusDSA = vus.filter(k => /SATCP|SAMP|sol-air/i.test(k.nom || '') || ['dsa', 'samp'].includes(k.sym));
      const mesBrig = ids(c, 'brigade');
      const contact = mesBrig.filter(id => cs(S, c, id).some(h => vus.some(k => dist(k.hex, h) <= 1)));
      const usee = mesBrig.slice().sort((a, b2) => (S.camps[c].pions[a].cap ?? 100) - (S.camps[c].pions[b2].cap ?? 100))[0];
      const POI = vus.length ? vus.map(k => k.hex) : c === 'rouge' ? BUTS.map(b2 => b2.hex) : (typeof PRUT !== 'undefined' ? PRUT : BUTS.map(b2 => b2.hex));
      const versPOI = (depuis, pr) => PL.hexagones.filter(h => PL.dans(h) && !horsJeu(h) && dist(h, depuis) <= pr).sort((a, b2) => Math.min(...POI.map(x => dist(a, x))) - Math.min(...POI.map(x => dist(b2, x))))[0];
      // reconnaissance drone (9 déc.) : devant notre brigade la plus avancée (vers la zone ennemie), jamais deux fois
      // de suite au même endroit ; près des ennemis vus récemment, sinon 2 à 4 hexagones devant nous
      const recoMem = memo.reco || (memo.reco = {});
      const mesPos = (mesBrig.length ? mesBrig : unites(c).filter(u => ['rid', 'rbd'].includes(u.type)).map(u => u.id)).flatMap(id => cs(S, c, id));   // notre ligne de front : les brigades
      const ZE = PL.hexagones.filter(h => PL.dans(h) && typeof zoneDe === 'function' && zoneDe(h) === e);
      const versE = h => ZE.length ? Math.min(...ZE.map(z => dist(z, h))) : 0;
      const frontE = mesPos.length && ZE.length ? Math.min(...mesPos.map(versE)) : 0;
      const cibleReco = (depuis, pr) => {
        const recents = (recoMem[c] || []).filter(x => x.t >= T - 3);
        const note = h => {
          const dOwn = mesPos.length ? Math.min(...mesPos.map(m => dist(m, h))) : 9;
          if (dOwn < 1) return null;
          if (mesPos.length && ZE.length && versE(h) > frontE) return null;           // derrière notre brigade la plus avancée
          if (recents.some(x => x.t === T && dist(x.hex, h) <= 1)) return null;     // un autre drone y va déjà ce tour
          let n = vus.length ? Math.min(...vus.map(k => dist(k.hex, h))) * 2 : Math.abs(dOwn - 3);
          if (recents.some(x => dist(x.hex, h) <= 1)) n += 8;                         // déjà vu il y a peu
          return n + ((parseInt(h, 10) * 7 + T * 13) % 10) / 20;                     // départage qui change à chaque tour
        };
        let best = null, bn = Infinity;
        for (const h of PL.hexagones) { if (!PL.dans(h) || horsJeu(h) || dist(h, depuis) > pr) continue; const n = note(h); if (n != null && n < bn) { bn = n; best = h; } }
        return best;
      };
      // drone trop loin du front pour reconnaître devant nous : il se rapproche (2 à 3 hexagones derrière notre brigade la plus avancée)
      const rapprocher = depuis => {
        if (!mesPos.length || !ZE.length) return null;
        const f = mesPos.reduce((a, m) => versE(m) < versE(a) ? m : a);
        const cand = PL.hexagones.filter(h => PL.dans(h) && !horsJeu(h) && !PL.eau(h) && dist(h, f) >= 2 && dist(h, f) <= 3 && versE(h) > versE(f));
        cand.sort((a, b2) => dist(a, depuis) - dist(b2, depuis));
        return cand[0] && dist(cand[0], depuis) >= 2 ? cand[0] : null;
      };
      const pris = new Set(dejaPions);
      // jauges disponibles (Ben, 10 déc.) : on retire le coût d'échec des actions déjà ordonnées et pas encore exécutées, et de celles du tour
      const coutEchec = id => { const d = CARTES.find(x => x.id === id); return d && d.jauge ? [d.jauge[0], d.jauge[2]] : null; };
      const R_ = { corps: J.corps, alat: J.alat, drone: J.drone };
      for (const a of S.actions.filter(a => a.camp === c && a.statut === 'attente')) { const k = coutEchec(a.carte); if (k && k[0] in R_) R_[k[0]] -= k[1]; }
      const jouer = (o, pourquoi) => { if (o.pion) { if (pris.has(o.pion)) return; pris.add(o.pion); } { const k = coutEchec(o.carte); if (k && k[0] in R_) { if (R_[k[0]] < k[1]) return; R_[k[0]] -= k[1]; } } O.push(o); out.cartesJouees.push({ tour: T, camp: c, carte: o.carte, pourquoi, cle: `${T}|${c}|` }); };
      let corps = S.actions.filter(a => a.camp === c && !a.pion && a.statut === 'attente').length;
      const corpsOk = () => corps < 3;
      // drones : frappe sur une brigade repérée à portée, sinon reconnaissance vers l'ennemi
      for (const d of ids(c, 'drone')) { if (occupe(c, d)) continue; const h = S.camps[c].pions[d].hex;
        const cib = vusBrig.find(k => dist(k.hex, h) <= 6);
        if (cib && R_.drone >= 2 && !nuit) jouer({ carte: 'frappe-drone', pion: d, cible: cib.hex }, `brigade repérée en ${cib.hex}`);
        else if (R_.drone >= 1) { const x = cibleReco(h, portee('reconnaissance-drone', c)); if (x) { jouer({ carte: 'reconnaissance-drone', pion: d, cible: x }, 'reconnaissance vers l\'ennemi'); (recoMem[c] = recoMem[c] || []).push({ hex: x, t: T }); }
          else { const v = rapprocher(h); if (v) jouer({ carte: 'mouvement', pion: d, cible: v }, 'le drone se rapproche du front'); } } }
      // LRU : frappe en profondeur, appui d'une brigade au contact, contre-batterie
      for (const l of ids(c, 'lru')) { if (occupe(c, l)) continue; const h = S.camps[c].pions[l].hex, pr = portee('frappe-en-profondeur', c);
        const art = vusArt.find(k => dist(k.hex, h) <= pr), br = vusBrig.find(k => dist(k.hex, h) <= pr), ap = contact.find(id => dist(S.camps[c].pions[id].hex, h) <= pr);
        if (art && une(c, 'cb' + l)) jouer({ carte: 'contre-batterie', pion: l, cible: art.hex }, `surveille l'artillerie repérée en ${art.hex}`);
        else if (ap && !S.actions.some(a => a.camp === c && a.carte === 'appui-lru' && a.pion === l && a.statut === 'active' && a.cible === ap)) jouer({ carte: 'appui-lru', pion: l, cible: ap }, `appuie la brigade au contact`);
        else if (br) jouer({ carte: 'frappe-en-profondeur', pion: l, cible: br.hex }, `frappe la brigade repérée en ${br.hex}`); }
      // GAM : engagement au profit d'une brigade au contact, sinon attaque hors contact, raid, héliportage d'un SGRM
      for (const g of ids(c, 'gam')) { if (occupe(c, g)) continue; const h = S.camps[c].pions[g].hex;
        const raidC = vus.find(k => !/brigade|bataillon|régiment/i.test(k.nom || '') && k.ech !== 'X' && dist(k.hex, h) <= 15 && k.tour >= T - 1);
        const proche = contact.find(id => dist(S.camps[c].pions[id].hex, h) <= portee('engagement-gam', c));
        if (proche && R_.alat >= 2 && !nuit) jouer({ carte: 'engagement-gam', pion: g, cible: proche }, 'au profit de la brigade au contact');
        else if (vusBrig.length && R_.alat >= 1 && !nuit && dist(vusBrig[0].hex, h) <= 15 && vusBrig[0].tour >= T - 1) jouer({ carte: 'out-of-contact-attack', pion: g, cible: vusBrig[0].hex }, `brigade repérée en ${vusBrig[0].hex}`);
        else if (raidC && R_.alat >= 2 && une(c, 'raid' + T % 4)) jouer({ carte: 'raid-aero', pion: g, cible: raidC.hex }, `raid sur ${raidC.nom || 'un pion'} en ${raidC.hex}`);
        else if (R_.alat >= 1 && une(c, 'helico')) { const s = ids(c, 'grm').find(x => dist(S.camps[c].pions[x].hex, h) <= portee('heliportage', c) - 4); if (s && !occupe(c, s)) { const x = versPOI(S.camps[c].pions[s].hex, 4); if (x) { pris.add(s); jouer({ carte: 'heliportage', pion: g, passager: s, cible: x }, 'dépose un SGRM vers l\'ennemi'); } } } }
      // SGRM : ROHUM ou ROEM vers l'ennemi
      ids(c, 'grm').forEach((s, i) => { if (occupe(c, s)) return; const h = S.camps[c].pions[s].hex, carte = (T + i) % 2 ? 'rohum' : 'roem', x = versPOI(h, portee(carte, c)); if (x) jouer({ carte, pion: s, cible: x }, 'renseignement humain ou électromagnétique'); });
      // GE : brouillage de l'ennemi au contact, écoute, déception (une fois)
      ids(c, 'ge').forEach((g, i) => { if (occupe(c, g)) return; const h = S.camps[c].pions[g].hex, pr = portee('brouillage-ge', c);
        const cib = contact.length ? vus.find(k => dist(k.hex, h) <= pr && cs(S, c, contact[0]).some(x => dist(x, k.hex) <= 1)) : null;
        if (cib && !S.actions.some(a => a.camp === c && a.carte === 'brouillage-ge' && a.statut === 'active')) jouer({ carte: 'brouillage-ge', pion: g, cible: cib.hex }, 'brouille l\'ennemi au contact');
        else if (i === 1 && une(c, 'deception')) { const x = PL.hexagones.find(y => zoneDe(y) === c && dist(y, h) <= 3 && dist(y, h) >= 2 && !horsJeu(y)); if (x) jouer({ carte: 'deception-ge', pion: g, cible: x, precisions: 'PC' }, 'leurre de PC'); }
        else jouer({ carte: 'ecoute-ge', pion: g }, 'écoute'); });
      // génie : le Bleu fortifie, pose des obstacles et fait sauter les ponts menacés ; le Rouge lève les obstacles, construit routes et ponts
      // génie bleu (Ben, 10 déc.) : fortifier la tête des brigades en Défense ferme (contact d'abord), un obstacle par hexagone,
      // jamais sur nos brigades ni sur leurs axes LOG (un obstacle coupe aussi nos axes), de préférence face à l'ennemi
      const obsTour = new Set(), mienEmprise = new Set(mesBrig.flatMap(id => cs(S, c, id))), mienAxe = new Set(mesBrig.flatMap(id => S.camps[c].pions[id].axe || []));
      const fortsH = new Set((S.marqueurs.forts || []).map(f => f.hex || f)), fortEnCours = new Set(S.actions.filter(a => a.camp === c && a.carte === 'fortification' && a.statut === 'attente').map(a => a.cible));
      const aFortifier = c !== 'bleu' ? [] : mesBrig.filter(id => S.camps[c].pions[id].mission === 'Défense ferme').sort((a, b2) => contact.includes(b2) - contact.includes(a)).map(id => S.camps[c].pions[id].hex).filter(x => x && !fortsH.has(x) && !fortEnCours.has(x));
      const obstaclePour = ref => HEX.voisins(ref).filter(v => v && PL.dans(v) && !horsJeu(v) && !PL.eau(v) && !mienEmprise.has(v) && !mienAxe.has(v) && !obsTour.has(v) && !S.marqueurs.obstacles.some(o => o.hex === v))
        .sort((a, b2) => (vus.length ? Math.min(...vus.map(k => dist(k.hex, a))) - Math.min(...vus.map(k => dist(k.hex, b2))) : 0))[0] || null;
      ids(c, 'gen').forEach((g, i) => { if (occupe(c, g)) return; const h = S.camps[c].pions[g].hex;
        let but = null, carte = null;
        if (c === 'bleu') {
          const pont = PL.hexagones.filter(x => PL.pont(x) && !S.marqueurs.pontsDetruits.includes(x) && !horsJeu(x) && dist(x, h) <= 6 && zoneDe(x) !== e && (vus.some(k => dist(k.hex, x) <= 3) || T >= 10)).sort((a, b2) => dist(a, h) - dist(b2, h))[0];
          const tache = (i + Math.floor(T / 4)) % 3;
          if (pont && (tache === 0 || i === 0)) { but = pont; carte = 'destruction-de-pont'; }
          else if (aFortifier.length && (contact.length || une(c, 'fort' + g + Math.floor(T / 4)))) { but = aFortifier.sort((a, b2) => dist(a, h) - dist(b2, h))[0]; aFortifier.splice(aFortifier.indexOf(but), 1); carte = 'fortification'; }
          else if (tache === 1 || contact.length) { const ref = contact.length ? S.camps[c].pions[contact[0]].hex : h; but = obstaclePour(ref); if (but) obsTour.add(but); carte = 'obstacle'; }
          else if (false) { but = HEX.voisins(S.camps[c].pions[contact[0]].hex).find(v => v && PL.dans(v) && !horsJeu(v) && !PL.eau(v)); carte = 'obstacle'; }
          else if (false) { carte = 'fortification'; }
        } else {
          const pcH = ids(c, 'pc').map(x => S.camps[c].pions[x].hex)[0], franch = pcH && !S.camps[c].pcEnMouvement ? mesBrig.flatMap(id => cs(S, c, id)).find(x => PL.eau(x) && !PL.pont(x) && !S.marqueurs.ponts.includes(x) && !horsJeu(x) && dist(x, pcH) <= 5 && dist(x, h) <= 4) : null;
          const obs = S.marqueurs.obstacles.filter(o => o.camp === e && mesBrig.some(id => cs(S, c, id).some(x => dist(x, o.hex) <= 4))).sort((a, b2) => dist(a.hex, h) - dist(b2.hex, h))[0];
          const eau = mesBrig.flatMap(id => cs(S, c, id)).flatMap(x => HEX.voisins(x)).find(v => v && PL.eau(v) && !PL.pont(v) && !S.marqueurs.ponts.includes(v) && !horsJeu(v));
          if (franch) { if (h !== franch) jouer({ carte: 'mouvement', pion: g, cible: franch }, `va sur le cours d'eau en ${franch} pour le Franchissement du PC`); return; }   // Ben, 11 déc. : le génie se tient sur la rivière, le PC joue le Franchissement
          else if (obs) { but = obs.hex; carte = 'ouverture-itineraire'; }
          else if (eau && i === 0) { but = eau; carte = 'construction-pont'; }
          else if (i === 2 && une(c, 'route' + Math.floor(T / 6))) { but = HEX.voisins(h).find(v => v && PL.dans(v) && !horsJeu(v) && !PL.eau(v) && ![0, 1, 2, 3, 4, 5].some(k => PL.route(v, k))); carte = 'creation-route'; }
        }
        if (!but || !carte) return;
        if (dist(h, but) <= 1) jouer({ carte, pion: g, cible: but }, `${carte} en ${but}`);
        else { const v = HEX.voisins(but).filter(x => x && PL.dans(x) && !horsJeu(x) && !PL.eau(x)).sort((a, b2) => dist(a, h) - dist(b2, h))[0]; if (v) jouer({ carte: 'mouvement', pion: g, cible: v }, `va au travail (${carte} en ${but})`); } });
      // brigades : besoin d'un recueil (carte du PC) entre deux brigades qui se chevauchent ou vont se toucher
      let besoinRecueil = null;
      for (const id of mesBrig) { if (occupe(c, id) || pris.has(id)) continue;
        // Recueil avant le chevauchement : deux brigades qui se touchent, ou à 2 hexagones si l'une d'elles avance ; ou une brigade qui part traverser le fuseau d'une autre
        const C1 = cs(S, c, id), bouge = x => OFF.has(S.camps[c].pions[x].mission) || S.actions.some(a => a.camp === c && a.pion === x && a.carte === 'frago' && a.statut === 'attente') || ordresDuTour[c].some(o => o.pion === x && o.carte === 'frago' && OFF.has(o.mission));
        const sansRecueil = x => true;   // le Recueil est une carte du PC (10 déc.) : on note seulement le besoin
        const proche = x => { const C2 = cs(S, c, x), d = Math.min(...C1.flatMap(h => C2.map(v => dist(h, v)))); return d === 0 ? 'se chevauchent' : d <= 1 ? 'se touchent' : d <= 2 && (bouge(id) || bouge(x)) ? 'vont se toucher' : null; };
        const traverse = x => { const o = ordresDuTour[c].find(o => o.pion === x && o.carte === 'frago' && OFF.has(o.mission)); return o && !(o.fuseau || []).length && dist(S.camps[c].pions[x].hex, S.camps[c].pions[id].hex) <= 8 ? 'va traverser sa zone' : null; };
        const autre = mesBrig.find(x => x !== id && sansRecueil(x) && (proche(x) || traverse(x)));
        if (autre && !besoinRecueil) besoinRecueil = { h: S.camps[c].pions[id].hex, txt: `${nomU2(c, id)} et ${nomU2(c, autre)} ${proche(autre) || traverse(autre)}` }; }
      // BSD : remise en condition d'un pion neutralisé, effort logistique sur la brigade la plus usée, BSD-T, bascule (une fois)
      for (const b2 of ids(c, 'bsd')) { if (occupe(c, b2)) continue; const h = S.camps[c].pions[b2].hex;
        const neutre = unites(c).filter(u => !['brigade', 'rid', 'rbd', 'bzarr', 'pc', 'bsd', 'pow', 'fort'].includes(u.type)).map(u => u.id).find(id => S.camps[c].pions[id] && S.camps[c].pions[id].hex && S.camps[c].pions[id].cap === 0 && !S.camps[c].morts.includes(id));
        // Ben, 10 déc. : la BSD sert d'abord la brigade usée au contact ; la bascule (24 h sans effort LOG) n'a lieu que si elle rapproche nettement la BSD des brigades
        const capU = usee ? (S.camps[c].pions[usee].cap ?? 100) : 100, useeAuContact = usee && contact.includes(usee);
        const bascule = () => {
          if (T < 6 || dejaJoue[c + 'bascule-bsd'] || !mesBrig.length || (useeAuContact && capU <= 85)) return null;
          const fx = typeof AR !== 'undefined' && AR.flux ? id => AR.flux(S, c, id) : null; if (!fx) return null;
          const loin = mesBrig.filter(id => { const f = fx(id); return f.coupe || f.h > 7; }); if (!loin.length) return null;
          const cout = y => Math.max(...mesBrig.map(m => dist(y, S.camps[c].pions[m].hex)));
          const sur = y => !vus.some(k => dist(k.hex, y) <= 4);
          const x = PL.hexagones.filter(y => zoneDe(y) === c && !horsJeu(y) && !PL.eau(y) && dist(y, h) >= 3 && sur(y)).sort((a, b3) => cout(a) - cout(b3))[0];
          return x && cout(x) <= cout(h) - 3 ? x : null;
        };
        const xb = bascule();
        if (xb && une(c, 'bascule-bsd')) { jouer({ carte: 'bascule-bsd', pion: b2, cible: xb }, 'bascule de la BSD vers les brigades trop loin de leur ravitaillement'); continue; }
        if (usee && capU <= 85 && (useeAuContact || capU <= 70)) jouer({ carte: 'effort-log', pion: b2, cible: usee }, 'brigade la plus usée');
        else if (neutre) jouer({ carte: 'remec', pion: b2, cible: neutre }, 'remet en condition un pion neutralisé');
        else if (usee && capU <= 85) jouer({ carte: 'effort-log', pion: b2, cible: usee }, 'brigade la plus usée');
        else if (T >= 8 && !dejaJoue[c + 'bsdt'] && une(c, 'bsdt')) { const x = PL.hexagones.filter(y => zoneDe(y) === c && dist(y, h) <= 7 && !horsJeu(y)).sort((a, b3) => Math.min(...mesBrig.map(m => dist(a, S.camps[c].pions[m].hex))) - Math.min(...mesBrig.map(m => dist(b3, S.camps[c].pions[m].hex))))[0]; if (x) jouer({ carte: 'bsd-t', pion: b2, cible: x }, 'BSD de théâtre près des brigades'); }
        else if (T >= 5 && mesBrig[0] && !dejaJoue[c + 'axe'] && une(c, 'axe')) { const q = S.camps[c].pions[mesBrig[0]]; if ((q.axe || []).length) jouer({ carte: 'trace-axe', pion: b2, cible: mesBrig[0], axe: q.axe.slice() }, 'confirme l\'axe logistique'); } }
      // PC, défense sol-air, prisonniers
      // PC (10 déc.) : Recueil quand deux brigades vont se chevaucher à 5 hexagones au plus ; sinon il se rapproche d'elles
      for (const pc of ids(c, 'pc')) if (!occupe(c, pc) && !S.camps[c].pcEnMouvement) { const h = S.camps[c].pions[pc].hex;
        const genEau = ids(c, 'gen').map(x => S.camps[c].pions[x]).find(q => q && q.hex && PL.eau(q.hex) && q.cap !== 0 && dist(q.hex, h) <= 5);
        if (genEau && !S.actions.some(a => a.camp === c && a.carte === 'franchissement' && a.statut !== 'fini')) jouer({ carte: 'franchissement', pion: pc, cible: null }, `génie sur le cours d'eau en ${genEau.hex} : franchissement sans pont`);
        else if (besoinRecueil && dist(besoinRecueil.h, h) <= 4) jouer({ carte: 'recueil', pion: pc, cible: null }, besoinRecueil.txt);
        else if (besoinRecueil && une(c, 'pc' + Math.floor(T / 6))) { const x = PL.hexagones.filter(y => zoneDe(y) === c && !horsJeu(y) && !PL.eau(y) && dist(y, besoinRecueil.h) <= 4 && dist(y, besoinRecueil.h) >= 2).sort((a, b3) => dist(a, h) - dist(b3, h))[0]; if (x) jouer({ carte: 'bascule-de-pc', pion: pc, cible: x }, 'le PC se rapproche des brigades pour un recueil'); } }
      for (const d of ids(c, 'satcp').concat(ids(c, 'samp'))) if (!occupe(c, d) && une(c, 'surv' + d)) jouer({ carte: 'surveillance', pion: d }, 'mise en batterie');
      for (const pw of ids(c, 'pow')) if (T === 12 && une(c, 'pow')) jouer({ carte: 'transfert-corps', pion: pw }, 'vide le camp de prisonniers');
      // appui du corps (3 actions en cours au plus)
      const cibleBrig = vusBrig.filter(k => k.tour >= T - 1)[0];
      if (contact.length && corpsOk() && R_.corps >= 2 && !nuit) { corps++; jouer({ carte: 'cas', cible: contact[0] }, 'appui aérien de la brigade au contact'); }
      if (vusDSA.length && corpsOk() && R_.corps >= 2 && une(c, 'sead' + vusDSA[0].hex)) { corps++; jouer({ carte: 'sead', cible: vusDSA[0].hex }, `défense sol-air repérée en ${vusDSA[0].hex}`); }
      if (cibleBrig && corpsOk() && R_.corps >= 3) { corps++; jouer({ carte: T % 2 ? 'bombardement' : 'frappe-aae', cible: cibleBrig.hex }, `brigade repérée en ${cibleBrig.hex}`); }
      if (corpsOk() && !estNuit(T + 6) && !estNuit(T + 5)) { corps++; const x = POI[T % POI.length]; jouer({ carte: 'renseignement-sat', cible: x }, 'satellite sur la zone ennemie'); }
      if (corpsOk() && R_.corps >= 2 && !estNuit(T + 3) && T % 4 === 1) { corps++; const x = POI[T % POI.length]; jouer({ carte: 'renseignement-aerien', cible: x }, 'reconnaissance aérienne'); }
      return O;
    }
    // ---------- interface ----------
    function deploiement(c, compo) {
      window.PIONS_JEU = null;   // déploiement : aucune brigade reconstituée en bataillon
      etat[c].compo = compo || {}; D[c] = { compo: etat[c].compo, pions: {} };
      placer(c);
      const B0 = bandes(c, D[c].pions, {});
      for (const [id, F] of Object.entries(B0)) { const q = D[c].pions[id]; q.objectif = dansFuseau(F, q.objectif); q.fuseau = avecCouloir(F, q.hex, q.objectif); }
      return D[c];
    }
    function ordres(S0, c) {
      S = S0; const T = S.tour;
      const O = c === 'bleu' ? finaliser('bleu', ordresBleus()) : finaliser('rouge', ordresRouges());
      ordresDuTour[c] = O;
      O.push(...cartesCamp(c, O.map(o => o.pion)));
      memo.affecte = Object.fromEntries(Object.entries(affecte).filter(x => x[1]).map(([k, b2]) => [k, b2.hex]));
      return `ORDRES-JSON ${JSON.stringify({ camp: c, tour: T, ordres: O })}`;
    }
    return { deploiement, ordres, memo, buts: BUTS };
  };
})();
