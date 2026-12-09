/* DIV.version : compte rendu de l'arbitre en fenêtre, par-dessus le plateau (9 déc., inspiré de Raspoutitsa).
   afficherCR(texte, appliquer) : texte = compte rendu reçu (le bloc SYNCHRO éventuel est ignoré à l'affichage) ;
   appliquer = fonction de mise à jour du plateau, lancée à la fermeture de la fenêtre (sans elle : simple relecture). */
(function () {
  'use strict';
  const css = `
  #cr-fond { position: fixed; inset: 0; background: rgba(10,14,10,.55); display: none; align-items: center; justify-content: center; z-index: 50; }
  #cr-fond.ouvert { display: flex; animation: crFondu .25s ease-out; }
  #cr-fen { width: min(860px, 96vw); max-height: 90vh; display: flex; flex-direction: column; background: #fbfbf7; border-radius: 12px; box-shadow: 0 18px 60px rgba(0,0,0,.45); overflow: hidden; animation: crMonte .3s ease-out; font-family: inherit; }
  #cr-tete { padding: 16px 22px 12px; background: #2d3a2e; color: #fff; }
  #cr-tete.bleu { background: #0b3f8f; } #cr-tete.rouge { background: #7d0b0b; } #cr-tete.renvoi { background: #b26a00; }
  #cr-tete .k { font-size: 11.5px; letter-spacing: .14em; text-transform: uppercase; opacity: .85; }
  #cr-tete h2 { margin: 2px 0 0; font-size: 21px; letter-spacing: .02em; }
  #cr-corps { overflow: auto; padding: 4px 24px 12px; font-size: 14.5px; line-height: 1.55; color: #1d231d; }
  #cr-corps h3 { margin: 16px 0 6px; font-size: 15px; text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 2px; text-decoration-color: #ef6c00; }
  #cr-corps h4 { margin: 10px 0 2px; font-size: 14px; color: #33402f; background: #eef0e6; padding: 3px 8px; border-radius: 4px; }
  #cr-corps ul { margin: 0; padding-left: 20px; } #cr-corps li { margin: 4px 0; }
  #cr-corps li.alerte { list-style: none; margin-left: -20px; padding: 8px 12px; border-left: 4px solid #c62828; background: #fdecea; border-radius: 6px; }
  #cr-corps li.bon { list-style: none; margin-left: -20px; padding: 6px 12px; border-left: 4px solid #2e7d32; background: #edf7ee; border-radius: 6px; }
  #cr-corps .gz { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
  #cr-corps .gz span { background: #eef0e6; border: 1px solid #d5d8cc; border-radius: 999px; padding: 2px 10px; font-size: 13px; }
  #cr-corps p { margin: 6px 0; }
  #cr-actes { display: flex; gap: 10px; justify-content: flex-end; padding: 10px 22px 16px; border-top: 1px solid #d5d8cc; }
  #cr-actes button { font: inherit; padding: 7px 16px; border-radius: 6px; border: 1px solid #9aa58a; background: #fff; cursor: pointer; }
  #cr-actes button.principal { background: #ef6c00; border-color: #c75a00; color: #fff; font-weight: 700; }
  @keyframes crFondu { from { opacity: 0; } } @keyframes crMonte { from { transform: translateY(18px); opacity: 0; } }`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const fond = document.createElement('div'); fond.id = 'cr-fond';
  fond.innerHTML = '<div id="cr-fen" role="dialog" aria-modal="true" aria-labelledby="cr-titre"><div id="cr-tete"></div><div id="cr-corps"></div><div id="cr-actes"><button id="cr-plus-tard">Plus tard</button><button id="cr-ok" class="principal"></button></div></div>';
  const monter = () => document.body.appendChild(fond);
  if (document.body) monter(); else document.addEventListener('DOMContentLoaded', monter);

  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const GRAS = new RegExp([
    'ALERTE', 'ÉVASION[^:—.]*', 'dé \\d+', '(?<![a-zà-ÿ])(?:réussite|échec|échouée?s?|réussie?s?|détruite?s?|neutralisée?s?|repoussée?|perdue?s?|capturée?s?|sans effet)(?![a-zà-ÿ])',
    '[−+-]\\s?\\d+(?:,\\d+)?\\s?%', '\\d+(?:,\\d+)?\\s?%', 'CAPOPS', 'victoire \\w+', 'prisonniers?'].join('|'), 'gi');
  const gras = t => esc(t).replace(GRAS, m => `<b>${m}</b>`);
  // le compte rendu du moteur : un titre, puis des sections (une ligne de titre suivie de puces « • »), et la ligne des jauges
  function rendre(texte) {
    const i = texte.indexOf('SYNCHRO'); let t = (i >= 0 ? texte.slice(0, i) : texte).trim();
    const L = t.split('\n'), premier = (L.shift() || '').trim();
    const m = premier.match(/^COMPTE RENDU (\S+) · (TOUR \d+)\s*\((.*)\)$/);
    const tete = m ? `<div class="k">Compte rendu · ${esc(m[2].toLowerCase())}</div><h2 id="cr-titre">${esc(m[3])}</h2>` : `<div class="k">Compte rendu</div><h2 id="cr-titre">${esc(premier)}</h2>`;
    let corps = '', ul = false;
    const fermer = () => { if (ul) { corps += '</ul>'; ul = false; } };
    for (const brut of L) {
      const x = brut.trim(); if (!x) { fermer(); continue; }
      if (/^Jauges\s*:/.test(x)) { fermer(); corps += '<h3>Jauges</h3><div class="gz">' + x.replace(/^Jauges\s*:\s*/, '').split(' · ').map(j => `<span>${gras(j)}</span>`).join('') + '</div>'; continue; }
      if (/^▸/.test(x)) { fermer(); corps += `<h4>${gras(x.replace(/^▸\s*/, ''))}</h4>`; continue; }
      if (/^[•\-–]\s*/.test(x)) {
        if (!ul) { corps += '<ul>'; ul = true; }
        const li = x.replace(/^[•\-–]\s*/, ''), cl = /^ALERTE|ÉVASION|détruit|capturé|neutralisé|recul forcé|notre attaque est repoussée|Flux logistique : interrompu/i.test(li) ? 'alerte' : /victoire|repoussée|tient/i.test(li) ? 'bon' : '';
        corps += `<li class="${cl}">${gras(li)}</li>`; continue;
      }
      fermer();
      corps += x.length < 60 && !/[.:]$/.test(x) ? `<h3>${esc(x)}</h3>` : `<p>${gras(x)}</p>`;
    }
    fermer();
    return { tete, corps, camp: m ? (/BLEU/i.test(m[1]) ? 'bleu' : /ROUGE/i.test(m[1]) ? 'rouge' : '') : '' };
  }
  let enCours = null;
  window.afficherCR = function (texte, appliquer, opts = {}) {
    const r = rendre(texte);
    const tete = document.getElementById('cr-tete'), corps = document.getElementById('cr-corps');
    tete.className = opts.renvoi ? 'renvoi' : r.camp; tete.innerHTML = opts.renvoi ? `<div class="k">Ordres renvoyés par l'arbitre</div><h2 id="cr-titre">À corriger et renvoyer</h2>` : r.tete;
    corps.innerHTML = r.corps || `<p>${gras(texte.split('SYNCHRO')[0])}</p>`; corps.scrollTop = 0;
    const ok = document.getElementById('cr-ok'), tard = document.getElementById('cr-plus-tard');
    ok.textContent = appliquer ? 'Compte rendu lu : mettre le plateau à jour' : 'Fermer';
    tard.style.display = appliquer && opts.plusTard !== false ? '' : 'none';
    enCours = { appliquer };
    ok.onclick = () => { fond.classList.remove('ouvert'); const f = enCours && enCours.appliquer; enCours = null; if (f) f(); if (opts.ensuite) opts.ensuite(); };
    tard.onclick = () => { fond.classList.remove('ouvert'); enCours = null; if (opts.plusTard) opts.plusTard(); };
    fond.classList.add('ouvert'); ok.focus();
  };
  window.fermerCR = () => fond.classList.remove('ouvert');
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && fond.classList.contains('ouvert') && !enCours) fond.classList.remove('ouvert'); });
})();
