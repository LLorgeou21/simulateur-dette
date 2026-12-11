// Vérifie que le modèle JavaScript redonne les chiffres de la slide 13 du post (dette / PIB en 2036, en %).
// Lancer avec : node test/check.js
const M = require('../model.js');
const R = M.PRESETS.raisonnable.params;
const cases = [
  ['Plan raisonnable', {}, 141.4],
  ['Très mauvais', M.PRESETS.tresMauvais.params, 173.3],
  ['Très bon', M.PRESETS.tresBon.params, 127.5],
  ['Sans plan', M.PRESETS.sansPlan.params, 162.6],
  ['Effort sur l\'activité (+18)', { mixImpots: 0, mixSalaires: 40, mixPrestations: 40, mixInvestPub: 20, conjoncture: 0.73365, hysteresis: 0.03 }, 159.5],
  ['Deux fois plus vite (+4)', { effort: 1, duree: 3 }, 145.6],
  ['Marchés inquiets (+7)', { confiance: 0, defiance: 1 }, 148.4],
  ['Investissement peu productif (+6)', { investK: 0.7 }, 147.1],
  ['Sans investissement', { investMds: 0 }, 143.7],
  ['Rigueur brutale en crise', M.PRESETS.criseGrece.params, 185.9]
];
let ok = true;
for (const [name, p, expected] of cases) {
  const r = M.simulate(Object.assign({}, R, p));
  const got = r.dette[10];
  const pass = Math.abs(got - expected) <= 0.6;
  if (!pass) ok = false;
  console.log(`${pass ? 'OK ' : 'ÉCART'}  ${name.padEnd(36)} attendu ${expected.toFixed(1)}  obtenu ${got.toFixed(1)}  (k = ${r.k.toFixed(2)})`);
}
process.exit(ok ? 0 : 1);
