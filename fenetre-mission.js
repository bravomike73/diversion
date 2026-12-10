/* DIV.version : fenêtre de mission d'une brigade sur la page de mise en place (9 déc., demande de Ben).
   Dès qu'une brigade posée est choisie, une fenêtre s'ouvre sur le plateau : missions en tuiles,
   direction sur une rose, puis les étapes à régler (objectif, ligne finale, fuseau, axe LOG), chacune avec son état.
   Pendant un tracé sur la carte, la fenêtre se réduit à un bandeau avec la consigne et « Terminer ».
   S'appuie sur les fonctions de la page (choisi, mode, pions, tout, sauver…). */
(function () {
  'use strict';
  if (typeof tout !== 'function' || typeof panneauPion !== 'function') return;

  const css = `
  #fm { position: absolute; top: 10px; right: 10px; width: 410px; max-height: calc(100% - 20px); overflow-y: auto; z-index: 10000;   /* au-dessus de l'encadré de connexion (Ben, 10 déc.) */
    background: #fbfaf5; border: 1px solid #6b7a5a; border-radius: 10px; box-shadow: 0 8px 28px rgba(0,0,0,.35); font: 13px/1.35 system-ui, "Segoe UI", Arial, sans-serif; color: #1d2216; display: none; }
  #fm.ouvert { display: block; }
  #fm .fm-tete { display: flex; align-items: center; gap: 10px; padding: 10px 12px; color: #fff; border-radius: 9px 9px 0 0; cursor: move; user-select: none; position: sticky; top: 0; z-index: 1; }
  #fm.bleu .fm-tete { background: #0b3f8f; } #fm.rouge .fm-tete { background: #7d0b0b; }
  #fm .fm-tete .fm-nom { font-weight: 700; font-size: 15px; } #fm .fm-tete small { opacity: .85; display: block; font-size: 11.5px; }
  #fm .fm-tete .fm-x { margin-left: auto; background: rgba(255,255,255,.15); color: #fff; border: 1px solid rgba(255,255,255,.4); border-radius: 6px; width: 28px; height: 28px; font-size: 16px; cursor: pointer; }
  #fm .fm-sym { background: #fff; border-radius: 4px; padding: 2px 3px; display: flex; }
  #fm .fm-corps { padding: 10px 12px 12px; }
  #fm h4 { margin: 12px 0 6px; font-size: 11.5px; letter-spacing: .08em; text-transform: uppercase; color: #4b5a32; display: flex; align-items: center; gap: 6px; }
  #fm h4 .n { display: inline-flex; width: 20px; height: 20px; border-radius: 50%; background: #4b5a32; color: #fff; align-items: center; justify-content: center; font-size: 11px; letter-spacing: 0; }
  #fm h4 .st { margin-left: auto; letter-spacing: 0; text-transform: none; font-size: 11.5px; font-weight: 700; }
  #fm .st.fm-ok { color: #2e7d32; } #fm .st.fm-af { color: #b26a00; } #fm .st.fm-er { color: #b3261e; }
  #fm .fm-fam { font-size: 11px; color: #5c5f50; margin: 6px 0 3px; }
  #fm .fm-missions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
  #fm .fm-mi { border: 1.5px solid #c9c2a6; background: #fff; border-radius: 7px; padding: 6px 4px; cursor: pointer; text-align: center; font: inherit; font-size: 12px; font-weight: 600; line-height: 1.15; }
  #fm .fm-mi small { display: block; font-weight: 400; color: #6b6e60; font-size: 10.5px; margin-top: 2px; }
  #fm .fm-mi.off { border-left: 4px solid #c62828; } #fm .fm-mi.def { border-left: 4px solid #1565c0; } #fm .fm-mi.mvt, #fm .fm-mi.res { border-left: 4px solid #6d6d6d; }
  #fm .fm-mi:hover { background: #f3efdf; } #fm .fm-mi.on { background: #ffe08a; border-color: #b8860b; }
  #fm .fm-role { margin-top: 7px; padding: 7px 9px; background: #eef2e6; border-radius: 6px; font-size: 12.5px; }
  #fm .fm-dir { display: flex; align-items: center; gap: 14px; }
  #fm .rose { display: grid; grid-template-columns: 44px 44px 44px; grid-template-rows: 30px 30px 30px; gap: 3px; }
  #fm .rose button { font: inherit; font-size: 12px; font-weight: 700; border: 1.5px solid #c9c2a6; background: #fff; border-radius: 6px; cursor: pointer; }
  #fm .rose button.on { background: #ffe08a; border-color: #b8860b; }
  #fm .rose .c { grid-area: 2 / 2; display: flex; align-items: center; justify-content: center; font-size: 20px; color: #4b5a32; }
  #fm .fm-ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
  #fm .fm-val { font-weight: 700; margin-right: 4px; }
  #fm .fm-b { font: inherit; font-size: 12px; padding: 4px 9px; border: 1px solid #8d866b; background: #fff; border-radius: 6px; cursor: pointer; }
  #fm .fm-b.p { background: #4b5a32; color: #fff; border-color: #4b5a32; } #fm .fm-b:hover { filter: brightness(.95); }
  #fm .fm-aide { font-size: 11.5px; color: #5c5f50; margin-top: 3px; }
  #fm select { font: inherit; font-size: 12px; padding: 3px; }
  #fm .fm-err { margin-top: 10px; padding: 6px 9px; border-radius: 6px; background: #fdecea; color: #8a1c14; font-size: 12px; }
  #fm .fm-pied { display: flex; gap: 6px; justify-content: space-between; margin-top: 12px; padding-top: 10px; border-top: 1px dashed #c9c2a6; }
  #fm .fm-bandeau { padding: 10px 12px; display: flex; gap: 10px; align-items: center; background: #fff3c4; border-radius: 0 0 9px 9px; font-weight: 600; }
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const fm = document.createElement('div'); fm.id = 'fm';
  const cadre = document.getElementById('cartecadre'); if (!cadre) return; cadre.appendChild(fm);
  // la fenêtre se déplace en tirant sa tête
  let tire = null;
  fm.addEventListener('mousedown', e => { const t = e.target.closest('.fm-tete'); if (!t || e.target.closest('button')) return; const r = fm.getBoundingClientRect(), c = cadre.getBoundingClientRect(); tire = { dx: e.clientX - r.left, dy: e.clientY - r.top, c }; e.preventDefault(); });
  document.addEventListener('mousemove', e => { if (!tire) return; fm.style.left = Math.max(0, Math.min(tire.c.width - 60, e.clientX - tire.c.left - tire.dx)) + 'px'; fm.style.top = Math.max(0, Math.min(tire.c.height - 40, e.clientY - tire.c.top - tire.dy)) + 'px'; fm.style.right = 'auto'; });
  document.addEventListener('mouseup', () => { tire = null; });
  ['click', 'mousedown', 'wheel', 'dblclick'].forEach(t => fm.addEventListener(t, e => e.stopPropagation()));

  let fermee = null;   // brigade dont on a fermé la fenêtre (elle se rouvre au prochain choix)
  const FAM = [['off', 'Missions offensives'], ['def', 'Missions défensives'], ['autre', 'Autres']];
  const famDe = m => m.fam === 'mvt' || m.fam === 'res' ? 'autre' : m.fam;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const role = mi => ROLE_OBJECTIF[mi] ? `${libelleObjectif(mi)} : ${ROLE_OBJECTIF[mi]}` : TIENT_SUR_PLACE[mi] ? `Pas d'objectif : ${TIENT_SUR_PLACE[mi]}` : '';
  const brigadeChoisie = () => {
    if (!choisi) return null;
    const u = uniteDe(choisi.camp, choisi.id), p = pions(choisi.camp)[choisi.id];
    return u && (u.type === 'brigade' || u.type === 'rid' || u.type === 'rbd') && p && p.hex ? { u, p, reg: u.type !== 'brigade' } : null;
  };
  // RID et RBD (Ben, 10 déc.) : même fenêtre, avec leurs quatre missions, la direction et un objectif pour les missions qui bougent
  const MOBILES_REG = { 'Mouvement': "Se rend sur l'objectif au plus vite (30 km/h), en évitant le combat.", 'Reconnaissance': "Progresse vers l'objectif (20 km/h) et s'arrête au contact de l'ennemi.", 'Attaque': "Attaque en direction de l'objectif (10 km/h, 20 km/h pour le RBD) et combat ce qu'il trouve." };
  const FIXE_REG = "Tient sur place. Pour le RID, les tours sans combat ni feu organisent le terrain (bonus en défense).";
  function rendreReg(u, p, c) {
    const mi = p.mission || 'Défense', k = p.k ?? (c === 'bleu' ? 1 : 4);
    let s = '<div class="fm-corps">';
    s += etape(1, 'Mission', true, false, `<div class="fm-missions">${MISSIONS_REG.map(m => `<button class="fm-mi ${MOBILES_REG[m] ? (m === 'Attaque' ? 'off' : 'mvt') : 'def'}${m === mi ? ' on' : ''}" data-mi="${esc(m)}">${esc(m)}</button>`).join('')}</div><div class="fm-role">${esc(MOBILES_REG[mi] || FIXE_REG)}</div>`);
    const pos = { NO: '1 / 1', NE: '1 / 3', O: '2 / 1', E: '2 / 3', SO: '3 / 1', SE: '3 / 3' };
    s += etape(2, 'Direction', true, false, `<div class="fm-dir"><div class="rose">${COTES.map((n, i) => `<button data-k="${i}" class="${i === k ? 'on' : ''}" style="grid-area:${pos[n]}">${n}</button>`).join('')}<span class="c">⬢</span></div></div>`);
    if (MOBILES_REG[mi]) s += etape(3, 'Objectif', !!p.objectif, true, `<div class="fm-ligne"><span class="fm-val">${p.objectif || '—'}</span><button class="fm-b p" data-a="obj">Choisir sur la carte</button>${p.objectif ? '<button class="fm-b" data-a="obj-x">Effacer</button>' : ''}</div>${p.objectif ? '' : `<div class="fm-aide">Sans objectif, ${esc(u.nom)} reste sur place.</div>`}`);
    s += `<div class="fm-pied"><span><button class="fm-b" data-a="deplacer">Déplacer</button><button class="fm-b" data-a="retirer">Retirer du plateau</button></span><button class="fm-b p" data-a="ok">Valider</button></div></div>`;
    return s;
  }
  const CONSIGNE = { objectif: "Cliquez l'hexagone sur la carte.", fuseau: 'Peignez le fuseau : cliquez ou glissez sur les hexagones ; recliquez pour en retirer.',
    ligne: "Ligne finale : cliquez les hexagones dans l'ordre, d'un bout à l'autre.", axe: "Axe LOG : cliquez les hexagones de la BSD jusqu'à la brigade." };

  function etape(n, titre, ok, aFaire, corps) {
    const s = ok === true ? '<span class="st fm-ok">✓ fait</span>' : ok === 'err' ? '<span class="st fm-er">✗ à corriger</span>' : aFaire ? '<span class="st fm-af">à faire</span>' : '<span class="st">facultatif</span>';
    return `<h4><span class="n">${n}</span>${titre}${s}</h4>${corps}`;
  }
  function rendre() {
    const b = brigadeChoisie();
    if (!b || fermee === choisi.id) { fm.classList.remove('ouvert'); return; }
    const { u, p } = b, c = choisi.camp, mi = p.mission || (b.reg ? 'Défense' : 'Défense de zone'), M = MISSION[mi], k = p.k ?? (c === 'bleu' ? 1 : 4);
    fm.className = 'ouvert ' + c;
    const tete = `<div class="fm-tete"><span class="fm-sym">${miniSymbole(u, c)}</span><div><span class="fm-nom">${esc(u.nom)} · ${esc(mi)}</span><small>${esc(u.long)}${u.genre ? ' · ' + esc(u.genre) : ''} · ${b.reg ? 'en' : 'tête en'} ${p.hex}</small></div><button class="fm-x" title="Fermer">×</button></div>`;
    if (mode && CONSIGNE[mode]) {
      fm.innerHTML = tete + `<div class="fm-bandeau"><span style="flex:1">${CONSIGNE[mode]}</span><button class="fm-b p" data-a="fin">Terminer</button></div>`;
      brancher(u, p, c); return;
    }
    if (b.reg) { fm.innerHTML = tete + rendreReg(u, p, c); brancher(u, p, c); return; }
    const { err, avert } = controler(c);
    const miens = [...err.map(x => [x, 'err']), ...avert.map(x => [x, 'av'])].filter(([x]) => x.startsWith(u.nom + ' :') || x.includes(' ' + u.nom + ' '));
    const errSur = re => miens.some(([x, t]) => t === 'err' && re.test(x));
    let s = '<div class="fm-corps">';
    // 1. mission
    s += etape(1, 'Mission', true, false, FAM.map(([f, t]) => {
      const L = MISSIONS.filter(m => famDe(MISSION[m[0]]) === f);
      return `<div class="fm-fam">${t}</div><div class="fm-missions">${L.map(m => `<button class="fm-mi ${MISSION[m[0]].fam}${m[0] === mi ? ' on' : ''}" data-mi="${esc(m[0])}">${esc(m[0])}<small>${m[1]} × ${m[2]} hex.</small></button>`).join('')}</div>`;
    }).join('') + (role(mi) ? `<div class="fm-role">${esc(role(mi))}</div>` : ''));
    // 2. direction
    const pos = { NO: '1 / 1', NE: '1 / 3', O: '2 / 1', E: '2 / 3', SO: '3 / 1', SE: '3 / 3' };
    s += etape(2, 'Direction', true, false, `<div class="fm-dir"><div class="rose">${COTES.map((n, i) => `<button data-k="${i}" class="${i === k ? 'on' : ''}" style="grid-area:${pos[n]}">${n}</button>`).join('')}<span class="c">⬢</span></div><div class="fm-aide">Côté vers lequel la brigade fait face. Emprise : ${M.front} hexagones de front, ${M.prof} de profondeur. Raccourci : touche R.</div></div>`);
    let n = 3;
    // 3. objectif
    if (ROLE_OBJECTIF[mi]) {
      const lib = libelleObjectif(mi);
      s += etape(n++, lib, errSur(/hors du fuseau\./) ? 'err' : !!p.objectif, true, `<div class="fm-ligne"><span class="fm-val">${p.objectif || '—'}</span><button class="fm-b p" data-a="obj">Choisir sur la carte</button>${p.objectif ? '<button class="fm-b" data-a="obj-x">Effacer</button>' : ''}</div>`);
    }
    // ligne finale
    if (MISSIONS_LIGNE[mi]) {
      let h = '';
      if (mi === "Défense d'usure") h = `<div class="fm-ligne" style="margin-top:5px">Ligne atteinte à : <select data-a="horaire"><option value="">—</option>${Array.from({ length: NB_TOURS }, (_, i) => i + 1).map(t => `<option value="${t}" ${t === p.horaire ? 'selected' : ''}>${quandT(t)} (tour ${t})</option>`).join('')}</select></div>`;
      s += etape(n++, 'Ligne finale de défense', errSur(/ligne finale/) ? 'err' : (p.ligne || []).length > 0 && (mi !== "Défense d'usure" || !!p.horaire), true,
        `<div class="fm-ligne"><span class="fm-val">${(p.ligne || []).join(' ') || '—'}</span><button class="fm-b p" data-a="ligne">Tracer sur la carte</button>${(p.ligne || []).length ? '<button class="fm-b" data-a="ligne-x">Effacer</button>' : ''}</div>${h}<div class="fm-aide">${esc(MISSIONS_LIGNE[mi])}</div>`);
    }
    // fuseau
    s += etape(n++, 'Fuseau', errSur(/emprise déborde|fuseau hors du fuseau/) ? 'err' : (p.fuseau || []).length > 0, false,
      `<div class="fm-ligne"><span class="fm-val">${(p.fuseau || []).length} hex.</span><button class="fm-b p" data-a="fus-auto">Proposer</button><button class="fm-b" data-a="fus">Peindre sur la carte</button>${(p.fuseau || []).length ? '<button class="fm-b" data-a="fus-x">Effacer</button>' : ''}</div><div class="fm-aide">Le couloir dont la brigade ne sort pas. Sans fuseau, elle pourra aller où elle veut.</div>`);
    // axe LOG
    const arr = empriseBrigade(p.hex, k, mi, p.fuseau).arriere;
    s += etape(n++, 'Axe logistique', (p.axe || []).length && errSur(/n'arrive pas|ne part pas|axe LOG/) ? 'err' : (p.axe || []).length > 0, true,
      `<div class="fm-ligne"><span class="fm-val">${(p.axe || []).length} hex.</span><button class="fm-b p" data-a="axe-auto">Tracé automatique</button><button class="fm-b" data-a="axe">Tracer à la main</button>${(p.axe || []).length ? '<button class="fm-b" data-a="axe-x">Effacer</button>' : ''}</div><div class="fm-aide">De la BSD à l'hexagone arrière ${arr}, par routes ou plaines non boisées.</div>`);
    if (miens.length) s += `<div class="fm-err">${miens.map(([x]) => esc(x)).join('<br>')}</div>`;
    s += `<div class="fm-pied"><span><button class="fm-b" data-a="deplacer">Déplacer la brigade</button><button class="fm-b" data-a="retirer">Retirer du plateau</button></span><button class="fm-b p" data-a="ok">Valider</button></div></div>`;
    fm.innerHTML = tete + s;
    brancher(u, p, c);
  }
  function brancher(u, p, c) {
    const maj = ch => { pions(c)[u.id] = Object.assign(pions(c)[u.id] || {}, ch); sauver(); tout(); };
    const fermer = () => { fermee = u.id; mode = null; choisi = null; tout(); };
    fm.querySelector('.fm-x').onclick = fermer;
    fm.querySelectorAll('[data-mi]').forEach(b => b.onclick = () => maj(u.type === 'brigade' ? { mission: b.dataset.mi, axe: [] } : { mission: b.dataset.mi }));
    fm.querySelectorAll('.rose [data-k]').forEach(b => b.onclick = () => maj({ k: +b.dataset.k, axe: (p.axe || []).length ? [] : p.axe }));
    const A = {
      fin: () => { mode = null; tout(); },
      obj: () => { mode = 'objectif'; tout(); }, 'obj-x': () => maj({ objectif: null }),
      ligne: () => { mode = 'ligne'; tout(); }, 'ligne-x': () => maj({ ligne: [] }),
      fus: () => { mode = 'fuseau'; tout(); }, 'fus-x': () => maj({ fuseau: [] }), 'fus-auto': () => maj({ fuseau: fuseauAuto(p) }),
      axe: () => { mode = 'axe'; tout(); }, 'axe-x': () => maj({ axe: [] }),
      'axe-auto': () => { const ch = axeAuto(c, u, p); if (!ch) alerteMode("Pas de tracé possible : placez d'abord la BSD, ou aucun chemin valide n'existe."); else { mode = null; maj({ axe: ch }); } },
      deplacer: () => { choisi = { camp: c, id: u.id }; mode = null; fermee = u.id; tout(); alerteMode('Cliquez la nouvelle case de tête de la brigade.'); },
      retirer: () => { delete pions(c)[u.id]; mode = null; sauver(); tout(); },
      ok: fermer,
    };
    fm.querySelectorAll('[data-a]').forEach(b => { if (b.tagName === 'SELECT') b.onchange = () => maj({ horaire: b.value ? +b.value : null }); else if (A[b.dataset.a]) b.onclick = A[b.dataset.a]; });
  }

  // panneau de gauche : pour une brigade posée, un résumé et de quoi rouvrir la fenêtre
  const panneauPion0 = panneauPion;
  panneauPion = function () {
    panneauPion0.apply(this, arguments);
    const b = brigadeChoisie(); if (!b) return;
    const el = document.getElementById('fiche-pion'), { u, p } = b;
    el.innerHTML = b.reg ? `<b>${esc(u.long)}</b><br>Placé en <b>${p.hex}</b> · mission <b>${esc(p.mission || 'Défense')}</b>${p.objectif ? ` · objectif <b>${p.objectif}</b>` : ''}<br><button id="b-fm">Régler la mission…</button>`
      : `<b>${esc(u.long)}</b> · ${esc(u.genre)}<br>Placée en <b>${p.hex}</b> · mission <b>${esc(p.mission || 'Défense de zone')}</b><br><button id="b-fm">Régler la mission…</button>`;
    el.querySelector('#b-fm').onclick = () => { fermee = null; tout(); };
  };
  // la fenêtre suit chaque mise à jour de la page ; un nouveau choix de brigade la rouvre
  let dernier = null;
  const tout0 = tout;
  tout = function () {
    // « Déplacer » cache la fenêtre jusqu'à ce que la brigade soit reposée ; tout autre changement de choix la rouvre
    const cle = choisi ? choisi.camp + ':' + choisi.id + ':' + !!choisi.pose : null;
    if (cle !== dernier) { if (!(choisi && !choisi.pose && fermee === choisi.id)) fermee = null; dernier = cle; }
    tout0.apply(this, arguments); rendre();
  };
  rendre();
})();
