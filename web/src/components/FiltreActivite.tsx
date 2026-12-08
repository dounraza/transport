import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { TYPE_LIGNE, type LigneType } from "../pages/reseau/types";

interface Activites { actives: { code: LigneType; nom: string }[]; toutes: { code: LigneType; nom: string }[] }

/** Activités proposées dans les filtres : celles activées pour la coopérative (par sa gare), toutes pour le super admin. */
export function useActivites() {
  const q = useQuery({ queryKey: ["activites"], queryFn: () => api<Activites>("activites"), staleTime: 60_000 });
  return { actives: (q.data?.actives ?? []).map((a) => a.code), isLoading: q.isLoading };
}

/**
 * Filtre par type d'activité (pastilles « Toutes » + activités actives). Masqué quand une seule activité est
 * active : il n'y a alors rien à filtrer.
 */
export function FiltreActivite({ value, onChange, toujours = false, className = "" }: { value: LigneType | ""; onChange: (v: LigneType | "") => void; toujours?: boolean; className?: string }) {
  const { actives } = useActivites();
  if (!toujours && actives.length < 2) return null;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} role="group" aria-label="Type d'activité">
      <span className="text-sm font-semibold text-neutral-600">Activité :</span>
      {(["", ...actives] as const).map((t) => (
        <button key={t || "toutes"} type="button" aria-pressed={value === t} onClick={() => onChange(t)} className={value === t ? "btn-primary px-3 py-1.5" : "btn-ghost px-3 py-1.5"}>
          {t ? TYPE_LIGNE[t] : "Toutes"}
        </button>
      ))}
    </div>
  );
}

/** Activités proposées dans un formulaire : les activités actives, plus la valeur déjà enregistrée. */
export function useOptionsActivite(...courantes: (LigneType | "" | null | undefined)[]): LigneType[] {
  const { actives } = useActivites();
  const en = new Set<LigneType>([...actives, ...courantes.filter((c): c is LigneType => !!c)]);
  return (["TAXI_BROUSSE", "TAXI_BE", "BUS_PERSONNEL", "NAVETTE", "AUTRE"] as LigneType[]).filter((t) => en.has(t));
}
