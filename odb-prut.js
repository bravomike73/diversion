/* Ordres de bataille jouables sur le plateau du Prut (plateau ouvert, fiche plateaux/fiche-prut.md).
   Chaque camp choisit sa division ; elle est rangée dans compo.div de la mise en place (défaut : 3e DIV, 2e division mécanisée de la Garde de Vostok).
   Rouges = Forces Vostok (pays imaginaire) : divisions v1 à v4, identifiants distincts des divisions bleues 1 et 3.
   Brigade : id (identifiant des pions), nom, long, num (chiffre du pion), org (appuis organiques affichés).
   - composition fixe : genre + regs [nom, arme, symbole] ;
   - composition au choix (Bleus) : mode 'mot' (3 inf. + 1 cav. = motorisée) ou 'meca' (= mécanisée), 2 + 2 = blindée ;
     regs [nom, 'inf' | 'cav', symbole], defaut = les 4 régiments retenus par défaut ; blindeRoue : blindée sur roues.
   Appuis : noms des pions divisionnaires ; {i} = numéro de la sous-unité, ou liste des noms quand la numérotation n'est pas continue. */
window.ODB_PRUT = {
  defaut: { bleu: '3', rouge: 'v2' },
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
    'v1': {
      nom: '1re division de chars de la Garde', court: '1re DCG',
      brigades: [
        { id: 'r-11BCG', nom: '11e BCG', long: '11e brigade de chars de la Garde', num: '11', genre: 'blindée',
          regs: [['111e BChG', 'cav', 'blinde'], ['112e BChG', 'cav', 'blinde'], ['113e BFMG', 'inf', 'meca'], ['114e BFMG', 'inf', 'meca']], org: [['117e BAA', 'art'], ['116e BG', 'gen']] },
        { id: 'r-12BCG', nom: '12e BCG', long: '12e brigade de chars de la Garde', num: '12', genre: 'blindée',
          regs: [['121e BChG', 'cav', 'blinde'], ['122e BChG', 'cav', 'blinde'], ['123e BFMG', 'inf', 'meca'], ['124e BFMG', 'inf', 'meca']], org: [['127e BAA', 'art'], ['126e BG', 'gen']] },
        { id: 'r-13BIMG', nom: '13e BIMG', long: '13e brigade d\'infanterie mécanisée de la Garde', num: '13', genre: 'mécanisée',
          regs: [['131e BFMG', 'inf', 'meca'], ['132e BFMG', 'inf', 'meca'], ['133e BFMG', 'inf', 'meca'], ['134e BChG', 'cav', 'blinde']], org: [['137e BAA', 'art'], ['136e BG', 'gen']] },
      ],
      appuis: { pc: 'EM 1re DCG', bsd: 'BSD 1', rid: '152e BIMot', rbd: '151e BCh', zarr: '14{i}e BDT', gam: '145e EAv', grm: '16{i}e CRD', drone: ['175e EDr', '176e EDr', '177e EDr'], lru: '17{i}e BLM',
        gen: '19{i}e CGL', satcp: '18{i}e BDSA', samp: '184e BMSA', ge: ['196e CGE', '197e CGE'] },
    },
    'v2': {
      nom: '2e division mécanisée de la Garde', court: '2e DMG',
      brigades: [
        { id: 'r-21BIMG', nom: '21e BIMG', long: '21e brigade d\'infanterie mécanisée de la Garde', num: '21', genre: 'mécanisée',
          regs: [['211e BFMG', 'inf', 'meca'], ['212e BFMG', 'inf', 'meca'], ['213e BFMG', 'inf', 'meca'], ['214e BChG', 'cav', 'blinde']], org: [['217e BAA', 'art'], ['216e BG', 'gen']] },
        { id: 'r-22BIMG', nom: '22e BIMG', long: '22e brigade d\'infanterie mécanisée de la Garde', num: '22', genre: 'mécanisée',
          regs: [['221e BFMG', 'inf', 'meca'], ['222e BFMG', 'inf', 'meca'], ['223e BFMG', 'inf', 'meca'], ['224e BChG', 'cav', 'blinde']], org: [['227e BAA', 'art'], ['226e BG', 'gen']] },
        { id: 'r-23BCG', nom: '23e BCG', long: '23e brigade de chars de la Garde', num: '23', genre: 'blindée',
          regs: [['231e BChG', 'cav', 'blinde'], ['232e BChG', 'cav', 'blinde'], ['233e BFMG', 'inf', 'meca'], ['234e BFMG', 'inf', 'meca']], org: [['237e BAA', 'art'], ['236e BG', 'gen']] },
      ],
      appuis: { pc: 'EM 2e DMG', bsd: 'BSD 2', rid: '252e BIMot', rbd: '251e BCh', zarr: '24{i}e BDT', gam: '245e EAv', grm: '26{i}e CRD', drone: ['275e EDr', '276e EDr', '277e EDr'], lru: '27{i}e BLM',
        gen: '29{i}e CGL', satcp: '28{i}e BDSA', samp: '284e BMSA', ge: ['296e CGE', '297e CGE'] },
    },
    'v3': {
      nom: '3e division motorisée', court: '3e DM',
      brigades: [
        { id: 'r-31BIMot', nom: '31e BIMot', long: '31e brigade d\'infanterie motorisée', num: '31', genre: 'motorisée',
          regs: [['311e BIMot', 'inf', 'moto'], ['312e BIMot', 'inf', 'moto'], ['313e BIMot', 'inf', 'moto'], ['314e BCh', 'cav', 'blinde']], org: [['317e BAA', 'art'], ['316e BG', 'gen']] },
        { id: 'r-32BIM', nom: '32e BIM', long: '32e brigade d\'infanterie mécanisée', num: '32', genre: 'mécanisée',
          regs: [['321e BFM', 'inf', 'meca'], ['322e BFM', 'inf', 'meca'], ['323e BFM', 'inf', 'meca'], ['324e BCh', 'cav', 'blinde']], org: [['327e BAA', 'art'], ['326e BG', 'gen']] },
        { id: 'r-33BC', nom: '33e BC', long: '33e brigade de chars', num: '33', genre: 'blindée',
          regs: [['331e BCh', 'cav', 'blinde'], ['332e BCh', 'cav', 'blinde'], ['333e BIMot', 'inf', 'moto'], ['334e BIMot', 'inf', 'moto']], org: [['337e BAA', 'art'], ['336e BG', 'gen']] },
      ],
      appuis: { pc: 'EM 3e DM', bsd: 'BSD 3', rid: '352e BIMot', rbd: '351e BCh', zarr: '34{i}e BDT', gam: '345e EAv', grm: '36{i}e CRD', drone: ['375e EDr', '376e EDr', '377e EDr'], lru: '37{i}e BLM',
        gen: '39{i}e CGL', satcp: '38{i}e BDSA', samp: '384e BMSA', ge: ['396e CGE', '397e CGE'] },
    },
    'v4': {
      nom: '4e division d\'infanterie', court: '4e DI',
      brigades: [
        { id: 'r-41BIMot', nom: '41e BIMot', long: '41e brigade d\'infanterie motorisée', num: '41', genre: 'motorisée',
          regs: [['411e BIMot', 'inf', 'moto'], ['412e BIMot', 'inf', 'moto'], ['413e BIMot', 'inf', 'moto'], ['414e BCh', 'cav', 'blinde']], org: [['417e BAA', 'art'], ['416e BG', 'gen']] },
        { id: 'r-42BIMot', nom: '42e BIMot', long: '42e brigade d\'infanterie motorisée', num: '42', genre: 'motorisée',
          regs: [['421e BIMot', 'inf', 'moto'], ['422e BIMot', 'inf', 'moto'], ['423e BIMot', 'inf', 'moto'], ['424e BCh', 'cav', 'blinde']], org: [['427e BAA', 'art'], ['426e BG', 'gen']] },
        { id: 'r-43BIMot', nom: '43e BIMot', long: '43e brigade d\'infanterie motorisée', num: '43', genre: 'motorisée',
          regs: [['431e BIMot', 'inf', 'moto'], ['432e BIMot', 'inf', 'moto'], ['433e BIMot', 'inf', 'moto'], ['434e BCh', 'cav', 'blinde']], org: [['437e BAA', 'art'], ['436e BG', 'gen']] },
      ],
      appuis: { pc: 'EM 4e DI', bsd: 'BSD 4', rid: '452e BIMot', rbd: '451e BCh', zarr: '44{i}e BDT', gam: '445e EAv', grm: '46{i}e CRD', drone: ['475e EDr', '476e EDr', '477e EDr'], lru: '47{i}e BLM',
        gen: '49{i}e CGL', satcp: '48{i}e BDSA', samp: '484e BMSA', ge: ['496e CGE', '497e CGE'] },
    },
  },
  // renforts de l'attaquant, quelle que soit sa division (4 brigades contre 3) ; Prut : toujours la 66e brigade de chars
  renforts: {
    bleu: [],
    rouge: [
      { id: 'r-66BC', nom: '66e BC', long: '66e brigade de chars (renfort)', num: '66', genre: 'blindée',
          regs: [['661e BCh', 'cav', 'blinde'], ['662e BCh', 'cav', 'blinde'], ['663e BIMot', 'inf', 'moto'], ['664e BIMot', 'inf', 'moto']], org: [['667e BAA', 'art'], ['666e BG', 'gen']] },
    ],
  },
};
