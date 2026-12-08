import type { Jour, Ligne } from "../planning/types";

export type Grille = Record<Jour, string[]>;

export interface VehicleModelV2 {
  id: string;
  name: string;
  transportType?: string;
  capacite: number;
  rangees: number;
  placesParRangee: number[];
  avant: string | null;
  placesPremium?: number[];
  flotte?: { total: number; enEtat: number };
}

export interface PlanningModelV2 {
  id: string;
  nom: string;
  description: string | null;
  actif: boolean;
  updatedAt: string;
  departsParSemaine: number;
  placesParSemaine: number;
  routes: { id: string; ligne: Ligne; vehicleModel: VehicleModelV2; grille: Grille }[];
}

export interface ApplyResult {
  modele: string;
  month: string;
  aCreer: number;
  dejaPlanifies: number;
  placesOffertes: number;
  parDestination: { ligne: string; vehicleModel: string; aCreer: number; dejaPlanifies: number; places: number }[];
  alertes: { date: string; vehicleModel: string; besoin: number; enEtat: number }[];
  confirme: boolean;
  crees?: number;
}

export const emptyGrille = (): Grille => ({ LUN: [], MAR: [], MER: [], JEU: [], VEN: [], SAM: [], DIM: [] });
