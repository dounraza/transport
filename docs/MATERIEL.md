# Gestion du matériel

TPE, tablettes, écrans, imprimantes, bornes… : où ils sont, à qui ils appartiennent, ce qui entre, sort et est commandé. La gestion est **centralisée chez le super admin** (menu **Gestion du matériel**, `/materiel`) ; les coopératives, partenaires et organisations consultent leur matériel et leurs commandes (menu **Mon matériel**, `/mon-materiel`).

## Catalogue

Article : référence, libellé, catégorie (TPE, tablette, écran, imprimante, borne, routeur, lecteur de carte, accessoire, autre), marque et modèle, prix d'achat, de vente et de location mensuelle, seuil d'alerte du stock, **organisation qui le vend** (ex. la gare pour les TPE et les écrans ; vide = CPP). Un article est suivi **par numéro de série** (une fiche par unité) ou **en quantité** (consommables : rouleaux de papier…).

## Emplacements

| Emplacement | Rattachement |
|---|---|
| Stock CPP | dépôt central |
| Organisation | gare, organisation (stock de vente de la gare ou matériel installé, ex. écran du hall) |
| Véhicule (bus) | véhicule et sa coopérative |
| Point de vente coopérative | coopérative, gare ou guichet (arrêt), précision (box n°…) |
| Point de vente partenaire | point de vente du partenaire (agence ARO…) |

Statuts : en stock, installé, en réparation, hors service, perdu. Propriété : CPP (location, mise à disposition), coopérative, partenaire ou organisation (vente).

## Super admin

- **Tableau de bord** : parc, stock et sa valeur d'achat, réparations, commandes à traiter, alertes de stock (seuil atteint), répartition par emplacement et par catégorie, derniers mouvements.
- **Catalogue et stock** : articles, disponibles (stock CPP + stock de vente des organisations), installés, en réparation ; **entrée en stock** (numéros de série ou quantité, bon de livraison, fournisseur, prix ; dans le stock CPP ou dans celui d'une organisation).
- **Parc** : recherche (n° de série, article, véhicule, lieu), filtres ; fiche d'une unité avec historique et **mouvements** : installer (bus, point de vente, gare), transférer, retour au stock, réparation, rebut (motif obligatoire), perte.
- **Commandes** : validation ou refus (motif), **livraison** en choisissant les unités en stock (numéros de série) ou la quantité de consommables, éventuellement en plusieurs fois ; le matériel livré est installé à la destination de la commande, avec la propriété selon le mode (vente → demandeur ; location, mise à disposition → CPP). Nouvelle commande pour n'importe quel demandeur.
- **Entrées et sorties** : journal de tous les mouvements ; sortie de consommables (motif).

## Commandes

| Origine | Comment |
|---|---|
| Coopérative | par les **services de sa gare** (menu Services) : une opération reliée à un article (« Matériel fourni ») crée la commande à la demande ; elle est validée quand la gare valide la demande, annulée si la demande est rejetée ou annulée ; la livraison ajoute « Matériel livré : … » au suivi de la demande |
| Partenaire | Mon matériel → Commander, pour un de ses points de vente |
| Organisation | Mon matériel → Commander, livré à l'organisation |
| CPP | Gestion du matériel → Nouvelle commande |

Services de la gare reliés au matériel (démo) : tablette de billetterie, installation d'un TPE ou d'une tablette pour activer les retours, **achat d'un TPE** et **achat d'un écran d'affichage** vendus par la gare. Prix à définir dans le catalogue et les opérations.

Un partenaire ou une organisation annule sa commande tant qu'elle n'est pas validée. Une organisation voit aussi les commandes dont elle est le vendeur.

## API

`/api/materiel/` : `articles` (GET tous ; POST, PUT super admin), `entrees`, `sorties`, `mouvements`, `tableau-de-bord`, `referentiels` (super admin), `parc` et `parc/:id` (périmètre du profil), `parc/:id/mouvements` (super admin), `commandes` (GET périmètre ; POST partenaire, organisation, super admin), `commandes/:id/statut`, `commandes/:id/livrer` (super admin), `commandes/:id/annuler`, `mes-points-vente` (partenaire).

## Démo et tests

`npx tsx prisma/scripts/add-demo-materiel.ts` (dans `server/`, après `add-demo-grv-services.ts`) : 5 articles, stock (numéros DEMO-…), tablettes dans 2 bus et TPE au guichet de la Coop Démo, écran dans le hall de la gare, TPE dans 2 agences ARO, commande d'ARO en attente, services de la gare reliés.

Tests : `server/src/materiel.test.ts`.
