# Locaux des gares, gares gérées et réseau CPP

La gare se présente comme un partenaire : ses services (cartes CPP EPASS, activités, équipements, locaux) sont rangés par **rubrique** en onglets, dans le catalogue de la coopérative comme dans « Mes services → Prestations proposées » de la gare (`OperationService.rubrique` ; le partenaire `GRV_SERVICES` est relié à la gare par `Partenaire.organisationId`).

## Locaux et loyers

Menu de la gare : **Mes services → Locaux et locations** (`/locaux`) ; super admin : **Locaux des gares**.

| Type | Loyer mensuel |
|---|---|
| Box coopérative | 25 000 Ar |
| Boutique | 1 000 000 Ar |
| Restaurant | 1 500 000 Ar |
| Vitrine | 250 000 Ar |
| Stand d'exposition | 1 000 000 Ar |

- **Types et loyers** : la gare crée ses types (code, libellé, loyer, couleur) ; un local peut avoir son propre loyer.
- **Plan des locaux** : cases par zone (axes des box) puis par type, couleur selon le statut (libre, demandé, occupé, indisponible), filtres type / statut / zone / niveau / recherche (côté serveur). Fiche d'un local : modifier, attribuer, rattacher, résilier. **Sélection multiple** pour affecter un niveau, une zone ou un type à plusieurs locaux. **+ Locaux** crée une série numérotée (ex. `BOUT-01` à `BOUT-22`).
- **Niveaux** : la gare définit ses niveaux (`Organisation.niveaux`, ex. Niveau 1 à 3) et les affecte aux locaux.

## Location d'un local

1. La coopérative (onglet **Points de vente** de Ma coopérative, ou opération « Location d'un local » du catalogue de la gare), le partenaire ou une organisation (page **Points de vente**) envoie une **demande** : gare, type de local (loyer et nombre de locaux libres affichés), local souhaité (facultatif), début, usage, message.
2. La gare **accepte** (local libre attribué, début, fin éventuelle, loyer) ou **refuse** avec un motif visible du demandeur. Le demandeur peut annuler tant que la demande est en attente.
3. Un local attribué **devient un point de vente** de l'occupant (`PointVente.lieu = LOCAL`, coopérative, partenaire ou organisation).
4. La gare peut aussi **attribuer directement** un local libre, y compris à une **entité extérieure** sans compte (pas de point de vente), puis la **rattacher** à un compte plus tard. La **résiliation** libère le local et désactive le point de vente.

L'opération générique de demande de service refuse la location (409) : elle passe toujours par ce circuit.

## Délais de location et contrat signé

- **Demande** : durée de la location (3 mois à 5 ans, ou à convenir), nom commercial, NIF, STAT, RCS, adresse, et **pièces jointes** (contrat signé s'il l'est déjà, CIN, NIF / STAT, RCS, autorisation d'exploitation, autre) ; d'autres pièces s'ajoutent après l'envoi.
- **Acceptation** : la gare fixe la durée et la référence du contrat ; la **date de fin** est calculée (début + durée − 1 jour : du 01/10/2026 pour 12 mois → 30/09/2027).
- **Fiche de la location** (clic sur une ligne de l'onglet Locations, ou « Contrat et pièces jointes » dans la fiche d'un local) : locataire (nom, nom commercial, contact, adresse, NIF, STAT, RCS, code client), contrat (référence, durée, début, fin, loyer, préavis, tacite reconduction), pièces jointes, historique.
- **Suivi** : « Contrat signé à déposer » (locations en cours sans contrat signé) et « Fin dans moins de 60 j » ; badges sur chaque location.
- Le demandeur voit ses pièces et la durée dans ses locaux ; il retire une pièce tant que la demande est en attente, ensuite seule la gare le peut. Les pièces ne sont visibles que par le demandeur et la gare.

## Locataires des boutiques et restaurants

`add-demo-locataires-gare.ts` reprend la feuille « locataires » du fichier *01_DEVIS BOX COMMERCIAUX.xlsx*, extraite **sans coordonnées bancaires** dans `prisma/scripts/referentiel/data/locataires-gare-amoronankona.json` (données personnelles, **hors Git**). 30 locations : 21 boutiques, 4 restaurants, 1 stand, 2 toilettes et 2 parkings (types « Toilettes (gestion) » et « Parking (gestion) » ajoutés). Loyer de chaque location = tarif du fichier (900 000 à 2 000 000 Ar), début = date de facturation (01/10/2026), code client, référence du contrat, nom commercial, NIF, STAT, RCS et adresse repris. CUA et le collectif des présidents (CPCTR) sont reliés à leur compte ; les autres locataires sont des entités extérieures. La ligne « commission 1,7 % » n'est pas un local. Durée et contrat signé : à compléter par la gare.

## Plan des box d'Amoronankona

`prisma/data/plan-box-amoronankona.json` (extrait du fichier *Analyse_Box_CPP-PAY.xlsx*, feuille Comparaison_Box, **sans identifiants ni mots de passe**) : 115 box sur 3 axes (RN2 : 37, RN7 NAT : 42, RN7 REG : 36), dont 3 libres. Le script `add-demo-locaux-gare.ts` (idempotent) crée les box (`RN2-01`…, `RN7N-01`…, `RN7R-01`…, note : statut de l'analyse CPP-PAY), 22 boutiques, 4 restaurants, 10 vitrines et 4 stands, et attribue chaque box à la coopérative prévue (94 trouvées sur la plateforme). Les 18 coopératives absentes (FITAMI, KOPIVA, ZIZAH TRANS…) restent au nom du plan, signalées « À rattacher ». Le niveau de chaque local reste à préciser par la gare.

## Gares gérées

Onglet **Gares gérées** : la gare ajoute une gare (en province) à partir d'une gare routière du référentiel ; elle en gère les locaux et les demandes. Les types et loyers sont repris de la gare qui la gère (`Organisation.maisonMereId`).

## Réseau CPP

Le super admin désigne des points de vente de partenaires comme **points du réseau CPP** (`PointVente.reseauCpp`) : ils assurent les services de la gare (dépôt et traitement des demandes, remise des cartes CPP EPASS et des documents). La gare et les partenaires consultent la liste ; à la démo, les deux relais CPP Relais.

Lieu d'un point de vente de partenaire : **adresse libre**, **dans une gare** (adresse reprise de la gare) ou **point du réseau CPP** (hébergé : adresse reprise du point hôte).

## API

`/api/locaux/*` : `gares`, `gares/:id/niveaux`, `arrets-gares`, `types`, `` (plan), `serie`, `lot`, `:id`, `:id/attribuer`, `occupants`, `offre`, `demandes`, `demandes/:id/annuler`, `mes-locations`, `mes-points-vente`, `locations`, `locations/:id/{accepter,refuser,resilier,rattacher}`, `locations/:id` (PUT, contrat), `locations/:id/pieces`, `pieces/:id/fichier`, `pieces/:id` (DELETE), `reseau-cpp`, `reseau-cpp/:id` (admin), `lieux`. Gestion réservée à la gare (et aux gares qu'elle gère) et au super admin ; chaque demandeur ne voit que ses demandes. Tests : `server/src/locaux.test.ts`.
