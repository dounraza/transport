# Réseau — Villes, arrêts, lignes et zones tarifaires

> Ajouté le 20/11/2026. Menu **Réseau** → Villes, Arrêts, Lignes. Indépendant des « Lignes » V1 (rattachées au catalogue PAY), qui restent inchangées.

## Villes (`/reseau/villes`)
- Référentiel **commun** à tout le réseau : nom, **code à 3 lettres** (TNR, FNR…), région, **GPS**, actif.
- Lecture pour tous ; création / modification **réservées à l'administrateur**. Placement sur la carte au clic.
- Suppression refusée si la ville porte des arrêts ou des lignes (la désactiver).

## Arrêts (`/reseau/arrets`)
- Rattachés à une ville : nom, code, type (**gare routière, arrêt, parking, point de vente**), **GPS obligatoire**, adresse / repère, actif.
- **Communs** (créés par l'admin, modifiables par lui seul) ou **propres à une coopérative** (invisibles des autres).
- Suppression refusée si l'arrêt est desservi par une ligne.

## Lignes (`/reseau/lignes`)
- Par coopérative : code unique, nom, **type** (taxi-brousse, taxi-be, bus du personnel, autre + libellé), couleur, ville de départ / d'arrivée, distance, durée, active.
- **Sens aller** et **sens retour**, chacun avec sa liste ordonnée d'arrêts (au moins 2), qui **peuvent différer**. Par arrêt : distance et temps depuis le départ du sens, zone tarifaire.
- Contrôles : premier arrêt aller dans la ville de départ, dernier dans la ville d'arrivée (et l'inverse pour le retour) ; pas d'arrêt en double dans un sens ; distances croissantes.
- Raccourci « Copier l'aller inversé » pour préremplir le retour.

## Zones tarifaires
- Par ligne : nom, couleur, **tarif standard, minimum, maximum** (Ariary), avec **minimum ≤ standard ≤ maximum**.
- Chaque arrêt d'un sens est rattaché (ou non) à une zone.

## Données (migration `reseau`, additive)
`City` + `region`, `actif` · `Arret` · `LigneReseau` · `LigneArret` (ligne, sens, ordre, arrêt, distance, temps, zone) · `ZoneTarifaire`.

## À décider
- Tarif entre deux zones (origine → destination) plutôt que par zone d'arrivée.
- Lien avec le catalogue PAY (création automatique des produits par zone) et avec le planning.
- Horaires par arrêt (fiche horaire) pour les taxi-be et bus du personnel.
