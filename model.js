/*
 * Modèle de trajectoire de la dette publique / PIB (France, 2026 → 2036 ou 2041).
 * Série Instagram « Dette : ni panique, ni slogans », post 2 : le multiplicateur keynésien.
 *
 * Modèle illustratif, volontairement simple : il reproduit les scénarios de la slide 13 du post.
 * Toutes les grandeurs sont en part de PIB (0.005 = 0,5 point de PIB), sauf mention contraire.
 *
 * Fonctionne dans le navigateur (window.DetteModel) et sous Node (require).
 */
(function (root) {
  'use strict';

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

  // Part de l'effet final de l'investissement obtenue dès la 1re année (0,8 / 2,6 dans le post).
  const INV_START = 0.8 / 2.6;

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
    // 3. Conjoncture
    conjoncture: 0.10222, // -0,5 = reprise, 0 = normale, 1 = crise
    hysteresis: 0,        // PIB perdu en plus chaque année, par point d'effort (cicatrice)
    // 4. Investissement
    investMds: 15,        // Md€ par an
    investK: 2.6,         // PIB gagné à terme par euro investi chaque année
    investDelai: 5,       // années avant le plein effet
    // 5. Marchés et taux
    taux0: 2.4,           // taux apparent de la dette en 2026, %
    tauxFin: 2.9,         // taux apparent atteint au bout de 5 ans, %
    primeDette: 0.03,     // hausse du taux (pt) par point de dette au-dessus du départ
    confiance: 0.2,       // baisse du taux (pt) grâce à un plan crédible (s'il y a un effort)
    defiance: 0,          // hausse du taux (pt) à partir de la 2e année si les marchés s'inquiètent
    maturite: 8,          // durée moyenne de la dette, en années (vitesse de transmission des taux)
    // 6. Croissance
    reprise: 0,           // croissance en plus à partir de la 2e année, en points
    repriseK: 0.7,        // k des marches posées pendant la reprise (×)
    horizon: 10           // années simulées
  };

  /** k de base du plan, à partir de la répartition et de la conjoncture. */
  function kBase(p) {
    const w = {
      impots: Math.max(0, p.mixImpots), salaires: Math.max(0, p.mixSalaires),
      prestations: Math.max(0, p.mixPrestations), investPub: Math.max(0, p.mixInvestPub)
    };
    let tot = w.impots + w.salaires + w.prestations + w.investPub;
    if (tot <= 0) { w.impots = w.salaires = w.prestations = w.investPub = 1; tot = 4; } // aucune part : répartition égale
    const c = p.conjoncture;
    let k = 0;
    for (const key of Object.keys(w)) {
      const t = K_TABLE[key];
      // De la reprise (-0,5 : k normal divisé par deux) à la crise (1 : k de crise).
      const kk = c >= 0 ? t.normal + c * (t.crise - t.normal) : t.normal * (1 + c);
      k += (w[key] / tot) * kk;
    }
    return k;
  }

  /** k effectif du plan : k de base, augmenté si l'effort annuel est rapide. */
  function kPlan(p) {
    const speed = 1 + p.vitesse * Math.max(0, p.effort - 0.5) / 0.5;
    return kBase(p) * speed;
  }

  /** Simule la trajectoire. Renvoie les séries année par année (en % pour la dette). */
  function simulate(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const T = Math.round(p.horizon);
    const d0 = p.dette0 / 100, p0 = p.deficitPrim / 100, g = p.croissance / 100, infl = p.inflation / 100;
    const b = p.partImpots, e = p.effort / 100, yrs = p.duree;
    const i0 = p.taux0 / 100, iEnd = p.tauxFin / 100, M = Math.max(1, p.maturite);
    const bps = p.primeDette / 100;
    const inv = p.investMds / PIB_2026_MDS;
    const kc = kPlan(p);
    const hyst = p.hysteresis; // PIB perdu en plus chaque année, par unité d'effort
    const D = Math.max(1, Math.round(p.investDelai));
    const invK = t => p.investK * (D === 1 ? 1 : INV_START + (1 - INV_START) * (Math.min(t, D) - 1) / (D - 1));

    let d = d0, s = 0, prevF = 1;
    const years = [2026], dette = [d0 * 100], pibEcart = [0], taux = [i0 * 100], solde = [-(p0 + i0 * d0) * 100];
    for (let t = 1; t <= T; t++) {
      const ib = i0 + (iEnd - i0) * Math.min(t, 5) / 5;
      const conf = e > 0 ? (p.confiance / 100) * Math.min(t, 3) / 3 : 0;
      const prem = bps * Math.max(0, d - d0) * 100 + (t >= 2 ? p.defiance / 100 : 0) - conf;
      s = s + (prem - s) / M;
      const i = ib + s;

      const E = e * Math.min(t, yrs);
      let L = 0;
      for (let j = 1; j <= t; j++) {
        const tr = e * Math.max(0, Math.min(1, yrs - (j - 1)));
        const a = t - j;
        const kj = kc * (p.reprise > 0 && j >= 2 ? p.repriseK : 1);
        L += tr * (kj * RAMP[Math.min(a, 2)] + hyst * a);
      }
      const G = inv * invK(t);
      const F = 1 - L + G;
      let gr = (1 + g + (t >= 2 ? p.reprise / 100 : 0)) * (1 + infl) - 1;
      gr = (1 + gr) * F / prevF - 1;
      prevF = F;
      const primaire = p0 - E + b * L + inv - b * G; // déficit hors intérêts de l'année
      d = d * (1 + i) / (1 + gr) + primaire;

      years.push(2026 + t);
      dette.push(d * 100);
      pibEcart.push((F - 1) * 100);
      taux.push(i * 100);
      solde.push(-(primaire + i * d) * 100);
    }
    return {
      years, dette, pibEcart, taux, solde,
      k: kc,
      rapporte: 1 - b * kc,              // ce que rapporte 1 € économisé, chaque année (slide 8)
      effortMds: p.effort / 100 * PIB_2026_MDS,
      effortTotalMds: p.effort / 100 * Math.min(p.duree, T) * PIB_2026_MDS
    };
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
    criseGrece: {
      label: 'Rigueur brutale en crise',
      params: { effort: 2, duree: 2.5, mixImpots: 0, mixSalaires: 40, mixPrestations: 40, mixInvestPub: 20,
                conjoncture: 0.89314, vitesse: 0, hysteresis: 0.03, investK: 0.7, confiance: 0, defiance: 1 }
    }
  };

  const api = { DEFAULTS, PRESETS, K_TABLE, PIB_2026_MDS, kBase, kPlan, simulate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DetteModel = api;
})(typeof window !== 'undefined' ? window : this);
