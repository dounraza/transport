export type Jour = "LUN" | "MAR" | "MER" | "JEU" | "VEN" | "SAM" | "DIM";
export const JOURS: Jour[] = ["LUN", "MAR", "MER", "JEU", "VEN", "SAM", "DIM"];
export const JOUR_LABEL: Record<Jour, string> = { LUN: "Lun", MAR: "Mar", MER: "Mer", JEU: "Jeu", VEN: "Ven", SAM: "Sam", DIM: "Dim" };

export interface City {
  id: string;
  name: string;
  code: string;
}

export interface Ligne {
  id: string;
  distanceKm: number;
  color: string | null;
  origine: City;
  destination: City;
  catalogProduct?: { name: string; code: string; price: number };
}

export interface Template {
  id: string;
  ligneId: string;
  ligne: Ligne;
  modele: { id: string; name: string; capacite: number } | null;
  heure: string | null;
  quotaSemaine: number;
  quotaWeekend: number;
  jours: Jour[];
}

export interface MonthData {
  month: string;
  totals: { departs: number; affectes: number; vehiculesUtilises: number; flotte: number; destinations: number };
  days: Record<string, { prevus: number; affectes: number; lignes: Record<string, number> }>;
}

export interface Departure {
  id: string;
  date: string;
  heure: string | null;
  slot: number;
  statut: "PREVU" | "AFFECTE" | "PARTI" | "ANNULE";
  ligne: Ligne;
  vehicule: { id: string; numero: string; placeMax: number } | null;
  chauffeur: { id: string; nom: string; prenom: string | null } | null;
  capacite?: number | null;
  reserves?: number;
  taux?: number | null;
  manifeste?: { id: string; numero: string } | null;
}

export interface Available {
  vehicules: { id: string; numero: string; placeMax: number; statut: string; disponible: boolean; motif: string | null; departureId: string | null }[];
  chauffeurs: { id: string; nom: string; prenom: string | null; disponible: boolean; departureId: string | null }[];
}

export interface GenerateResult {
  periode: { debut: string; fin: string; jours: number };
  aCreer: number;
  dejaPlanifies: number;
  parTemplate: { templateId: string; ligne: string; aCreer: number; dejaPlanifies: number }[];
  confirme: boolean;
  crees?: number;
}

export const ligneLabel = (l: Ligne) => `${l.origine.name} → ${l.destination.name}`;

/** Date locale → "AAAA-MM-JJ" sans décalage de fuseau. */
export function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
