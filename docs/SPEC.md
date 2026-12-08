# CPP-Transport — Cahier des charges pour réécriture (Claude Code)

> Document de référence à placer à la racine du nouveau dépôt (ou à copier dans `CLAUDE.md`).
> Il décrit l'application existante (https://transport-nu-beryl.vercel.app), observée le 19/11/2026 depuis un compte coopérative,
> et liste les défauts à **ne pas reproduire**.

---

## 1. Contexte métier

Plateforme de gestion des coopératives de taxi-brousse à Madagascar (gares routières, départs depuis Antananarivo).

- Une **coopérative** gère une flotte de **véhicules** (minibus, ~14–25 places), des **chauffeurs**, des **propriétaires** de véhicules et des **lignes** (trajets tarifés).
- À chaque départ, un **agent** de gare contrôle le véhicule et émet un **quitus** (autorisation de départ) ; le **manifeste** (« MANIFOLD ») liste les passagers. Règle : **un seul manifeste par véhicule et par jour**.
- Le **planning prévisionnel** affecte véhicules et chauffeurs aux départs à partir de **modèles d'itinéraire**.
- Les tarifs viennent du **catalogue PAY** (billetterie/paiement) rattaché à la coopérative ; la fidélité passe par **Adelya** (`idAdelya`).

## 2. Rôles

| Rôle | Périmètre |
|---|---|
| `Admin` (CPP / G2TP) | Toutes les coopératives, paramètres globaux, catalogue PAY |
| `Cooperative` | Uniquement **sa** coopérative : flotte, chauffeurs, propriétaires, lignes, planning, manifestes, rapports |
| `Agent` (gare) | Contrôle et émission des quitus/manifestes (app mobile ou écran dédié) |
| `Proprietaire` | Lecture de sa flotte et de son activité |

**Règle absolue :** toute requête est filtrée côté serveur par la coopérative de l'utilisateur. Aucun endpoint `/admin/*` appelé par un rôle non admin.

## 3. Stack

Stack observée : React + Vite (SPA), Leaflet/OpenStreetMap, fonctions serverless Vercel sous `/api/*`, backend type **Parse Server** (`objectId`, pointeurs `__type`).

Stack recommandée pour la réplique (modifiable) :
- **Front** : React 18 + Vite + TypeScript, React Router, TanStack Query (cache, déduplication des appels), Tailwind CSS, Leaflet, Recharts.
- **Back** : API Node (Vercel Functions ou Express) + **PostgreSQL** (Supabase ou Prisma). Si l'on reste sur Parse/Back4App, garder les mêmes classes.
- **Auth** : session par cookie HttpOnly ; rôles dans le jeton.
- **Tests** : Vitest + Playwright.

## 4. Modèle de données

```text
Cooperative     id, name, type, address, phone, email, logoUrl, catalogId, idAdelya, createdAt, updatedAt
User            id, username, passwordHash, role(Admin|Cooperative|Agent|Proprietaire), cooperativeId?
CooperativeMember id, cooperativeId, userId
Proprietaire    id, cooperativeId, nom, email, telephone, cin, userId?, statut
Vehicule        id, cooperativeId, proprietaireId?, numero (immatriculation, unique), modele, placeMax,
                statut(DISPONIBLE|EN_SERVICE|MAINTENANCE|HORS_SERVICE)  ← UN SEUL champ statut
                -- champs terminal embarqué (réservés Admin) : imei, oUid, wallet, printCash, printPass, autoReboot,
                -- trackingMinute, inactivityTimeout, batteryStatus, idGroupAdelya…
DocumentVehicule id, vehiculeId, type(ASSURANCE|LICENCE|CARTE_GRISE|VISITE_TECHNIQUE), numero, dateValidite, fichierUrl
Chauffeur       id, cooperativeId, nom, prenom, telephone, categoriePermis, numeroPermis, statut
CatalogProduct  id (PAY), name ("TANA - FIANARANTSOA"), code ("TNR → FNR"), shortCode, price (Ar), tvaRate, status
Ligne           id, cooperativeId, catalogProductId, origine, destination, distanceKm, codeTrajet
ItineraryTemplate id, cooperativeId, ligneId, modeleVehicule, distanceKm, quotaSemaine, quotaWeekend, jours[] (LUN..DIM)
PlanningDeparture id, cooperativeId, templateId?, ligneId, date, heure?, vehiculeId?, chauffeurId?, statut
Manifest        id, numero ("MNF-YYYYMMDD-HHmmss-<immat>"), cooperativeId, vehiculeId, chauffeurId, ligneId,
                destination, manifoldDay (date), departureDate, passengerCount, agentId
                UNIQUE(vehiculeId, manifoldDay)
Quitus          id, numero, manifestId, agentId, vehiculeId, chauffeurId, destination, departureDate, passengerCount,
                documentsChecked[] {key, ok, statusLabel, validatedByAgent, validityDate, photoUrls[]},
                physicalChecks[], customChecks[], destinationCoordinates {lat, lng, source}
```

