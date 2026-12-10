/* DIV.version : fenêtre de mission sur le plateau pour la carte FRAGO des pages joueurs (Ben, 10 déc.).
   Même présentation que la fenêtre de mise en place : missions en tuiles, direction sur une rose, puis objectif,
   ligne finale, fuseau et délai. Pendant un tracé sur la carte, elle se réduit à un bandeau avec la consigne et « Terminer ».
   Elle travaille sur le brouillon d'ordre de la page (brouillon, mode, toutJoueur, verifierBrouillon, ajouterOrdre…). */
(function () {
  'use strict';
  if (typeof toutJoueur !== 'function' || typeof verifierBrouillon !== 'function') return;
  const css = `
  #ff { position: absolute; top: 10px; right: 10px; width: 410px; max-height: calc(100% - 20px); overflow-y: auto; z-index: 10000;   /* au-dessus de l'encadré de connexion (Ben, 10 déc.) */
    background: #fbfaf5; border: 1px solid #6b7a5a; border-radius: 10px; box-shadow: 0 8px 28px rgba(0,0,0,.35); font: 13px/1.35 system-ui, "Segoe UI", Arial, sans-serif; color: #1d2216; display: none; }
  #ff.ouvert { display: block; }
  #ff .fm-tete { display: flex; align-items: center; gap: 10px; padding: 10px 12px; color: #fff; border-radius: 9px 9px 0 0; cursor: move; user-select: none; position: sticky; top: 0; z-index: 1; }
  #ff.bleu .fm-tete { background: #0b3f8f; } #ff.rouge .fm-tete { background: #7d0b0b; }
  #ff .fm-tete .fm-nom { font-weight: 700; font-size: 15px; } #ff .fm-tete small { opacity: .85; display: block; font-size: 11.5px; }
  #ff .fm-tete .fm-x { margin-left: auto; background: rgba(255,255,255,.15); color: #fff; border: 1px solid rgba(255,255,255,.4); border-radius: 6px; width: 28px; height: 28px; font-size: 16px; cursor: pointer; }
  #ff .fm-sym { background: #fff; border-radius: 4px; padding: 2px 3px; display: flex; }
  #ff .fm-corps { padding: 10px 12px 12px; }
  #ff h4 { margin: 12px 0 6px; font-size: 11.5px; letter-spacing: .08em; text-transform: uppercase; color: #4b5a32; display: flex; align-items: center; gap: 6px; }
  #ff h4 .n { display: inline-flex; width: 20px; height: 20px; border-radius: 50%; background: #4b5a32; color: #fff; align-items: center; justify-content: center; font-size: 11px; letter-spacing: 0; }
  #ff h4 .st { margin-left: auto; letter-spacing: 0; text-transform: none; font-size: 11.5px; font-weight: 700; }
  #ff .st.fm-ok { color: #2e7d32; } #ff .st.fm-af { color: #b26a00; } #ff .st.fm-er { color: #b3261e; }
  #ff .fm-fam { font-size: 11px; color: #5c5f50; margin: 6px 0 3px; }
  #ff .fm-missions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
  #ff .fm-mi { border: 1.5px solid #c9c2a6; background: #fff; border-radius: 7px; padding: 6px 4px; cursor: pointer; text-align: center; font: inherit; font-size: 12px; font-weight: 600; line-height: 1.15; }
  #ff .fm-mi small { display: block; font-weight: 400; color: #6b6e60; font-size: 10.5px; margin-top: 2px; }
  #ff .fm-mi.off { border-left: 4px solid #c62828; } #ff .fm-mi.def { border-left: 4px solid #1565c0; } #ff .fm-mi.mvt, #ff .fm-mi.res { border-left: 4px solid #6d6d6d; }
  #ff .fm-mi:hover { background: #f3efdf; } #ff .fm-mi.on { background: #ffe08a; border-color: #b8860b; }
  #ff .fm-role { margin-top: 7px; padding: 7px 9px; background: #eef2e6; border-radius: 6px; font-size: 12.5px; }
  #ff .fm-dir { display: flex; align-items: center; gap: 14px; }
  #ff .rose { display: grid; grid-template-columns: 44px 44px 44px; grid-template-rows: 30px 30px 30px; gap: 3px; }
  #ff .rose button { font: inherit; font-size: 12px; font-weight: 700; border: 1.5px solid #c9c2a6; background: #fff; border-radius: 6px; cursor: pointer; }
  #ff .rose button.on { background: #ffe08a; border-color: #b8860b; }
  #ff .rose .c { grid-area: 2 / 2; display: flex; align-items: center; justify-content: center; font-size: 20px; color: #4b5a32; }
  #ff .fm-ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
  #ff .fm-val { font-weight: 700; margin-right: 4px; }
  #ff .fm-b { font: inherit; font-size: 12px; padding: 4px 9px; border: 1px solid #8d866b; background: #fff; border-radius: 6px; cursor: pointer; }
  #ff .fm-b.p { background: #4b5a32; color: #fff; border-color: #4b5a32; } #ff .fm-b:hover { filter: brightness(.95); }
  #ff .fm-aide { font-size: 11.5px; color: #5c5f50; margin-top: 3px; }
  #ff select { font: inherit; font-size: 12px; padding: 3px; }
  #ff .fm-err { margin-top: 10px; padding: 6px 9px; border-radius: 6px; background: #fdecea; color: #8a1c14; font-size: 12px; }
  #ff .fm-pied { display: flex; gap: 6px; justify-content: space-between; margin-top: 12px; padding-top: 10px; border-top: 1px dashed #c9c2a6; }
  #ff .fm-bandeau { padding: 10px 12px; display: flex; gap: 10px; align-items: center; background: #fff3c4; border-radius: 0 0 9px 9px; font-weight: 600; }
  
  #ff input.ff-prec { width: 100%; box-sizing: border-box; font: inherit; font-size: 12px; padding: 4px; }
  #ff .fm-err.av { background: #fff4d6; color: #6b4a00; }
  #ff .fm-b[disabled] { opacity: .45; cursor: default; }`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const ff = document.createElement('div'); ff.id = 'ff';
  const cadre = document.getElementById('cartecadre'); if (!cadre) return; cadre.appendChild(ff);
  let tire = null;
  ff.addEventListener('mousedown', e => { const t = e.target.closest('.fm-tete'); if (!t || e.target.closest('button')) return; const r = ff.getBoundingClientRect(), c = cadre.getBoundingClientRect();
    tire = { dx: e.clientX - r.left, dy: e.clientY - r.top, c }; ff.style.right = 'auto'; e.preventDefault(); });
  document.addEventListener('mousemove', e => { if (!tire) return; ff.style.left = Math.max(0, Math.min(tire.c.width - 60, e.clientX - tire.c.left - tire.dx)) + 'px'; ff.style.top = Math.max(0, Math.min(tire.c.height - 40, e.clientY - tire.c.top - tire.dy)) + 'px'; });
  document.addEventListener('mouseup', () => { tire = null; });
  ['click', 'mousedown', 'mouseup', 'wheel', 'dblclick', 'pointerdown', 'pointerup', 'touchstart'].forEach(t => ff.addEventListener(t, e => e.stopPropagation()));

  let fermee = null;   // brouillon dont on a fermé la fenêtre (le panneau de gauche la rouvre)
  const FAM = [['off', 'Missions offensives'], ['def', 'Missions défensives'], ['autre', 'Autres']];
  const famDe = m => m.fam === 'mvt' || m.fam === 'res' ? 'autre' : m.fam;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MOBILES_REG = { 'Mouvement': "Se rend sur l'objectif au plus vite (30 km/h), en évitant le combat.", 'Reconnaissance': "Progresse vers l'objectif (20 km/h) et s'arrête au contact de l'ennemi.", 'Attaque': "Attaque en direction de l'objectif (10 km/h, 20 km/h pour le RBD) et combat ce qu'il trouve." };
  const FIXE_REG = 'Tient sur place. Pour le RID, les tours sans combat ni feu organisent le terrain (bonus en défense).';
  const CONSIGNE = { objectif: "Cliquez l'hexagone sur la carte.", tete: "Cliquez la nouvelle case de tête de la brigade.", fuseau: 'Peignez le fuseau : cliquez ou glissez sur les hexagones ; recliquez pour en retirer.',
    ligne: "Ligne finale : cliquez les hexagones dans l'ordre, d'un bout à l'autre." };
  const POS = { NO: '1 / 1', NE: '1 / 3', O: '2 / 1', E: '2 / 3', SO: '3 / 1', SE: '3 / 3' };
  const actif = () => brouillon && brouillon.carte === 'frago' && brouillon.pion && !(typeof partie !== 'undefined' && partie.fin);
  function etape(n, titre, ok, aFaire, corps) {
    const s = ok === true ? '<span class="st fm-ok">✓ fait</span>' : ok === 'err' ? '<span class="st fm-er">✗ à corriger</span>' : aFaire ? '<span class="st fm-af">à faire</span>' : '<span class="st">facultatif</span>';
    return `<h4><span class="n">${n}</span>${titre}${s}</h4>${corps}`;
  }
  const rose = k => `<div class="fm-dir"><div class="rose">${COTES.map((n, i) => `<button data-k="${i}" class="${i === k ? 'on' : ''}" style="grid-area:${POS[n]}">${n}</button>`).join('')}<span class="c">⬢</span></div>`;
  function rendre() {
    if (!actif() || fermee === brouillon) { ff.classList.remove('ouvert'); return; }
    const c = camp(), u = uniteDe(c, brouillon.pion), p = pions()[brouillon.pion] || {}; if (!u) { ff.classList.remove('ouvert'); return; }
    const bri = u.type === 'brigade', mi = brouillon.mission, k = brouillon.k ?? (c === 'bleu' ? 1 : 4), t = partie.tour;
    ff.className = 'ouvert ' + c;
    const tete = `<div class="fm-tete"><span class="fm-sym">${miniSymbole(u, c)}</span><div><span class="fm-nom">FRAGO · ${esc(u.nom)}</span><small>${esc(mi)} · ${bri ? 'tête en ' + esc(brouillon.tete || p.hex) : 'en ' + esc(p.hex)} · mission actuelle : ${esc(p.mission || '—')}</small></div><button class="fm-x" title="Fermer la fenêtre (l'ordre reste dans le panneau de gauche)">×</button></div>`;
    if (mode && CONSIGNE[mode]) {
      ff.innerHTML = tete + `<div class="fm-bandeau"><span style="flex:1">${CONSIGNE[mode]}</span><button class="fm-b p" data-a="fin">Terminer</button></div>`;
      brancher(); return;
    }
    const { err, avert } = verifierBrouillon();
    const errSur = re => err.some(x => re.test(x));
    let s = '<div class="fm-corps">', n = 1;
    if (bri) {
      s += etape(n++, 'Mission', true, false, FAM.map(([f, ti]) => {
        const L = MISSIONS.filter(m => famDe(MISSION[m[0]]) === f);
        return `<div class="fm-fam">${ti}</div><div class="fm-missions">${L.map(m => `<button class="fm-mi ${MISSION[m[0]].fam}${m[0] === mi ? ' on' : ''}" data-mi="${esc(m[0])}">${esc(m[0])}<small>${m[1]} × ${m[2]} hex.</small></button>`).join('')}</div>`;
      }).join('') + (ROLE_OBJECTIF[mi] ? `<div class="fm-role">${esc(libelleObjectif(mi))} : ${esc(ROLE_OBJECTIF[mi])}</div>` : MISSIONS_LIGNE[mi] ? '' : `<div class="fm-role">Pas d'objectif : la brigade tient sur place.</div>`));
      s += etape(n++, 'Direction et tête', errSur(/emprise sort/) ? 'err' : true, false, rose(k) + `<div><div class="fm-ligne">Tête : <span class="fm-val">${esc(brouillon.tete || '—')}</span><button class="fm-b" data-a="tete">Déplacer la tête</button></div><div class="fm-aide">Côté vers lequel la brigade fait face. Emprise : ${MISSION[mi].front} hexagones de front, ${MISSION[mi].prof} de profondeur.</div></div></div>`);
      if (ROLE_OBJECTIF[mi]) s += etape(n++, esc(libelleObjectif(mi)), errSur(/hors du fuseau\./) ? 'err' : !!brouillon.objectif, true,
        `<div class="fm-ligne"><span class="fm-val">${esc(brouillon.objectif || '—')}</span><button class="fm-b p" data-a="obj">Choisir sur la carte</button>${brouillon.objectif ? '<button class="fm-b" data-a="obj-x">Effacer</button>' : ''}</div>`);
      if (MISSIONS_LIGNE[mi]) {
        let h = '';
        if (mi === "Défense d'usure") { const mini = t + mepCarte(CARTES.find(d => d.id === 'frago'), c, t, brouillon);
          h = `<div class="fm-ligne" style="margin-top:5px">Ligne atteinte à : <select data-a="horaire"><option value="">—</option>${Array.from({ length: Math.max(0, NB_TOURS + 1 - mini) }, (_, i) => mini + i).map(x => `<option value="${x}" ${x === brouillon.horaire ? 'selected' : ''}>${quand(x)}</option>`).join('')}</select></div>`; }
        s += etape(n++, 'Ligne finale de défense', errSur(/ligne finale|horaire/i) ? 'err' : (brouillon.ligne || []).length > 0, true,
          `<div class="fm-ligne"><span class="fm-val">${esc((brouillon.ligne || []).join(' ') || '—')}</span><button class="fm-b p" data-a="ligne">Tracer sur la carte</button>${(brouillon.ligne || []).length ? '<button class="fm-b" data-a="ligne-x">Effacer</button>' : ''}</div>${h}<div class="fm-aide">${esc(MISSIONS_LIGNE[mi])}</div>`);
      }
      s += etape(n++, 'Fuseau', (brouillon.fuseau || []).length > 0, false,
        `<div class="fm-ligne"><span class="fm-val">${(brouillon.fuseau || []).length} hex.</span><button class="fm-b p" data-a="fus-auto">Proposer</button><button class="fm-b" data-a="fus">Peindre sur la carte</button>${(brouillon.fuseau || []).length ? '<button class="fm-b" data-a="fus-x">Effacer</button>' : ''}</div><div class="fm-aide">Le couloir dont la brigade ne sort pas. Sans fuseau, elle pourra aller où elle veut.</div>`);
      { const dl = DELAI_MISSION[mi], d0 = t + dl, dc = Math.max(d0, brouillon.debut || 0);
        s += etape(n++, 'Délai et début', true, false, `<div>Délai de mise en place : <b>${duree(dl)}</b>.</div><div class="fm-ligne" style="margin-top:4px">Début (EMD) : <select data-a="debut">${Array.from({ length: Math.max(1, NB_TOURS + 1 - d0) }, (_, i) => d0 + i).map(x => `<option value="${x}" ${x === dc ? 'selected' : ''}>${quand(x)}${x === d0 ? ' (au plus tôt)' : ''}</option>`).join('')}</select></div><div class="fm-aide">Jusque-là, la brigade garde sa mission actuelle (${esc(p.mission || '—')}).</div>`); }
    } else {
      s += etape(n++, 'Mission', true, false, `<div class="fm-missions">${MISSIONS_REG.map(m => `<button class="fm-mi ${MOBILES_REG[m] ? (m === 'Attaque' ? 'off' : 'mvt') : 'def'}${m === mi ? ' on' : ''}" data-mi="${esc(m)}">${esc(m)}</button>`).join('')}</div><div class="fm-role">${esc(MOBILES_REG[mi] || FIXE_REG)}</div>`);
      s += etape(n++, 'Direction', true, false, rose(k) + '</div>');
      if (MOBILES_REG[mi]) s += etape(n++, 'Objectif', !!brouillon.objectif, true, `<div class="fm-ligne"><span class="fm-val">${esc(brouillon.objectif || '—')}</span><button class="fm-b p" data-a="obj">Choisir sur la carte</button>${brouillon.objectif ? '<button class="fm-b" data-a="obj-x">Effacer</button>' : ''}</div>${brouillon.objectif ? '' : `<div class="fm-aide">Sans objectif, ${esc(u.nom)} reste sur place.</div>`}`);
      s += `<div class="fm-aide" style="margin-top:6px">RID et RBD adoptent leur mission en 2 h (1 tour).</div>`;
    }
    s += `<h4>Précisions</h4><input class="ff-prec" value="${esc(brouillon.precisions || '')}">`;
    if (err.length) s += `<div class="fm-err">${err.map(esc).join('<br>')}</div>`;
    if (avert.length) s += `<div class="fm-err av">${avert.map(esc).join('<br>')}</div>`;
    s += `<div class="fm-pied"><button class="fm-b" data-a="annuler">Annuler</button><button class="fm-b p" data-a="ok" ${err.length ? 'disabled' : ''}>Ajouter aux ordres</button></div></div>`;
    ff.innerHTML = tete + s;
    brancher();
  }
  function brancher() {
    const def = CARTES.find(d => d.id === 'frago');
    const re = () => toutJoueur();
    ff.querySelector('.fm-x').onclick = () => { fermee = brouillon; mode = null; re(); };
    ff.querySelectorAll('[data-mi]').forEach(b => b.onclick = () => { brouillon.mission = b.dataset.mi; mode = modeSuivant(def); re(); });
    ff.querySelectorAll('.rose [data-k]').forEach(b => b.onclick = () => { brouillon.k = +b.dataset.k; re(); });
    const A = {
      fin: () => { mode = null; re(); },
      tete: () => { mode = 'tete'; re(); },
      obj: () => { mode = 'objectif'; re(); }, 'obj-x': () => { brouillon.objectif = null; mode = null; re(); },
      ligne: () => { mode = 'ligne'; re(); }, 'ligne-x': () => { brouillon.ligne = []; re(); },
      fus: () => { mode = 'fuseau'; re(); }, 'fus-x': () => { brouillon.fuseau = []; re(); }, 'fus-auto': () => { brouillon.fuseau = fuseauAuto(); re(); },
      annuler: () => { brouillon = null; carteChoisie = null; mode = null; re(); },
      ok: () => ajouterOrdre(),
    };
    ff.querySelectorAll('[data-a]').forEach(b => {
      if (b.tagName === 'SELECT') b.onchange = () => {
        if (b.dataset.a === 'horaire') brouillon.horaire = b.value ? +b.value : null;
        if (b.dataset.a === 'debut') { brouillon.debut = +b.value; if (brouillon.debut <= partie.tour + DELAI_MISSION[brouillon.mission]) delete brouillon.debut; }
        re();
      };
      else if (A[b.dataset.a]) b.onclick = A[b.dataset.a];
    });
    const pr = ff.querySelector('.ff-prec'); if (pr) pr.oninput = e => { brouillon.precisions = e.target.value; };
  }
  // panneau de gauche : de quoi rouvrir la fenêtre fermée
  const panneauOrdre0 = panneauOrdre;
  panneauOrdre = function () {
    panneauOrdre0.apply(this, arguments);
    if (!actif() || fermee !== brouillon) return;
    const el = document.getElementById('ordre'), b = document.createElement('button');
    b.textContent = 'Ouvrir la fenêtre de mission'; b.style.margin = '4px 0'; b.onclick = () => { fermee = null; toutJoueur(); };
    el.insertBefore(b, el.firstChild);
  };
  const tout0 = toutJoueur;
  toutJoueur = function () { tout0.apply(this, arguments); rendre(); };
  rendre();
})();
