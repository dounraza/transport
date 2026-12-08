export type Categorie = "CARBURANT" | "ASSURANCE" | "BANQUE" | "SANTE" | "ADMINISTRATIF" | "COLIS" | "RH" | "CONTROLE_TECHNIQUE" | "LOISIRS" | "AUTRE";
export type OpType = "SOUSCRIPTION" | "RESILIATION" | "DEMANDE" | "DECLARATION" | "RENDEZ_VOUS";
export type Cible = "COOPERATIVE" | "CHAUFFEUR" | "PROPRIETAIRE" | "VEHICULE" | "MEMBRE";
export type Mode = "POURCENTAGE" | "MONTANT_FIXE";
export type DemandeStatut = "SOUMISE" | "EN_COURS" | "VALIDEE" | "REJETEE" | "ANNULEE";
export type PaiementStatut = "GRATUIT" | "A_PAYER" | "PAYE" | "REVERSE";
export type AdhesionStatut = "BROUILLON" | "EN_ATTENTE_SIGNATURE" | "EN_ATTENTE_VALIDATION" | "ACTIVE" | "REJETEE" | "SUSPENDUE" | "RESILIEE";

export interface TypeDocumentRef {
  id: string;
  code: string;
  libelle: string;
  typeVehicule?: string | null;
}

export interface Operation {
  id: string;
  partenaireId: string;
  rubrique?: string | null; // onglet du catalogue
  locationLocal?: boolean; // demande de location d'un local de la gare
  tousPointsVente?: boolean; // disponible dans tous les points de vente
  pointVenteIds?: string[]; // sinon : points de vente où elle est disponible
  code: string;
  libelle: string;
  type: OpType;
  typeDemande: string | null;
  cible: Cible;
  periodicite: "UNIQUE" | "MENSUELLE" | "TRIMESTRIELLE" | "ANNUELLE";
  obligatoire: boolean;
  gratuit: boolean;
  prixVariable: boolean;
  prix: number;
  comCppMode: Mode;
  comCpp: number;
  comCoopMode: Mode;
  comCoop: number;
  comIntermediaireMode: Mode;
  comIntermediaire: number;
  dateDebut: string | null;
  dateFin: string | null;
  conditionsCommerciales: string | null;
  piecesRequises: string[];
  typeDocumentId: string | null;
  typeDocument: TypeDocumentRef | null;
  delaiJours: number;
  dureeValeur?: number | null;
  dureeUnite?: DureeUnite | null;
  actif: boolean;
  disponible: boolean;
  quantiteVariable: boolean;
  unite: string | null;
  tarifUsageMode: Mode | null;
  tarifUsage: number | null;
  uniteUsage: string | null;
  sensUsage: "COUT" | "REVENU" | null;
  lienExterne: string | null;
  pieces?: PieceOperation[];
  modeCalcul?: "DEDUITES" | "AJOUTEES";
  prixReference?: number | null;
  accordId?: string | null;
  accord?: { id: string; libelle: string; actif: boolean; organisationId: string; organisation: { nom: string; sigle: string | null }; mandataireId?: string | null; agrementStatut?: AgrementStatut; mandataire?: { nom: string; sigle: string | null } | null } | null;
  beneficiaireOrganisationId?: string | null;
  beneficiaireOrganisation?: { id: string; nom: string; sigle: string | null } | null;
  modesPaiement?: ModePaiementOp[];
  livraison?: boolean;
  optionVoyage?: OptionVoyageConfig | null;
  prerequisId?: string | null; // souscription préalable de la coopérative
  noteInterne?: string | null; // super admin uniquement
  epassAction?: "EMISSION" | "PERTE" | null; // carte CPP EPASS émise à la validation / désactivée à la déclaration
  activiteActivee?: LigneTypeOp | null; // souscription qui active une activité de la coopérative
  articleMaterielId?: string | null; // matériel fourni (tablette, TPE…) : la demande crée une commande de matériel
}
export type LigneTypeOp = "TAXI_BROUSSE" | "TAXI_BE" | "BUS_PERSONNEL" | "NAVETTE" | "AUTRE";