Toutes les relations passent par des **identifiants** (pas de noms en texte libre, comme `chauffeur: "MR JEANNOT"` ou `koperativa: "KOFIAM"` dans l'existant).

## 5. Écrans (menu latéral, 11 entrées)

| Route | Écran | Contenu attendu |
|---|---|---|
| `/dashboard` | Tableau de bord | Bandeau d'accueil + « Ouvrir le planning » ; taux de remplissage des prochains départs (recherche, 10/page) ; stats réservations du jour (total, confirmées, en attente, payées) |
| `/cooperative` | Ma coopérative | Onglet 1 : infos (nom, adresse, téléphone, email, logo) **pré-remplies** + changement de mot de passe. Onglet 2 : membres |
| `/proprietaires` | Propriétaires | Tableau Nom, Email, Téléphone, CIN, Flotte, Statut ; création avec accès utilisateur |
| `/ligne` | Lignes | Lignes de la coopérative + catalogue PAY (nom, code trajet, prix, « Modifier le code »), recherche, pagination |
| `/vehicules` | Véhicules | Tableau Numéro, Modèle, Places, Statut, État des papiers (4 documents), Actions (Détails, Modifier), ajout, recherche |
| `/chauffeurs` | Chauffeurs | Tableau Nom, Prénom, Téléphone, Catégorie permis, N° permis, Statut ; création |
| `/planning` | Planning | (a) Modèles d'itinéraire ; (b) Génération (modèle, fréquence Jour/Hebdo/Mensuel, date début/fin) ; (c) Filtre destinations avec pastilles de couleur ; (d) Calendrier mensuel (navigation ‹ ›, compteurs Départs / Véhicules x/N / Destinations, filtre route, bouton Parking, case jour « affectés/prévus 🚐 ») |
| `/manifold` | Manifestes | Tableau Jour, Véhicule, N° manifeste, Destination, Chauffeur, Coopérative, Passagers, Détails ; recherche + filtre date |
| `/documents` | Documents | Vue de tous les papiers de la flotte avec dates d'expiration et alertes |
| `/rapports` | Rapports | Onglets Synthèse graphique / Tableau détaillé ; période (entre deux dates, hebdo, mensuel, annuel) ; mesure (véhicules, passagers/jour) ; KPI (total passagers, total quitus, jours actifs) ; histogramme journalier |
| `/parametres` | Paramètres | Préférences de la coopérative (couleurs des destinations, jours week-end, etc.) |

Interface : thème noir et rouge, barre du haut (logo, nom d'utilisateur, rôle, « Se déconnecter »), menu latéral à icônes, cartes arrondies. Libellés en français.

## 6. API (même découpage, filtrage serveur)

```text
GET  /api/auth/me                     POST /api/auth/login | /logout
GET  /api/cooperative                 PUT  /api/cooperative           (renvoie un OBJET, pas un tableau)
GET  /api/cooperative/members
GET  /api/vehicules?page&search       POST/PUT/DELETE /api/vehicules/:id
GET  /api/chauffeurs                  POST/PUT/DELETE
GET  /api/proprietaires               POST/PUT/DELETE
GET  /api/lignes                      GET /api/catalog/products       PUT /api/catalog/products/:id/code
GET  /api/itinerary-templates         POST/PUT/DELETE
POST /api/planning/generate           {templateId, frequence, dateDebut, dateFin} → aperçu puis confirmation
GET  /api/planning?month=YYYY-MM      PUT /api/planning/:id (affectation véhicule/chauffeur)
GET  /api/manifests?date&search&page  GET /api/manifests/:id
GET  /api/quitus?date&page
GET  /api/dashboard/occupancy?date
GET  /api/reservation-stats
GET  /api/reports?from&to&measure
```

## 7. Défauts de l'existant à NE PAS reproduire

1. **Statut véhicule** : l'existant a deux champs (`statut` et `status`) ; l'écran lit le mauvais, donc 7 véhicules « HORS SERVICE » s'affichent « Disponible ». → Un seul enum. **Interdire** de créer un manifeste ou un quitus pour un véhicule `HORS_SERVICE` ou dont un document est expiré.
2. **Périmètre des rapports** : l'existant affiche environ 2 287 passagers pour le 18/11, contre 149 dans les manifestes de la coopérative. → Agréger uniquement sur les manifestes de la coopérative connectée, avec un test automatisé.
3. **Registres déconnectés** : 0 chauffeur enregistré alors que 199 noms figurent dans les manifestes ; 42 immatriculations des manifestes absentes du parc ; 0 ligne alors que le catalogue en compte 19 ; Planning « 0/113 » alors que le parc compte 105 véhicules. → Manifestes reliés par identifiant ; script de reprise qui crée les chauffeurs et véhicules manquants ; lignes construites depuis le catalogue PAY.
4. **Modèles d'itinéraire** : doublon Antananarivo→Toamasina / Tana→Toamasina, distances fausses (216 km au lieu d'environ 350 km), quota week-end sur un modèle qui ne roule pas le week-end, villes saisies en texte libre. → Villes issues d'une table de référence ; contrainte d'unicité (coopérative, ligne) ; validation `quotaWeekend > 0 ⇒ SAM ou DIM ∈ jours` ; distance obligatoire ; ligne obligatoirement présente dans le catalogue.
5. **Génération du planning** sans aperçu → afficher le nombre de départs qui seront créés et détecter les doublons avant de confirmer ; état vide explicite.
6. **Formulaire « Ma coopérative » vide** (l'API renvoie un tableau) → renvoyer un objet et pré-remplir le formulaire.
7. **Erreur 401 intermittente** sur `reservation-stats`, et chargement infini du tableau de bord → gérer erreurs et nouvelles tentatives, ne jamais laisser un loader affiché indéfiniment.
8. **Surexposition des données** : un compte coopérative reçoit IMEI, wallet, téléphone propriétaire et paramètres du terminal via `/api/admin/vehicules`, ainsi que la liste des 154 coopératives. → DTO par rôle.
9. **Performance** : manifold environ 7 s et quitus environ 6 s sans pagination ; appels dupliqués 2 à 4 fois par page. → Pagination et filtres côté serveur, index (`cooperativeId`, `manifoldDay`), TanStack Query.
10. **Pages mortes** (Documents, Paramètres, « Test catalogue PAY » affichent « disponible dans votre espace Cooperative ») → les implémenter ou les masquer selon le rôle ; pas de page de test en production.
11. **Catalogue** : codes non normalisés (`TNR->ILK`, `code`) → format validé `^[A-Z]{3} → [A-Z]{3}$`. Signaler les incohérences de tarif (Vohipeno 80 000 Ar contre Farafangana 60 000 Ar).
12. **Interface** : débordement horizontal de 15 px, logo cassé, icônes du menu sans libellé ni `aria-label`, 👋 dans chaque titre, coquilles (« Les Liste des lignes »). Prévoir le responsive mobile (agents en gare).

## 8. Plan de construction suggéré

1. Initialiser le projet, l'authentification et les rôles, le layout (barre du haut, menu latéral) et le routage.
2. Créer le schéma de base, les migrations, les données de démonstration (coopérative fictive, 20 véhicules, 10 chauffeurs, catalogue de 19 lignes).
3. Développer les écrans CRUD : Coopérative, Propriétaires, Véhicules + documents, Chauffeurs, Lignes/Catalogue.
4. Développer les modèles d'itinéraire, la génération avec aperçu et le calendrier mensuel avec affectations.
5. Développer les manifestes et quitus, avec les règles de blocage (point 7.1).
6. Développer le tableau de bord, puis les rapports.
7. Écrire les tests : isolation entre coopératives, unicité véhicule/jour, blocage hors service, exactitude des rapports.
8. Écrire le script d'import des données existantes (export Parse vers la nouvelle base) avec rapport des anomalies.

## 9. À confirmer

- Garder Parse/Back4App ou migrer vers PostgreSQL ?
- L'application agent (émission des quitus) fait-elle partie du périmètre, ou existe-t-elle déjà ailleurs ?
- Accès à l'API du catalogue PAY et à Adelya (documentation, clés de test) ?
- Contenu attendu de « Parking » et de « Paramètres ».
- Liste des contrôles physiques (`physicalChecks`) et personnalisés (`customChecks`) du quitus.

---

## 10. Compléments (analyse du code du site, 19/11/2026)

### 10.1 Écrans et entités absents de la spec initiale
- **Espace Admin** : gestion des utilisateurs (« Créer un accès » : type `Agent` de gare, `Cooperative`, etc.), gestion des coopératives (créer, modifier), **liaison lignes ↔ coopératives**, import de coopératives (CSV/Excel), liste des coopératives.
- **VehicleModel** : `id, nom, typeTransportId, nombreRangees, placesParRangee[], avantVehicule (disposition chauffeur/portes), capacite` → plan de sièges réutilisable par les réservations. **TransportType** : `id, nom (National, Régional, Urbain…)`.
- **Photos véhicule** : avant, arrière, intérieur (`fichierUrl`), envoi de fichiers via un endpoint d'upload.
- **DocumentVehicule** : ajouter `dateDebut` en plus de `dateValidite`.
- **Propriétaire** : assistant en étapes (identité + photo → aperçu → **approbation coopérative**) ; `statut` = EN_ATTENTE | APPROUVE | REJETE.
- **Planning** : deux niveaux — *modèle de planning prévisionnel* (destination, heure indicative, capacité, jours) et *template par itinéraire* (quota semaine / week-end, modèle de véhicule lié). Endpoints de disponibilité : véhicules et chauffeurs libres à une date donnée.
- **Carte** (Leaflet/OSM) : coordonnées des destinations (affichage sur le quitus et dans Paramètres).

### 10.2 Défauts supplémentaires à ne pas reproduire
13. Après création d'un compte, l'original affiche **identifiant et mot de passe dans un `window.alert`**. → Mot de passe temporaire affiché une seule fois dans une modale avec « copier », changement obligatoire à la première connexion.
14. Page « Test catalogue PAY » (`/api/pay-test/*`) exposée en production → à supprimer.

### 10.3 Décisions
- **Base de données : PostgreSQL** (décidé le 19/11/2026), ORM Prisma. Reprise des données Parse via script d'import (étape 8).
- **À confirmer** : « un seul manifeste par véhicule et par jour » bloque les rotations multiples sur lignes courtes. Implémentation provisoire : unicité `(vehiculeId, manifoldDay, rotation)` avec `rotation` = 1 par défaut.
