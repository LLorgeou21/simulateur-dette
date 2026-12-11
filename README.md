# Simulateur de dette publique

Simulateur interactif de la série Instagram **« Dette : ni panique, ni slogans »**, qui accompagne le post sur le multiplicateur keynésien.

Choisissez un scénario type, puis réglez chaque paramètre : la trajectoire de la dette / PIB de la France, de 2026 à 2036 (ou 2041), se recalcule en direct.

La page est organisée en onglets :

- **Explorer** : les scénarios types et les réglages principaux ;
- **Tous les réglages** : les paramètres du modèle, par catégorie (point de départ, plan d'économies, conjoncture, investissement, marchés et taux, événements) ;
- **Comparer** : garder un scénario A et le comparer à un scénario B ;
- **Objectif** : l'effort annuel nécessaire pour atteindre une dette visée ;
- **Comment ça marche** : le modèle, ses limites et les sources.

Le graphique peut afficher une fourchette d'incertitude (k 30 % plus bas ou plus haut).

## Utilisation

La page est entièrement statique : aucun serveur, aucune installation, aucune bibliothèque.

- **En local** : ouvrez `index.html` dans un navigateur.
- **En ligne (GitHub Pages)** : *Settings → Pages → Deploy from a branch*, branche `main`, dossier `/ (root)`. Le site sera à l'adresse `https://<votre-compte>.github.io/<nom-du-dépôt>/`.

Les réglages sont enregistrés dans l'adresse de la page : le bouton « Copier le lien de ce scénario » permet de partager un scénario précis.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | La page, avec l'explication « Comment ça marche » et les sources |
| `style.css` | La charte graphique Repère de la série |
| `model.js` | Le modèle seul (aucun affichage), utilisable dans le navigateur et sous Node |
| `app.js` | Onglets, curseurs, scénarios types, graphique, comparaison, objectif, lien partageable |
| `test/check.js` | Vérifie que le modèle redonne les chiffres de la slide 13 du post |

Pour lancer la vérification : `node test/check.js` (Node 16 ou plus).

## Le modèle, en bref

- **Le multiplicateur k** : PIB perdu pour 1 € de déficit en moins. Il est calculé à partir de ce que l'on réduit (impôts, salaires et achats publics, prestations, investissement) et de l'état de l'économie, avec les valeurs de Gechert et Rannenberg (2018). Il augmente si l'effort annuel dépasse 0,5 point de PIB.
- **Chaque « marche » d'effort** pèse sur le PIB à 60 % la 1re année, 90 % la 2e, puis 100 % de façon durable. Une cicatrice optionnelle (hystérèse) creuse la perte chaque année.
- **Le PIB perdu coûte deux fois** : des impôts en moins (part réglable, 0,5 par défaut) et une dette plus lourde par rapport au PIB.
- **Abandon de l'effort** : à partir de l'année choisie, les économies disparaissent, mais tout ou partie de la perte de PIB reste, et le plan perd sa crédibilité.
- **L'investissement public** ajoute du PIB, qui rapporte des impôts. Infrastructures : l'effet monte puis plafonne. Recherche : il continue de grandir. Dépenses courantes : effet faible, sans accumulation.
- **Les taux** = taux de la zone euro (piloté par la BCE) + écart propre à la France. L'écart réagit à la dette, au déficit au-dessus de 3 %, à la confiance ou à la défiance des marchés, et à l'abandon du plan. Le filet de la BCE peut le plafonner tant que le plan est tenu. La hausse se transmet progressivement, selon la durée moyenne de la dette.
- **Les événements** : une reprise datée, une crise datée (perte de PIB, rebond partiel, k de crise pour les marches posées pendant la crise), la rigueur des pays voisins (exportations), la réaction de la BCE (qui modifie k et les taux).
- **Dynamique de la dette** : `dette(t) = dette(t−1) × (1 + taux) / (1 + croissance nominale) + déficit hors intérêts`.

Avec ses réglages par défaut, le modèle reproduit les scénarios de la slide 13 du post ; toutes les options ajoutées sont neutres par défaut.

Ce sont des **scénarios illustratifs, pas des prévisions**. Les k sont incertains, en particulier par type de dépense, et les réactions de la BCE, des voisins et des marchés sont stylisées. Le modèle ignore notamment l'inflation induite et les réformes.

## Sources

- Gechert & Rannenberg (2018), *Which fiscal multipliers are regime-dependent?*, Journal of Economic Surveys
- Auerbach & Gorodnichenko (2012), *Measuring the output responses to fiscal policy*, AEJ: Economic Policy
- House, Proebsting & Tesar (2020), *Austerity in the aftermath of the Great Recession*, Journal of Monetary Economics
- Jordà & Taylor (2016), *The time for austerity*, Economic Journal
- Fatás & Summers (2018), *The permanent effects of fiscal consolidations*, Journal of International Economics
- Abiad, Furceri & Topalova (2016), *The macroeconomic effects of public investment*, Journal of Macroeconomics
- Antolin-Diaz & Surico (2025), *The long-run effects of government spending*, American Economic Review
- Données : Insee, PLF 2027, Banque de France, OCDE (sensibilité du solde budgétaire au PIB)

Calculs et modèle : les nôtres.