export type AgrementStatut = "EN_COURS" | "AGREE" | "SUSPENDU";
export const AGREMENT: Record<AgrementStatut, string> = { EN_COURS: "agrément en cours", AGREE: "agréé", SUSPENDU: "agrément suspendu" };
export type ModePaiementOp = "EN_LIGNE" | "CAISSE_GARE" | "POINT_VENTE";
export interface OptionVoyageConfig { code: string; libelle: string; garanties?: string | null; prixPartenaire: number; partCooperative: number; partGare: number; partCpp: number }

export type PieceType = "DOCUMENT" | "MODELE" | "FORMULAIRE";
export type ChampType = "TEXTE" | "ZONE" | "NOMBRE" | "DATE" | "CHOIX" | "CASE" | "REFERENCE";
export type TypeReference = "VEHICULE" | "CHAUFFEUR" | "PROPRIETAIRE" | "MEMBRE" | "ORGANISATION";
export const REFERENCE: Record<TypeReference, string> = { VEHICULE: "Véhicule", CHAUFFEUR: "Chauffeur ou receveur", PROPRIETAIRE: "Propriétaire", MEMBRE: "Membre de bureau", ORGANISATION: "Organisation (gare…)" };
/** Document du dossier de l'objet (véhicule, membre, coopérative) : toujours sa dernière version. */
export interface DocDossier { libelle: string; version: number; numero: string | null; dateValidite: string | null; ajouteLe?: string; disponible: boolean; url?: string | null }
export interface Champ {
  cle: string;
  libelle: string;
  type: ChampType;
  obligatoire: boolean;
  options?: string[];
  source?: string | null;
  aide?: string | null;
  reference?: TypeReference | null; // champ REFERENCE : élément de la coopérative proposé
}
export interface Formulaire {
  id: string;
  code: string;
  titre: string;
  description: string | null;
  champs: Champ[];
  actif?: boolean;
  _count?: { pieces: number };
}
export interface PieceOperation {
  id: string;
  operationId: string;
  ordre: number;
  libelle: string;
  description: string | null;
  type: PieceType;
  obligatoire: boolean;
  typeDocumentId: string | null;
  typeDocument: { id: string; code: string; libelle: string } | null;
  modeleFichier: string | null;
  modeleOriginal: string | null;
  formulaireId: string | null;
  formulaire: Formulaire | null;
  signatureRequise: boolean;
}
export interface PieceFournie {
  id: string;
  pieceId: string | null;
  libelle: string;
  type: PieceType;
  fichier: string | null;
  original: string | null;
  valeurs: Record<string, string | number | boolean | null> | null;
  auteurNom: string | null;
  updatedAt: string;
  lienDossier?: boolean;
  document?: DocDossier | null; // pièce liée au dossier : dernière version
}

export interface PointVente {
  id: string;
  partenaireId: string;
  lieu?: "LIBRE" | "GARE" | "LOCAL" | "RESEAU_CPP";
  gareId?: string | null;
  hoteId?: string | null;
  reseauCpp?: boolean;
  nom: string;
  adresse: string | null;
  ville?: string | null;
  lat: number;
  lng: number;
  horaires: string | null;
  telephone: string | null;
  tpeCppPay: boolean;
  tpeNumero: string | null;
  boutiqueCppPay: string | null;
  groupeAdelya: string | null;
  epassObligatoire: boolean;
  actif: boolean;
  operations: { id: string; libelle: string }[];
}

export interface Offre {
  id: string;
  partenaireId: string;
  titre: string;
  description: string;
  conditions: string | null;
  dateDebut: string | null;
  dateFin: string | null;
  actif: boolean;
  enCours?: boolean;
  cashbackPourcent?: number | null;
  produits?: string[];
  operationIds?: string[]; // opérations à demander depuis l'offre
  noteInterne?: string | null; // super admin uniquement
  tousPointsVente?: boolean; // valable dans tous les points de vente
  pointsVente?: { id: string; nom: string; ville?: string | null }[]; // sinon : points de vente où elle est valable
}

export interface PieceAdhesion {
  nom: string;
  description?: string | null;
  obligatoire: boolean;
}

export interface PieceDeposee {
  id: string;
  nom: string;
  fichier: string;
  original: string | null;
  createdAt: string;
}

