/* Interface du simulateur : curseurs, scénarios types, graphique, chiffres clés, lien partageable. */
(function () {
  'use strict';
  const M = window.DetteModel;
  const fr = (x, d = 1) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sign = (x, d = 1) => (x > 0 ? '+' : x < 0 ? '−' : '') + fr(Math.abs(x), d);

  // ---------- Définition des curseurs, par catégorie ----------
  const GROUPS = [
    { title: 'Point de départ', note: 'La situation de la France fin 2026.', open: false, ctrls: [
      { id: 'dette0', label: 'Dette / PIB de départ', min: 60, max: 200, step: 0.1, fmt: v => fr(v) + ' %',
        hint: "Dette publique fin 2026 : 119,3 % du PIB (PLF 2027). Plus elle est lourde, plus le seuil de 0,6 baisse (slide 4)." },
      { id: 'deficitPrim', label: 'Déficit hors intérêts', min: 0, max: 6, step: 0.1, fmt: v => fr(v) + ' % du PIB',
        hint: "Déficit avant de payer les intérêts de la dette : environ 2,7 % du PIB en 2026." },
      { id: 'croissance', label: 'Croissance réelle tendancielle', min: -1, max: 3, step: 0.1, fmt: v => fr(v) + ' %/an',
        hint: "Croissance hors inflation sans le plan : environ 0,6 % par an (Banque de France)." },
      { id: 'inflation', label: 'Inflation', min: 0, max: 5, step: 0.1, fmt: v => fr(v) + ' %/an',
        hint: "Plus d'inflation fait grossir le PIB en euros, donc allège le poids de la dette." },
      { id: 'partImpots', label: 'Part des impôts dans le PIB perdu', min: 0.3, max: 0.6, step: 0.01, fmt: v => fr(v, 2),
        hint: "Pour 1 € de PIB perdu, l'État perd environ 0,5 € de recettes (OCDE). C'est le 0,5 des slides 2 et 3." }
    ]},
    { title: 'Le plan d\'économies', note: 'Chaque année, on ajoute une « marche » d\'effort, puis on reste à ce niveau.', open: true, kbox: true, ctrls: [
      { id: 'effort', label: 'Effort ajouté chaque année', min: 0, max: 2, step: 0.1,
        fmt: v => fr(v) + ' pt de PIB (≈ ' + fr(v / 100 * M.PIB_2026_MDS, 0) + ' Md€)',
        hint: "0,5 point par an, c'est environ 15 Md€ d'économies en plus chaque année." },
      { id: 'duree', label: 'Pendant', min: 0, max: 10, step: 0.5, fmt: v => fr(v, v % 1 ? 1 : 0) + ' ans',
        hint: "Après cette durée, on n'ajoute plus de marche mais on garde le niveau atteint (slide 13)." },
      { id: 'mixImpots', label: 'Part : impôts sur l\'épargne', min: 0, max: 100, step: 5, mix: true,
        hint: "k ≈ 0,77 en temps normal, 0,61 en crise : un impôt est en partie payé sur l'épargne (slide 7)." },
      { id: 'mixSalaires', label: 'Part : salaires et achats publics', min: 0, max: 100, step: 5, mix: true,
        hint: "k ≈ 0,46 en temps normal, 1,49 en crise (slide 7)." },
      { id: 'mixPrestations', label: 'Part : prestations sociales', min: 0, max: 100, step: 5, mix: true,
        hint: "k ≈ 1,00 en temps normal, 2,70 en crise : chaque euro retiré est presque entièrement dépensé en moins (slide 7)." },
      { id: 'mixInvestPub', label: 'Part : baisse de l\'investissement public', min: 0, max: 100, step: 5, mix: true,
        hint: "k ≈ 1,48 en temps normal, 2,29 en crise (slide 7)." },
      { id: 'vitesse', label: 'Surcoût d\'un effort rapide', min: 0, max: 1, step: 0.05, fmt: v => '+' + fr(v * 100, 0) + ' % de k par 0,5 pt',
        hint: "Au-delà de 0,5 pt par an, chaque demi-point en plus fait monter k. Réglage par défaut : à 1 pt par an, k est multiplié par 1,5." }
    ]},
    { title: 'La conjoncture', note: 'Le même effort coûte plus cher quand l\'économie va mal (slide 6).', open: false, ctrls: [
      { id: 'conjoncture', label: 'État de l\'économie', min: -0.5, max: 1, step: 0.01,
        fmt: v => v < -0.15 ? 'reprise' : v < 0.15 ? 'normale' : v < 0.6 ? 'faible' : 'crise',
        scale: ['reprise', 'normale', 'crise'],
        hint: "De la reprise (k divisé par deux) à la crise (k de crise de la slide 7)." },
      { id: 'hysteresis', label: 'Cicatrice (hystérèse)', min: 0, max: 0.05, step: 0.005, fmt: v => fr(v, 3),
        hint: "PIB perdu en plus chaque année, par unité d'effort : chômeurs qui décrochent, investissements jamais faits (slide 8). 0,03 dans le scénario très mauvais." }
    ]},
    { title: 'L\'investissement', note: 'Dépenser pour investir ajoute du PIB, qui rapporte des impôts (slides 10 et 11).', open: false, ctrls: [
      { id: 'investMds', label: 'Investissement public en plus', min: 0, max: 40, step: 1, fmt: v => fr(v, 0) + ' Md€/an',
        hint: "Dépense supplémentaire chaque année, en plus du plan d'économies." },
      { id: 'investK', label: 'Productivité', min: 0.2, max: 3, step: 0.1, fmt: v => fr(v) + ' € de PIB par €',
        hint: "PIB gagné à terme pour 1 € investi chaque année. 2,6 si l'État investit bien, 0,7 sinon (FMI, slide 11)." },
      { id: 'investDelai', label: 'Délai avant le plein effet', min: 1, max: 5, step: 1, fmt: v => fr(v, 0) + (v > 1 ? ' ans' : ' an'),
        hint: "Un réseau ou un laboratoire met plusieurs années à produire." }
    ]},
    { title: 'Les marchés et les taux', note: 'Le coût de la dette dépend de la confiance des prêteurs.', open: false, ctrls: [
      { id: 'taux0', label: 'Taux moyen de la dette en 2026', min: 0, max: 8, step: 0.1, fmt: v => fr(v) + ' %',
        hint: "Taux payé en moyenne sur toute la dette, anciens emprunts compris." },
      { id: 'tauxFin', label: 'Taux moyen au bout de 5 ans', min: 0, max: 8, step: 0.1, fmt: v => fr(v) + ' %',
        hint: "Le taux moyen remonte à mesure que les anciens emprunts bon marché sont remplacés." },
      { id: 'primeDette', label: 'Prime de risque', min: 0, max: 0.1, step: 0.005, fmt: v => '+' + fr(v, 3) + ' pt par point de dette',
        hint: "Hausse du taux quand la dette dépasse son niveau de départ." },
      { id: 'confiance', label: 'Effet confiance d\'un plan crédible', min: 0, max: 0.5, step: 0.05, fmt: v => '−' + fr(v, 2) + ' pt',
        hint: "Baisse du taux obtenue en trois ans si un plan d'économies est engagé." },
      { id: 'defiance', label: 'Défiance des marchés', min: 0, max: 2, step: 0.1, fmt: v => '+' + fr(v) + ' pt',
        hint: "Hausse du taux à partir de la 2e année si les marchés s'inquiètent. 1 point dans les scénarios « marchés inquiets » et « sans plan »." },
      { id: 'maturite', label: 'Durée moyenne de la dette', min: 3, max: 15, step: 1, fmt: v => fr(v, 0) + ' ans',
        hint: "Plus elle est longue, plus une hausse des taux met du temps à peser." }
    ]},
    { title: 'La croissance', note: 'Une reprise allège la dette et rend l\'effort moins coûteux.', open: false, ctrls: [
      { id: 'reprise', label: 'Reprise de la croissance', min: 0, max: 1.5, step: 0.1, fmt: v => '+' + fr(v) + ' pt/an',
        hint: "Croissance en plus à partir de la 2e année. +0,9 pt dans le scénario très bon." },
      { id: 'repriseK', label: 'k pendant la reprise', min: 0.5, max: 1, step: 0.05, fmt: v => '×' + fr(v, 2),
        hint: "Les marches d'effort posées pendant la reprise coûtent moins de PIB (slide 6)." },
      { id: 'horizon', label: 'Horizon', min: 10, max: 15, step: 5, fmt: v => 'jusqu\'en ' + (2026 + v),
        hint: "Au-delà de 10 ans, les projections deviennent fragiles." }
    ]}
  ];
  const CTRL = {};
  GROUPS.forEach(g => g.ctrls.forEach(c => { CTRL[c.id] = c; }));

  // ---------- État ----------
  let state = Object.assign({}, M.DEFAULTS);
  let activePreset = 'raisonnable';

  function readURL() {
    const q = new URLSearchParams(location.search);
    if (q.has('s') && M.PRESETS[q.get('s')]) state = Object.assign({}, M.DEFAULTS, M.PRESETS[q.get('s')].params);
    let found = false;
    for (const k of Object.keys(M.DEFAULTS)) {
      if (q.has(k)) { const v = parseFloat(q.get(k)); if (!isNaN(v)) { state[k] = v; found = true; } }
    }
    if (q.has('s') && M.PRESETS[q.get('s')]) activePreset = q.get('s');
    else if (found) activePreset = null;
  }
  function writeURL() {
    const q = new URLSearchParams();
    for (const k of Object.keys(M.DEFAULTS)) if (state[k] !== M.DEFAULTS[k]) q.set(k, +state[k].toFixed(5));
    if (activePreset) q.set('s', activePreset);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
  }

  // ---------- Construction des curseurs ----------
  const groupsEl = document.getElementById('groups');
  function mixPct(id) {
    const tot = ['mixImpots', 'mixSalaires', 'mixPrestations', 'mixInvestPub'].reduce((a, k) => a + Math.max(0, state[k]), 0);
    return tot > 0 ? Math.round(state[id] / tot * 100) : 25;
  }
  function buildControls() {
    GROUPS.forEach((g, gi) => {
      const det = document.createElement('details');
      det.className = 'group'; det.open = g.open;
      det.innerHTML = `<summary>${g.title}</summary><p class="group-note">${g.note}</p>` + (g.kbox ? '<div class="kbox" id="kbox"></div>' : '');
      g.ctrls.forEach(c => {
        const div = document.createElement('div');
        div.className = 'ctrl';
        const scale = c.scale ? `<div class="scale">${c.scale.map(s => `<span>${s}</span>`).join('')}</div>` : '';
        div.innerHTML = `<div class="ctrl-head"><label for="r-${c.id}">${c.label}<button type="button" class="info" aria-label="Explication" data-for="${c.id}">ⓘ</button></label><span class="val" id="v-${c.id}"></span></div>
          <input type="range" id="r-${c.id}" min="${c.min}" max="${c.max}" step="${c.step}">${scale}
          <p class="hint" id="h-${c.id}" hidden>${c.hint}</p>`;
        det.appendChild(div);
      });
      groupsEl.appendChild(det);
    });
    groupsEl.addEventListener('input', ev => {
      const id = ev.target.id && ev.target.id.slice(2);
      if (!CTRL[id]) return;
      state[id] = parseFloat(ev.target.value);
      activePreset = null;
      update();
    });
    groupsEl.addEventListener('click', ev => {
      const b = ev.target.closest('.info'); if (!b) return;
      ev.preventDefault();
      const h = document.getElementById('h-' + b.dataset.for); h.hidden = !h.hidden;
    });
  }
  function syncControls() {
    for (const id of Object.keys(CTRL)) {
      const c = CTRL[id];
      const r = document.getElementById('r-' + id);
      if (document.activeElement !== r) r.value = state[id];
      document.getElementById('v-' + id).textContent = c.mix ? mixPct(id) + ' %' : c.fmt(state[id]);
    }
  }

  // ---------- Scénarios types ----------
  const presetsEl = document.getElementById('presets');
  function buildPresets() {
    for (const [key, p] of Object.entries(M.PRESETS)) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = p.label; b.dataset.key = key;
      b.addEventListener('click', () => {
        // Le scénario remplace le plan, l'investissement, la conjoncture, les marchés et la croissance,
        // mais garde le point de départ choisi par l'utilisateur.
        const keep = {};
        ['dette0', 'deficitPrim', 'croissance', 'inflation', 'partImpots', 'taux0', 'tauxFin', 'maturite', 'horizon'].forEach(k => keep[k] = state[k]);
        state = Object.assign({}, M.DEFAULTS, p.params, keep);
        activePreset = key; update();
      });
      presetsEl.appendChild(b);
    }
  }

  // ---------- Graphique (SVG) ----------
  const chartEl = document.getElementById('chart');
  let W = 640, H = 340;
  const L = 48, R = 108, T = 16, B = 30;
  let last = null;

  function startOnly(s) {
    const o = {};
    ['dette0', 'deficitPrim', 'croissance', 'inflation', 'partImpots', 'taux0', 'tauxFin', 'primeDette', 'maturite', 'horizon', 'reprise', 'repriseK']
      .forEach(k => o[k] = s[k]);
    return o;
  }
  function drawChart(cur, ref, sans) {
    // Le dessin prend la largeur réelle de la page : les textes gardent leur taille sur téléphone.
    W = Math.max(340, Math.min(720, chartEl.clientWidth || 640));
    H = W < 500 ? 300 : 340;
    const n = cur.years.length - 1;
    const all = cur.dette.concat(ref.dette, sans.dette);
    let lo = Math.floor(Math.min(...all) / 10) * 10, hi = Math.ceil(Math.max(...all) / 10) * 10;
    if (hi - lo < 30) hi = lo + 30;
    const step = (hi - lo) > 80 ? 20 : 10;
    const X = i => L + (W - L - R) * i / n, Y = v => T + (H - T - B) * (hi - v) / (hi - lo);
    const line = s => s.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    let g = '';
    for (let v = lo; v <= hi; v += step) {
      g += `<line x1="${L}" x2="${W - R + 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="#D3CABA" stroke-width="1"/>`;
      g += `<text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="13" font-weight="700" fill="#5C554C">${v} %</text>`;
    }
    for (let i = 0; i <= n; i += (n > 10 ? 5 : 2)) {
      g += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="13" font-weight="700" fill="#5C554C">${cur.years[i]}</text>`;
    }
    g += `<polyline points="${line(sans.dette)}" fill="none" stroke="#9A9183" stroke-width="2.5" stroke-dasharray="8 6"/>`;
    g += `<polyline points="${line(ref.dette)}" fill="none" stroke="#1F5F6B" stroke-width="2.5"/>`;
    g += `<polyline points="${line(cur.dette)}" fill="none" stroke="#141414" stroke-width="4.5" stroke-linejoin="round"/>`;
    // Étiquettes de fin, écartées si elles se chevauchent
    const ends = [
      { v: cur.dette[n], t: 'Votre scénario', c: '#141414', w: 'Archivo Black' },
      { v: ref.dette[n], t: 'Plan raisonnable', c: '#1F5F6B', w: 'Archivo' },
      { v: sans.dette[n], t: 'Sans plan', c: '#5C554C', w: 'Archivo' }
    ].map(e => Object.assign(e, { y: Y(e.v) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 30) ends[i].y = ends[i - 1].y + 30;
    const over = ends[ends.length - 1].y - (H - B + 4); if (over > 0) ends.forEach(e => e.y -= over);
    ends.forEach(e => {
      g += `<circle cx="${X(n)}" cy="${Y(e.v)}" r="4" fill="${e.c}"/>`;
      g += `<text x="${X(n) + 10}" y="${e.y - 2}" font-size="13" font-family="${e.w}" font-weight="700" fill="${e.c}">${fr(e.v, 0)} %</text>`;
      g += `<text x="${X(n) + 10}" y="${e.y + 12}" font-size="11" font-weight="700" fill="#5C554C">${e.t}</text>`;
    });
    g += `<line id="xh" x1="0" x2="0" y1="${T}" y2="${H - B}" stroke="#141414" stroke-width="1" visibility="hidden"/>`;
    g += `<rect id="hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/>`;
    chartEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Dette / PIB de ${cur.years[0]} à ${cur.years[n]} : votre scénario ${fr(cur.dette[n], 0)} %, plan raisonnable ${fr(ref.dette[n], 0)} %, sans plan ${fr(sans.dette[n], 0)} %" font-family="Archivo, Arial, sans-serif">${g}</svg><div class="tip" hidden></div>`;
    last = { cur, ref, sans, X, n };
    const svg = chartEl.querySelector('svg'), tip = chartEl.querySelector('.tip'), xh = svg.getElementById('xh');
    const move = ev => {
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      const i = Math.max(0, Math.min(n, Math.round((p.x - L) / (W - L - R) * n)));
      xh.setAttribute('x1', X(i)); xh.setAttribute('x2', X(i)); xh.setAttribute('visibility', 'visible');
      const scale = svg.getBoundingClientRect().width / W;
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(X(i) * scale, 80), svg.getBoundingClientRect().width - 80) + 'px';
      tip.style.top = (T * scale + 4) + 'px';
      tip.innerHTML = `<b>${cur.years[i]}</b><br>Votre scénario : ${fr(cur.dette[i])} %<br>Plan raisonnable : ${fr(ref.dette[i])} %<br>Sans plan : ${fr(sans.dette[i])} %`;
    };
    const hide = () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerleave', hide);
  }

  // ---------- Chiffres clés ----------
  function drawMetrics(cur, sans) {
    const n = cur.years.length - 1, yEnd = cur.years[n];
    const ecart = cur.dette[n] - sans.dette[n];
    const pib = cur.pibEcart[n];
    const hasPlan = state.effort > 0 && state.duree > 0;
    const rap = cur.rapporte;
    const m = [
      { v: fr(cur.dette[n], 0) + ' %', l: `Dette / PIB en ${yEnd}`, cls: '' },
      { v: sign(ecart, 0) + ' pts', l: 'Écart avec « sans plan »', cls: ecart < 0 ? 'good' : ecart > 0 ? 'bad' : '' },
      { v: sign(pib) + ' %', l: `PIB en ${yEnd}, par rapport à un PIB sans plan ni investissement`, cls: pib < 0 ? 'bad' : 'good' },
      { v: hasPlan ? fr(cur.k, 2) : '—', l: 'k du plan (PIB perdu par € d\'effort)', s: hasPlan ? (cur.k < 0.6 ? 'sous le seuil de 0,6' : cur.k < 2 ? 'entre 0,6 et 2' : 'au-dessus de 2') : '', cls: '' },
      { v: hasPlan ? sign(rap, 2) + ' €' : '—', l: 'Ce que rapporte 1 € économisé, chaque année', s: hasPlan && rap < 0 ? 'on y perd' : '', cls: hasPlan && rap < 0 ? 'bad' : '' },
      { v: fr(cur.effortTotalMds, 0) + ' Md€', l: 'Effort total, en euros de 2026', cls: '' }
    ];
    document.getElementById('metrics').innerHTML = m.map(x =>
      `<div class="metric ${x.cls}"><div class="v">${x.v}</div><div class="l">${x.l}</div>${x.s ? `<div class="s">${x.s}</div>` : ''}</div>`).join('');
    document.getElementById('mini').textContent =
      `Dette en ${yEnd} : ${fr(cur.dette[n], 0)} % · ${sign(ecart, 0)} pts vs sans plan` + (hasPlan ? ` · k = ${fr(cur.k, 2)}` : '');
    const kb = document.getElementById('kbox');
    if (kb) kb.innerHTML = hasPlan
      ? `k de votre plan : <b>${fr(cur.k, 2)}</b> · 1 € économisé rapporte <b>${sign(rap, 2)} €</b> par an`
      : 'Pas d\'effort : réglez « Effort ajouté chaque année ».';
  }

  function drawTable(cur, ref, sans) {
    const rows = cur.years.map((y, i) =>
      `<tr><td>${y}</td><td>${fr(cur.dette[i])}</td><td>${fr(ref.dette[i])}</td><td>${fr(sans.dette[i])}</td><td>${sign(cur.pibEcart[i], 2)}</td><td>${fr(cur.taux[i], 2)}</td><td>${fr(cur.solde[i])}</td></tr>`).join('');
    document.getElementById('table').innerHTML =
      `<table><thead><tr><th>Année</th><th>Votre dette (%)</th><th>Plan raisonnable</th><th>Sans plan</th><th>PIB vs sans plan (%)</th><th>Taux moyen (%)</th><th>Solde public (% PIB)</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  // ---------- Mise à jour ----------
  function update() {
    const cur = M.simulate(state);
    const base = startOnly(state);
    const ref = M.simulate(Object.assign({}, M.DEFAULTS, base, { reprise: 0 }));
    const sans = M.simulate(Object.assign({}, M.DEFAULTS, base, M.PRESETS.sansPlan.params, { reprise: state.reprise }));
    drawChart(cur, ref, sans);
    drawMetrics(cur, sans);
    drawTable(cur, ref, sans);
    syncControls();
    presetsEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.key === activePreset));
    document.getElementById('legend').innerHTML =
      '<span><i></i>Votre scénario</span><span><i class="ref"></i>Plan raisonnable</span><span><i class="sans"></i>Sans plan</span>';
    writeURL();
  }

  // ---------- Boutons ----------
  document.getElementById('share').addEventListener('click', async ev => {
    const b = ev.currentTarget, old = b.textContent;
    try { await navigator.clipboard.writeText(location.href); b.textContent = 'Lien copié'; }
    catch (e) { b.textContent = 'Copiez l\'adresse de la page'; }
    setTimeout(() => { b.textContent = old; }, 2000);
  });
  document.getElementById('table-toggle').addEventListener('click', ev => {
    const t = document.getElementById('table'); t.hidden = !t.hidden;
    ev.currentTarget.setAttribute('aria-expanded', String(!t.hidden));
    ev.currentTarget.textContent = t.hidden ? 'Voir les chiffres' : 'Masquer les chiffres';
  });
  document.getElementById('reset').addEventListener('click', () => {
    state = Object.assign({}, M.DEFAULTS); activePreset = 'raisonnable'; update();
  });

  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (last) drawChart(last.cur, last.ref, last.sans); }, 150); });

  readURL();
  buildControls();
  buildPresets();
  update();
})();
