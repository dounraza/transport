# Distribution des offres partenaires — cas ARO × gare d'Amoronankona

Démo : `npx tsx prisma/scripts/add-demo-aro.ts` (après `add-demo-documents-v2.ts`).
Comptes : `aro` / `aro1234` (partenaire), `g2tp` / `g2tp1234` (organisation), `gare.grv` / `gare1234`.
Routes : `server/src/routes/distribution.ts` et `server/src/routes/services.ts`.

## Organisation retenue (ARO)

- **G2TP détient la gare d'Amoronankona** (`Organisation.maisonMereId`) et devient **l'intermédiaire agréé d'ARO** (`AccordDistribution.mandataireId`, agrément « en cours » tant qu'ARO ne l'a pas délivré).
- **G2TP établit les contrats** : il voit et traite les demandes des offres ARO (prise en charge, validation avec l'attestation, fin de prestation, échanges), et consulte les voyageurs assurés.
- **Les coopératives orientent** leurs propriétaires et passagers mais ne font pas l'assurance ; elles sont **rémunérées par G2TP**.
- **CPP fournit le système** ; **G2TP reverse à CPP** la redevance système.
- Toutes les offres ARO passent par l'accord : elles sont réservées aux coopératives de la gare.

Flux d'argent (relevé mensuel) :

| Encaissé par | Lignes |
|---|---|
| Agence ARO | ARO → G2TP : toutes les commissions |
| Caisse de la gare ou bureau G2TP | G2TP → ARO : net partenaire |
| En ligne (CPP PAY) | CPP → ARO : net ; CPP → G2TP : toutes les commissions |
| Assurance voyageur (billet) | coopérative → G2TP : montant encaissé |
| Puis, dans tous les cas | G2TP → coopérative : rémunération ; G2TP → CPP : redevance système ; G2TP → ARO : prime voyageur |

La prime « gare » reste chez G2TP (la gare lui appartient) : aucune ligne séparée.

## Parcours de la coopérative (ARO)

1. **Souscription de la coopérative** (« proposer les offres ARO à ses membres ») depuis l'onglet Opérations ou Offres ; validée par G2TP. Sans elle, la souscription auto 3 mois, les renouvellements et l'« autre déclaration » restent grisés (`OperationService.prerequisId`).
2. **Onglet Offres** : chaque offre affiche sa description, ses conditions complètes et la liste des opérations liées (`OffrePartenaire.operations`), avec « Faire la demande » ou « Déclarer » ; « Souscrite » quand la coopérative a déjà souscrit.
3. **Assurance voyageur** : souscription « demande de publication » (onglet Opérations ou Offres) ; l'offre détaillée figure aussi dans l'onglet Offres.
4. **Déclarations ponctuelles** (périodicité « unique ») avec les formulaires d'ARO : sinistre véhicule (accident, vol, incendie, bris de glace), accident d'un voyageur assuré, décès d'un voyageur assuré (ayant droit), autre déclaration. Plusieurs déclarations possibles pour un même véhicule. Les déclarations voyageur exigent l'assurance voyageur souscrite.
5. **Rémunération de la coopérative** : versée par l'assureur ou par l'intermédiaire agréé, au choix de l'accord (`AccordDistribution.commissionCoopPar`, par défaut G2TP) ; le relevé mensuel s'adapte.

## Modes d'organisation

| Mode | Dans la plateforme |
|---|---|
| Accord de distribution | `AccordDistribution` partenaire × organisation centralisatrice. Une offre rattachée à l'accord n'est visible et demandable que par les coopératives rattachées à l'organisation. L'organisation de l'accord touche la commission « gare ». Onglet « Distribution » de la fiche partenaire ; la gare voit ses accords dans « Mes services ». |
| Commissions déduites | Prix public = prix du partenaire ; net partenaire = prix − commissions (offres 1 et 2). |
| Commissions ajoutées | Prix public = prix du partenaire + commissions ; net partenaire = son prix. |
| Prix barré | `prixReference` affiché « au lieu de ». |
| Intermédiaire désigné | `beneficiaireOrganisationId` (ex. G2TP) : touche la commission « gare » et peut encaisser à son bureau. Sinon : organisation de l'accord, sinon gare de rattachement. |
| Modes de paiement | par offre : en ligne, en caisse (gare ou bureau de l'intermédiaire), en agence. |
| Livraison | par offre : la coopérative choisit une gare ou une agence du partenaire. |

## Relevé mensuel de commissions

Calculé par partenaire et par mois (paiements reçus dans le mois), selon le lieu d'encaissement :

| Encaissé par | Débiteur → créanciers |
|---|---|
| Agence du partenaire | partenaire → CPP, coopérative, intermédiaire (commissions) |
| En ligne (CPP PAY) | CPP → partenaire (net), coopérative, intermédiaire |
| Caisse (gare, bureau G2TP) | caisse → partenaire (net), CPP, coopérative, intermédiaire (la caisse garde sa propre commission) |
| Assurance voyageur vendue avec le billet | coopérative → partenaire, gare, CPP (la coopérative garde sa part) |

Chacun voit les lignes qui le concernent (onglet « Relevés de commissions » du menu Vente, de la fiche service côté coopérative, de la fiche partenaire côté admin). Seul le bénéficiaire (ou l'admin) confirme la réception d'un règlement.

## Offres ARO (démo)

1. **Assurance auto 3 mois — offre spéciale gare** : 90 000 Ar au lieu de 120 000 Ar, réservée aux coopératives de la gare d'Amoronankona, paiement et rendez-vous en agence ARO ; 5 000 Ar coopérative, 5 000 Ar gare, 5 000 Ar CPP, réglés par ARO au relevé mensuel (une fois par souscription). Durée 3 mois.
2. **Renouvellement 3 mois** : 90 000 Ar ; livraison à une gare ou une agence ; paiement en ligne, en caisse de gare, au bureau G2TP ou en agence ; 1 000 Ar coopérative, 10 % G2TP, 5 % CPP (déduits). Réservé aux véhicules déjà souscrits.
3. **Assurance voyageur** : la coopérative fait une **demande de publication** (souscription « Assurance voyageur ») ; à la validation par ARO, l'option « Assurance voyageur ARO » (2 000 Ar par passager) est publiée dans ses options de voyage. Elle se vend avec le billet, une par passager : 1 000 Ar ARO, 200 Ar coopérative, 200 Ar gare de rattachement, 600 Ar CPP. La coopérative peut suspendre la vente mais pas modifier le prix. ARO consulte la liste des voyageurs assurés par jour et par départ (onglet « Voyageurs assurés »). La résiliation retire l'option.

## Agences ARO

22 agences créées comme points de vente (adresses relevées sur aro.mg et des annuaires). Les positions GPS sont approximatives (centre-ville) et les adresses sont à confirmer avec ARO.

## NY Havana (démo)

Deuxième assureur, sur le même principe qu'ARO : `npx tsx prisma/scripts/add-demo-ny-havana.ts` (idempotent), compte `nyhavana` / `nyhavana1234`.

- **Partenaire** `NY_HAVANA` (assurance, réservé au taxi-brousse), site nyhavana.mg, logo officiel (`assets/ny-havana-logo.png`, récupéré sur nyhavana.mg) et rouge de la marque.
- **28 agences** comme points de vente (24 agences centrales, 4 agences générales : Union RAR, Paositra Malagasy, SAMASS, Avenir), d'après la page « Nos agences » de nyhavana.mg ; 10 à Antananarivo. Positions GPS approximatives (centre-ville ou quartier), à confirmer.
- **Accord de distribution** avec la gare d'Amoronankona : offres réservées à ses coopératives. NY Havana traite elle-même les demandes ; un intermédiaire agréé (G2TP) peut être désigné dans l'accord.
- **Opérations** : souscription de la coopérative (préalable), assurance automobile (souscription) et renouvellement **sur devis** (la coopérative saisit le montant de l'agence), déclaration de sinistre et autre déclaration avec formulaires ; une offre détaillée ; adhésion de la Coop Démo.
- **À compléter** : tarifs et commissions (non publiés par NY Havana, notés en note interne), assurance voyageur (aucune donnée de garanties ni de prix publiée).

## À vérifier

La vente d'assurance par une gare, une coopérative ou un courtier relève en principe d'un mandat d'intermédiaire agréé : à confirmer avec ARO.
