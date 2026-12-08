# Membres, cartes CPP EPASS, services COLIS et RH, points de vente

## Menu Membres

Le menu **Membres** regroupe trois sous-menus (les écrans V1 Propriétaires et Chauffeurs restent accessibles) :

| Sous-menu | Fonctions | Rattachement |
|---|---|---|
| Propriétaires | — | véhicules possédés |
| Chauffeurs et receveurs | Chauffeur, Receveur | véhicules conduits (équipe) |
| Membres de bureau | Guichetier, Admin coopérative, Bagagiste, Revendeur Panera, Autre | lieu de travail (arrêt / gare du réseau, sur carte) |

Chaque écran reprend la présentation des véhicules : **cartes ou liste**, recherche, filtre par fonction, tuiles « sans carte EPASS » et « documents à régulariser ».

La fiche a six onglets : **Info** (carte EPASS, identité, services partenaires), **Détail** (modification), **Documents** (types attendus définis dans *Gestion des documents* pour la cible, versions, date de validité exigée si le type en a une, autres documents), **Statistiques** (6 mois : départs, jours actifs, places, km, destinations), **Planning** (à venir / historique ; sans objet pour le bureau), **Véhicules** ou **Lieu de travail**.

API : `GET/POST /api/membres/:type`, `GET/PUT /api/membres/:type/:id`, `POST …/photo`, `GET/POST …/documents`, `GET …/planning?periode=avenir|passe`, `GET …/stats` avec `:type` = `proprietaires | chauffeurs | bureau`. Fichiers : `GET /api/membres-fichiers/:nom` (coopérative propriétaire uniquement).

## Carte CPP EPASS

Véhicules, propriétaires, chauffeurs et membres de bureau reçoivent une carte **CPP EPASS** pour faciliter leur passage aux points de vente des partenaires.

- Numéro `EP-XXXX-XXXX-C` (chiffre de contrôle Luhn), validité 3 ans.
- Une seule carte active ou suspendue par titulaire (409 sinon).
- Actions : suspendre, réactiver, déclarer perdue, remplacer (nouveau numéro, l'ancienne passe « Remplacée »).
- Visible sur la fiche du membre (onglet Info) et sur la fiche Véhicules V2 (onglet Détail).

### Commande auprès de la gare d'Amoronankona

Les services de la gare sont dans le menu **Services** de la coopérative ; les activités dans Ma coopérative V2 → Activités (voir [ACTIVITES.md](ACTIVITES.md)).

Une coopérative n'émet plus elle-même ses cartes : elle les **commande à sa gare** (partenaire « Gare d'Amoronankona — services aux coopératives », accord traité par la gare, script `add-demo-grv-services.ts`).

