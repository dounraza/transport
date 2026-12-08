# Activités des coopératives et services de la gare

## Types d'activité

Taxi-brousse, taxi-be, bus du personnel, **navette** (nouvelle), autre. Une coopérative peut en exercer plusieurs ; les véhicules (`typeActivite`), arrêts (`typesLignes`), lignes du réseau (`type`) et partenaires (`typesActivite`) y sont affectés.

## Entité de rattachement

Chaque activité d'une coopérative dépend d'une **entité de rattachement** (son système de billetterie) : pour le taxi-brousse, la **gare d'Amoronankona**. Une organisation déclare les activités dont elle est l'entité de rattachement (`Organisation.typesActivite`, case à cocher dans la fiche organisation, super admin).

Pour l'instant la gare d'Amoronankona est l'entité de rattachement des quatre activités. Les coopératives de taxi-be seront rattachées plus tard à une entité dédiée (ex. « G2TP Urbain », réservée au taxi-be) : il suffira de la créer, de cocher « Taxi-be » dans sa fiche, de la retirer de la gare et de lui confier les opérations d'activation correspondantes.

## Activation d'une activité

- Une coopérative **ne modifie plus elle-même** ses activités (refus 403) : elle les demande à son entité de rattachement. Le super admin peut toujours les corriger (Ma coopérative V2 → Caractéristiques).
- Onglet **Activités** de **Ma coopérative V2** (coopérative ; super admin pour la coopérative choisie) : l'état de chaque activité (active, demande en cours, à demander), le bouton **Demander l'activation** (qui ouvre la demande dans le service de la gare), l'entité de rattachement et ses coordonnées, le lien vers les services de la gare. L'ancienne adresse `/ma-gare` y renvoie.
- La demande est une **souscription** de la coopérative (`OperationService.activiteActivee`) avec l'**autorisation d'exploitation** de l'activité (pièce obligatoire) et les autres pièces (facultatives). La gare ne peut pas la valider sans l'autorisation ; à la validation, l'activité est ajoutée à la coopérative (étape « activité … activée »).
- Seules les activités actives apparaissent dans les **filtres** et les **listes de choix** des écrans de la coopérative : tableau de bord, véhicules V2 (avec les tuiles de synthèse), arrêts, lignes du réseau, planning trajet (calendrier et journée), formulaires (activité d'un véhicule, d'un arrêt, type d'une ligne). Le filtre est masqué quand une seule activité est active. Le super admin voit toutes les activités.

Départs du planning d'une activité : véhicule affecté de cette activité, ou, sans véhicule, ligne dont le trajet correspond à une ligne du réseau de cette activité.

## Services de la gare

Les services de la gare sont un partenaire du menu **Services** (« Gare d'Amoronankona — services aux coopératives », traité par la gare), accessible aussi depuis l'onglet Activités :

| Service | Type | Prix |
|---|---|---|
| Activation taxi-brousse / taxi-be / bus du personnel / navette | souscription + autorisation d'exploitation | gratuit (frais à définir) |
| Carte CPP EPASS (chauffeur, véhicule, propriétaire, membre) | demande | 20 000 Ar |
| Porte-badge | demande à la quantité | 5 000 Ar (à confirmer) |
| Déclaration de perte de carte | déclaration | gratuit |
| Ajout d'une tablette de billetterie | demande | à définir |
| Box à la gare (point de vente) | demande | à définir |
| Installation d'un TPE / d'une tablette pour activer les retours | demande | à définir |

Les prix « à définir » sont notés en note interne (super admin) : à fixer dans Services partenaires → opérations. L'écran du retour d'une ligne renvoie vers l'onglet Activités pour l'installation d'un TPE ou d'une tablette.

## Partenaires par activité

`Partenaire.typesActivite` (fiche partenaire, super admin) : un partenaire n'est proposé qu'aux coopératives exerçant au moins une de ses activités (aucune cochée = toutes). Démo : ARO et le pointage GRV sont réservés au taxi-brousse.

## API

`GET /api/activites` (activités des filtres), `GET /api/activites/cooperative` (coopérative ; super admin avec `?cooperativeId=`), filtres `?activite=` sur `GET /api/v2/vehicules`, `GET /api/reseau/arrets`, `GET /api/planning/month`, `GET /api/planning/day` (et `?type=` sur les lignes).

Démo : `npx tsx prisma/scripts/add-demo-grv-services.ts`. Tests : `server/src/activites.test.ts`.
