# Ma coopérative V2, matrice tarifaire et CPP PAY

> Ajouté le 20/11/2026. Menus **Ma coopérative V2** et **CPP PAY** (Catalogue, Catégories de vente). Le menu « Ma coopérative » V1 reste inchangé.

## 1. Ma coopérative (`/cooperative`, ancienne adresse `/cooperative-v2` redirigée)
Onglets : **Profil** (contact, présentation) · **Caractéristiques** (types de lignes exploitées — une coopérative peut faire du taxi-brousse, du taxi-be, du bus du personnel… —, agrément, NIF, STAT, date de création, responsable, nombre de lignes par type) · **Modèles de versement** · **Commissions** · **Vente en ligne** · **Membres**.
L'administrateur CPP arrive sur l'**annuaire des coopératives** : affichage en cartes ou en liste (choix mémorisé), filtre par type d'activité avec compteurs (taxi-brousse, taxi-be, bus du personnel, autre), recherche par nom, sigle ou code `C-…`, pagination côté serveur (`GET /api/coop-v2/annuaire?activite=&q=&page=&taille=`). Un clic ouvre la fiche ; « Toutes les coopératives » ramène à l'annuaire.

### Modèles de versement
Bénéficiaire (propriétaires, chauffeurs, coopérative), mode (espèces, Mobile Money + opérateur, virement + banque), fréquence (à chaque départ, journalier, hebdomadaire + jour, mensuel + jour du mois), délai, montant minimum, **un modèle par défaut par bénéficiaire**.

### Commissions (définies par le super admin CPP)
| Commission | Canal par défaut |
|---|---|
| Guichet | vente en gare |
| Revendeur de gare (Panera) | vente en gare |
| Coopérative | toutes les ventes |
| Vente en ligne | vente en ligne |
| Réseau CPP | toutes les ventes |

Pourcentage ou montant fixe ; **total des pourcentages ≤ 100 % par canal**. La coopérative les consulte (lecture seule) avec un **simulateur** (net reversé en gare et en ligne).

### Vente en ligne
Le super admin publie les **conditions de vente** (versionnées). La coopérative **accepte la version en vigueur** et active la vente en ligne (impossible tant que CPP n'a pas défini ses commissions). Désactiver retire tous ses produits CPP PAY. Une nouvelle version des conditions doit être réacceptée avant toute nouvelle publication.

## 2. Matrice tarifaire (Réseau → Lignes → fiche)
- **Zone de départ → zone d'arrivée**, trois prix par case : **enfant (minimum) ≤ standard ≤ haute saison (maximum)**. Case vide = trajet non vendu ; diagonale = trajet dans la zone (taxi-be).
- Sens déduit de l'ordre des zones (bleu : aller, orange : retour).
- « Préremplir depuis les zones » : écart de tarif standard entre zones, enfant et haute saison en % du standard.
- Les zones conservent leur identifiant à l'enregistrement de la ligne : la matrice et les produits publiés ne sont pas perdus.

## 3. Vente en ligne d'une ligne et publication
- Interrupteur **Vente en ligne** sur la ligne. Prérequis affichés : coopérative active en ligne et conditions à jour, commissions définies, ligne active, matrice non vide.
- **Publier les tarifs dans CPP PAY** : un produit par case de la matrice.
  - **Gare de départ** (= catalogue) : premier arrêt du sens rattaché à la zone de départ.
  - **Code produit** : `<code ligne>-<ordre zone départ><ordre zone arrivée>` (ex. `TB-TNR-FNR-15`).
  - Libellé : gare de départ → dernier arrêt de la zone d'arrivée.
  - Les produits absents de la nouvelle matrice sont **retirés** ; les autres passent à la version suivante.
  - **Libellé court** (caisse, écran de vente, ticket) : 24 caractères maximum, majuscules sans accent, généré à la publication :
    `TB TNR-FNR` entre deux villes (type + codes villes), `TBE ANALAKELY-AMBOHIMAN` dans une même ville (arrêts raccourcis) ;
    le n° de zones est ajouté si deux articles de la ligne auraient le même libellé. La coopérative peut le **personnaliser**
    (crayon dans le catalogue) : il est alors conservé aux republications ; « Revenir à l'automatique » le rétablit aussitôt.
  - **Description** : détail concaténé — type · ligne · gare de départ → arrivée (villes) · zones · distance · durée · coopérative.
    Ex. « Taxi-brousse · Ligne TB-TNR-FNR Antananarivo – Fianarantsoa (RN7) · Gare routière d'Amoronankona (Antananarivo) →
    Gare routière de Fianarantsoa (Fianarantsoa) · Zones Z0 Antananarivo → Z4 Fianarantsoa · 410 km · env. 10 h · Coop Démo Taxi-Brousse ».
- La ligne affiche « À republier » si elle a été modifiée après la dernière publication.

## 4. CPP PAY
- **Catégories de vente** (super admin) : nom, couleur, prix utilisé (enfant / standard / haute saison), **dates de début et de fin de publication**, ordre, active. Exemple : « Haute saison — fêtes de fin d'année » du 15/12 au 10/01.
- **Catalogue** : catalogues = **gares de départ** ; produits = **lignes** ; variantes = trajets avec **code produit** et prix enfant / standard / haute saison. Sélecteur « Affichage dans l'outil de vente au … » : seules les catégories publiées à cette date sont affichées (colonnes marquées ●).

## 5. À décider
- Contrats et frais réels (taux de démonstration : voir docs/ORGANISATIONS.md).
- Texte juridique des conditions (le texte actuel est un exemple).
- Synchronisation avec l'API CPP PAY réelle (aujourd'hui, le catalogue est interne à l'application).
