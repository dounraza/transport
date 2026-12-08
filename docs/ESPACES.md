# Espaces partenaire et organisation

Comptes `PARTENAIRE` (ex. `jovena`, `cct.ambohimanambola`) et `ORGANISATION` (ex. `gare.grv`) : à la connexion, ils arrivent sur leur **tableau de bord** (`/espace`).
Routes serveur : `server/src/routes/espace.ts` (`/api/espace/*`). Le super admin y accède avec `?partenaireId=` ou `?organisationId=`.

## Menus (même structure pour un partenaire, une organisation ou la gare)

| Menu | Sous-menus / onglets | Partenaire | Organisation (gare) |
|---|---|---|---|
| Tableau de bord | — | opérations, membres, coopératives adhérentes, CA, net partenaire, à encaisser, demandes à traiter, prestations à terminer | commissions, coopératives rattachées, commissions générées et à recevoir, encaissements en caisse |
| Mon espace | onglets **Profil** (logo, présentation, coordonnées), **Caractéristiques** (type, activités, gare, statut ; NIF, STAT, responsable, moyen de paiement), **Comptes d'accès** | idem | idem |
| Mes services | **Prestations proposées** · **Points de vente** · **Les demandes** | prestations par type ; points de vente (carte, TPE) ; les demandes = demandes, adhésions et membres, déclarations, offres, pièces et formulaires, rapport et relevés | commissions, offres distribuées ; la gare et sa caisse ; les demandes = demandes des coopératives à traiter (services de la gare, assurance…) et demandes d'ouverture de retour |
| Membres | un sous-menu par type de membre (comme dans la coopérative) | Véhicules · Personnes · Coopératives · Personnel | Coopératives · Véhicules · Chauffeurs et receveurs · Personnel |
| Planning | **Planning de prestation** · **Planning de l'équipe** | créneaux et rendez-vous | pas de prestation sur rendez-vous ; planning du personnel |
| Vente | **Les commandes** · **Les transactions** · **Versements** | prestations commandées (paiement à recevoir, reçu, reversé) ; transactions et rapport mensuel ; versements par coopérative et relevés | encaissements à la caisse et matériel vendu ; transactions et rapport mensuel ; versements et relevés |
| Mon matériel | — | matériel installé dans ses points de vente, commandes | matériel de la gare, commandes et ventes |
| Mes documents | — | documents de l'entité | idem |

Anciennes adresses redirigées : `/espace/vente` → Les transactions, `/caisse-services` → Les commandes.

## Quitus (ATT)

Le quitus est une **opération du back office** : la demande de service « Quitus de départ » est créée automatiquement à l'ATT à la clôture du départ (après le versement). L'ATT la retrouve dans **Mes services → Les demandes** ; la demande ouvre le **contrôle du quitus** (papiers, contrôles visuels, validation ou refus motivé). Pour rester cohérent :

- une coopérative ne voit pas l'opération « Quitus » dans les services de l'ATT et ne peut pas la demander à la main (409) ;
- la demande de quitus ne se valide pas par le traitement générique des demandes (409) : seulement par le contrôle du quitus ;
- il n'y a plus de menu « Quitus à contrôler » pour les partenaires.

Les noms, conditions, opérations et commissions restent gérés par le super admin CPP.

## Durée des prestations

Chaque opération peut avoir une **durée** (`dureeValeur` + `dureeUnite` : jours, mois, ans), ex. visite technique valable 6 mois.

- Opération autre qu'un rendez-vous : à la validation, la prestation est réalisée ; la **date de fin** = date de validation + durée.
- Rendez-vous : après le rendez-vous, le partenaire clique « Marquer la prestation terminée » (`PUT /api/services/demandes/:id/terminer`, date de réalisation ni future ni antérieure au rendez-vous) ; la date de fin est calculée.
- La date de fin s'affiche dans la demande pour la coopérative et le partenaire, dans la liste des demandes et dans les transactions.
- Souscription avec durée : le membre inscrit reçoit la date de fin de son inscription.
