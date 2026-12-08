# Services partenaires

> Mis à jour le 20/11/2026. Menus : **Services** (coopérative), **Gestion des documents** (coopérative, super admin), **Espace partenaire** (comptes partenaires), **Encaissements services** (gares), groupe **Services partenaires** (super admin).

## 1. Catégories de services
**Carburant, Assurance, Banque, Santé, Administratif, Loisirs, Autre.**
Lors de la migration : ancienne catégorie *Relais* → *Autre* ; *Protection sociale* et *Collectivité* → *Administratif* (CNaPS, CUA).

## 2. Côté coopérative
### Cartes des services
Chaque service est présenté en **carte** : photo (ou visuel par défaut : couleur du partenaire + pictogramme de la catégorie), catégorie, **état** (non adhérent, dossier en préparation, en attente de validation, adhérent, refusé…), description, nombre d'**offres** en cours. Filtre par catégorie.

### Adhésion guidée (si la coopérative n'est pas adhérente)
1. **Présentation** : règlement du service, conditions générales (versionnées), opérations proposées, offres, pièces demandées.
2. **Pièces à fournir** : envoi des pièces définies par le super admin pour ce partenaire (PDF ou image, remplaçables).
3. **Signature** : acceptation du règlement et des conditions + **code à 6 chiffres par SMS ou email** (10 min, 5 essais).
   ⚠️ Aucun fournisseur SMS / email n'est branché : envoi simulé, code affiché hors production.
4. **Validation** par le partenaire (ou CPP), qui consulte les pièces ; refus avec motif possible (la coopérative peut compléter et renouveler).

### Espace du service (une fois l'adhésion validée)
Onglets : **Opérations** (avec « Demander »), **Adhésion et résiliations**, **Demandes**, **Déclarations** (obligatoires attendues + historique), **Offres**, **Membres inscrits**, **Revenus**. Si le partenaire change son règlement ou ses conditions, un bandeau invite à **re-signer**.

### Demande et paiement
Choix du bénéficiaire (chauffeur, propriétaire, véhicule, coopérative), pièces, montant, et **mode de paiement : en ligne (CPP PAY) ou en caisse de gare** (gare de rattachement proposée par défaut). La demande affiche la référence à présenter.
⚠️ Le paiement en ligne CPP PAY n'est pas encore branché : le paiement est enregistré par CPP, le partenaire, ou la gare (caisse).

## 3. Côté partenaire (« Espace partenaire »)
- **Adhésions et membres** : validation / refus des adhésions, consultation des pièces.
- **Demandes** : **échanges** avec la coopérative (messages + pièces jointes), **notes internes** (invisibles pour la coopérative), prise en charge, **validation avec message de confirmation et justificatifs**, rejet avec motif, enregistrement du paiement.
- **Document délivré** : si l'opération délivre un document (ex. *Renouvellement de l'assurance* → *Attestation d'assurance*), le partenaire joint le fichier, son n° et sa date de validité ; pour un véhicule, il devient la **nouvelle version** du papier (fiche Véhicules V2, papiers suivis par le planning) et un événement est inscrit au journal du véhicule.
- **Offres** (création, période, conditions), **Déclarations**, **Rapport** (limité au partenaire).

## 4. Côté gare (« Encaissements services »)
La gare voit les demandes à **régler dans sa caisse** et enregistre le paiement avec le n° de reçu.

