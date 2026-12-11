/*
 * Modèle de trajectoire de la dette publique / PIB (France, 2026 → 2036 ou 2041).
 * Série Instagram « Dette : ni panique, ni slogans », post 2 : le multiplicateur keynésien.
 *
 * Modèle illustratif, volontairement simple. Avec ses réglages par défaut, il reproduit les
 * scénarios de la slide 13 du post ; les options ajoutées (événements, BCE, marchés réactifs,
 * abandon de l'effort…) sont neutres par défaut.
 *
 * Fonctionne dans le navigateur (window.DetteModel) et sous Node (require).
 */
(function (root) {
  'use strict';

  const AN0 = 2026;
  // PIB nominal 2026 approximatif, pour convertir les points de PIB en milliards d'euros.
  const PIB_2026_MDS = 3000;

  // k par type de mesure, en temps normal et en crise (méta-analyse de 98 études, slide 7 du post).
  const K_TABLE = {
    impots:      { label: "Impôts (surtout sur l'épargne)", normal: 0.77, crise: 0.61 },
    salaires:    { label: 'Salaires et achats publics',     normal: 0.46, crise: 1.49 },
    prestations: { label: 'Prestations sociales',           normal: 1.00, crise: 2.70 },
    investPub:   { label: 'Investissement public',          normal: 1.48, crise: 2.29 }
  };

  // Montée en charge de l'effet d'une « marche » d'effort sur le PIB : 60 % la 1re année, 90 % la 2e, puis 100 %.
  const RAMP = [0.6, 0.9, 1.0];

  // Profils de l'investissement : PIB gagné, en part de l'effet « infrastructures » à pleine charge.
  // Infrastructures : monte jusqu'au plein effet puis plafonne (FMI). Recherche : continue de grandir.
  // Dépenses courantes : effet de demande seulement, faible et sans accumulation (slide 11).
  const INV_START = 0.8 / 2.6;
  const INV_TYPES = {
    infra:     { label: 'Infrastructures' },
    recherche: { label: 'Recherche' },
    courant:   { label: 'Dépenses courantes' }
  };

  // Paramètres par défaut = « Plan raisonnable » de la slide 13.
  const DEFAULTS = {
    // 1. Point de départ
    dette0: 119.3,        // dette / PIB fin 2026, en %
    deficitPrim: 2.7,     // déficit hors intérêts, en % du PIB
    croissance: 0.6,      // croissance réelle tendancielle, %/an
    inflation: 1.6,       // %/an
    partImpots: 0.5,      // part du PIB perdu (ou gagné) qui se retrouve dans le solde public
    // 2. Plan d'économies
    effort: 0.5,          // points de PIB d'effort supplémentaire par an
    duree: 6,             // années pendant lesquelles on ajoute une marche
    mixImpots: 60,        // répartition de l'effort, en % (normalisée)
    mixSalaires: 20,
    mixPrestations: 20,
    mixInvestPub: 0,
    vitesse: 0.5,         // hausse de k quand l'effort annuel dépasse 0,5 pt (0,5 → k ×1,5 à 1 pt/an)
    abandonAnnee: 0,      // année où l'on revient sur l'effort (0 = jamais)
    abandonCicatrice: 1,  // part de la perte de PIB qui reste après l'abandon (slide 8 : tout)
    abandonDefiance: 0.5, // hausse du taux (pt) quand le plan est abandonné (crédibilité perdue)
    // 3. Conjoncture
    conjoncture: 0.10222, // -0,5 = reprise, 0 = normale, 1 = crise
    hysteresis: 0,        // PIB perdu en plus chaque année, par unité d'effort (cicatrice)
    // 4. Investissement
    investMds: 15,        // Md€ par an
    investType: 'infra',  // infra | recherche | courant
    investK: 2.6,         // PIB gagné à terme par euro investi chaque année (infrastructures)
    investDelai: 5,       // années avant le plein effet
    // 5. Marchés et taux
    tauxZone0: 2.0,       // part « zone euro » du taux apparent de la dette en 2026, %
    tauxZoneFin: 2.4,     // … au bout de 5 ans
    ecartFr0: 0.4,        // écart propre à la France en 2026, pt
    ecartFrFin: 0.5,      // … au bout de 5 ans
    primeDette: 0.03,     // hausse du taux (pt) par point de dette au-dessus du départ
    primeDeficit: 0,      // hausse du taux (pt) par point de déficit au-dessus de 3 %
    confiance: 0.2,       // baisse du taux (pt) grâce à un plan crédible et tenu
    defiance: 0,          // hausse du taux (pt) à partir de la 2e année si les marchés s'inquiètent
    filetBCE: 0,          // 1 = la BCE plafonne la hausse du taux si le plan est tenu
    filetPlafond: 0.5,    // plafond de la hausse du taux sous le filet, en pt
    maturite: 8,          // durée moyenne de la dette, en années (vitesse de transmission des taux)
    // 6. Croissance et événements
    reprise: 0,           // croissance en plus pendant la reprise, en points
    repriseDebut: 2028,   // première année de la reprise
    repriseDuree: 15,     // durée de la reprise (15 = jusqu'au bout)
    repriseK: 0.7,        // k des marches posées pendant la reprise (×)
    criseAnnee: 0,        // année d'une crise (0 = aucune)
    criseGravite: 2,      // PIB perdu par la crise, en %
    criseDuree: 1,        // années de crise
    criseRebond: 0.5,     // part de la perte rattrapée dans les 3 ans qui suivent
    autresPays: 0,        // PIB perdu à cause de la rigueur des voisins (exportations), en %
    bce: 0,               // réaction de la BCE : -1 resserre, 0 neutre, 1 compense
    // 7. Affichage
    kEchelle: 1,          // multiplie tous les k (sert à la fourchette d'incertitude)
    horizon: 10           // années simulées
  };

  function kFromConj(p, c) {
    const w = {
      impots: Math.max(0, p.mixImpots), salaires: Math.max(0, p.mixSalaires),
      prestations: Math.max(0, p.mixPrestations), investPub: Math.max(0, p.mixInvestPub)
    };
    let tot = w.impots + w.salaires + w.prestations + w.investPub;
    if (tot <= 0) { w.impots = w.salaires = w.prestations = w.investPub = 1; tot = 4; } // aucune part : répartition égale
    let k = 0;
    for (const key of Object.keys(w)) {
      const t = K_TABLE[key];
      // De la reprise (-0,5 : k normal divisé par deux) à la crise (1 : k de crise).
      const kk = c >= 0 ? t.normal + c * (t.crise - t.normal) : t.normal * (1 + c);
      k += (w[key] / tot) * kk;
    }
    return k;
  }
  /** k de base du plan (répartition + conjoncture de départ). */
  function kBase(p) { return kFromConj(p, p.conjoncture); }
  /** Multiplicateur commun : vitesse de l'effort, réaction de la BCE, échelle d'incertitude. */
  function kFacteur(p) {
    const speed = 1 + p.vitesse * Math.max(0, p.effort - 0.5) / 0.5;
    return speed * (1 - 0.25 * p.bce) * p.kEchelle;
  }
  /** k effectif du plan, dans la conjoncture de départ. */
  function kPlan(p) { return kBase(p) * kFacteur(p); }

  /** Simule la trajectoire. Renvoie les séries année par année. */
  function simulate(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const T = Math.round(p.horizon);
    const d0 = p.dette0 / 100, p0 = p.deficitPrim / 100, g = p.croissance / 100, infl = p.inflation / 100;
    const b = p.partImpots, e = p.effort / 100, yrs = p.duree;
    const M = Math.max(1, p.maturite);
    const inv = p.investMds / PIB_2026_MDS;
    const fac = kFacteur(p);
    const hyst = p.hysteresis;
    const D = Math.max(1, Math.round(p.investDelai));
    const ta = p.abandonAnnee > 0 ? p.abandonAnnee - AN0 : Infinity; // indice de l'année d'abandon
    const enCrise = t => p.criseAnnee > 0 && AN0 + t >= p.criseAnnee && AN0 + t < p.criseAnnee + p.criseDuree;
    const enReprise = t => p.reprise > 0 && AN0 + t >= p.repriseDebut && AN0 + t < p.repriseDebut + p.repriseDuree;
    const conjAt = t => enCrise(t) ? Math.max(p.conjoncture, 1) : p.conjoncture;
    const ramp5 = t => Math.min(t, 5) / 5;

    // PIB gagné par l'investissement (par euro investi chaque année), selon le type.
    const invProfile = t => {
      if (p.investType === 'courant') return 0.25;
      if (p.investType === 'recherche') return INV_START + (1 - INV_START) * (t - 1) / 4; // continue de grandir
      return D === 1 ? 1 : INV_START + (1 - INV_START) * (Math.min(t, D) - 1) / (D - 1);
    };
    // Perte de PIB liée à une crise datée (niveau, en part de PIB), avec rebond partiel.
    const crisePerte = t => {
      if (!(p.criseAnnee > 0)) return 0;
      const y = AN0 + t, y0 = p.criseAnnee, dur = Math.max(1, p.criseDuree), G = p.criseGravite / 100;
      if (y < y0) return 0;
      if (y < y0 + dur) return G * (y - y0 + 1) / dur;
      const after = y - (y0 + dur) + 1;
      return G * (1 - p.criseRebond * Math.min(after, 3) / 3);
    };
    // Perte de PIB due à la rigueur des voisins : s'installe sur 3 ans.
    const voisinsPerte = t => (p.autresPays / 100) * Math.min(t, 3) / 3;

    // Marches d'effort : montant (part de PIB) et k de chacune, fixé l'année où elle est posée.
    const tr = [], kTr = [];
    for (let j = 1; j <= T; j++) {
      tr[j] = j < ta ? e * Math.max(0, Math.min(1, yrs - (j - 1))) : 0;
      kTr[j] = kFromConj(p, conjAt(j)) * fac * (enReprise(j) && p.reprise > 0 ? p.repriseK : 1);
    }

    let d = d0, s = 0, prevF = 1, Y = 1, defTotPrev = (p0 + (p.tauxZone0 + p.ecartFr0) / 100 * d0) * 100;
    const out = {
      years: [AN0], dette: [d0 * 100], pibEcart: [0], taux: [p.tauxZone0 + p.ecartFr0],
      deficit: [defTotPrev], interetsMds: [(p.tauxZone0 + p.ecartFr0) / 100 * d0 * PIB_2026_MDS], prime: [0]
    };
    for (let t = 1; t <= T; t++) {
      const abandonne = t >= ta;
      const planActif = e > 0 && !abandonne;
      // Taux : zone euro (BCE) + écart France + prime qui réagit à la dette, au déficit et à la confiance.
      const zone = p.tauxZone0 + (p.tauxZoneFin - p.tauxZone0) * ramp5(t) - (t >= 2 ? 0.5 * p.bce : 0);
      const ecart = p.ecartFr0 + (p.ecartFrFin - p.ecartFr0) * ramp5(t);
      const conf = planActif ? p.confiance * Math.min(t, 3) / 3 : 0;
      let prem = p.primeDette * Math.max(0, d - d0) * 100
        + p.primeDeficit * Math.max(0, defTotPrev - 3)
        + (t >= 2 ? p.defiance : 0)
        + (abandonne ? p.abandonDefiance : 0)
        - conf;
      if (p.filetBCE && planActif) prem = Math.min(prem, p.filetPlafond);
      s = s + (prem / 100 - s) / M;
      const i = (zone + ecart) / 100 + s;

      // Économies réalisées et PIB perdu par le plan.
      const E = abandonne ? 0 : e * Math.min(t, yrs);
      let L = 0;
      for (let j = 1; j <= t; j++) {
        if (!tr[j]) continue;
        const a = t - j;
        L += tr[j] * (kTr[j] * RAMP[Math.min(a, 2)] + hyst * a);
      }
      if (abandonne) {
        // Après l'abandon, la perte de PIB se fige au niveau atteint, dont une part reste (cicatrice).
        let Lfig = 0;
        const tf = Math.max(0, ta - 1);
        for (let j = 1; j <= tf; j++) {
          if (!tr[j]) continue;
          const a = tf - j;
          Lfig += tr[j] * (kTr[j] * RAMP[Math.min(a, 2)] + hyst * a);
        }
        L = Lfig * p.abandonCicatrice;
      }
      const G = inv * p.investK * invProfile(t);
      const C = crisePerte(t), V = voisinsPerte(t);
      const F = 1 - L - C - V + G;
      const gReel = g + (enReprise(t) ? p.reprise / 100 : 0);
      let gr = (1 + gReel) * (1 + infl) - 1;
      gr = (1 + gr) * F / prevF - 1;
      prevF = F;
      Y *= 1 + gr;

      const primaire = p0 - E + b * (L + C + V) + inv - b * G; // déficit hors intérêts de l'année
      const interets = i * d / (1 + gr);
      d = d * (1 + i) / (1 + gr) + primaire;
      defTotPrev = (primaire + interets) * 100;

      out.years.push(AN0 + t);
      out.dette.push(d * 100);
      out.pibEcart.push((F - 1) * 100);
      out.taux.push(i * 100);
      out.deficit.push(defTotPrev);
      out.interetsMds.push(interets * Y * PIB_2026_MDS);
      out.prime.push(s * 100);
    }
    const n = out.years.length - 1;
    let pic = 0;
    for (let t = 1; t <= n; t++) if (out.dette[t] > out.dette[pic]) pic = t;
    const sous3 = out.deficit.findIndex((x, t) => t > 0 && x < 3);
    Object.assign(out, {
      k: kPlan(p),
      rapporte: 1 - b * kPlan(p),                 // ce que rapporte 1 € économisé, chaque année (slide 8)
      effortMds: p.effort / 100 * PIB_2026_MDS,
      effortTotalMds: e * Math.min(yrs, T, ta - 1) * PIB_2026_MDS,
      anneePic: pic < n ? out.years[pic] : null,   // année où la dette atteint son maximum (null : monte encore)
      anneeSous3: sous3 > 0 ? out.years[sous3] : null
    });
    return out;
  }

  /** Effort minimal (pt de PIB par an) pour que la dette finale ne dépasse pas la cible. */
  function solveEffort(params, cible, maxEffort = 3, pas = 0.01) {
    let best = null, minDette = Infinity, minEffort = 0;
    for (let x = 0; x <= maxEffort + 1e-9; x += pas) {
      const r = simulate(Object.assign({}, params, { effort: +x.toFixed(4) }));
      const fin = r.dette[r.dette.length - 1];
      if (fin < minDette) { minDette = fin; minEffort = x; }
      if (best === null && fin <= cible) best = +x.toFixed(2);
    }
    return { effort: best, minDette, minEffort: +minEffort.toFixed(2) };
  }

  // Scénarios types de la slide 13 (le « plan raisonnable » est le jeu de paramètres par défaut).
  const PRESETS = {
    raisonnable: { label: 'Plan raisonnable', params: {} },
    tresMauvais: {
      label: 'Très mauvais',
      params: { mixImpots: 0, mixSalaires: 40, mixPrestations: 40, mixInvestPub: 20, conjoncture: 0.73365,
                hysteresis: 0.03, investK: 0.7, confiance: 0, defiance: 1 }
    },
    tresBon: { label: 'Très bon', params: { reprise: 0.9 } },
    sansPlan: { label: 'Sans plan', params: { effort: 0, investMds: 0, confiance: 0, defiance: 1 } },
    abandon: { label: 'Effort abandonné en 2029', params: { abandonAnnee: 2029 } },
    crise: { label: 'Crise en 2028', params: { criseAnnee: 2028, criseGravite: 2.5, criseDuree: 1 } },
    criseGrece: {
      label: 'Rigueur brutale en crise',
      params: { effort: 2, duree: 2.5, mixImpots: 0, mixSalaires: 40, mixPrestations: 40, mixInvestPub: 20,
                conjoncture: 0.89314, vitesse: 0, hysteresis: 0.03, investK: 0.7, confiance: 0, defiance: 1 }
    }
  };

  const api = { AN0, DEFAULTS, PRESETS, K_TABLE, INV_TYPES, PIB_2026_MDS, kBase, kPlan, simulate, solveEffort };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DetteModel = api;
})(typeof window !== 'undefined' ? window : this);
