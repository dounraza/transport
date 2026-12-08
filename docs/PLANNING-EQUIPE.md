# Planning équipe, disponibilités, rendez-vous et planning de prestation

## Planning équipe (menu Planning → Planning équipe)

Disponible pour les coopératives (personnes = chauffeurs/receveurs et membres de bureau), les partenaires et les organisations (personnes = leur **personnel**, onglet « Personnel »).

| Onglet | Contenu |
|---|---|
| Calendrier | par jour : personnes affectées / prévues et couleurs des équipes ; la journée détaille les **tâches par tranche horaire** avec les personnes affectées, l'ajout d'une tâche ponctuelle et l'affectation |
| Personnes par date | une ligne par personne, une colonne par jour : tâches (couleur de l'équipe, horaires) et indisponibilités ; en tête, par équipe : affectés / prévus par jour ; filtre par équipe |
| Modèles d'équipe | comme les modèles de planning des destinations : nom, couleur, créneaux (jours, début, fin, tâche, effectif) et **personnes rattachées** ; « Appliquer à un mois » crée les tâches sans doublon |
| Disponibilités | indisponibilités des personnes et des véhicules ; types configurables |

**Affectation contrôlée** : une personne n'est positionnable que si elle est rattachée au modèle de la tâche (quand le modèle en a), n'a pas d'indisponibilité bloquante sur la tranche (congé, arrêt, rendez-vous…), n'est pas déjà affectée à une tâche qui chevauche, et (chauffeur) ne conduit pas un départ ce jour-là. Le sélecteur grise les personnes indisponibles avec le motif.

## Disponibilités

- **Types** : communs (super admin) — congé, arrêt maladie, formation, absence autorisée ; fourrière, entretien/garage, panne, immobilisation ; rendez-vous prestataire — et propres à chaque coopérative/partenaire/organisation (ex. « Mission du bureau »). Un type peut être non bloquant.
- Saisie depuis l'onglet Disponibilités, la fiche du véhicule (onglet Planning) ou l'agenda du membre ; les affectations déjà en conflit sont signalées.
- Le **planning trajet** refuse un véhicule ou un chauffeur indisponible (liste du jour : motif affiché).

## Rendez-vous (services)

- Nouveau type d'opération **Rendez-vous**. Exemples : Centre de contrôle technique d'Ambohimanambola (rendez-vous visite technique, contre-visite ; abonnement flotte ; procès-verbal de visite) et Mutuelle santé (consultation médicale).
- La coopérative choisit un **créneau** proposé par le planning de prestation du partenaire (places restantes affichées ; créneau complet refusé).
- Le prestataire valide en confirmant la date (modifiable), la durée et le lieu : le rendez-vous est **inscrit dans les indisponibilités** du véhicule **et de son chauffeur titulaire**, ou de la seule personne concernée (ex. consultation mutuelle).

## Planning de prestation (partenaire)

Onglet « Planning de prestation » de l'espace partenaire (et lien dans son menu) : calendrier du mois des rendez-vous demandés (« à confirmer ») et confirmés, détail du jour ; **modèles de planning de prestation** par prestation : jours, heures (générateur « de… à… toutes les… »), durée, places par créneau, lieu, couleur.

## API

`/api/equipe/personnes`, `/api/equipe/personnel`, `/api/equipe/modeles[/:id[/appliquer]]`, `/api/equipe/taches[/:id[/disponibilites|/affectations]]`, `/api/equipe/affectations/:id`, `/api/equipe/mois`, `/api/equipe/personnes-mois`,
`/api/indisponibilites[/types]`, `/api/services/partenaires/:id/modeles-prestation`, `/api/services/modeles-prestation/:id`, `/api/services/operations/:id/creneaux`, `/api/services/partenaires/:id/planning-prestation`.

Démo : `npx tsx prisma/scripts/add-demo-equipes.ts` (compte `cct.ambohimanambola` / `cct1234`). Tests : `server/src/equipes.test.ts`.


## Besoin par heure et vue horaire

Chaque modèle d'équipe porte, en plus de ses créneaux, le **besoin en personnes par heure** (`ModeleEquipe.besoins` : `[{heure, effectif}]`), car l'affluence n'est pas la même toute la journée : à la gare d'Amoronankona (ouverte de 4 h à 20 h, sécurité jusqu'à minuit), pointes de 7 h à 8 h pour les premiers départs et de 14 h à 17 h l'après-midi.

- **Formulaire du modèle** : une case par heure (3 h à 22 h) ; « Reprendre l'effectif des créneaux » pré-remplit à partir des créneaux.
- **Carte du modèle** : profil horaire du jour (barres de l'effectif prévu, trait du besoin) et heures sous le besoin.
- **Onglet « Vue horaire »** : pour un jour de la semaine, effectif prévu par heure empilé par modèle (couleur du modèle) et besoin total ; manques signalés en rouge (« −n ») ; survol pour le détail ; frise des créneaux de la journée ; tableau prévu / besoin par modèle et par heure.

Un créneau compte pour une heure dès qu'il la chevauche (ex. 06:30-09:30 compte de 6 h à 9 h).

## Personnel des partenaires et organisations

Menu **Membres → Personnel** : liste par équipe (filtre, recherche côté serveur), fiche salarié identique à celle des membres de coopérative (`/membres/personnel/:id`) : identité, équipe, matricule, contrat, dates, contact d'urgence ; **pièces jointes** (types de document « Personnel » définis dans Gestion des documents : CIN, contrat de travail, certificat médical, casier judiciaire) ; agenda (indisponibilités) ; affectation (point de vente, prochaines tâches) ; **carte CPP EPASS** émise par l'employeur (suspendre, déclarer perdue, remplacer).

**Badgeage** (« Badger / vérifier une carte ») : lecture du numéro, vérification (titulaire, rattachement, validité), puis entrée, sortie ou « carte présentée » chez un partenaire. Une carte suspendue, perdue ou expirée est refusée. Les passages s'affichent sur la fiche (employeur seulement) et, pour le lieu, ceux du jour. API : `GET /api/epass/verifier?numero=`, `POST /api/epass/badger`, `GET /api/epass/passages`.

Données de démonstration (`add-demo-personnel-gare.ts`, fictives) : 62 personnes à la gare — 4 agents de parking, 9 caissiers, 3 agents comptables, 4 logistique, 10 ménage, 15 sécurité civile, 12 agents de flux sur quai, 5 cadres opérationnels — chacune avec sa carte, et un modèle d'équipe par équipe avec ses besoins par heure. Tests : `server/src/personnel.test.ts`.
