# API de réservation pour les sites tiers et gestion des API

Un site web, une application mobile, une agence ou un agrégateur (**tiers**) peut rechercher les départs et réserver des places sur les coopératives qui lui sont ouvertes. Le super admin CPP gère tout depuis le menu **Gestion des API** (`/admin/api`), invisible pour les autres profils.

## API publique (tiers)

Base `/api/public/v1`, JSON, en-tête obligatoire `X-API-Key: cpp_xxxxxxxx_…`. Erreurs : `{ "error": "message" }`.

| Méthode et route | Rôle |
|---|---|
| `GET /moi` | Le tiers : coopératives accessibles, modes de paiement, limites, appels du jour |
| `GET /villes` | Villes desservies (code, nom, région) par les coopératives accessibles |
| `GET /trajets?depart=TNR` | Destinations au départ d'une ville, avec les coopératives |
| `GET /disponibilites?depart=TNR&arrivee=WFI&date=AAAA-MM-JJ[&places=&clim=1&classe=&confortPlus=1]` | Départs avec places libres et prix |
| `GET /departs/{id}/plan` | Plan des sièges, sièges pris, tarifs, options de voyage, arrêts, modes de paiement autorisés |
| `POST /reservations` | Réservation (client, passagers et sièges, options, mode de paiement) |
| `GET /reservations[?du=&au=&statut=&page=&taille=]` | Réservations du tiers, paginées |
| `GET /reservations/{numero}` | Détail |
| `POST /reservations/{numero}/paiement` `{ reference }` | Paiement encaissé par le tiers (Mobile Money…) : réservation payée |
| `POST /reservations/{numero}/annuler` `{ motif }` | Annulation, sièges libérés |

**Règles** : un tiers ne voit que les coopératives autorisées et que ses propres réservations (canal `API`, source = nom du tiers). Codes : 400 données invalides, 401 clé invalide, 403 clé suspendue (motif renvoyé) ou adresse IP refusée, 404 introuvable, 409 siège pris ou départ fermé, 429 limite atteinte (`Retry-After: 60`). En-têtes de réponse : `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-Quota-Restant`.

Les anciens codes de ville (FNR, ATS, ATB, ABL, BHJ) restent acceptés.

## Gestion des API (super admin)

Onglets :

- **Tableau de bord** : période (mois en cours, 30 jours, mois précédent, dates libres) ; tiers actifs, appels, taux d'erreur, temps moyen, réservations, passagers, ventes et encaissé, conversion (réservations / appels), **coût potentiel facturable** ; évolution par jour (appels avec part d'erreurs, réservations, ventes) ; répartition par tiers, par point d'accès, par code de réponse et par coopérative.
- **Tiers** : recherche, filtre actifs / suspendus ; usage, ventes, coût du mois et projection fin de mois. Chaque tiers a une **fiche** (`/admin/api/tiers/:id`) : contact, accès et limites, tarification, statistiques, journal, factures ; actions **Modifier**, **Nouvelle clé** (l'ancienne cesse aussitôt), **Suspendre** (motif communiqué au tiers) / **Réactiver**, **Supprimer** (seulement sans réservation ni facture).
- **Journal des appels** (30 jours) : date, tiers, requête, code, durée, IP, message d'erreur ; filtres par tiers, résultat et route.
- **Facturation** : par mois, coût de chaque tiers avec détail, projection du mois en cours, **émission de la facture** une fois le mois terminé (numéro `FAPI-AAAAMM-NNN`, échéance à 15 jours), suivi Émise / Payée (référence obligatoire) / Annulée, retards signalés, **rapport CSV** (`;`, ouvrable dans Excel).
- **Documentation** et **console de test** (les appels de la console sont journalisés comme ceux du tiers).

### Paramètres d'un tiers

| Groupe | Champs |
|---|---|
| Fiche | nom, type (site web, application mobile, agence de voyage, agrégateur, hôtel, autre), contact, email, téléphone, site, notes internes |
| Accès | coopératives accessibles (aucune = toutes), appels par minute (120 par défaut), quota par jour, adresses IP autorisées, modes de paiement autorisés (aucun = ceux de la coopérative) |
| Tarification (Ar) | forfait mensuel, appels inclus par mois, prix pour 1 000 appels au-delà, prix par réservation confirmée, commission en % des ventes. Tout à 0 = gratuit |

**Coût d'un mois** = forfait + ⌈(appels − inclus) × prix pour 1 000 / 1 000⌉ + réservations confirmées × prix par réservation + ventes confirmées × commission %. La projection du mois en cours extrapole la part variable au nombre de jours du mois. La clé n'est affichée qu'à sa création (stockée hachée).

Routes d'administration (rôle ADMIN) : `GET/POST /api/admin/api-clients`, `GET/PUT/DELETE /api/admin/api-clients/:id`, `POST …/:id/suspendre|reactiver|regenerer`, `GET /api/admin/api/synthese?du=&au=&clientId=`, `GET /api/admin/api/journal`, `GET /api/admin/api/facturation?mois=`, `GET/POST /api/admin/api/factures`, `PUT /api/admin/api/factures/:id`, `GET /api/admin/api/rapport.csv?mois=`.

## Démo et tests

`npx tsx prisma/scripts/add-demo-api-tiers.ts` (dans `server/`, après `add-demo-reservations.ts`) : trois tiers fictifs (Voyage Facile, Agence Tsara Dia, Appli Mada Brousse), historique d'appels sur 45 jours, deux réservations réelles et la facture du mois précédent de Voyage Facile. Les clés ne sont pas affichées : « Nouvelle clé » dans la fiche en génère une pour la console de test.

Tests : `server/src/apiGestion.test.ts` (accès réservé au super admin, isolation entre tiers et entre coopératives, limites, journal, synthèse, coût, factures) et `server/src/reservations.test.ts`.
