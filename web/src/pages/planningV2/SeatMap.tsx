import type { VehicleModelV2 } from "./types";

/** Schéma des sièges vu du dessus : avant (chauffeur) en haut, rangées en dessous. */
export function SeatMap({ model, compact }: { model: VehicleModelV2; compact?: boolean }) {
  const size = compact ? "h-3.5 w-3.5" : "h-5 w-5";
  const max = Math.max(...model.placesParRangee, 1);
  let n = 0;
  return (
    <figure
      className="inline-flex flex-col items-center gap-1 rounded-xl border-2 border-neutral-300 bg-neutral-50 px-2 pb-2 pt-1"
      aria-label={`Schéma des sièges : ${model.capacite} places, ${model.rangees} rangées`}
    >
      <div className="mb-0.5 flex w-full items-center justify-between gap-2 border-b border-dashed border-neutral-300 pb-1">
        <span className={`${size} grid place-items-center rounded bg-neutral-700 text-[8px] font-bold text-white`} title="Chauffeur">
          {compact ? "" : "C"}
        </span>
        {!compact && model.avant && <span className="text-[10px] text-neutral-500">{model.avant}</span>}
      </div>
      {model.placesParRangee.map((places, r) => (
        <div key={r} className="flex gap-1" style={{ minWidth: `${max * (compact ? 18 : 24)}px` }}>
          {Array.from({ length: places }, (_, i) => {
            n++;
            return (
              <span key={i} className={`${size} grid place-items-center rounded-sm bg-brand/80 text-[8px] font-semibold text-white`} title={`Siège ${n}`}>
                {compact ? "" : n}
              </span>
            );
          })}
        </div>
      ))}
    </figure>
  );
}
