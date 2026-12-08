# Planning V2 — Modèles de planning mensuels

> Proposition du 20/11/2026. La V1 (« Planning » → onglet « Modèles d'itinéraire ») reste en place, sans modification.
> La V2 est accessible par une entrée de menu séparée, **Planning V2**.

## 1. Analyse de la V1 (modèles d'itinéraire)

| Limite de la V1 | Conséquence |
|---|---|
| Un modèle = **une seule ligne** | Pour planifier un mois, il faut gérer N modèles séparément ; aucune notion de « plan type » de la coopérative. |
| **Une seule heure** par ligne (`heure`) + un **quota** par jour | Impossible d'exprimer « 06:00, 08:30 et 14:00 » ; tous les départs générés ont la même heure. |
| Quota identique pour tous les jours de semaine | Pas de « 3 départs le lundi, 1 le mardi ». Seule distinction : semaine / week-end. |
| Modèle de véhicule lié **sans visibilité** | On ne voit ni le plan des sièges ni combien de véhicules de ce modèle la flotte possède. |
| Génération par période libre | Le besoin réel est « appliquer le plan au mois de décembre ». |

## 2. Proposition V2

### Concepts
- **Modèle de planning** (ex. « Plan standard », « Plan fêtes de fin d'année ») : nom, description, actif / inactif. Il contient plusieurs **plannings par destination**.
- **Planning par destination** : une ligne de la coopérative + un **modèle de véhicule** (capacité, schéma des sièges, nombre de véhicules de ce modèle dans la flotte) + une **grille hebdomadaire** : pour chaque jour (Lun → Dim), une liste d'heures de départ.
- **Application à un mois** : on choisit un modèle et un mois → **aperçu** (départs par destination, places offertes, besoin en véhicules par jour comparé à la flotte, doublons ignorés) → **confirmation**. Les départs créés sont les mêmes que ceux de la V1 : ils apparaissent dans le calendrier existant, où l'on affecte véhicules et chauffeurs.

### Règles
1. Un modèle ne contient qu'**un planning par destination** (unicité modèle + ligne).
2. La ligne doit appartenir à la coopérative ; le modèle de véhicule doit exister.
3. Chaque planning par destination a **au moins un départ** dans la semaine ; heures au format HH:MM, **pas deux fois la même heure** le même jour.
4. À l'application : un départ existant à la **même date, même ligne et même heure** n'est pas recréé (doublon).
5. Alerte (non bloquante) si, un jour donné, le nombre de départs d'un modèle de véhicule dépasse le nombre de véhicules de ce modèle en état de rouler.
6. Isolation : une coopérative ne voit, ne modifie et n'applique que ses propres modèles.

### Modèle de données (ajouts, sans toucher aux tables V1)
```text
PlanningModel        id, cooperativeId, nom, description?, actif, createdAt, updatedAt
                     UNIQUE(cooperativeId, nom)
PlanningModelRoute   id, planningModelId, ligneId, vehicleModelId
                     UNIQUE(planningModelId, ligneId)
PlanningModelSlot    id, routeId, jour (LUN..DIM), heure "HH:MM"
                     UNIQUE(routeId, jour, heure)
PlanningDeparture    + planningModelId? (traçabilité : départ issu d'un modèle V2)
```

### API (`/api/v2/…`)
```text
GET    /api/v2/planning-models                 liste + résumé (destinations, départs/semaine)
GET    /api/v2/planning-models/:id             détail complet (destinations, véhicule, sièges, grille)
POST   /api/v2/planning-models                 création (avec destinations et créneaux)
PUT    /api/v2/planning-models/:id             remplacement complet
DELETE /api/v2/planning-models/:id
POST   /api/v2/planning-models/:id/apply       {month:"AAAA-MM", confirm:false|true}
GET    /api/v2/vehicle-models                  modèles + schéma des sièges + nombre dans la flotte de la coopérative
```

### Écran « Planning V2 »
- Liste des modèles sous forme de cartes : nom, nombre de destinations, départs par semaine, boutons **Modifier**, **Appliquer à un mois**.
- Éditeur : nom et description, puis une carte par destination :
  - choix de la ligne et du **modèle de véhicule**, avec **schéma des sièges** et « N véhicules de ce modèle dans la flotte » ;
  - **grille de la semaine** : sous chaque jour, les heures de départ (puces supprimables) et « + Heure » ;
  - raccourci « Copier le lundi sur les jours de semaine ».
- Fenêtre « Appliquer à un mois » : sélection du mois, aperçu chiffré, alertes de capacité, confirmation, puis lien vers le calendrier.

## 3. Hors périmètre V2 (à décider)
- Remplacer définitivement la V1 et migrer les modèles d'itinéraire existants.
- Exceptions de calendrier (jours fériés, jours sans départ).
- Affectation automatique des véhicules et chauffeurs.
