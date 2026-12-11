/* Interface du simulateur : onglets, curseurs, scénarios types, graphique, comparaison, objectif. */
(function () {
  'use strict';
  const M = window.DetteModel;
  const fr = (x, d = 1) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sign = (x, d = 1) => (x > 0 ? '+' : x < 0 ? '−' : '') + fr(Math.abs(x), d);
  const $ = id => document.getElementById(id);
  const YMAX = 2040;

  // ---------- Définition des réglages ----------
  // type : range (par défaut), choice (boutons), toggle (case), year (curseur d'année, valeur min = « aucune »)
  const C = {
    // Point de départ
    dette0: { label: 'Dette / PIB de départ', min: 60, max: 200, step: 0.1, fmt: v => fr(v) + ' %',
      hint: "Dette publique fin 2026 : 119,3 % du PIB (PLF 2027). Plus elle est lourde, plus le seuil de 0,6 baisse (slide 4)." },
    deficitPrim: { label: 'Déficit hors intérêts', min: 0, max: 6, step: 0.1, fmt: v => fr(v) + ' % du PIB',
      hint: "Déficit avant de payer les intérêts de la dette : environ 2,7 % du PIB en 2026." },
    croissance: { label: 'Croissance réelle tendancielle', min: -1, max: 3, step: 0.1, fmt: v => fr(v) + ' %/an',
      hint: "Croissance hors inflation sans le plan : environ 0,6 % par an (Banque de France)." },
    inflation: { label: 'Inflation', min: 0, max: 5, step: 0.1, fmt: v => fr(v) + ' %/an',
      hint: "Plus d'inflation fait grossir le PIB en euros, donc allège le poids de la dette." },
    partImpots: { label: 'Part des impôts dans le PIB perdu', min: 0.3, max: 0.6, step: 0.01, fmt: v => fr(v, 2),
      hint: "Pour 1 € de PIB perdu, l'État perd environ 0,5 € de recettes (OCDE). C'est le 0,5 des slides 2 et 3." },
    // Plan
    effort: { label: 'Effort ajouté chaque année', min: 0, max: 2, step: 0.1,
      fmt: v => fr(v) + ' pt de PIB (≈ ' + fr(v / 100 * M.PIB_2026_MDS, 0) + ' Md€)',
      hint: "0,5 point par an, c'est environ 15 Md€ d'économies en plus chaque année." },
    duree: { label: 'Pendant', min: 0, max: 10, step: 0.5, fmt: v => fr(v, v % 1 ? 1 : 0) + ' ans',
      hint: "Après cette durée, on n'ajoute plus de marche mais on garde le niveau atteint (slide 13)." },
    mixImpots: { label: 'Impôts sur l\'épargne', min: 0, max: 100, step: 5, mix: true, compact: true,
      hint: "k ≈ 0,77 en temps normal, 0,61 en crise : un impôt est en partie payé sur l'épargne (slide 7)." },
    mixSalaires: { label: 'Salaires et achats publics', min: 0, max: 100, step: 5, mix: true, compact: true,
      hint: "k ≈ 0,46 en temps normal, 1,49 en crise (slide 7)." },
    mixPrestations: { label: 'Prestations sociales', min: 0, max: 100, step: 5, mix: true, compact: true,
      hint: "k ≈ 1,00 en temps normal, 2,70 en crise : chaque euro retiré est presque entièrement dépensé en moins (slide 7)." },
    mixInvestPub: { label: 'Baisse de l\'investissement public', min: 0, max: 100, step: 5, mix: true, compact: true,
      hint: "k ≈ 1,48 en temps normal, 2,29 en crise (slide 7)." },
    vitesse: { label: 'Surcoût d\'un effort rapide', min: 0, max: 1, step: 0.05, fmt: v => '+' + fr(v * 100, 0) + ' % de k par 0,5 pt',
      hint: "Au-delà de 0,5 pt par an, chaque demi-point en plus fait monter k. Par défaut, à 1 pt par an, k est multiplié par 1,5." },
    abandonAnnee: { type: 'year', label: 'On revient sur l\'effort en', min: 2026, max: YMAX, step: 1, none: 'jamais',
      hint: "À partir de cette année, les économies sont annulées et le plan perd sa crédibilité (slide 8)." },
    abandonCicatrice: { label: 'Part de la perte de PIB qui reste', min: 0, max: 1, step: 0.05, fmt: v => fr(v * 100, 0) + ' %',
      hint: "Slide 8 : « revenir sur l'effort n'efface pas la perte ». 100 % = toute la perte reste ; 0 % = le PIB revient entièrement." },
    abandonDefiance: { label: 'Coût de la crédibilité perdue', min: 0, max: 2, step: 0.1, fmt: v => '+' + fr(v) + ' pt de taux',
      hint: "Hausse du taux d'emprunt quand un plan annoncé est abandonné." },
    // Conjoncture
    conjoncture: { label: 'État de l\'économie', min: -0.5, max: 1, step: 0.01,
      fmt: v => v < -0.15 ? 'reprise' : v < 0.15 ? 'normale' : v < 0.6 ? 'faible' : 'crise', scale: ['reprise', 'normale', 'crise'],
      hint: "De la reprise (k divisé par deux) à la crise (k de crise de la slide 7). Le même effort coûte plus cher quand l'économie va mal (slide 6)." },
    hysteresis: { label: 'Cicatrice (hystérèse)', min: 0, max: 0.05, step: 0.005, fmt: v => fr(v, 3),
      hint: "PIB perdu en plus chaque année, par unité d'effort : chômeurs qui décrochent, investissements jamais faits (slide 8). 0,03 dans le scénario très mauvais." },
    // Investissement
    investMds: { label: 'Investissement public en plus', min: 0, max: 40, step: 1, fmt: v => fr(v, 0) + ' Md€/an',
      hint: "Dépense supplémentaire chaque année, en plus du plan d'économies (slides 10 et 11)." },
    investType: { type: 'choice', label: 'Ce qu\'on finance', options: [['infra', 'Infrastructures'], ['recherche', 'Recherche'], ['courant', 'Dépenses courantes']],
      hint: "Infrastructures : l'effet monte puis plafonne. Recherche : il continue de grandir. Dépenses courantes : effet faible, qui ne s'accumule pas (slide 11)." },
    investK: { label: 'Qualité des projets', min: 0.2, max: 3, step: 0.1, fmt: v => fr(v) + ' € de PIB par €',
      hint: "PIB gagné à terme pour 1 € investi chaque année en infrastructures : 2,6 si l'État investit bien, 0,7 sinon (FMI, slide 11)." },
    investDelai: { label: 'Délai avant le plein effet', min: 1, max: 5, step: 1, fmt: v => fr(v, 0) + (v > 1 ? ' ans' : ' an'),
      hint: "Un réseau ou un équipement met plusieurs années à produire." },
    // Marchés et taux
    tauxZone0: { label: 'Taux de la zone euro, 2026', min: 0, max: 6, step: 0.1, fmt: v => fr(v) + ' %',
      hint: "Part du taux moyen de la dette commune à la zone euro (taux de la BCE, emprunts allemands…)." },
    tauxZoneFin: { label: 'Taux de la zone euro, dans 5 ans', min: 0, max: 6, step: 0.1, fmt: v => fr(v) + ' %',
      hint: "Le taux moyen remonte à mesure que les anciens emprunts bon marché sont remplacés." },
    ecartFr0: { label: 'Écart propre à la France, 2026', min: 0, max: 3, step: 0.05, fmt: v => '+' + fr(v, 2) + ' pt',
      hint: "Ce que la France paie en plus de la zone euro, à cause de sa dette et de son déficit." },
    ecartFrFin: { label: 'Écart propre à la France, dans 5 ans', min: 0, max: 3, step: 0.05, fmt: v => '+' + fr(v, 2) + ' pt',
      hint: "Écart de base, avant les réactions des marchés ci-dessous." },
    maturite: { label: 'Durée moyenne de la dette', min: 3, max: 15, step: 1, fmt: v => fr(v, 0) + ' ans',
      hint: "Plus elle est longue, plus une hausse des taux met du temps à peser." },
    primeDette: { label: 'Réaction à la dette', min: 0, max: 0.1, step: 0.005, fmt: v => '+' + fr(v, 3) + ' pt par point',
      hint: "Hausse du taux par point de dette au-dessus du niveau de départ." },
    primeDeficit: { label: 'Réaction au déficit', min: 0, max: 0.3, step: 0.01, fmt: v => '+' + fr(v, 2) + ' pt par point',
      hint: "Hausse du taux par point de déficit au-dessus de 3 % : un budget qui rassure fait baisser la prime, un budget qui dérape la fait monter. 0 par défaut." },
    confiance: { label: 'Bonus d\'un plan crédible', min: 0, max: 0.5, step: 0.05, fmt: v => '−' + fr(v, 2) + ' pt',
      hint: "Baisse du taux obtenue en trois ans tant qu'un plan d'économies est tenu." },
    defiance: { label: 'Défiance des marchés', min: 0, max: 2, step: 0.1, fmt: v => '+' + fr(v) + ' pt',
      hint: "Hausse du taux à partir de la 2e année si les marchés s'inquiètent. 1 point dans « marchés inquiets » et « sans plan »." },
    filetBCE: { type: 'toggle', label: 'Filet de la BCE',
      text: 'La BCE plafonne la hausse du taux tant que le plan est tenu',
      hint: "Outil anti-panique de la BCE : il limite l'écart de taux d'un pays, sous condition de respecter les règles budgétaires européennes." },
    filetPlafond: { label: 'Plafond du filet', min: 0, max: 2, step: 0.1, fmt: v => '+' + fr(v) + ' pt maximum',
      hint: "Hausse maximale du taux quand le filet est actif." },
    // Événements
    reprise: { label: 'Reprise de la croissance', min: 0, max: 1.5, step: 0.1, fmt: v => v > 0 ? '+' + fr(v) + ' pt/an' : 'aucune',
      hint: "Croissance en plus pendant la reprise. +0,9 pt dans le scénario très bon." },
    repriseDebut: { label: 'Elle commence en', min: 2027, max: YMAX, step: 1, fmt: v => String(v),
      hint: "Une reprise tardive aide beaucoup moins qu'une reprise précoce." },
    repriseDuree: { label: 'Elle dure', min: 1, max: 15, step: 1, fmt: v => v >= 15 ? 'jusqu\'au bout' : fr(v, 0) + (v > 1 ? ' ans' : ' an'),
      hint: "Nombre d'années de croissance en plus." },
    repriseK: { label: 'k pendant la reprise', min: 0.5, max: 1, step: 0.05, fmt: v => '×' + fr(v, 2),
      hint: "Les marches d'effort posées pendant la reprise coûtent moins de PIB (slide 6)." },
    criseAnnee: { type: 'year', label: 'Une crise en', min: 2026, max: YMAX, step: 1, none: 'aucune',
      hint: "Récession à une date donnée : le PIB baisse, les recettes aussi, et les marches posées pendant la crise ont un k de crise." },
    criseGravite: { label: 'PIB perdu par la crise', min: 0.5, max: 6, step: 0.5, fmt: v => '−' + fr(v) + ' %',
      hint: "La crise de 2009 a fait perdre près de 3 % de PIB à la France." },
    criseDuree: { label: 'Durée de la crise', min: 1, max: 3, step: 1, fmt: v => fr(v, 0) + (v > 1 ? ' ans' : ' an'),
      hint: "Années pendant lesquelles l'économie est en crise." },
    criseRebond: { label: 'Rebond après la crise', min: 0, max: 1, step: 0.05, fmt: v => fr(v * 100, 0) + ' % rattrapés',
      hint: "Part du PIB perdu qui revient dans les 3 ans qui suivent." },
    autresPays: { label: 'Les voisins serrent aussi', min: 0, max: 3, step: 0.1, fmt: v => v > 0 ? '−' + fr(v) + ' % de PIB' : 'non',
      hint: "Si les autres pays de la zone euro réduisent leur déficit en même temps, la France exporte moins. Selon House et al., cela a ajouté environ 8 points de dette à un pays typique après 2010." },
    bce: { label: 'Réaction de la BCE', min: -1, max: 1, step: 0.1,
      fmt: v => v > 0.05 ? 'compense' : v < -0.05 ? 'resserre' : 'neutre', scale: ['resserre', 'neutre', 'compense'],
      hint: "Si la BCE baisse ses taux pour compenser, k baisse et la dette coûte moins cher (le « coup de pouce » du Canada ou des pays nordiques). Si elle resserre, c'est l'inverse." },
    horizon: { type: 'choice', label: 'Horizon', options: [[10, 'jusqu\'en 2036'], [15, 'jusqu\'en 2041']],
      hint: "Au-delà de 10 ans, les projections deviennent fragiles." }
  };

  const EXPLORER = [
    ['Le plan', ['effort', 'duree']],
    ['Où on réduit', ['mixImpots', 'mixSalaires', 'mixPrestations', 'mixInvestPub']],
    ['Le contexte', ['conjoncture', 'bce']],
    ['L\'investissement', ['investMds', 'investType']],
    ['Les événements', ['reprise', 'criseAnnee', 'abandonAnnee']]
  ];
  const GROUPS = [
    { title: 'Point de départ', note: 'La situation de la France fin 2026.',
      parts: [[null, ['dette0', 'deficitPrim', 'croissance', 'inflation', 'partImpots']]] },
    { title: 'Le plan d\'économies', note: 'Chaque année, on ajoute une « marche » d\'effort, puis on reste à ce niveau.', open: true, kbox: true,
      parts: [[null, ['effort', 'duree', 'vitesse']], ['Où on réduit', ['mixImpots', 'mixSalaires', 'mixPrestations', 'mixInvestPub']],
              ['Et si on ne tient pas ?', ['abandonAnnee', 'abandonCicatrice', 'abandonDefiance']]] },
    { title: 'La conjoncture', note: 'Le même effort coûte plus cher quand l\'économie va mal (slide 6).',
      parts: [[null, ['conjoncture', 'hysteresis']]] },
    { title: 'L\'investissement', note: 'Investir ajoute du PIB, qui rapporte des impôts (slides 10 et 11).',
      parts: [[null, ['investMds', 'investType', 'investK', 'investDelai']]] },
    { title: 'Les marchés et les taux', note: 'Taux d\'emprunt = taux de la zone euro + écart propre à la France.',
      parts: [['Taux', ['tauxZone0', 'tauxZoneFin', 'ecartFr0', 'ecartFrFin', 'maturite']],
              ['Réaction des marchés', ['primeDette', 'primeDeficit', 'confiance', 'defiance']],
              ['Filet de la BCE', ['filetBCE', 'filetPlafond']]] },
    { title: 'Les événements', note: 'Ce qui peut arriver pendant le plan, en France et autour.',
      parts: [['Reprise', ['reprise', 'repriseDebut', 'repriseDuree', 'repriseK']],
              ['Crise', ['criseAnnee', 'criseGravite', 'criseDuree', 'criseRebond']],
              ['Europe', ['autresPays', 'bce']]] },
    { title: 'Affichage', note: '', parts: [[null, ['horizon']]] }
  ];

  // ---------- État ----------
  let state = Object.assign({}, M.DEFAULTS);
  let activePreset = 'raisonnable';
  let scenA = null;            // paramètres du scénario A (onglet Comparer)
  let tab = 'explorer';
  const MIX = ['mixImpots', 'mixSalaires', 'mixPrestations', 'mixInvestPub'];
  const STRINGS = ['investType'];

  function readURL() {
    const q = new URLSearchParams(location.search);
    if (q.has('s') && M.PRESETS[q.get('s')]) state = Object.assign({}, M.DEFAULTS, M.PRESETS[q.get('s')].params);
    let found = false;
    for (const k of Object.keys(M.DEFAULTS)) {
      if (!q.has(k)) continue;
      if (STRINGS.includes(k)) { state[k] = q.get(k); found = true; continue; }
      const v = parseFloat(q.get(k)); if (!isNaN(v)) { state[k] = v; found = true; }
    }
    if (q.has('s') && M.PRESETS[q.get('s')]) activePreset = q.get('s');
    else if (found) activePreset = null;
    const h = location.hash.slice(1);
    if (['explorer', 'avance', 'comparer', 'objectif', 'comment'].includes(h)) tab = h;
  }
  function writeURL() {
    const q = new URLSearchParams();
    for (const k of Object.keys(M.DEFAULTS)) {
      if (k === 'kEchelle' || state[k] === M.DEFAULTS[k]) continue;
      q.set(k, typeof state[k] === 'number' ? +state[k].toFixed(5) : state[k]);
    }
    if (activePreset) q.set('s', activePreset);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + '#' + tab);
  }

  // ---------- Réglages ----------
  function mixPct(id) {
    const tot = MIX.reduce((a, k) => a + Math.max(0, state[k]), 0);
    return tot > 0 ? Math.round(state[id] / tot * 100) : 25;
  }
  function valueText(id) {
    const c = C[id], v = state[id];
    if (c.mix) return mixPct(id) + ' %';
    if (c.type === 'year') return v > 0 ? String(v) : c.none;
    if (c.type === 'choice' || c.type === 'toggle') return '';
    return c.fmt(v);
  }
  function ctrlHTML(id, where) {
    const c = C[id], uid = where + '-' + id;
    const info = `<button type="button" class="info" aria-label="Explication" data-hint="${uid}">ⓘ</button>`;
    let input = '';
    if (c.type === 'choice') {
      input = `<div class="choice" data-id="${id}">${c.options.map(([v, t]) => `<button type="button" data-val="${v}">${t}</button>`).join('')}</div>`;
    } else if (c.type === 'toggle') {
      input = `<label class="toggle"><input type="checkbox" data-id="${id}" id="${uid}"> ${c.text}</label>`;
    } else {
      const scale = c.scale ? `<div class="scale">${c.scale.map(s => `<span>${s}</span>`).join('')}</div>` : '';
      input = `<input type="range" data-id="${id}" id="${uid}" min="${c.min}" max="${c.max}" step="${c.step}">${scale}`;
    }
    const lab = c.type === 'choice' ? `<span class="lbl">${c.label}</span>` : `<label for="${uid}">${c.label}</label>`;
    return `<div class="ctrl${c.compact ? ' compact' : ''}"><div class="ctrl-head"><span>${lab}${info}</span><span class="val" data-val-of="${id}"></span></div>
      ${input}<p class="hint" id="h-${uid}" hidden>${c.hint}</p></div>`;
  }
  function buildExplorer() {
    $('g-explorer').innerHTML = '<div class="kbox" data-kbox></div>' +
      EXPLORER.map(([t, ids]) => `<div class="subhead">${t}</div>` + ids.map(id => ctrlHTML(id, 'x')).join('')).join('');
  }
  function buildAvance() {
    $('g-avance').innerHTML = GROUPS.map(g =>
      `<details class="group"${g.open ? ' open' : ''}><summary>${g.title}</summary>${g.note ? `<p class="group-note">${g.note}</p>` : ''}` +
      (g.kbox ? '<div class="kbox" data-kbox></div>' : '') +
      g.parts.map(([t, ids]) => (t ? `<div class="subhead">${t}</div>` : '') + ids.map(id => ctrlHTML(id, 'a')).join('')).join('') +
      '</details>').join('');
  }
  function bindControls(root) {
    root.addEventListener('input', ev => {
      const el = ev.target, id = el.dataset && el.dataset.id;
      if (!id || !C[id]) return;
      if (C[id].type === 'toggle') state[id] = el.checked ? 1 : 0;
      else {
        let v = parseFloat(el.value);
        if (C[id].type === 'year' && v <= C[id].min) v = 0;
        state[id] = v;
      }
      activePreset = null; update();
    });
    root.addEventListener('click', ev => {
      const info = ev.target.closest('.info');
      if (info) { ev.preventDefault(); const h = $('h-' + info.dataset.hint); h.hidden = !h.hidden; return; }
      const opt = ev.target.closest('.choice button');
      if (opt) {
        const id = opt.parentElement.dataset.id, raw = opt.dataset.val;
        state[id] = STRINGS.includes(id) ? raw : parseFloat(raw);
        activePreset = null; update();
      }
      const go = ev.target.closest('[data-goto]');
      if (go) { ev.preventDefault(); setTab(go.dataset.goto); }
    });
  }
  function syncControls() {
    document.querySelectorAll('[data-id]').forEach(el => {
      const id = el.dataset.id, c = C[id];
      if (c.type === 'choice') el.querySelectorAll('button').forEach(b => b.classList.toggle('on', String(state[id]) === b.dataset.val));
      else if (c.type === 'toggle') el.checked = !!state[id];
      else if (document.activeElement !== el) el.value = c.type === 'year' && !state[id] ? c.min : state[id];
    });
    document.querySelectorAll('[data-val-of]').forEach(el => { el.textContent = valueText(el.dataset.valOf); });
  }

  // ---------- Scénarios types ----------
  const KEEP = ['dette0', 'deficitPrim', 'croissance', 'inflation', 'partImpots', 'tauxZone0', 'tauxZoneFin', 'ecartFr0', 'ecartFrFin', 'maturite', 'horizon'];
  function buildPresets() {
    $('presets').innerHTML = Object.entries(M.PRESETS).map(([k, p]) => `<button type="button" data-key="${k}">${p.label}</button>`).join('');
    $('presets').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      // Un scénario remplace tout, sauf le point de départ et les taux de base choisis par l'utilisateur.
      const keep = {}; KEEP.forEach(k => keep[k] = state[k]);
      state = Object.assign({}, M.DEFAULTS, M.PRESETS[b.dataset.key].params, keep);
      activePreset = b.dataset.key; update();
    });
  }

  // ---------- Simulations de référence ----------
  function baseOf(s) { const o = {}; KEEP.concat(['primeDette', 'primeDeficit']).forEach(k => o[k] = s[k]); return o; }
  function runAll() {
    const cur = M.simulate(state);
    const base = baseOf(state);
    const ref = M.simulate(Object.assign({}, M.DEFAULTS, base));
    const sans = M.simulate(Object.assign({}, M.DEFAULTS, base, M.PRESETS.sansPlan.params,
      { reprise: state.reprise, repriseDebut: state.repriseDebut, repriseDuree: state.repriseDuree,
        criseAnnee: state.criseAnnee, criseGravite: state.criseGravite, criseDuree: state.criseDuree, criseRebond: state.criseRebond,
        autresPays: state.autresPays, bce: state.bce }));
    const a = scenA ? M.simulate(Object.assign({}, scenA, { horizon: state.horizon })) : null;
    let band = null;
    if ($('band').checked) band = [M.simulate(Object.assign({}, state, { kEchelle: 0.7 })), M.simulate(Object.assign({}, state, { kEchelle: 1.3 }))];
    return { cur, ref, sans, a, band };
  }

  // ---------- Graphique (SVG) ----------
  const chartEl = $('chart');
  let W = 640, H = 340, lastRuns = null;
  const L = 48, R = 112, T = 16, B = 30;
  function drawChart(runs) {
    lastRuns = runs;
    const { cur, ref, sans, a, band } = runs;
    W = Math.max(340, Math.min(720, chartEl.clientWidth || 640));
    H = W < 500 ? 300 : 340;
    const n = cur.years.length - 1;
    const all = cur.dette.concat(ref.dette, sans.dette, a ? a.dette : [], band ? band[0].dette.concat(band[1].dette) : []);
    let lo = Math.floor(Math.min(...all) / 10) * 10, hi = Math.ceil(Math.max(...all) / 10) * 10;
    if (hi - lo < 30) hi = lo + 30;
    const step = (hi - lo) > 80 ? 20 : 10;
    const X = i => L + (W - L - R) * i / n, Y = v => T + (H - T - B) * (hi - v) / (hi - lo);
    const pts = s => s.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`);
    let g = '';
    for (let v = lo; v <= hi; v += step) {
      g += `<line x1="${L}" x2="${W - R + 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="#D3CABA" stroke-width="1"/>`;
      g += `<text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="13" font-weight="700" fill="#5C554C">${v} %</text>`;
    }
    for (let i = 0; i <= n; i += (n > 10 ? 5 : 2)) {
      g += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="13" font-weight="700" fill="#5C554C">${cur.years[i]}</text>`;
    }
    if (band) {
      const lowP = pts(band[0].dette), highP = pts(band[1].dette).reverse();
      g += `<polygon points="${lowP.concat(highP).join(' ')}" fill="#141414" fill-opacity="0.10"/>`;
    }
    g += `<polyline points="${pts(sans.dette).join(' ')}" fill="none" stroke="#9A9183" stroke-width="2.5" stroke-dasharray="8 6"/>`;
    g += `<polyline points="${pts(ref.dette).join(' ')}" fill="none" stroke="#1F5F6B" stroke-width="2.5"/>`;
    if (a) g += `<polyline points="${pts(a.dette).join(' ')}" fill="none" stroke="#C8902E" stroke-width="3.5" stroke-linejoin="round"/>`;
    g += `<polyline points="${pts(cur.dette).join(' ')}" fill="none" stroke="#141414" stroke-width="4.5" stroke-linejoin="round"/>`;
    // Étiquettes de fin, écartées si elles se chevauchent
    const ends = [
      { v: cur.dette[n], t: a ? 'Scénario B (actuel)' : 'Votre scénario', c: '#141414', f: 'Archivo Black' },
      { v: ref.dette[n], t: 'Plan raisonnable', c: '#1F5F6B', f: 'Archivo' },
      { v: sans.dette[n], t: 'Sans plan', c: '#5C554C', f: 'Archivo' }
    ];
    if (a) ends.push({ v: a.dette[n], t: 'Scénario A', c: '#8E5E0C', f: 'Archivo Black' });
    ends.forEach(e => e.y = Y(e.v));
    ends.sort((p, q) => p.y - q.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 30) ends[i].y = ends[i - 1].y + 30;
    const over = ends[ends.length - 1].y - (H - B + 4); if (over > 0) ends.forEach(e => e.y -= over);
    ends.forEach(e => {
      g += `<circle cx="${X(n)}" cy="${Y(e.v)}" r="4" fill="${e.c}"/>`;
      g += `<text x="${X(n) + 10}" y="${e.y - 2}" font-size="13" font-family="${e.f}" font-weight="700" fill="${e.c}">${fr(e.v, 0)} %</text>`;
      g += `<text x="${X(n) + 10}" y="${e.y + 12}" font-size="11" font-weight="700" fill="#5C554C">${e.t}</text>`;
    });
    g += `<line id="xh" x1="0" x2="0" y1="${T}" y2="${H - B}" stroke="#141414" stroke-width="1" visibility="hidden"/>`;
    g += `<rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/>`;
    const aria = `Dette / PIB de ${cur.years[0]} à ${cur.years[n]} : votre scénario ${fr(cur.dette[n], 0)} %, plan raisonnable ${fr(ref.dette[n], 0)} %, sans plan ${fr(sans.dette[n], 0)} %` + (a ? `, scénario A ${fr(a.dette[n], 0)} %` : '');
    chartEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${aria}" font-family="Archivo, Arial, sans-serif">${g}</svg><div class="tip" hidden></div>`;
    const svg = chartEl.querySelector('svg'), tip = chartEl.querySelector('.tip'), xh = svg.getElementById('xh');
    const move = ev => {
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      const i = Math.max(0, Math.min(n, Math.round((p.x - L) / (W - L - R) * n)));
      xh.setAttribute('x1', X(i)); xh.setAttribute('x2', X(i)); xh.setAttribute('visibility', 'visible');
      const wpx = svg.getBoundingClientRect().width, scale = wpx / W;
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(X(i) * scale, 90), wpx - 90) + 'px';
      tip.style.top = (T * scale + 4) + 'px';
      tip.innerHTML = `<b>${cur.years[i]}</b><br>${a ? 'Scénario B' : 'Votre scénario'} : ${fr(cur.dette[i])} %` +
        (band ? ` (${fr(band[0].dette[i], 0)} à ${fr(band[1].dette[i], 0)})` : '') +
        (a ? `<br>Scénario A : ${fr(a.dette[i])} %` : '') +
        `<br>Plan raisonnable : ${fr(ref.dette[i])} %<br>Sans plan : ${fr(sans.dette[i])} %`;
    };
    const hide = () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerleave', hide);
    $('legend').innerHTML = `<span><i></i>${a ? 'Scénario B (actuel)' : 'Votre scénario'}</span>` + (a ? '<span><i class="a"></i>Scénario A</span>' : '') +
      '<span><i class="ref"></i>Plan raisonnable</span><span><i class="sans"></i>Sans plan</span>' +
      (band ? '<span><i style="border-top:10px solid rgba(20,20,20,.12)"></i>Si k est 30 % plus bas ou plus haut</span>' : '');
  }

  // ---------- Chiffres clés ----------
  function metricsOf(r, s, sans) {
    const n = r.years.length - 1;
    const hasPlan = s.effort > 0 && s.duree > 0;
    return {
      dette: r.dette[n], ecart: r.dette[n] - sans.dette[n], pib: r.pibEcart[n], k: hasPlan ? r.k : null,
      rapporte: hasPlan ? r.rapporte : null, effort: r.effortTotalMds, interets: r.interetsMds[n],
      deficit: r.deficit[n], pic: r.anneePic, sous3: r.anneeSous3, an: r.years[n]
    };
  }
  function drawMetrics(runs) {
    const m = metricsOf(runs.cur, state, runs.sans);
    const tiles = [
      { v: fr(m.dette, 0) + ' %', l: `Dette / PIB en ${m.an}` },
      { v: sign(m.ecart, 0) + ' pts', l: 'Écart avec « sans plan »', c: m.ecart < 0 ? 'good' : m.ecart > 0 ? 'bad' : '' },
      { v: sign(m.pib) + ' %', l: `PIB en ${m.an}, par rapport à un PIB sans plan ni événement`, c: m.pib < 0 ? 'bad' : 'good' },
      { v: m.k === null ? '—' : fr(m.k, 2), l: 'k du plan (PIB perdu par € d\'effort)',
        s: m.k === null ? '' : m.k < 0.6 ? 'sous le seuil de 0,6' : m.k < 2 ? 'entre 0,6 et 2' : 'au-dessus de 2' },
      { v: m.rapporte === null ? '—' : sign(m.rapporte, 2) + ' €', l: 'Ce que rapporte 1 € économisé, chaque année',
        s: m.rapporte !== null && m.rapporte < 0 ? 'on y perd' : '', c: m.rapporte !== null && m.rapporte < 0 ? 'bad' : '' },
      { v: fr(m.effort, 0) + ' Md€', l: 'Effort total, en euros de 2026' },
      { v: fr(m.interets, 0) + ' Md€', l: `Intérêts de la dette en ${m.an}` },
      { v: fr(m.deficit) + ' %', l: `Déficit public en ${m.an}`, s: m.sous3 ? `sous 3 % dès ${m.sous3}` : 'jamais sous 3 %' },
      { v: m.pic ? String(m.pic) : '—', l: 'Année où la dette commence à baisser', s: m.pic ? '' : `elle monte encore en ${m.an}` }
    ];
    $('metrics').innerHTML = tiles.map(x =>
      `<div class="metric ${x.c || ''}"><div class="v">${x.v}</div><div class="l">${x.l}</div>${x.s ? `<div class="s">${x.s}</div>` : ''}</div>`).join('');
    $('mini').textContent = `Dette en ${m.an} : ${fr(m.dette, 0)} % · ${sign(m.ecart, 0)} pts vs sans plan` + (m.k !== null ? ` · k = ${fr(m.k, 2)}` : '');
    document.querySelectorAll('[data-kbox]').forEach(kb => {
      kb.innerHTML = m.k !== null
        ? `k de votre plan : <b>${fr(m.k, 2)}</b> · 1 € économisé rapporte <b>${sign(m.rapporte, 2)} €</b> par an`
        : 'Pas d\'effort : réglez « Effort ajouté chaque année ».';
    });
  }

  function drawTable(runs) {
    const { cur, ref, sans } = runs;
    const rows = cur.years.map((y, i) =>
      `<tr><td>${y}</td><td>${fr(cur.dette[i])}</td><td>${fr(ref.dette[i])}</td><td>${fr(sans.dette[i])}</td><td>${sign(cur.pibEcart[i], 2)}</td><td>${fr(cur.taux[i], 2)}</td><td>${fr(cur.deficit[i])}</td><td>${fr(cur.interetsMds[i], 0)}</td></tr>`).join('');
    $('table').innerHTML = `<table><thead><tr><th>Année</th><th>Votre dette (%)</th><th>Plan raisonnable</th><th>Sans plan</th><th>PIB vs sans plan (%)</th><th>Taux moyen (%)</th><th>Déficit (% PIB)</th><th>Intérêts (Md€)</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  // ---------- Comparer ----------
  function drawCompare(runs) {
    $('swap-a').disabled = $('clear-a').disabled = !scenA;
    if (!scenA) { $('compare').innerHTML = '<p class="empty">Aucun scénario A pour l\'instant.</p>'; return; }
    const A = metricsOf(runs.a, scenA, runs.sans), Bm = metricsOf(runs.cur, state, runs.sans);
    const row = (lab, fa, fb, diff) => `<tr><td>${lab}</td><td>${fa}</td><td>${fb}</td><td>${diff}</td></tr>`;
    const num = (x, d, suf) => x === null ? '—' : fr(x, d) + suf;
    const dif = (x, y, d, suf) => x === null || y === null ? '—' : sign(y - x, d) + suf;
    $('compare').innerHTML = `<table><thead><tr><th></th><th>A</th><th>B (actuel)</th><th>B − A</th></tr></thead><tbody>` +
      row(`Dette en ${Bm.an}`, num(A.dette, 1, ' %'), num(Bm.dette, 1, ' %'), dif(A.dette, Bm.dette, 1, ' pts')) +
      row('k du plan', num(A.k, 2, ''), num(Bm.k, 2, ''), dif(A.k, Bm.k, 2, '')) +
      row('1 € économisé rapporte', num(A.rapporte, 2, ' €'), num(Bm.rapporte, 2, ' €'), dif(A.rapporte, Bm.rapporte, 2, ' €')) +
      row(`PIB en ${Bm.an}`, sign(A.pib) + ' %', sign(Bm.pib) + ' %', dif(A.pib, Bm.pib, 1, ' pt')) +
      row('Effort total', num(A.effort, 0, ' Md€'), num(Bm.effort, 0, ' Md€'), dif(A.effort, Bm.effort, 0, ' Md€')) +
      row(`Intérêts en ${Bm.an}`, num(A.interets, 0, ' Md€'), num(Bm.interets, 0, ' Md€'), dif(A.interets, Bm.interets, 0, ' Md€')) +
      row(`Déficit en ${Bm.an}`, num(A.deficit, 1, ' %'), num(Bm.deficit, 1, ' %'), dif(A.deficit, Bm.deficit, 1, ' pt')) +
      '</tbody></table>';
  }

  // ---------- Objectif ----------
  function drawGoal() {
    const cible = +$('cible').value, an = 2026 + state.horizon;
    $('cible-an').textContent = an; $('cible-v').textContent = cible + ' %';
    const r = M.solveEffort(state, cible);
    const el = $('goal');
    if (r.effort === null) {
      el.className = 'goal bad';
      el.innerHTML = `<div class="big">Impossible avec ce plan</div>
        <p>Au mieux, la dette atteint <b>${fr(r.minDette, 0)} %</b> en ${an}, avec un effort de ${fr(r.minEffort, 2)} pt de PIB par an. Au-delà, l'effort coûte plus de PIB qu'il ne rapporte : k monte avec la vitesse.</p>
        <p>Pour aller plus bas, changez ce que vous réduisez, la durée, l'investissement ou le contexte.</p>`;
    } else {
      const mds = r.effort / 100 * M.PIB_2026_MDS;
      el.className = 'goal';
      el.innerHTML = `<div class="big">${fr(r.effort, 2)} pt de PIB par an</div>
        <p>Soit environ <b>${fr(mds, 0)} Md€</b> de plus chaque année pendant ${fr(state.duree, state.duree % 1 ? 1 : 0)} ans, ${fr(mds * Math.min(state.duree, state.horizon), 0)} Md€ au total, pour une dette de ${cible} % en ${an}.</p>
        <button type="button" id="apply-goal">Appliquer cet effort</button>`;
      $('apply-goal').onclick = () => { state.effort = r.effort; activePreset = null; update(); };
    }
  }

  // ---------- Mise à jour ----------
  function update() {
    const runs = runAll();
    drawChart(runs);
    drawMetrics(runs);
    drawTable(runs);
    if (tab === 'comparer') drawCompare(runs);
    if (tab === 'objectif') drawGoal();
    syncControls();
    $('presets').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.key === activePreset));
    writeURL();
  }

  function setTab(t) {
    tab = t;
    document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    document.querySelectorAll('.panel').forEach(p => { p.hidden = p.id !== 'p-' + t; });
    update();
  }

  // ---------- Boutons ----------
  document.querySelector('.tabs').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) setTab(b.dataset.tab); });
  $('band').addEventListener('change', update);
  $('cible').addEventListener('input', drawGoal);
  $('save-a').addEventListener('click', () => { scenA = Object.assign({}, state); update(); });
  $('swap-a').addEventListener('click', () => { if (scenA) { state = Object.assign({}, scenA); activePreset = null; update(); } });
  $('clear-a').addEventListener('click', () => { scenA = null; update(); });
  $('share').addEventListener('click', async ev => {
    const b = ev.currentTarget, old = b.textContent;
    try { await navigator.clipboard.writeText(location.href); b.textContent = 'Lien copié'; }
    catch (e) { b.textContent = 'Copiez l\'adresse de la page'; }
    setTimeout(() => { b.textContent = old; }, 2000);
  });
  $('table-toggle').addEventListener('click', ev => {
    const t = $('table'); t.hidden = !t.hidden;
    ev.currentTarget.setAttribute('aria-expanded', String(!t.hidden));
    ev.currentTarget.textContent = t.hidden ? 'Voir les chiffres' : 'Masquer les chiffres';
  });
  $('reset').addEventListener('click', () => { state = Object.assign({}, M.DEFAULTS); activePreset = 'raisonnable'; update(); });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (lastRuns) drawChart(lastRuns); }, 150); });

  readURL();
  buildExplorer();
  buildAvance();
  buildPresets();
  bindControls($('p-explorer'));
  bindControls($('p-avance'));
  setTab(tab);
})();
