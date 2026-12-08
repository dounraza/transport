# Coopérative (sécurité), commissions système, versements, planning et réservations

## Ma coopérative V2

- **Profil** : logo (image, affiché dans l'en-tête de la fiche), page Facebook (adresse `https://www.facebook.com/…` vérifiée), moyen de paiement des versements reçus.
- **Sécurité** (nouvel onglet, gestionnaires) : longueur minimale des mots de passe (8 à 32 ; lettres + chiffres exigés dès 10), durée de session (1 à 72 h, appliquée à la connexion), comptes de la coopérative (gestionnaire / agent de guichet), création avec mot de passe temporaire, réinitialisation, désactivation (connexion refusée). On ne peut ni se désactiver soi-même ni supprimer le dernier gestionnaire actif.
- **Moyens de paiement** des acteurs : coopérative, propriétaires, chauffeurs/receveurs, membres de bureau — Mobile Money (opérateur + numéro), banque (banque + RIB) ou espèces.

## Commissions (toutes fixées par le super admin CPP)

| Catégorie | Commissions | Particularité |
|---|---|---|
| **Système** | organisations de rattachement (GRV 1,3 %, CPCTRV 0,4 %…), vente en ligne, réseau CPP | prélevées à la source ; chacune **obligatoire** ou **facultative** |
| **Coopérative** | coopérative, guichet, revendeur de gare (Panera) | drapeau **déduite de la recette** |

- Les comptes d'organisation ne modifient plus leurs commissions : seul le super admin le fait (onglet de l'organisation ou fiche coopérative).
- **Réseau CPP** facultatif : la coopérative l'active elle-même (bouton « Activer le réseau CPP ») en acceptant les conditions de vente en ligne. La commission réseau CPP ne s'applique qu'aux réservations venues du réseau CPP connecté, **à la place** de la commission vente en ligne (elle est moins chère) ; le versement de ces réservations en est diminué.
- **Déduite de la recette** : oui → retenue à la source, versement planifié côté coopérative ; non → la recette va au chauffeur / propriétaire, qui règle la coopérative ensuite. La coopérative peut changer ce réglage ; les taux restent ceux de CPP.

## Modèles de versement — simulation par acteur

Critères : prix du billet × **nombre de personnes**, canal (gare, en ligne, réseau CPP), véhicule.
Chaque modèle définit la **part du chauffeur** (% de la recette ou Ar par départ) et deux interrupteurs :

- **Versement chauffeur actif** : sa part est déduite et versée directement par le système ; sinon elle reste dans le versement par défaut et la coopérative paie le chauffeur par ses moyens (la simulation montre quand même son gain).
- **Versement propriétaire actif** : le net est versé directement au propriétaire, la coopérative ne reçoit que ses commissions ; sinon tout le net est versé à la coopérative, qui reverse.

La simulation affiche le total des commissions système (détail par commission), les gains de chaque acteur et la liste des versements. Chaque véhicule choisit son **entité de versement** (coopérative ou gare de rattachement) dans la fiche Véhicules V2 → Caractéristiques, avec ses options de confort (clim, classe, confort plus).

API : `POST /api/coop-v2/versements/:id/repartition { prix, nbPersonnes, canal, vehiculeId }`.

## Lignes du réseau

- **Libellé court** : `10 caractères ville de départ -> 10 caractères ville d'arrivée` (ex. `ANTANANARI -> FIANARANTS`), modifiable ; recalculé pour les lignes existantes par le script de démo.
- **Supplément premium** (Ar) par ligne : ajouté au prix des places marquées premium dans le **modèle de véhicule** (menu Planning → Modèles de véhicules, super admin).
- **Matrice tarifaire** : badge « Prix publiés le … » / « modifiée depuis la publication » / « Prix non publiés ».
- **Synchroniser le catalogue** (lignes du réseau, catalogue de vente) : republie toutes les lignes en vente en ligne et rend compte ligne par ligne (`POST /api/pay/synchroniser`).

## Planning

Menu **Planning** : *Planning trajet* (calendrier, **vue destinations**, modèles de planning V2 intégrés), *Modèles de planning*, *Modèles de véhicules*.
La vue destinations est un tableau destinations × jours du mois : véhicules planifiés / personnes ayant réservé (couleur = remplissage) ; un clic ouvre le jour dans le calendrier. `GET /api/planning-destinations?mois=AAAA-MM`.

Fiche d'un membre → Planning : **vue calendrier** avec départs (les siens et ceux des véhicules de son équipe ; pour un propriétaire, ceux de ses véhicules), **indisponibilités** et **rendez-vous** ; un départ tombant pendant une indisponibilité est signalé. `GET/POST/DELETE /api/membres/:type/:id/agenda`.

## Vente → Réservations

**Disponibilité** d'un départ = places du véhicule affecté (ou, à défaut, du modèle de véhicule prévu par le modèle de planning / d'itinéraire) − places déjà réservées. Les options de confort ne retiennent que les départs dont le véhicule est affecté.

**Tarif** : matrice de la ligne réseau de même trajet (première → dernière zone, ou l'inverse au retour), enfant / standard ; adulte au tarif **haute saison** si la date tombe dans une catégorie de vente haute saison active ; + supplément premium. À défaut de matrice : prix du produit catalogue de la ligne.

**Parcours** (bouton « Nouvelle réservation » ou « Réserver » dans le catalogue) : recherche par ville, date, places et options (clim, classe, confort plus ; toutes les coopératives pour le super admin, la sienne sinon) → choix des sièges sur le schéma du véhicule + options voyage (catalogue de la coopérative : bagage, dépôt à l'arrivée, ramassage, repas) → passagers (adulte / enfant) et client → paiement → confirmation.

**Paiement** : modes activés dans *Paramétrage* (paiement différé PA, espèces, Mobile Money, virement, bon d'achat) et **délai** (24 h par défaut). Espèces = payé ; Mobile Money / virement / bon = payé si la référence est saisie (bon : obligatoire) ; sinon *en attente* jusqu'à l'échéance, puis *en retard* → onglet **Paiements et relances** (relance SMS simulée, enregistrement du paiement). **Annulation** : motif obligatoire, sièges libérés, paiement reçu → « à rembourser ». Onglet **Statistiques** : réservations, passagers, CA, encaissé, en attente, retards, annulations, par jour / canal / mode / destination.

Les sièges sont protégés par une contrainte d'unicité (départ, siège) : deux réservations simultanées du même siège → la seconde reçoit 409.

## API publique de réservation (sites tiers)

Voir [API-TIERS.md](API-TIERS.md) : API publique, menu **Gestion des API** du super admin (tiers, statistiques, journal, coût et facturation).

## Démo et tests

`npx tsx prisma/scripts/add-demo-reservations.ts` (après les autres scripts) — compte agent `guichet.demo` / `guichet1234`.
Tests : `server/src/reservations.test.ts` (sécurité, commissions, répartition, lignes, agenda, réservations, API publique, isolation).