export interface Partenaire {
  id: string;
  code: string;
  nom: string;
  typesActivite?: LigneTypeOp[]; // activités concernées (vide = toutes)
  categorie: Categorie;
  description: string | null;
  contact: string | null;
  couleur: string;
  photo: string | null;
  logo?: string | null;
  conditionsGenerales: string;
  conditionsVersion: number;
  reglement: string | null;
  piecesAdhesion: PieceAdhesion[];
  validationAdhesion: boolean;
  siteExterne: string | null;
  actif: boolean;
  operations: Operation[];
  pointsVente: PointVente[];
  offres: Offre[];
  adhesion: { id: string; statut: AdhesionStatut; conditionsVersion: number; conditionsAJour: boolean; signeLe: string | null; valideeLe: string | null; motifRejet: string | null; pieces: PieceDeposee[]; membres?: { cible: Cible; refId: string; operationId?: string }[] } | null;
  _count: { adhesions: number; demandes: number };
}

export interface Adhesion {
  id: string;
  cooperativeId: string;
  partenaireId: string;
  statut: AdhesionStatut;
  conditionsVersion: number;
  conditionsAJour: boolean;
  canal: "SMS" | "EMAIL" | null;
  destinataire: string | null;
  signeLe: string | null;
  signePar: string | null;
  valideeLe: string | null;
  valideePar: string | null;
  motifRejet: string | null;
  resilieLe: string | null;
  createdAt: string;
  partenaire: { id: string; code: string; nom: string; categorie: Categorie; couleur: string; photo: string | null; conditionsVersion: number };
  cooperative: { id: string; name: string };
  pieces: PieceDeposee[];
  membres: { id: string; cible: Cible; refId: string; libelle: string; depuis: string; operation: { libelle: string } }[];
}

export interface Message {
  id: string;
  auteurRole: "COOPERATIVE" | "PARTENAIRE" | "ADMIN";
  auteurNom: string;
  texte: string;
  interne: boolean;
  fichiers: { nom: string; fichier: string }[];
  createdAt: string;
}

export interface Demande {
  id: string;
  numero: string;
  cooperativeId: string;
  cible: Cible;
  refId: string;
  libelleCible: string;
  periode: string | null;
  piecesFournies: string[];
  commentaire: string | null;
  statut: DemandeStatut;
  motif: string | null;
  montant: number;
  comCpp: number;
  comCoop: number;
  comIntermediaire: number;
  netPartenaire: number;
  paiementStatut: PaiementStatut;
  modePaiement: "EN_LIGNE" | "CAISSE_GARE" | "POINT_VENTE" | null;
  caisse: { id: string; nom: string; sigle: string | null } | null;
  pointVente: { id: string; nom: string } | null;
  quantite: number | null;
  creneauDemande?: string | null;
  rdvDebut?: string | null;
  rdvFin?: string | null;
  rdvLieu?: string | null;
  paiementReference: string | null;
  payeLe: string | null;
  reverseLe: string | null;
  etapes: { date: string; libelle: string; auteur: string }[];
  createdAt: string;
  partenaire: { id: string; code: string; nom: string; couleur: string; photo: string | null };
  operation: { id: string; code: string; libelle: string; type: OpType; typeDemande: string | null; delaiJours: number; dureeValeur?: number | null; dureeUnite?: DureeUnite | null; typeDocument: TypeDocumentRef | null };
  realiseeLe?: string | null;
  livraisonLieu?: "GARE" | "POINT_VENTE" | null;
  livraisonOrganisationId?: string | null;
  livraisonPointVenteId?: string | null;
  dateFinPrestation?: string | null;
  cooperative: { id: string; name: string };
  intermediaire: { id: string; nom: string; sigle: string | null } | null;
  _count?: { messages: number };
}

export interface DemandeDetail extends Demande {
  messages: Message[];
  pieces: { piece: PieceOperation; fournie: PieceFournie | null; dossier?: DocDossier | null; complete: boolean }[];
  piecesManquantes: string[];
  peutTraiter?: boolean;
  mandataire?: { nom: string; sigle: string | null } | null;
  document: { id: string; type: string; libelle: string | null; version: number; numero: string | null; dateDebut: string | null; dateValidite: string | null; fichier: string | null } | null;
}

