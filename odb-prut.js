/* Ordres de bataille jouables sur le plateau du Prut (plateau ouvert, fiche plateaux/fiche-prut.md).
   Chaque camp choisit sa division ; elle est rangée dans compo.div de la mise en place (défaut : 3e DIV, 2e DIV de la Garde).
   Brigade : id (identifiant des pions), nom, long, num (chiffre du pion), org (appuis organiques affichés).
   - composition fixe : genre + regs [nom, arme, symbole] ;
   - composition au choix (Bleus) : mode 'mot' (3 inf. + 1 cav. = motorisée) ou 'meca' (= mécanisée), 2 + 2 = blindée ;
     regs [nom, 'inf' | 'cav', symbole], defaut = les 4 régiments retenus par défaut ; blindeRoue : blindée sur roues.
   Appuis : noms des pions divisionnaires ; {i} = numéro de la sous-unité. */
window.ODB_PRUT = {
  defaut: { bleu: '3', rouge: '2' },
  bleu: {
    '1': {
      nom: '1re Division', court: '1re DIV',
      brigades: [
        { id: 'b-27BIM', nom: '27e BIM', long: "27e brigade d'infanterie de montagne", num: '27', genre: 'motorisée',
          regs: [['4e RCh', 'cav', 'roue'], ['7e BCA', 'inf', 'moto'], ['13e BCA', 'inf', 'moto'], ['27e BCA', 'inf', 'moto']], org: [['93e RAM', 'art'], ['2e REG', 'gen']] },
        { id: 'b-9BIMa', nom: '9e BIMa', long: "9e brigade d'infanterie de marine", num: '9', mode: 'mot', types: 'Motorisée ou blindée', blindeRoue: true,
          regs: [['RICM', 'cav', 'roue'], ['1er RIMa', 'cav', 'roue'], ['2e RIMa', 'inf', 'moto'], ['3e RIMa', 'inf', 'moto'], ['126e RI', 'inf', 'moto']],
          defaut: ['RICM', '2e RIMa', '3e RIMa', '126e RI'], org: [['11e RAMa', 'art'], ['6e RG', 'gen']] },
        { id: 'b-7BB', nom: '7e BB', long: '7e brigade blindée', num: '7', mode: 'meca', types: 'Mécanisée ou blindée',
          regs: [['1er RCh', 'cav', 'blinde'], ['5e RD', 'cav', 'blinde'], ['1er RTir', 'inf', 'meca'], ['35e RI', 'inf', 'meca'], ['152e RI', 'inf', 'meca']],
          defaut: ['5e RD', '1er RTir', '35e RI', '152e RI'], org: [['68e RAA', 'art'], ['3e RG', 'gen']] },
      ],
      appuis: { pc: 'EM 1re DIV', bsd: 'BSD 1', rid: '1er RI', rbd: '3e RH', gam: '1er RHC', grm: '{i} / 2e RH', drone: '{i} / 61e RA', lru: '{i} / 1er RA',
        gen: '{i} / 19e RG', satcp: '{i} / 54e RA', samp: '1 / 1er RAA', ge: '{i} / 54e RT' },
    },
    '3': {
      nom: '3e Division', court: '3e DIV',
      brigades: [
        { id: 'b-11BP', nom: '11e BP', long: '11e brigade parachutiste', num: '11', genre: 'motorisée',
          regs: [['1er RHP', 'cav', 'roue'], ['1er RCP', 'inf', 'moto'], ['3e RPIMa', 'inf', 'moto'], ['8e RPIMa', 'inf', 'moto']], org: [['35e RAP', 'art'], ['17e RGP', 'gen']] },
        { id: 'b-6eBLB', nom: '6e BLB', long: '6e brigade légère blindée', num: '6', mode: 'mot', types: 'Motorisée ou blindée', blindeRoue: true,
          regs: [['1er RS', 'cav', 'roue'], ['1er REC', 'cav', 'roue'], ['2e REI', 'inf', 'meca'], ['13e DBLE', 'inf', 'moto'], ['21e RIMa', 'inf', 'moto']],
          defaut: ['1er REC', '2e REI', '13e DBLE', '21e RIMa'], org: [['3e RAMa', 'art'], ['1er REG', 'gen']] },
        { id: 'b-2eBB', nom: '2e BB', long: '2e brigade blindée', num: '2', mode: 'meca', types: 'Mécanisée ou blindée',
          regs: [['12e RC', 'cav', 'blinde'], ['501e RCC', 'cav', 'blinde'], ['16e BCP', 'inf', 'meca'], ['92e RI', 'inf', 'meca'], ['RMT', 'inf', 'meca']],
          defaut: ['12e RC', '16e BCP', '92e RI', 'RMT'], org: [['40e RA', 'art'], ['13e RG', 'gen']] },
      ],
      appuis: { pc: 'EM 3e DIV', bsd: 'BSD 3', rid: '2e REP', rbd: '5e RC', gam: '3e RHC', grm: '{i} / 2e RH', drone: '{i} / 61e RA', lru: '{i} / 1er RA',
        gen: '{i} / 31e RG', satcp: '{i} / 54e RA', samp: '1 / 1er RAA', ge: '{i} / 54e RT' },
    },
  },
  rouge: {
    '2': {
      nom: '2e DIV de la Garde « Tamanskaïa »', court: '2e DIV G',
      brigades: [
        { id: 'r-1RFMG', nom: '1er RFMG', long: '1er RFMG « Sébastopol »', num: '1', genre: 'motorisée',
          regs: [['Sébastopol 1', 'inf', 'moto'], ['Sébastopol 2', 'inf', 'moto'], ['Sébastopol 3', 'inf', 'moto'], ['Sébastopol 4', 'inf', 'moto']], org: [['Sébastopol ART', 'art'], ['Sébastopol GEN', 'gen']] },
        { id: 'r-15RFMG', nom: '15e RFMG', long: '15e RFMG « Chavlinski »', num: '15', genre: 'mécanisée',
          regs: [['Chavlinski 1', 'inf', 'meca'], ['Chavlinski 2', 'inf', 'meca'], ['Chavlinski 3', 'inf', 'meca'], ['Chavlinski 4', 'cav', 'blinde']], org: [['Chavlinski ART', 'art'], ['Chavlinski GEN', 'gen']] },
        { id: 'r-1RCG', nom: '1er RCG', long: '1er régiment de chars de la Garde', num: '1', genre: 'blindée',
          regs: [['1 / 1er Chars', 'cav', 'blinde'], ['2 / 1er Chars', 'cav', 'blinde'], ['3 / 1er Chars', 'cav', 'blinde'], ['4 / 1er Chars', 'inf', 'meca']], org: [['1er Chars / ART', 'art'], ['1er Chars / GEN', 'gen']] },
      ],
      appuis: { pc: 'EM 2e DIV G', bsd: 'BSD 2', rid: '331e VDV', rbd: '11e RCI', zarr: '{i} / 141e Rosg.', gam: '55e RIH', grm: '{i} / 136', drone: '{i} / 1174', lru: 'Simferopol {i}',
        gen: '{i} / 211', satcp: '{i} / 1117', samp: '4 / 1117', ge: '{i} / 47' },
    },
    '42': {
      nom: '42e DIV de la Garde « Evpatoria »', court: '42e DIV G',
      brigades: [
        { id: 'r-70RFMG', nom: '70e RFMG', long: '70e régiment de fusiliers motorisés de la Garde', num: '70', genre: 'mécanisée',
          regs: [['70 / 1', 'inf', 'meca'], ['70 / 2', 'inf', 'meca'], ['70 / 3', 'inf', 'meca'], ['70 / 4', 'cav', 'blinde']], org: [['70 / ART', 'art'], ['70 / GEN', 'gen']] },
        { id: 'r-71RFMG', nom: '71e RFMG', long: '71e régiment de fusiliers motorisés de la Garde', num: '71', genre: 'motorisée',
          regs: [['71 / 1', 'inf', 'moto'], ['71 / 2', 'inf', 'moto'], ['71 / 3', 'inf', 'moto'], ['71 / 4', 'inf', 'moto']], org: [['71 / ART', 'art'], ['71 / GEN', 'gen']] },
        { id: 'r-291RFMG', nom: '291e RFMG', long: '291e régiment de fusiliers motorisés de la Garde', num: '291', genre: 'motorisée',
          regs: [['291 / 1', 'inf', 'moto'], ['291 / 2', 'inf', 'moto'], ['291 / 3', 'inf', 'moto'], ['291 / 4', 'inf', 'moto']], org: [['291 / ART', 'art'], ['291 / GEN', 'gen']] },
      ],
      // pions divisionnaires validés par Ben (8 déc.) : ceux de la 2e DIV, sauf le PC, la BSD et les SGRM, déclinés pour la 42e
      // (les SGRM « 136 » se confondaient avec la 136e BFMG de renfort)
      appuis: { pc: 'EM 42e DIV G', bsd: 'BSD 42', rid: '331e VDV', rbd: '11e RCI', zarr: '{i} / 141e Rosg.', gam: '55e RIH', grm: '{i} / 42e Rens.', drone: '{i} / 1174', lru: 'Simferopol {i}',
        gen: '{i} / 211', satcp: '{i} / 1117', samp: '4 / 1117', ge: '{i} / 47' },
    },
  },
  // renforts de l'attaquant, quelle que soit sa division (4 brigades contre 3)
  renforts: {
    bleu: [],
    rouge: [
      { id: 'r-136', nom: '136e BFMG', long: '136e brigade de fusiliers motorisés de la Garde « Ouman-Berlin » (renfort)', num: '136', genre: 'mécanisée',
        regs: [['1 / 136e', 'inf', 'meca'], ['2 / 136e', 'inf', 'meca'], ['3 / 136e', 'inf', 'meca'], ['Chars / 136e', 'cav', 'blinde']], org: [['136e / ART', 'art'], ['136e / GEN', 'gen']] },
    ],
  },
};
