export interface Ville {
  id: string;
  name: string;
  code: string;
  region: string | null;
  lat: number | null;
  lng: number | null;
  actif: boolean;
  _count: { arrets: number; reseauDeparts: number; reseauArrivees: number };
}

export type ArretType = "GARE_ROUTIERE" | "ARRET" | "PARKING" | "POINT_DE_VENTE";

export interface Arret {
  id: string;
  cityId: string;
  city: { id: string; name: string; code: string };
  nom: string;
  code: string | null;
  type: ArretType;
  lat: number;
  lng: number;
  adresse: string | null;
  actif: boolean;
  commun: boolean;
  modifiable: boolean;
  typesLignes?: LigneType[]; // activités desservies (taxi-brousse…)
  _count: { passages: number };
}

export type LigneType = "TAXI_BROUSSE" | "TAXI_BE" | "BUS_PERSONNEL" | "NAVETTE" | "AUTRE";
/** Types d'activité (ordre d'affichage). */
export const ACTIVITES: LigneType[] = ["TAXI_BROUSSE", "TAXI_BE", "BUS_PERSONNEL", "NAVETTE", "AUTRE"];

export interface Zone {
  id?: string;
  nom: string;
  couleur: string | null;
  tarifStandard: number;
  tarifMin: number;
  tarifMax: number;
}

export interface Passage {
  arretId: string;
  arret: { id: string; nom: string; lat: number; lng: number; type: ArretType; city: { id: string; name: string; code: string } };
  ordre: number;
  distanceKm: number | null;
  tempsMinutes: number | null;
  zoneNom: string | null;
}

export interface LigneReseau {
  id: string;
  code: string;
  nom: string;
  libelleCourt: string;
  supplementPremium: number;
  type: LigneType;
  typeAutre: string | null;
  couleur: string;
  actif: boolean;
  villeDepart: { id: string; name: string; code: string };
  villeArrivee: { id: string; name: string; code: string };
  distanceKm: number | null;
  dureeMinutes: number | null;
  zones: (Zone & { id: string; ordre: number })[];
  aller: Passage[];
  retour: Passage[];
  retourActif: boolean; // faux : ligne exploitée en aller seulement
  cooperative?: { id: string; name: string };
  venteEnLigne: boolean;
  matrice: Cellule[];
  publication: { produitsPublies: number; publieLe: string | null; modifieDepuis: boolean };
}

export interface Cellule {
  zoneDepartId: string;
  zoneArriveeId: string;
  prixEnfant: number;
  prixStandard: number;
  prixHauteSaison: number;
}

export const TYPE_ARRET: Record<ArretType, string> = { GARE_ROUTIERE: "Gare routière", ARRET: "Arrêt", PARKING: "Parking", POINT_DE_VENTE: "Point de vente" };
export const TYPE_LIGNE: Record<LigneType, string> = { TAXI_BROUSSE: "Taxi-brousse", TAXI_BE: "Taxi-be", BUS_PERSONNEL: "Bus du personnel", NAVETTE: "Navette", AUTRE: "Autre" };
export const TYPE_LIGNE_COLOR: Record<LigneType, string> = {
  TAXI_BROUSSE: "bg-blue-50 text-blue-700 ring-blue-600/20",
  TAXI_BE: "bg-green-50 text-green-700 ring-green-600/20",
  BUS_PERSONNEL: "bg-purple-50 text-purple-700 ring-purple-600/20",
  NAVETTE: "bg-amber-50 text-amber-700 ring-amber-600/20",
  AUTRE: "bg-neutral-100 text-neutral-600 ring-neutral-400/20",
};
export const ar = (n: number) => `${n.toLocaleString("fr-FR")} Ar`;
