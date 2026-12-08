import { ApiError } from "../../api";

/** Envoi multipart (pas de Content-Type manuel : le navigateur ajoute la frontière). */
export async function upload<T>(path: string, form: FormData): Promise<T> {
  const res = await fetch(`/api/${path}`, { method: "POST", credentials: "include", body: form });
  const body = await res.json().catch(() => ({ error: `Le serveur n'est pas disponible (HTTP ${res.status}).` }));
  if (!res.ok) throw new ApiError(res.status, body.error ?? "Une erreur est survenue.");
  return body as T;
}
