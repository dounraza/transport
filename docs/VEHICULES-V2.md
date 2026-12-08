# Véhicules V2 — Fiche véhicule complète

> Proposition du 20/11/2026. Le menu « Véhicules » (V1) reste inchangé ; la V2 est une entrée de menu séparée, **Véhicules V2**.

## 1. Vue d'ensemble (liste ↔ cartes)
- Bascule **Liste / Cartes** (mémorisée sur le poste).
- Filtres : recherche (immatriculation, marque, chauffeur), statut, modèle, « papiers à régulariser » ; tri.
- Résumé par véhicule : photo principale, immatriculation, modèle et places, statut, état des 4 papiers, chauffeur titulaire, prochain départ, départs des 30 derniers jours.
- Bandeau de synthèse : total, disponibles, en service, maintenance, hors service, papiers à régulariser.
- Clic sur une ligne ou une carte → **fiche du véhicule** (`/vehicules/:id?onglet=…`, lien partageable ; anciennes adresses `/vehicules-v2/…` redirigées).

## 2. Fiche du véhicule — onglets
| Onglet | Contenu |
|---|---|
| **Détail** | Immatriculation, statut (avec historique), propriétaire, coopérative, synthèse : prochain départ, papiers, dernier recensement. Modification du statut. |
| **Caractéristiques** | Marque, modèle commercial, année, couleur, énergie, n° de châssis, kilométrage, date de mise en service, places. |
| **Équipe** | Chauffeur titulaire, chauffeurs suppléants (issus du registre des chauffeurs), aide / receveur (nom, téléphone), depuis quand. |
| **Photos** | Galerie par type (avant, arrière, côtés, intérieur, autre), légende, photo principale ; envoi de fichiers. |
| **Recensement** | Contrôles de terrain datés : agent, lieu, kilométrage, état général, points contrôlés, observations. |
| **Documents** | Par type (assurance, licence, carte grise, visite technique, autre) : **version en cours** + **historique des versions** (n°, organisme émetteur / origine, date d'émission, début, fin de validité, fichier, auteur, commentaire). Une nouvelle version met à jour l'état des papiers utilisé par le planning. |
| **Modèle** | Modèle de véhicule, type de transport, capacité, **schéma des sièges**. |
| **Planning** | Prochains départs et **historique** (date, heure, destination, chauffeur, statut), filtrable par période. |
| **Statistiques** | Départs par mois (12 mois), par destination, places offertes, jours d'activité, taux d'affectation ; **export CSV**. |
| **Journal** | Historique des événements : changements de statut, documents ajoutés, photos, équipe, recensements. |

## 3. Données (ajouts, V1 intacte)
```text
Vehicule (+ colonnes facultatives) marque, modeleCommercial, annee, couleur, energie, numeroChassis, kilometrage, dateMiseEnService
VehiculeEquipe     id, vehiculeId, role(TITULAIRE|SUPPLEANT|AIDE), chauffeurId?, nom?, telephone?, depuis
VehiculePhoto      id, vehiculeId, type(AVANT|ARRIERE|COTE_GAUCHE|COTE_DROIT|INTERIEUR|AUTRE), fichier, legende?, principale, createdAt, auteurId
VehiculeRecensement id, vehiculeId, date, lieu?, kilometrage?, etatGeneral(BON|MOYEN|MAUVAIS), controles Json, observations?, agentId
DocumentVersion    id, vehiculeId, type(ASSURANCE|LICENCE|CARTE_GRISE|VISITE_TECHNIQUE|AUTRE), libelle?, version, numero?, origine?,
                   dateEmission?, dateDebut?, dateValidite?, fichier?, commentaire?, auteurId, createdAt
VehiculeEvent      id, vehiculeId, type, message, auteurId?, createdAt
```
Fichiers : stockés côté serveur (`server/uploads`), servis par `/api/v2/files/:nom` **après contrôle de la coopérative**.

## 4. Règles
- Isolation stricte par coopérative (lecture, écriture, fichiers).
- Une nouvelle version de document devient la version en cours de son type et met à jour le papier utilisé par la V1 et le planning.
- Fichiers : images (JPEG, PNG, WebP) et PDF, 8 Mo maximum.
- Un seul chauffeur titulaire par véhicule ; un chauffeur ne peut être titulaire que d'un véhicule.
