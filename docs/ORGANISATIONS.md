# Organisations : gares, régulateurs, collectifs — et commissions consolidées

> Ajouté le 20/11/2026. Menus **Organisations** (super admin) et **Mon organisation** (comptes d'organisation).

## 1. Principe
- La vente et les départs se font **à la gare**. La gare est une **entité mère** (organisation de type *Gare*) reliée à sa gare routière physique (arrêt du Réseau).
- D'autres organisations encadrent les coopératives : **régulateur** (ex. ATT), **collectif** de présidents (ex. CPCTRV), ou autre.
- Le **super admin CPP** crée les organisations, **crée les coopératives** et les **rattache** à une ou plusieurs organisations.
- Chaque organisation dispose de **comptes** (rôle *Organisation*) : le gestionnaire de gare administre son espace, le régulateur et le collectif ont leur vue sur les coopératives rattachées.

## 2. Commissions
| Source | Qui la fixe | Exemple (démo) |
|---|---|---|
| Gare (GRV — Gare routière d'Amoronankona) | la gare | 1,3 % |
| Collectif des présidents (CPCTRV) | le collectif | 4 % |
| Régulateur (ATT) | l'ATT | aucune pour l'instant |
| Coopérative | super admin CPP | 5 % |
| Guichet | super admin CPP | 5 % (ventes en gare) |
| Revendeur de gare (Panera) | super admin CPP | 5 % (ventes en gare) |
| Vente en ligne | super admin CPP | 4 % (ventes en ligne) |
| Réseau CPP | super admin CPP | 4 % |

- Une organisation fixe une **commission par défaut** pour toutes ses coopératives et peut l'**ajuster pour une coopérative** (retour possible à la valeur par défaut).
- Chaque commission : pourcentage ou montant fixe, ventes concernées (gare, en ligne, toutes), active ou non.
- **Plafond : 100 % par canal, toutes sources confondues** (vérifié à chaque modification : commission d'organisation, commissions CPP, rattachement).
- La coopérative voit **l'ensemble des commissions** (onglet Commissions de Ma coopérative V2) avec un simulateur.

## 3. Versements
- Chaque **modèle de versement** indique les **commissions prélevées avant versement** (case à cocher par commission) et le **bénéficiaire de la recette nette** (propriétaire, chauffeur ou coopérative).
- Exemple démo, recette de 100 000 Ar vendue en gare :
  - Propriétaires (toutes les commissions déduites) : 24 300 Ar prélevés → **75 700 Ar** versés.
  - Chauffeurs (gare, guichet et revendeur déduits) : 11 300 Ar → **88 700 Ar**.
- Simulation disponible sur chaque modèle (API : `POST /api/coop-v2/versements/:id/simulation`).

## 4. Comptes et sécurité
- Création d'une coopérative ou d'un compte d'organisation : **mot de passe temporaire** affiché **une seule fois** (jamais dans une alerte du navigateur), **changement obligatoire** à la première connexion.
- Un compte d'organisation ne voit que **son** organisation et **ses** coopératives rattachées (fiche en lecture seule : identité, flotte, lignes, commissions). Il n'a pas accès aux données internes des coopératives (véhicules, chauffeurs…).
- Catalogue CPP PAY : une gare voit les produits **au départ de sa gare** ; un régulateur ou un collectif, ceux de ses coopératives rattachées.

## 5. Données (migration `organisations`, additive)
`Organisation` (nom, sigle, type, gare routière) · `Rattachement` (coopérative ↔ organisation) · `CommissionOrganisation` (par défaut ou par coopérative) · `User.organisationId` + rôle `ORGANISATION` · `ModeleVersement.deductions`.

## 6. À décider
- Gestion des **départs à la gare** par le gestionnaire (contrôle, quitus) : à brancher avec le module Manifestes.
- Reversement effectif des commissions à chaque organisation (relevés, échéances).
- Rôles plus fins au sein d'une organisation (guichetier, contrôleur…).