## 5. Gestion des documents
- **Documents de la flotte** : pour chaque véhicule, état des papiers suivis (assurance, carte grise, licence, visite technique) et des autres documents (autorisation de sortie, de stationnement…), filtre « À renouveler ». Bouton **Renouveler / Demander** : choix d'un **partenaire qui délivre ce document** puis ouverture directe de la demande dans l'espace du service (ou invitation à adhérer).
- **Types de documents et partenaires** : référentiel (véhicule, chauffeur, propriétaire, coopérative ; durée de validité ; obligatoire) avec les **partenaires potentiels** — ceux dont une opération délivre le document (ex. *Autorisation de sortie* : ATT ou CUA ; *Licence de transport* : ATT ; *Attestation d'assurance* : assureur).

## 6. Super admin
Partenaires : catégorie, **photo**, description, **règlement**, conditions générales, **pièces d'adhésion** (obligatoires ou non), validation des adhésions par le partenaire, **comptes partenaires** (mot de passe temporaire affiché une fois). Opérations : type, cible, prix (fixe, gratuit, variable), commissions CPP / coopérative / gare, dates d'activation, pièces, **document délivré**. Suivi transversal : demandes, déclarations, adhésions, rapport des paiements.

## 7. Comptes de démonstration
| Identifiant | Mot de passe | Rôle |
|---|---|---|
| `assureur` | `assur1234` | Partenaire — Assurance flotte |
| `jovena` | `jovena1234` | Partenaire — Jovena |
| `att.services` | `att1234` | Partenaire — ATT (services administratifs) |

## 8. À brancher / décider
- Fournisseur **SMS** et **email** ; paiement réel **CPP PAY**.
- Photos réelles des services (envoi par le super admin, bouton sur la fiche partenaire).
- Délivrance de documents pour les chauffeurs et propriétaires (aujourd'hui : véhicules).
- Relances automatiques (déclarations manquantes, documents qui expirent).

## Pièces jointes paramétrées et formulaires

Chaque opération (souscription, demande, déclaration, résiliation) a sa **liste de pièces**, paramétrée par le partenaire (onglet « Pièces jointes et formulaires » de son espace) ou par CPP :

| Type | La coopérative… |
|---|---|
| Document à fournir | joint le fichier (CIN, carte grise… ; type de document facultatif) |
| Modèle à compléter | télécharge le modèle déposé par le partenaire (contrat, spécimen de signature…), le complète et le joint |
| Formulaire en ligne | remplit le formulaire (pré-rempli depuis la coopérative, le véhicule ou le propriétaire), peut l'**imprimer pour signature** et joindre la version signée si demandé |

- Les **formulaires** sont créés par le partenaire (champs texte, nombre, date, liste de choix, case à cocher, élément de la base, pré-remplissage) et choisis dans la liste des pièces.
- Les formulaires obligatoires sont exigés à l'envoi de la demande ; les fichiers sont joints dans la foulée ou plus tard depuis la demande. **Une demande ne peut pas être validée** tant qu'une pièce obligatoire manque.
- Les réponses sont **récupérables par le partenaire** (onglet « Formulaires reçus » : tableau, impression, export CSV) — sa gestion documentaire.
- Les opérations sans pièces paramétrées gardent l'ancienne liste de pièces à cocher.

### Champs liés à la base et documents du dossier

- **Champ « Élément de la base »** (éditeur de formulaire, admin ou partenaire) : au lieu d'une saisie libre, la coopérative choisit dans **ses propres données** un véhicule, un chauffeur ou receveur, un propriétaire, un membre de bureau ou une organisation de rattachement (ex. « Conducteur au moment du sinistre »). Le serveur vérifie que l'élément appartient à la coopérative et enregistre son libellé (`cle`) et son identifiant (`cle__id`) ; le partenaire lit le libellé. API : `GET /api/services/references?type=VEHICULE|CHAUFFEUR|PROPRIETAIRE|MEMBRE|ORGANISATION` (coopérative).
- **Pièce liée au dossier** : une pièce « document » avec un **type de document** (carte grise, attestation d'assurance, statuts…) propose le document du **dossier de l'objet de la demande** : papiers versionnés du véhicule, documents du chauffeur / propriétaire / membre, documents V2 de la coopérative. La coopérative coche « Utiliser le document du dossier » (à la demande ou plus tard) au lieu de joindre un fichier.
- Le partenaire (ou l'intermédiaire agréé, et CPP) voit **toujours la dernière version** : si la coopérative met à jour la carte grise du véhicule, la demande affiche et sert la nouvelle version, **sans nouvelle demande**. Un fichier joint à la main remplace le lien. API : `GET /api/services/operations/:id/dossier?refId=`, `POST /api/services/demandes/:id/pieces/:pieceId/dossier`, `GET /api/services/demandes/:id/pieces/:pieceId/document` (dernière version, accès coopérative, partenaire, intermédiaire, CPP).
- Démo : formulaires de sinistre ARO et NY Havana (conducteur = chauffeur de la coopérative), pièces « Carte grise » et « Attestation d'assurance en cours » de l'assurance auto NY Havana. Tests : `server/src/piecesDossier.test.ts`.

## Jovena — carte ENERGY+ et cagnotte

Source : offre « La carte ENERGY+ de Jovena » (gasoil 4 860 Ar TTC au 30/09/2026). Logo affiché sur la carte du service.

- **Carte personne morale (coopérative)** : remise de 15 Ar par litre acheté par les véhicules du parc. Pièces : documents fiscaux (carte fiscale, statistique, RCS), pièce d'identité certifiée du représentant légal, contrat de prise en main (modèle), formulaire de demande de carte (signé), formulaire d'accès interface (signé), spécimen de signature (modèle).
- **Carte véhicule (transporteur)** : remise directe de 100 Ar TTC par litre. Pièces : carte grise, CIN du propriétaire, licence du véhicule, certificat de résidence, contact (formulaire), contrat de prise en main, formulaire de demande de carte (signé), formulaire d'accès interface (facultatif), spécimen de signature.
- Conditions : carte gratuite sans abonnement, 117 stations, carte de pointage (paiement en station, volume DOMS), relevé mensuel le 5, interface www.jovena.mg, remplacement 24 000 Ar.
- **Offres cashback 15 %** : lubrifiants, lave-glace, liquide de refroidissement. Le partenaire enregistre l'achat sur la carte ; 15 % sont crédités sur la **cagnotte** de la carte, utilisable pour les achats futurs (débit limité au solde). La coopérative suit les soldes dans l'onglet « Cagnotte » du service.

Démo : `npx tsx prisma/scripts/add-demo-jovena.ts`. Tests : `server/src/servicesPieces.test.ts`.

## Règle : membres inscrits uniquement

Une **demande**, une **déclaration** ou un **rendez-vous** n'est possible que pour un bénéficiaire **inscrit au service** (souscription validée, visible dans « Membres inscrits »). La règle s'applique dès que le partenaire propose une souscription pour ce type de bénéficiaire (véhicule, chauffeur, coopérative…) ; sinon (ex. démarches de l'ATT, rendez-vous de contrôle technique d'un véhicule) l'adhésion de la coopérative suffit. Le formulaire de demande grise les bénéficiaires non inscrits ; le serveur refuse (409) avec l'opération de souscription à faire. La **cagnotte** ne concerne que les cartes des membres inscrits actifs.
