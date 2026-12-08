# CPP-Transport

Gestion des coopératives de taxi-brousse (Madagascar) : flotte, chauffeurs, propriétaires, lignes, planning, manifestes et quitus.
Cahier des charges : [docs/SPEC.md](docs/SPEC.md).

## Stack
- `server/` : Node + Express + TypeScript, Prisma, PostgreSQL 16 (Docker), session par cookie HttpOnly (JWT), zod.
- `web/` : React 18 + Vite + TypeScript, Tailwind, React Router, TanStack Query.

## Démarrer en local
Prérequis : Node 20+, Docker Desktop lancé.

```powershell
npm install
npm run db:up
cd server; npx prisma migrate dev; npm run db:seed; cd ..
npm run dev:server
```

Dans un second terminal :

```powershell
npm run dev:web
```

Ouvrir http://localhost:5180.

### Authentification Parse Server (migration progressive)

La connexion et la session (`/api/auth/login`, `/api/auth/me`) utilisent Parse Server lorsque les variables `PARSE_*` sont présentes dans `.env`. Prisma/PostgreSQL n'est plus utilisé pour vérifier le mot de passe ni pour charger le profil de session.

Pour la première étape, chaque utilisateur Parse (`_User`) peut utiliser le champ `role` en chaîne. Sa valeur doit être `ADMIN`, `COOPERATIVE`, `AGENT`, `PROPRIETAIRE`, `ORGANISATION` ou `PARTENAIRE`. La prise en charge d'un pointeur vers un rôle natif (`_Role`) est également prévue pour une étape ultérieure. Le champ `role` doit être protégé par les ACL/CLP Parse afin que l'utilisateur ne puisse pas le modifier lui-même. Les champs facultatifs utilisés par l'application sont : `displayName`, `cooperativeId`, `cooperativeName`, `organisationId`, `organisationNom`, `organisationType`, `partenaireId`, `partenaireNom`, `mustChangePassword` et `sessionHeures`.

Les autres modules utilisent encore progressivement Prisma ; ils seront migrés par domaine après l'authentification.

Sur une base existante, pour ajouter le modèle V2 de démonstration sans tout réinitialiser :

```powershell
cd server; npx tsx prisma/scripts/add-demo-planning-model.ts; npx tsx prisma/scripts/add-demo-vehicules-v2.ts; npx tsx prisma/scripts/add-demo-reseau.ts; npx tsx prisma/scripts/add-demo-cpp-pay.ts; npx tsx prisma/scripts/add-demo-organisations.ts; npx tsx prisma/scripts/add-demo-services.ts; npx tsx prisma/scripts/add-demo-services-v2.ts; npx tsx prisma/scripts/add-demo-membres-colis.ts; npx tsx prisma/scripts/add-demo-reservations.ts; npx tsx prisma/scripts/add-demo-departs.ts; npx tsx prisma/scripts/add-demo-jovena.ts; npx tsx prisma/scripts/add-demo-equipes.ts; npx tsx prisma/scripts/add-demo-documents-v2.ts; npx tsx prisma/scripts/add-demo-aro.ts
```

Les fichiers envoyés (photos, documents) sont stockés dans `server/uploads/` (non versionné).