export const CATEGORIE: Record<Categorie, string> = { CARBURANT: "Carburant", ASSURANCE: "Assurance", BANQUE: "Banque", SANTE: "Santé", ADMINISTRATIF: "Administratif", COLIS: "Colis", RH: "Ressources humaines", CONTROLE_TECHNIQUE: "Contrôle technique", LOISIRS: "Loisirs", AUTRE: "Autre" };
export const CATEGORIE_ICONE: Record<Categorie, string> = { CARBURANT: "⛽", ASSURANCE: "🛡️", BANQUE: "🏦", SANTE: "⚕️", ADMINISTRATIF: "🏛️", COLIS: "📦", RH: "🕒", CONTROLE_TECHNIQUE: "🔧", LOISIRS: "🎉", AUTRE: "📦" };
export const OP_TYPE: Record<OpType, string> = { SOUSCRIPTION: "Souscription", RESILIATION: "Résiliation", DEMANDE: "Demande", DECLARATION: "Déclaration", RENDEZ_VOUS: "Rendez-vous" };
export const OP_COLOR: Record<OpType, string> = {
  SOUSCRIPTION: "bg-green-50 text-green-700 ring-green-600/20",
  RESILIATION: "bg-neutral-100 text-neutral-600 ring-neutral-400/20",
  DEMANDE: "bg-blue-50 text-blue-700 ring-blue-600/20",
  DECLARATION: "bg-purple-50 text-purple-700 ring-purple-600/20",
  RENDEZ_VOUS: "bg-teal-50 text-teal-700 ring-teal-600/20",
};
export const CIBLE: Record<Cible, string> = { COOPERATIVE: "Coopérative", CHAUFFEUR: "Chauffeur", PROPRIETAIRE: "Propriétaire", VEHICULE: "Véhicule", MEMBRE: "Membre de bureau" };
export const PERIODICITE = { UNIQUE: "Ponctuelle", MENSUELLE: "Mensuelle", TRIMESTRIELLE: "Trimestrielle", ANNUELLE: "Annuelle" } as const;
export const STATUT: Record<DemandeStatut, [string, string]> = {
  SOUMISE: ["Soumise", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  EN_COURS: ["En cours", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  VALIDEE: ["Validée", "bg-green-50 text-green-700 ring-green-600/20"],
  REJETEE: ["Rejetée", "bg-red-50 text-red-700 ring-red-600/20"],
  ANNULEE: ["Annulée", "bg-neutral-100 text-neutral-500 ring-neutral-400/20"],
};
export const PAIEMENT: Record<PaiementStatut, [string, string]> = {
  GRATUIT: ["Gratuit", "bg-neutral-100 text-neutral-600 ring-neutral-400/20"],
  A_PAYER: ["À payer", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  PAYE: ["Payé", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  REVERSE: ["Commissions reversées", "bg-green-50 text-green-700 ring-green-600/20"],
};
export const ADHESION: Record<AdhesionStatut, [string, string]> = {
  BROUILLON: ["Dossier en préparation", "bg-neutral-100 text-neutral-600 ring-neutral-400/20"],
  EN_ATTENTE_SIGNATURE: ["Signature en attente", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  EN_ATTENTE_VALIDATION: ["En attente de validation", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  ACTIVE: ["Adhérent", "bg-green-50 text-green-700 ring-green-600/20"],
  REJETEE: ["Adhésion refusée", "bg-red-50 text-red-700 ring-red-600/20"],
  SUSPENDUE: ["Suspendue", "bg-neutral-100 text-neutral-500 ring-neutral-400/20"],
  RESILIEE: ["Résiliée", "bg-neutral-100 text-neutral-500 ring-neutral-400/20"],
};

export const ar = (n: number) => `${n.toLocaleString("fr-FR")} Ar`;
export const fmtCom = (mode: Mode, v: number) => (v ? (mode === "POURCENTAGE" ? `${v.toLocaleString("fr-FR")} %` : ar(v)) : "—");
export const com = (mode: Mode, v: number, montant: number) => (mode === "POURCENTAGE" ? Math.round((montant * v) / 100) : Math.round(v));
export const prixOp = (o: Pick<Operation, "gratuit" | "prixVariable" | "prix"> & Partial<Pick<Operation, "quantiteVariable" | "unite">>) =>
  o.gratuit ? "Gratuit" : o.prixVariable ? "Montant variable" : o.quantiteVariable ? `${ar(o.prix)} / ${o.unite ?? "unité"}` : ar(o.prix);
/** Tarif appliqué à l'usage (par ticket, SMS, colis…) : coût pour la coopérative ou revenu pour elle. */
export const tarifUsage = (o: Pick<Operation, "tarifUsage" | "tarifUsageMode" | "uniteUsage" | "sensUsage">) =>
  o.tarifUsage == null ? null : `${o.sensUsage === "REVENU" ? "+" : ""}${o.tarifUsageMode === "POURCENTAGE" ? `${o.tarifUsage.toLocaleString("fr-FR")} %` : ar(o.tarifUsage)}${o.uniteUsage ? ` ${o.uniteUsage}` : ""}`;
export const modePaiementLabel = (d: Pick<Demande, "modePaiement" | "caisse" | "pointVente">) =>
  d.modePaiement === "EN_LIGNE" ? "En ligne (CPP PAY)" : d.modePaiement === "POINT_VENTE" ? `Au point de vente — ${d.pointVente?.nom ?? ""}` : d.modePaiement === "CAISSE_GARE" ? `En caisse — ${d.caisse?.nom ?? ""}` : "—";
export const fmtDate = (d: string | { iso?: string } | null) => {
  const value = typeof d === "object" ? d?.iso : d;
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("fr-FR");
};
export const fichierUrl = (name: string) => `/api/services/fichiers/${name}`;

export const PIECE_TYPE: Record<PieceType, string> = { DOCUMENT: "Document à fournir", MODELE: "Modèle à compléter", FORMULAIRE: "Formulaire en ligne" };
export const PRODUITS: Record<string, string> = { LUBRIFIANT: "Lubrifiants", LAVE_GLACE: "Lave-glace", LIQUIDE_REFROIDISSEMENT: "Liquide de refroidissement", CARBURANT: "Carburant", BOUTIQUE: "Boutique" };

const TZ = { timeZone: "Indian/Antananarivo" } as const;
export const fmtRdv = (d: string) => new Date(d).toLocaleString("fr-FR", { ...TZ, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
/** « AAAA-MM-JJTHH:MM » à l'heure de Madagascar (champ datetime-local). */
export const localMg = (d: string) => new Date(new Date(d).getTime() + 3 * 3600000).toISOString().slice(0, 16);

export type DureeUnite = "JOURS" | "MOIS" | "ANNEES";
export const DUREE_UNITE: Record<DureeUnite, string> = { JOURS: "jour(s)", MOIS: "mois", ANNEES: "an(s)" };
/** « 6 mois », « 1 an(s) »… ou null sans durée. */
export const fmtDuree = (o: { dureeValeur?: number | null; dureeUnite?: DureeUnite | null }) => (o.dureeValeur && o.dureeUnite ? `${o.dureeValeur} ${DUREE_UNITE[o.dureeUnite]}` : null);

/** Commissions d'une offre sur un prix donné (montants fixes ou pourcentages). */
export const commissionsOffre = (o: Pick<Operation, "comCppMode" | "comCpp" | "comCoopMode" | "comCoop" | "comIntermediaireMode" | "comIntermediaire">, base: number) =>
  com(o.comCppMode, o.comCpp, base) + com(o.comCoopMode, o.comCoop, base) + com(o.comIntermediaireMode, o.comIntermediaire, base);
/** Prix payé par la coopérative : prix du partenaire, + commissions quand elles sont ajoutées. */
export const prixPublic = (o: Operation, base = o.prix) => (o.modeCalcul === "AJOUTEES" ? base + commissionsOffre(o, base) : base);
export const MODE_PAIEMENT_OP: Record<ModePaiementOp, string> = { EN_LIGNE: "En ligne (CPP PAY)", CAISSE_GARE: "En caisse (gare ou bureau)", POINT_VENTE: "En agence / point de vente" };

/** Souscriptions de la coopérative en cours chez le partenaire (opérations). */
export const souscriptionsCoop = (p: Partenaire) => new Set((p.adhesion?.membres ?? []).filter((m) => m.cible === "COOPERATIVE" && m.operationId).map((m) => m.operationId!));
/** Opération accessible : pas de souscription préalable, ou souscription de la coopérative en cours (une résiliation désigne la souscription à résilier). */
export const prerequisOk = (o: Operation, p: Partenaire) => !o.prerequisId || o.type === "RESILIATION" || souscriptionsCoop(p).has(o.prerequisId);
