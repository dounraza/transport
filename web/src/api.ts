export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  // En production, les appels passent par le proxy Vercel `/api` afin de
  // conserver les cookies de session sans dépendre de la configuration CORS
  // du backend Render. En développement, on peut utiliser VITE_API_URL.
  const apiOrigin = import.meta.env.PROD
    ? ""
    : ((import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "");
  const res = await fetch(`${apiOrigin}/api/${path}`, {
    credentials: "include",
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({ error: `Le serveur n'est pas disponible (HTTP ${res.status}).` }));
  if (!res.ok) throw new ApiError(res.status, body.error ?? "Une erreur est survenue.");
  return body as T;
}

export const post = <T,>(path: string, data: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(data) });
export const put = <T,>(path: string, data: unknown) => api<T>(path, { method: "PUT", body: JSON.stringify(data) });
export const del = <T,>(path: string) => api<T>(path, { method: "DELETE" });

export type Role = "ADMIN" | "COOPERATIVE" | "AGENT" | "PROPRIETAIRE" | "ORGANISATION" | "PARTENAIRE";

export interface Me {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  cooperativeId: string | null;
  cooperativeName: string | null;
  organisationId: string | null;
  organisationNom: string | null;
  organisationType: "GARE" | "REGULATEUR" | "COLLECTIF" | "AUTRE" | null;
  partenaireId: string | null;
  partenaireNom: string | null;
  mustChangePassword: boolean;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type DocState = "OK" | "EXPIRE_BIENTOT" | "EXPIRE" | "MANQUANT";
export type VehiculeStatut = "DISPONIBLE" | "EN_SERVICE" | "MAINTENANCE" | "HORS_SERVICE";

export interface Vehicule {
  id: string;
  numero: string;
  modele: { id: string; name: string } | null;
  proprietaire: { id: string; nom: string } | null;
  placeMax: number;
  statut: VehiculeStatut;
  papiers: { type: string; numero: string | null; dateValidite: string | null; etat: DocState }[];
  papiersOk: boolean;
}

export interface Chauffeur {
  id: string;
  nom: string;
  prenom: string | null;
  telephone: string | null;
  categoriePermis: string | null;
  numeroPermis: string | null;
  statut: "ACTIF" | "INACTIF";
}
