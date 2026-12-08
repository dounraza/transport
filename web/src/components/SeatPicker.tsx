/**
 * Schéma des sièges cliquable (vu du dessus, chauffeur en haut) :
 * sièges premium (couronne), occupés (grisés), sélectionnés (noir). Utilisé pour la réservation
 * et pour marquer les places premium d'un modèle de véhicule.
 */
export function SeatPicker({
  rangees,
  avant,
  premium = [],
  occupes = [],
  selection = [],
  onToggle,
  label = "Plan des sièges",
}: {
  rangees: number[];
  avant?: string | null;
  premium?: number[];
  occupes?: number[];
  selection?: number[];
  onToggle?: (siege: number) => void;
  label?: string;
}) {
  const max = Math.max(...rangees, 1);
  let n = 0;
  return (
    <figure className="inline-flex flex-col items-center gap-1.5 rounded-2xl border-2 border-neutral-300 bg-neutral-50 px-3 pb-3 pt-2" aria-label={label}>
      <div className="mb-1 flex w-full items-center justify-between gap-2 border-b border-dashed border-neutral-300 pb-1.5">
        <span className="grid h-8 w-8 place-items-center rounded-md bg-neutral-700 text-xs font-bold text-white" title="Chauffeur">C</span>
        {avant && <span className="text-[11px] text-neutral-500">{avant}</span>}
      </div>
      {rangees.map((places, r) => (
        <div key={r} className="flex gap-1.5" style={{ minWidth: `${max * 42}px` }}>
          {Array.from({ length: places }, () => {
            n++;
            const s = n;
            const pris = occupes.includes(s);
            const choisi = selection.includes(s);
            const prem = premium.includes(s);
            const cls = pris
              ? "cursor-not-allowed bg-neutral-300 text-neutral-500"
              : choisi
                ? "bg-ink text-white ring-2 ring-ink"
                : prem
                  ? "bg-amber-400 text-amber-950 hover:ring-2 hover:ring-amber-600"
                  : "bg-white text-neutral-700 ring-1 ring-neutral-300 hover:ring-2 hover:ring-brand";
            return (
              <button
                key={s}
                type="button"
                disabled={pris || !onToggle}
                onClick={() => onToggle?.(s)}
                aria-pressed={choisi}
                aria-label={`Siège ${s}${prem ? " premium" : ""}${pris ? " occupé" : ""}`}
                title={`Siège ${s}${prem ? " — premium" : ""}${pris ? " — occupé" : ""}`}
                className={`relative grid h-9 w-9 place-items-center rounded-md text-xs font-bold transition disabled:hover:ring-0 ${cls}`}
              >
                {s}
                {prem && !pris && <span className="absolute -right-1 -top-1.5 text-[10px]" aria-hidden>★</span>}
              </button>
            );
          })}
        </div>
      ))}
    </figure>
  );
}

export function LegendeSieges({ premium }: { premium?: boolean }) {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-neutral-500">
      <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-white ring-1 ring-neutral-300" /> Libre</span>
      {premium && <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-400" /> Premium ★</span>}
      <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-ink" /> Sélectionné</span>
      <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-neutral-300" /> Occupé</span>
    </div>
  );
}
