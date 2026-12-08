import { useMemo, useState } from "react";

interface Pv { id: string; nom: string; ville?: string | null }

/**
 * Disponibilité par point de vente : partout, ou seulement dans les points de vente cochés
 * (opération, prestation, offre). Recherche par nom ou ville quand la liste est longue.
 */
export function ChoixPointsVente({ pointsVente, tous, ids, onChange, objet = "l'opération" }: { pointsVente: Pv[]; tous: boolean; ids: string[]; onChange: (tous: boolean, ids: string[]) => void; objet?: string }) {
  const [filtre, setFiltre] = useState("");
  const visibles = useMemo(() => pointsVente.filter((p) => `${p.nom} ${p.ville ?? ""}`.toLowerCase().includes(filtre.toLowerCase())), [pointsVente, filtre]);
  if (!pointsVente.length) return <p className="text-xs text-neutral-500">Aucun point de vente : {objet} est disponible partout.</p>;
  return (
    <fieldset className="rounded-xl bg-neutral-50 p-3">
      <legend className="px-1 text-sm font-semibold">Points de vente</legend>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-1.5"><input type="radio" className="accent-brand" checked={tous} onChange={() => onChange(true, ids)} /> Tous les points de vente ({pointsVente.length})</label>
        <label className="flex items-center gap-1.5"><input type="radio" className="accent-brand" checked={!tous} onChange={() => onChange(false, ids)} /> Certains points de vente{!tous ? ` (${ids.length})` : ""}</label>
      </div>
      {!tous && (
        <div className="mt-2">
          {pointsVente.length > 8 && <input className="input mb-2 py-1 text-xs" placeholder="Filtrer par nom ou ville" aria-label="Filtrer les points de vente" value={filtre} onChange={(e) => setFiltre(e.target.value)} />}
          <div className="flex gap-3 pb-1 text-xs">
            <button type="button" className="font-semibold text-brand hover:underline" onClick={() => onChange(false, [...new Set([...ids, ...visibles.map((p) => p.id)])])}>Tout cocher</button>
            <button type="button" className="font-semibold text-neutral-500 hover:underline" onClick={() => onChange(false, ids.filter((id) => !visibles.some((p) => p.id === id)))}>Tout décocher</button>
          </div>
          <div className="max-h-44 space-y-1 overflow-y-auto">
            {visibles.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-brand" checked={ids.includes(p.id)} onChange={(e) => onChange(false, e.target.checked ? [...ids, p.id] : ids.filter((x) => x !== p.id))} />
                {p.nom}{p.ville ? <span className="text-xs text-neutral-500">· {p.ville}</span> : null}
              </label>
            ))}
          </div>
          {ids.length === 0 && <p className="mt-1 text-xs text-brand">Cochez au moins un point de vente.</p>}
        </div>
      )}
    </fieldset>
  );
}

/** Libellé court de disponibilité : « Tous les points de vente » ou « 3 points de vente : A, B, C ». */
export function libelleDisponibilite(tous: boolean | undefined, noms: string[]) {
  if (tous !== false) return "Tous les points de vente";
  if (!noms.length) return "Aucun point de vente";
  return `${noms.length} point${noms.length > 1 ? "s" : ""} de vente : ${noms.slice(0, 4).join(", ")}${noms.length > 4 ? "…" : ""}`;
}