### Comptes de démonstration (données fictives, définis dans `server/prisma/seed.ts`)
| Identifiant | Mot de passe | Rôle |
|---|---|---|
| `admin` | `admin1234` | Administrateur |
| `coop.demo` | `demo1234` | Coopérative (20 véhicules) |
| `coop.autre` | `autre1234` | Coopérative (5 véhicules, pour tester l'isolation) |
| `gare.grv` | `gare1234` | Organisation — Gare routière d'Amoronankona (GRV) |
| `cpctrv` | `cpctrv1234` | Organisation — Collectif des présidents (CPCTRV) |
| `att` | `att1234` | Organisation — Agence de Transport Terrestre (ATT) |
| `assureur` | `assur1234` | Partenaire de services — Assurance flotte |
| `jovena` | `jovena1234` | Partenaire de services — Jovena |
| `att.services` | `att1234` | Partenaire de services — ATT (démarches) |
| `pointage.grv` | `pointage1234` | Partenaire RH — Pointage GRV Amoronankona |
| `guichet.demo` | `guichet1234` | Agent de guichet — Coop Démo (réservations) |
| `cct.ambohimanambola` | `cct1234` | Partenaire — Centre de contrôle technique d'Ambohimanambola |
| `aro` | `aro1234` | Partenaire — ARO Assurances |
| `g2tp` | `g2tp1234` | Organisation — G2TP, bureau d'Ankadidramamy (courtier) |
| `cnaps` | `cnaps1234` | Partenaire — CNaPS (protection sociale) |
| `cua` | `cua1234` | Partenaire — CUA, Commune urbaine d'Antananarivo |
| `mutuelle` | `mutuelle1234` | Partenaire — Mutuelle santé |
| `colis` | `colis1234` | Partenaire — COLIS, CPP Relais |
| `nyhavana` | `nyhavana1234` | Partenaire — NY Havana Assurances (`add-demo-ny-havana.ts`) |
| `logistique.grv` | mot de passe temporaire (fichier hors Git) | Organisation — équipe logistique de la gare (menu Exploitation) |
| `log.<prénom>` (12 agents) | mots de passe temporaires (fichier hors Git) | Organisation — agents logistique de la gare |

Personnel de la gare (62 personnes par équipe, cartes, modèles avec besoins par heure) : `npx tsx prisma/scripts/add-demo-personnel-gare.ts`.

Locaux de la gare (types, loyers, plan des box, réseau CPP) : `npx tsx prisma/scripts/add-demo-locaux-gare.ts` (dans `server/`, idempotent, après `add-demo-grv-services.ts`). Locataires des boutiques et restaurants (fichier hors Git) : `npx tsx prisma/scripts/add-demo-locataires-gare.ts`.

Les quatre derniers comptes sont créés par `npx tsx prisma/scripts/add-demo-comptes-partenaires.ts` (dans `server/`, idempotent). Les services de la gare (cartes CPP EPASS, porte-badges, pertes) sont traités par `gare.grv`.

## Adresses des écrans

Les anciennes versions (V1) ont été retirées ; les écrans V2 portent désormais l'adresse principale : `/cooperative` (ex-`/cooperative-v2`), `/vehicules` et `/vehicules/:id` (ex-`/vehicules-v2`), `/documents` (ex-`/documents-v2`), `/planning/modeles` (ex-`/planning-v2`), propriétaires et chauffeurs dans `/membres/…`, lignes dans `/reseau/lignes`. Les anciennes adresses redirigent (paramètres conservés).

## Tests
```powershell
npm test
```
Tests d'intégration de l'API (nécessitent la base de démo) — les nettoyages passent par `exiger()` (`server/src/testGarde.ts`) : un identifiant vide annule le nettoyage au lieu de vider une table : authentification, isolation entre coopératives, masquage des champs admin, statut unique, papiers expirés.

## Avancement (plan de la spec, §8)
- [x] 1. Projet, authentification, rôles, layout, routage
- [x] 2. Schéma, migration, données de démo
- [~] 3. CRUD : Véhicules et Chauffeurs (complets), Ma coopérative (complet), Lignes et Propriétaires (lecture)
- [x] 4. Planning : modèles d'itinéraire, génération avec aperçu, calendrier mensuel, affectations
- [x] 4 bis. **Planning V2** (menu « Planning V2 », V1 inchangée) : modèles de planning mensuels — voir [docs/PLANNING-V2.md](docs/PLANNING-V2.md)
- [x] 3 bis. **Véhicules V2** (menu « Véhicules V2 », V1 inchangée) : liste/cartes et fiche à onglets — voir [docs/VEHICULES-V2.md](docs/VEHICULES-V2.md)
- [x] **Réseau** (menu « Réseau » : Villes, Arrêts, Lignes aller/retour, zones tarifaires) — voir [docs/RESEAU.md](docs/RESEAU.md)
- [x] **Ma coopérative V2 + CPP PAY** (profil à onglets, versements, commissions, conditions, matrice zone → zone, publication, catalogue) — voir [docs/CPP-PAY.md](docs/CPP-PAY.md)
- [x] **Organisations** (gares, régulateurs, collectifs ; création des coopératives ; commissions consolidées ; déductions avant versement) — voir [docs/ORGANISATIONS.md](docs/ORGANISATIONS.md)
- [x] **Gestion du matériel** (super admin : catalogue, stock, parc par numéro de série dans les bus, points de vente et gares, entrées et sorties, commandes des coopératives, partenaires et organisations ; Mon matériel pour les autres profils) — voir [docs/MATERIEL.md](docs/MATERIEL.md)
- [x] **Activités des coopératives** (onglet Activités de Ma coopérative V2 : activation des activités auprès de la gare avec autorisation d'exploitation, filtres par activité, navette, services de la gare : cartes, tablette, box, installations) — voir [docs/ACTIVITES.md](docs/ACTIVITES.md)
- [x] **Exploitation de la gare** (équipe logistique : tablettes de billetterie TB, Tab, TPro, TPE, tables, salles, projecteurs, sono mis à disposition des coopératives ; sorties et retours, historique, statistiques par jour, semaine, mois, année et par appareil, gamme, coopérative ou box ; audits et vérifications ; vols, pertes, casses, état, objectifs, contrôle des box ; import du fichier de suivi) — voir [docs/EXPLOITATION.md](docs/EXPLOITATION.md)
- [x] **Locaux des gares** (box des coopératives, boutiques, restaurants, vitrines, stands ; loyers, niveaux, plan des 115 box d'Amoronankona ; demandes de location acceptées ou refusées, local attribué = point de vente ; gares gérées en province ; réseau CPP) — voir [docs/LOCAUX.md](docs/LOCAUX.md)
- [x] **Gestion des API** (super admin : réservation depuis des sites tiers, tiers et clés, limites, statistiques, journal, coût et facturation) — voir [docs/API-TIERS.md](docs/API-TIERS.md)
- [x] **Services partenaires** (CPP Relais, Jovena, assurance, CNaPS, mutuelle, CUA ; adhésion signée par code ; demandes, déclarations, paiements, rapport) — voir [docs/SERVICES.md](docs/SERVICES.md)
- [x] **Membres et cartes CPP EPASS** (propriétaires, chauffeurs/receveurs, membres de bureau ; fiche à onglets ; COLIS, RH, points de vente) — voir [docs/MEMBRES.md](docs/MEMBRES.md)
- [x] **Sécurité, commissions système, versements par acteur, planning par destination, réservations et API** — voir [docs/RESERVATIONS.md](docs/RESERVATIONS.md)
- [x] **Départs** (gestion, manifeste et ordre de mission, versement, clôture, quitus ATT avec QR, partage WhatsApp) — voir [docs/DEPARTS.md](docs/DEPARTS.md)
- [x] **Planning équipe, disponibilités, rendez-vous et planning de prestation** (besoin par heure, vue horaire ; fiche du personnel des partenaires et organisations, carte CPP EPASS et badgeage) — voir [docs/PLANNING-EQUIPE.md](docs/PLANNING-EQUIPE.md)
- [x] **Espaces partenaire et organisation** (tableau de bord, Mon espace, Mes services, Membres, Vente avec versements par coopérative et rapport mensuel ; durée des prestations et date de fin) — voir [docs/ESPACES.md](docs/ESPACES.md)
- [x] **Gestion des documents V2** (référentiel unique avec règles par profil, type d'organisation et catégorie de partenaire ; conformité, échéancier et documents propres pour chaque profil) — voir [docs/DOCUMENTS-V2.md](docs/DOCUMENTS-V2.md)
- [x] **Distribution des offres partenaires** (ARO via la gare d'Amoronankona : accords de distribution, commissions déduites ou ajoutées, intermédiaire G2TP, livraison, relevés mensuels de commissions, assurance voyageur publiée dans les options de voyage) — voir [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md)
- [x] **Référentiel de la gare d'Amoronankona** (87 villes, 90 gares, 80 coopératives rattachées, 412 trajets en aller seulement, 1 672 véhicules, 1 907 chauffeurs ; retour activé par la coopérative ou demandé à la gare) — voir [docs/REFERENTIEL.md](docs/REFERENTIEL.md)
- [ ] 6. Tableau de bord complet et rapports
- [ ] 7. Tests de bout en bout (Playwright)
- [ ] 8. Import des données Parse
