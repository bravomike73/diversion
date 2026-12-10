/* DIV.version : aides de la page de mise en place (10 déc., demandes de Ben), communes aux plateaux de Tokmak et du Prut.
   - Bandeau d'étapes en haut du plateau, comme sur la page joueur : ① choisir un pion, ② cliquer sa case, ③ régler la mission (brigades),
     avec un bouton « Pion suivant » qui prend le prochain pion à placer dans l'ordre de bataille.
   - Bouton « Envoyer le déploiement » de la barre du haut (créé par div-reseau.js) grisé tant que les contrôles trouvent des erreurs.
   S'appuie sur les fonctions de la page (choisi, mode, pions, unites, controler, tout, GROUPES_OB…). */
(function () {
  'use strict';
  if (typeof tout !== 'function' || typeof controler !== 'function') return;

  const css = `
  #etapes { position: absolute; left: calc((100% - 430px) / 2); top: 0; transform: translateX(-50%); z-index: 7; display: flex; align-items: stretch; background: #fff; border-radius: 0 0 14px 14px; box-shadow: 0 4px 14px #0004; overflow: hidden; font-size: 12.5px; max-width: calc(100% - 460px); }
  #etapes:empty { display: none; }
  #etapes div { padding: 6px 13px; color: #888; white-space: nowrap; display: flex; align-items: center; gap: 8px; }
  #etapes .ok { color: #2e7d32; font-weight: 700; } #etapes .ici { background: #e65100; color: #fff; font-weight: 700; white-space: normal; }
  #etapes .pret { background: #e8f5e9; color: #2e7d32; font-weight: 700; white-space: normal; }
  #etapes button { font: inherit; font-weight: 700; padding: 3px 12px; border-radius: 12px; border: 0; background: #2e7d32; color: #fff; cursor: pointer; white-space: nowrap; }
  #etapes .ici button { background: #fff; color: #e65100; } #etapes button:hover { filter: brightness(.92); }
  #rn-dep.bloque { background: #8a8a80 !important; border-color: #c8c8c0 !important; cursor: not-allowed; }`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const cadre = document.getElementById('cartecadre'); if (!cadre) return;
  const et = document.createElement('div'); et.id = 'etapes'; cadre.appendChild(et);
  ['click', 'mousedown', 'wheel', 'dblclick'].forEach(t => et.addEventListener(t, e => e.stopPropagation()));

  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CONSIGNE = { objectif: "Cliquez l'objectif sur la carte", fuseau: 'Peignez le fuseau sur la carte', ligne: 'Tracez la ligne finale sur la carte', axe: "Tracez l'axe LOG, de la BSD à la brigade" };
  const ordreOB = typeof GROUPES_OB !== 'undefined' ? GROUPES_OB.flatMap(g => g[0].split(' ')) : [];
  /* Pions qui restent à placer, dans l'ordre de l'ordre de bataille (fortifications exclues : elles sont facultatives) */
  function aPlacer() {
    const c = camp(), Pn = pions(c), rang = t => { const i = ordreOB.indexOf(t); return i < 0 ? 99 : i; };
    return unites(c).filter(u => u.type !== 'fort' && !(Pn[u.id] && Pn[u.id].hex)).map((u, i) => [u, i]).sort((a, b) => rang(a[0].type) - rang(b[0].type) || a[1] - b[1]).map(x => x[0]);
  }
  function suivant() {
    const L = aPlacer(); if (!L.length) return;
    const u = L.find(x => !choisi || x.id !== choisi.id) || L[0];
    choisi = { camp: camp(), id: u.id }; mode = null; tout();
    const r = document.querySelector(`#liste .ob-u[data-id="${u.id}"]`); if (r) r.scrollIntoView({ block: 'nearest' });
  }

  function etapes() {
    const c = camp(), L = aPlacer(), { err } = controler(c);
    const bSuivant = L.length ? `<button data-a="suivant">Pion suivant : ${esc(L.find(x => !choisi || x.id !== choisi.id) ? L.find(x => !choisi || x.id !== choisi.id).nom : L[0].nom)}</button>` : '';
    let s;
    if (!choisi) {
      if (L.length) s = `<div class="ici">① Choisissez un pion dans l'ordre de bataille à gauche, ou ${bSuivant}</div><div>② Sa case</div><div>③ Sa mission</div>`;
      else if (err.length) s = `<div class="ok">Tous les pions sont placés</div><div class="ici">À corriger : ${esc(err[0])}</div>`;
      else s = `<div class="pret">Tous les pions sont placés, sans erreur : envoyez le déploiement.</div>`;
    } else {
      const u = uniteDe(choisi.camp, choisi.id), p = pions(choisi.camp)[choisi.id] || {}, bri = u.type === 'brigade';
      s = `<div class="ok">① ${esc(u.nom)}</div>`;
      if (!p.hex) s += `<div class="ici">② Cliquez sa case sur le plateau${u.type === 'bsd' ? ' (hexagone nord-ouest du bloc de 4)' : bri ? ' (hexagone de tête)' : ''}</div>${bri ? '<div>③ Sa mission</div>' : ''}`;
      else {
        s += `<div class="ok">② ${u.type === 'bsd' ? empriseBSD(p.hex).join(' ') : p.hex}</div>`;
        const siens = err.filter(x => x.startsWith(u.nom + ' :'));
        if (bri && mode && CONSIGNE[mode]) s += `<div class="ici">③ ${CONSIGNE[mode]}</div>`;
        else if (bri && siens.length) s += `<div class="ici">③ À corriger dans sa fenêtre : ${esc(siens[0].slice(u.nom.length + 2))}</div>${bSuivant ? `<div>${bSuivant}</div>` : ''}`;
        else s += `<div class="pret">${bri ? '③ ' + esc(p.mission || '') + ' · ' : ''}Placé ${bSuivant}</div>`;
      }
    }
    et.innerHTML = s;
    et.querySelectorAll('[data-a="suivant"]').forEach(b => b.onclick = suivant);
  }

  /* Bouton d'envoi de la barre du haut : grisé tant qu'il reste des erreurs */
  function majEnvoiDep() {
    const b = document.querySelector('#rn-dep-barre #rn-dep'); if (!b) return;
    const n = controler(camp()).err.length;
    b.classList.toggle('bloque', n > 0);
    b.title = n ? `${n} erreur(s) à corriger avant l'envoi (voir Contrôles, à gauche).` : '';
  }
  window.majEnvoiDep = majEnvoiDep;
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#rn-dep.bloque'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    if (typeof alerteMode === 'function') alerteMode(b.title);
  }, true);

  const tout0 = tout;
  tout = function () { tout0.apply(this, arguments); etapes(); majEnvoiDep(); };
  etapes();
})();
