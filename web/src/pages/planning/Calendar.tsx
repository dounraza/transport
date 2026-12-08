import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../../api";
import { QueryState } from "../../components/ui";
import { isoDay, type Ligne, type MonthData } from "./types";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function MonthCalendar({
  month,
  setMonth,
  ligneId,
  activite = "",
  lignes,
  selectedDay,
  onSelectDay,
}: {
  activite?: string;
  month: Date; // 1er du mois, heure locale
  setMonth: (d: Date) => void;
  ligneId: string;
  lignes: Ligne[];
  selectedDay: string | null;
  onSelectDay: (d: string) => void;
}) {
  const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const q = useQuery({
    queryKey: ["planning", "month", key, ligneId, activite],
    queryFn: () => api<MonthData>(`planning/month?month=${key}${ligneId ? `&ligneId=${ligneId}` : ""}${activite ? `&activite=${activite}` : ""}`),
  });

  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const nbDays = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7; // lundi = 0
  const cells: (Date | null)[] = [...Array(offset).fill(null), ...Array.from({ length: nbDays }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  while (cells.length % 7) cells.push(null);
  const today = isoDay(new Date());
  const colorOf = new Map(lignes.map((l) => [l.id, l.color ?? "#999"]));
  const t = q.data?.totals;

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 p-4">
        <div className="flex items-center gap-2">
          <button className="btn-ghost px-2" aria-label="Mois précédent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="min-w-[150px] text-center font-semibold capitalize">{month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</h2>
          <button className="btn-ghost px-2" aria-label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
            <ChevronRight className="h-4 w-4" />
          </button>
          <button className="btn-ghost px-3" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Aujourd'hui</button>
        </div>
        {t && (
          <div className="flex flex-wrap gap-2 text-sm">
            <Counter label="Départs" value={`${t.affectes}/${t.departs}`} hint="affectés / prévus" />
            <Counter label="Véhicules" value={`${t.vehiculesUtilises}/${t.flotte}`} hint="utilisés / flotte en état" />
            <Counter label="Destinations" value={String(t.destinations)} />
          </div>
        )}
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        <div className="overflow-x-auto">
          <div className="grid min-w-[640px] grid-cols-7">
            {WEEKDAYS.map((w) => (
              <div key={w} className="border-b border-neutral-100 bg-neutral-50 px-2 py-2 text-center text-xs font-semibold uppercase text-neutral-500">{w}</div>
            ))}
            {cells.map((d, i) => {
              if (!d) return <div key={i} className="min-h-[92px] border-b border-r border-neutral-100 bg-neutral-50/50" />;
              const k = isoDay(d);
              const info = q.data?.days[k];
              const complete = info && info.affectes === info.prevus;
              const sel = selectedDay === k;
              return (
                <button
                  key={k}
                  onClick={() => onSelectDay(k)}
                  aria-label={`${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} : ${info ? `${info.affectes} affectés sur ${info.prevus} prévus` : "aucun départ"}`}
                  className={`flex min-h-[92px] flex-col items-start gap-1 border-b border-r border-neutral-100 p-2 text-left transition hover:bg-brand-soft/60 ${sel ? "bg-brand-soft ring-2 ring-inset ring-brand" : ""}`}
                >
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-semibold ${k === today ? "bg-brand text-white" : "text-neutral-700"}`}>{d.getDate()}</span>
                  {info && (
                    <>
                      <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${complete ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>
                        {info.affectes}/{info.prevus} 🚐
                      </span>
                      <span className="flex flex-wrap gap-0.5">
                        {Object.entries(info.lignes).map(([lid, n]) => (
                          <span key={lid} title={`${n} départ(s)`} className="inline-block h-2 w-2 rounded-full" style={{ background: colorOf.get(lid) }} />
                        ))}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </QueryState>
    </div>
  );
}

function Counter({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg bg-neutral-100 px-3 py-1.5" title={hint}>
      <span className="text-neutral-500">{label} </span>
      <span className="font-bold">{value}</span>
    </div>
  );
}
