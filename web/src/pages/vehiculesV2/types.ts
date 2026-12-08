import type { DocState, VehiculeStatut } from "../../api";
import type { Ligne } from "../planning/types";

export interface VehiculeResume {
  id: string;
  numero: string;
  cooperative: { id: string; name: string };
  marque: string | null;
  modele: { id: string; name: string } | null;
  placeMax: number;
  statut: VehiculeStatut;
  proprietaire: { id: string; nom: string } | null;
  photo: string | null;
  titulaire: string | null;
  papiers: { type: string; dateValidite: string | null; etat: DocState }[];
  papiersOk: boolean;
  prochainDepart: { date: string; heure: string | null; destination: string } | null;
  departs30j: number;
}

export interface ListeV2 {
  items: VehiculeResume[];
  total: number;
  page: number;
  pageSize: number;
  synthese: { total: number; parStatut: Partial<Record<VehiculeStatut, number>>; papiersAregulariser: number };
}

export interface Photo {
  id: string;
  type: string;
  fichier: string;
  legende: string | null;
  principale: boolean;
  createdAt: string;
}

export interface EquipeMembre {
  id: string;
  role: "TITULAIRE" | "SUPPLEANT" | "AIDE";
  chauffeur: { id: string; nom: string; prenom: string | null; telephone: string | null; categoriePermis: string | null } | null;
  nom: string | null;
  telephone: string | null;
  depuis: string;
}

export interface Recensement {
  id: string;
  date: string;
  lieu: string | null;
  kilometrage: number | null;
  etatGeneral: "BON" | "MOYEN" | "MAUVAIS";
  controles: { point: string; ok: boolean }[];
  observations: string | null;
  agentNom: string | null;
}

export interface DepartV2 {
  id: string;
  date: string;
  heure: string | null;
  statut: "PREVU" | "AFFECTE" | "PARTI" | "ANNULE";
  ligne: Ligne;
  chauffeur: { nom: string; prenom: string | null } | null;
}

export interface Fiche {
  id: string;
  numero: string;
  statut: VehiculeStatut;
  placeMax: number;
  cooperative: { id: string; name: string };
  proprietaire: { id: string; nom: string; telephone: string | null } | null;
  caracteristiques: {
    marque: string | null;
    modeleCommercial: string | null;
    annee: number | null;
    couleur: string | null;
    energie: string | null;
    numeroChassis: string | null;
    kilometrage: number | null;
    dateMiseEnService: string | null;
    clim: boolean;
    classe: "ECONOMIQUE" | "STANDARD" | "VIP";
    confortPlus: boolean;
    typeActivite?: "TAXI_BROUSSE" | "TAXI_BE" | "BUS_PERSONNEL" | "NAVETTE" | "AUTRE" | null;
  };
  versement: { entite: "COOPERATIVE" | "GARE"; organisationId: string | null; gares: { id: string; nom: string; sigle: string | null }[] };
  modele: { id: string; name: string; transportType: string; capacite: number; rangees: number; placesParRangee: number[]; avant: string | null; placesPremium: number[] } | null;
  papiers: { type: string; dateValidite: string | null; etat: DocState }[];
  papiersOk: boolean;
  photos: Photo[];
  equipe: EquipeMembre[];
  dernierRecensement: Recensement | null;
  prochainsDeparts: DepartV2[];
  createdAt: string;
}

export interface DocVersion {
  id: string;
  type: string;
  libelle: string | null;
  version: number;
  numero: string | null;
  origine: string | null;
  dateEmission: string | null;
  dateDebut: string | null;
  dateValidite: string | null;
  fichier: string | null;
  commentaire: string | null;
  auteurNom: string | null;
  createdAt: string;
}

export interface DocGroupe {
  type: string;
  courante: DocVersion | null;
  etat: DocState | null;
  versions: DocVersion[];
}

export interface Stats {
  periode: { debut: string; fin: string; jours: number };
  totaux: { departs: number; joursActifs: number; tauxActivite: number; placesOffertes: number; kmParcourus: number };
  parMois: { mois: string; departs: number }[];
  parDestination: { destination: string; color: string | null; departs: number; km: number }[];
  parJourSemaine: number[];
}

export interface EventV2 {
  id: string;
  type: string;
  message: string;
  auteurNom: string | null;
  createdAt: string;
}

export const fileUrl = (name: string) => `/api/v2/files/${name}`;
export const fmtDate = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");
export const PHOTO_LABEL: Record<string, string> = { AVANT: "Avant", ARRIERE: "Arrière", COTE_GAUCHE: "Côté gauche", COTE_DROIT: "Côté droit", INTERIEUR: "Intérieur", AUTRE: "Autre" };
export const ROLE_LABEL: Record<string, string> = { TITULAIRE: "Chauffeur titulaire", SUPPLEANT: "Chauffeur suppléant", AIDE: "Aide / receveur" };
