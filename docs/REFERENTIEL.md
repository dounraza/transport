# Référentiel de la gare routière d'Amoronankona

Source : classeur « référentiel CPP Transport » (manifestes d'octobre 2026 : 5 278 départs ; fichier des villes ; recherches web).

## Import

```powershell
cd server
python -I prisma/scripts/referentiel/convertir_xlsx.py "<classeur.xlsx>" prisma/scripts/referentiel/data/referentiel-amoronankona.json
npx tsx prisma/scripts/referentiel/import-referentiel.ts
```

Le JSON et le rapport (`data/rapport-import.json`) contiennent des données personnelles (téléphones des chauffeurs) : le dossier `data/` est exclu de Git. L'import est **idempotent** (relançable) : rien n'est dupliqué, une information déjà saisie par une coopérative n'est pas écrasée.

## Ce qui est intégré

| Onglet | Résultat |
|---|---|
| Villes (87) | 75 créées ; existantes rapprochées par nom. Codes alignés sur le référentiel : FNR → WFI (Fianarantsoa), ATS → AMO (Ambositra), ATB → ATJ (Antsirabe), ABL → AMA (Ambatolampy), BHJ → BHN (Behenjy). Noms existants conservés (Toliara = Tuléar, Toamasina = Tamatave). Betsiholany (codes BTS et BET) : une seule ville. |
| Arrêts (90) | 77 gares créées (arrêts communs) ; 9 rapprochées (Amoronankona, Fasan'ny Karana, Ambodivona, Fianarantsoa, Ambositra, Antsirabe gare du Nord, Ambatolampy, Betsiholany, Behenjy). Gares de province : position de la ville, à remplacer par la position réelle. 4 gares sans aucune position non créées (Antsahalava, Antokofoana, Ambohimanarivo, Vanofotsy). |
| Coopératives (81) | 80 créées (code `C-…`), rattachées à la gare d'Amoronankona ; « (non renseignée) » ignorée. Un compte chacune (voir ci-dessous). |
| Destinations (418) | 412 lignes **aller seulement** (`GRV-<code ville>`) : arrêt de départ Amoronankona, arrêt d'arrivée, zones et matrice tarifaire (standard = prix le plus fréquent ; minimum et maximum bornés à 50 %–150 % du standard, 32 lignes ajustées) ; ligne du planning et produit tarifaire associés. Distance estimée (vol d'oiseau × 1,3). Non publiées. |
| Chauffeurs (1 908) | 1 907 créés (code `CH-…`) dans leur coopérative principale. |
| Véhicules (1 679) | 1 672 créés, immatriculations au format « 1234 TBA » (12 corrigées : « V » en tête, lettre O pour 0) ; 7 saisies en double fusionnées ; 13 à vérifier ; 1 conflit (3427 TBL déjà dans une autre coopérative). Équipe : chauffeur principal titulaire, second chauffeur suppléant. |

**Activité** : le référentiel ne concerne que le **taxi-brousse**. Coopératives (`typesLignes`), lignes (`type`), gares (`Arret.typesLignes`) et véhicules (`Vehicule.typeActivite`) importés y sont affectés ; les autres arrêts reçoivent l'activité des lignes qui les desservent. Le tableau de bord (`GET /api/tableau-de-bord?activite=TAXI_BROUSSE`) filtre et regroupe ses chiffres par activité.

L'API de réservation accepte toujours les anciens codes de ville (FNR, ATS, ATB, ABL, BHJ).

## Comptes des coopératives

```powershell
cd server
npx tsx prisma/scripts/referentiel/creer-comptes-cooperatives.ts
```

Un compte par coopérative importée : identifiant `coop.<code>` (C-KOFIAM → `coop.kofiam`), mot de passe temporaire à changer à la première connexion. Les identifiants et mots de passe sont écrits dans `data/comptes-cooperatives.csv` (exclu de Git) : à remettre à chaque coopérative, puis à supprimer. Relancer le script ne crée que les comptes manquants.

## Retour des lignes

Les trajets sont exploités en **aller seulement** (`LigneReseau.retourActif = false`). Pour ouvrir le retour :

- la coopérative clique « Activer le retour » dans la ligne : arrêts de l'aller inversés, mêmes tarifs ; elle ajuste puis publie ;
- ou « Demander à la gare » : la demande arrive dans l'espace « Mes services » de la gare de rattachement, qui l'accepte (le retour est activé) ou la refuse avec un motif.

Routes : `POST /api/reseau/lignes/:id/retour`, `POST /api/reseau/lignes/:id/demande-retour`, `GET /api/reseau/demandes-retour`, `PUT /api/reseau/demandes-retour/:id`.