- **Commander la carte (20 000 Ar)** sur la fiche du chauffeur, du véhicule, du propriétaire ou du membre de bureau : une demande de service est créée, à régler à la caisse de la gare. Tant qu'elle est en cours, la fiche affiche « Commande SRV-… en cours » à la place du bouton.
- La gare encaisse puis **valide** la demande depuis son espace : la carte est émise automatiquement (étape « Carte CPP EPASS émise : EP-… »).
- Une seule carte par titulaire : une nouvelle commande est refusée tant qu'une carte est en service ou qu'une commande est en cours.
- **Déclarer la perte** crée une déclaration gratuite : la carte est désactivée immédiatement, une nouvelle carte peut ensuite être commandée.
- **Porte-badge** (5 000 Ar l'unité, prix à confirmer) : commandé à la quantité depuis les services de la gare.
- Sans adhésion aux services de la gare, la fiche propose le lien « Adhérer aux services de la gare ».
- Suspendre / réactiver restent à la main de la coopérative. Émission directe, remplacement et « doter tous » sont réservés au super admin.

API : `GET /api/epass?titulaireType=&titulaireId=`, `GET /api/epass/service?titulaireType=&titulaireId=` (coopérative : service de commande et de perte proposé, commande en cours), `POST /api/epass` et `POST /api/epass/emettre-tous` (super admin, `cooperativeId`), `PUT /api/epass/:id { action }`. Tests : `server/src/epassService.test.ts`.

## Points de vente des partenaires

Chaque partenaire déclare ses points de vente (onglet **Points de vente** de l'espace partenaire / de la fiche admin) : nom, adresse, **position GPS** (clic sur la carte), horaires, téléphone, **TPE CPP PAY** (exige le nom de la **boutique CPP PAY**), n° de TPE, **groupe Adelya** (fidélisation), **carte EPASS obligatoire** ou non, et les opérations traitées à ce point.

Côté coopérative, l'onglet **Points de vente** du service affiche la liste et la carte. Lors d'une demande payante, le mode **Au point de vente** apparaît si un point traite l'opération ; si la carte EPASS y est obligatoire et que le bénéficiaire n'en a pas, la demande est refusée (409) et l'écran le signale avant l'envoi. Le partenaire retrouve les dossiers d'un point (`GET /api/services/points-vente/:id/demandes`) et saisit le paiement avec la référence du ticket TPE.


### Disponibilité par point de vente

- **Opération / prestation** (fiche de l'opération, super admin) : « Tous les points de vente » (par défaut) ou « Certains points de vente » (cases à cocher, filtre par nom ou ville). Une opération limitée n'est proposée, au point de vente, que dans ceux qui sont cochés ; le catalogue de la coopérative l'indique (« 3 points de vente : … »). Migration : une opération déjà reliée à une partie seulement des points de vente actifs reste limitée à ceux-ci.
- **Offre** (partenaire ou super admin) : même choix ; l'offre affiche « Tous les points de vente » ou la liste. Un achat avec cashback dans un point de vente où l'offre n'est pas valable est refusé.
- **Rendez-vous** : chaque modèle de planning de prestation peut être rattaché à un **point de vente** (proposant la prestation). Les créneaux affichent le point de vente, la coopérative peut filtrer par point de vente, et **chaque point de vente a sa propre capacité** ; la demande enregistre le point de vente du créneau.
- **Planning d'équipe** (partenaire) : sélecteur « Point de vente » en haut du planning (calendrier, personnes par date, modèles, personnel). Le personnel a un point de vente d'affectation (ou « polyvalent ») ; modèles et tâches peuvent être rattachés à un point de vente (les tâches créées par un modèle héritent du sien). Une personne affectée à un autre point de vente n'est pas proposée sur une tâche d'un point de vente (« Affecté(e) au point de vente … »).

API : champs `tousPointsVente` et `pointVenteIds` des opérations et des offres ; `pointVenteId` des modèles de prestation, modèles et tâches d'équipe, personnel ; filtres `?pointVenteId=` sur `GET /api/services/operations/:id/creneaux`, `/partenaires/:id/planning-prestation`, `/api/equipe/{personnel,modeles,taches,mois,personnes-mois}`. Tests : `server/src/pointsVente.test.ts`.

## Service COLIS (CPP Relais)

| Opération | Prix | À l'usage |
|---|---|---|
| Commande d'une imprimante de tickets | 250 000 Ar | — |
| Commande de rouleaux autocollants | 20 000 Ar par rouleau de 1 000 étiquettes (**commande à la quantité**) | — |
| Activation du service ticket simple | gratuit | 200 Ar par ticket (coût) |
| Option SMS de suivi | gratuit | 500 Ar par SMS (coût) |
| Devenir point de retrait des colis des autres opérateurs CPP | gratuit | 500 Ar par colis reçu (**revenu**) |
| Transport de colis interville | gratuit | 15 % de commission plateforme |

Les prestations (lignes, prix, horaires) se définissent sur **relais.cpp-system.com** (`siteExterne` du partenaire, `lienExterne` des opérations). Une commande à la quantité peut être renouvelée même si la précédente est en cours.

## Service RH — POINTAGE_GRV_AMORONAKONA

Partenaire « Pointage GRV Amoronankona » (compte `pointage.grv`) : inscription des membres de bureau et des chauffeurs au pointage (3 000 Ar / mois), relevé de présence (document « Relevé de présence » déposé dans la fiche du membre à la validation), désinscription. Borne de pointage à la GRV avec carte EPASS obligatoire.

## Démo

`npx tsx prisma/scripts/add-demo-membres-colis.ts` (après les autres scripts) : types de documents membres, COLIS, RH, 7 points de vente, 6 membres de bureau, receveurs, documents, cartes EPASS pour tous les titulaires de Coop Démo, adhésion RH validée, inscriptions payées à la borne, commande de 5 rouleaux.

Tests : `server/src/membres.test.ts` (isolation, documents, EPASS, points de vente, EPASS obligatoire, quantité).
