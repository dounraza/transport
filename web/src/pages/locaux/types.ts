export type StatutLocal = "LIBRE" | "RESERVE" | "OCCUPE" | "INDISPONIBLE";
export type StatutLocation = "DEMANDEE" | "ACCEPTEE" | "REFUSEE" | "ANNULEE" | "RESILIEE";

export const STATUT_LOCAL: Record<StatutLocal, [string, string]> = {
  LIBRE: ["Libre", "bg-green-50 text-green-700 ring-green-600/20"],
  RESERVE: ["Demandé", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  OCCUPE: ["Occupé", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  INDISPONIBLE: ["Indisponible", "bg-neutral-100 text-neutral-500 ring-neutral-300"],
};
/** Couleur de fond des cases du plan. */
export const CASE_LOCAL: Record<StatutLocal, string> = {
  LIBRE: "bg-green-50 ring-green-600/30 hover:bg-green-100",
  RESERVE: "bg-amber-50 ring-amber-500/40 hover:bg-amber-100",
  OCCUPE: "bg-white ring-blue-600/30 hover:bg-blue-50",
  INDISPONIBLE: "bg-neutral-100 ring-neutral-300 text-neutral-400",
};
export const STATUT_LOCATION: Record<StatutLocation, [string, string]> = {
  DEMANDEE: ["En attente", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  ACCEPTEE: ["En cours", "bg-green-50 text-green-700 ring-green-600/20"],
  REFUSEE: ["Refusée", "bg-red-50 text-red-700 ring-red-600/20"],
  ANNULEE: ["Annulée", "bg-neutral-100 text-neutral-500 ring-neutral-300"],
  RESILIEE: ["Résiliée", "bg-neutral-100 text-neutral-600 ring-neutral-300"],
};

export interface TypeLocal {
  id: string;
  organisationId: string;
  code: string;
  libelle: string;
  loyerMensuel: number;
  description: string | null;
  couleur: string;
  ordre: number;
  actif: boolean;
  herite?: boolean;
  modifiable?: boolean;
  locaux?: number;
  libres?: number;
}

export type TypePiece = "CONTRAT_SIGNE" | "CIN" | "NIF_STAT" | "RCS" | "AUTORISATION" | "AUTRE";

export interface Location {
  id: string;
  occupantAdresse?: string | null;
  nomCommercial?: string | null;
  nif?: string | null;
  stat?: string | null;
  rcs?: string | null;
  codeClient?: string | null;
  referenceContrat?: string | null;
  dureeMois?: number | null;
  preavisMois?: number | null;
  renouvellementAuto?: boolean;
  pieces?: { id: string; type: TypePiece; libelle: string; nomFichier: string; auteurNom: string | null; createdAt: string }[];
  numero: string;
  statut: StatutLocation;
  gare: { id: string; nom: string; sigle: string | null };
  typeLocal: { id: string; libelle: string; couleur: string; loyerMensuel: number };
  local: { id: string; numero: string; zone: string | null; niveau: string | null } | null;
  cooperative: { id: string; name: string } | null;
  partenaire: { id: string; nom: string } | null;
  organisation: { id: string; nom: string; sigle: string | null } | null;
  pointVente: { id: string; nom: string; actif: boolean } | null;
  occupantNom: string;
  occupantContact: string | null;
  activite: string | null;
  message: string | null;
  dateDebut: string | null;
  dateFin: string | null;
  loyerMensuel: number | null;
  motifRefus: string | null;
  source: string | null;
  historique: { date: string; libelle: string; auteur: string }[];
  createdAt: string;
}

export interface Local {
  id: string;
  numero: string;
  zone: string | null;
  niveau: string | null;
  surface: number | null;
  loyerMensuel: number | null;
  loyer: number;
  statut: StatutLocal;
  description: string | null;
  note: string | null;
  typeLocal: { id: string; code: string; libelle: string; couleur: string; loyerMensuel: number };
  occupation: Location | null;
  demandes: Location[];
}

export interface GareGeree {
  id: string;
  nom: string;
  sigle: string | null;
  niveaux: string[];
  ville: string | null;
  adresse: string | null;
  geree: boolean;
  maisonMere: { id: string; nom: string } | null;
  locaux: number;
  libres: number;
  reserves: number;
  occupes: number;
  indisponibles: number;
  loyersMensuels: number;
  demandes: number;
}

export interface OffreGare {
  id: string;
  nom: string;
  sigle: string | null;
  ville: string | null;
  types: { id: string; libelle: string; loyerMensuel: number; description: string | null; couleur: string; libres: number }[];
  libres: { id: string; numero: string; zone: string | null; niveau: string | null; typeLocalId: string; loyerMensuel: number; surface: number | null }[];
}

export interface PointReseau {
  id: string;
  nom: string;
  ville: string | null;
  adresse: string | null;
  telephone: string | null;
  horaires: string | null;
  actif: boolean;
  reseauCpp: boolean;
  reseauServices: string | null;
  partenaire: { id: string; nom: string; couleur: string } | null;
}

export const occupantDe = (l: Location) => l.cooperative?.name ?? l.partenaire?.nom ?? l.organisation?.nom ?? l.occupantNom;
export const occupantType = (l: Location) => (l.cooperative ? "Coopérative" : l.partenaire ? "Partenaire" : l.organisation ? "Organisation" : "Entité extérieure (sans compte)");
