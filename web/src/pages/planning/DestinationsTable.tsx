import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../../api";
import { QueryState } from "../../components/ui";

interface Cell {
  departs: number;
  vehicules: number;
  places: number;
  reserves: number;
}
interface Rep {
  mois: string;
  jours: number;
  lignes: { ligneId: string; origine: string; destination: string; color: string | null; jours: Cell[]; total: Cell }[];
}

/**
 * Vue destination : une ligne par destination, une colonne par jour du mois ;
 * chaque case donne les véhicules planifiés et les personnes ayant réservé (tous véhicules du trajet).
 */
export function DestinationsTable({ month, setMonth, onSelectDay }: { month: Date; setMonth: (d: Date) => void; onSelectDay?: (iso: string) => void }) {
  const m = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const q = useQuery({ queryKey: ["planning-destinations", m], queryFn: () => api<Rep>(`planning-destinations?mois=${m}`) });
  const d = q.data;
  const today = new Date();
  const jourCourant = today.getFullYear() === month.getFullYear() && today.getMonth() === month.getMonth() ? today.getDate() : 0;
  const totalJour = (i: number) => (d?.lignes ?? []).reduce((s, l) => ({ vehicules: s.vehicules + l.jours[i].vehicules, reserves: s.reserves + l.jours[i].reserves }), { vehicules: 0, reserves: 0 });
  const taux = (c: Cell) => (c.places ? c.reserves / c.places : 0);
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3">
        <div>
          <h2 className="font-semibold">Planning par destination</h2>
          <p className="text-xs text-neutral-500">Dans chaque case : <strong>véhicules planifiés</strong> / <span className="text-brand">personnes ayant réservé</span>. La couleur indique le remplissage.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-ghost px-2 py-1" aria-label="Mois précédent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></button>
          <span className="min-w-[140px] text-center text-sm font-semibold capitalize">{month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</span>
          <button className="btn-ghost px-2 py-1" aria-label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={d?.lignes.length === 0} emptyText="Aucune destination.">
        {d && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50">
                  <th className="sticky left-0 z-10 bg-neutral-50 px-3 py-2 text-left font-semibold text-neutral-600">Destination</th>
                  {Array.from({ length: d.jours }, (_, i) => (
                    <th key={i} className={`min-w-[44px] px-1 py-2 text-center font-semibold ${i + 1 === jourCourant ? "bg-brand text-white" : "text-neutral-500"}`}>
                      {i + 1}
                      <span className="block text-[10px] font-normal opacity-70">{new Date(month.getFullYear(), month.getMonth(), i + 1).toLocaleDateString("fr-FR", { weekday: "narrow" })}</span>
                    </th>
                  ))}
                  <th className="px-2 py-2 text-right font-semibold text-neutral-600">Total</th>
                </tr>
              </thead>
              <tbody>
                {d.lignes.map((l) => (
                  <tr key={l.ligneId} className="border-t border-neutral-100">
                    <th className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-1.5 text-left font-semibold">
                      <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: l.color ?? "#999" }} />
                      {l.destination}
                      <span className="block text-[10px] font-normal text-neutral-400">depuis {l.origine}</span>
                    </th>
                    {l.jours.map((c, i) => {
                      const t = taux(c);
                      const bg = !c.departs ? "" : t >= 0.9 ? "bg-red-100" : t >= 0.5 ? "bg-amber-50" : t > 0 ? "bg-green-50" : "bg-neutral-50";
                      return (
                        <td key={i} className={`px-0.5 py-1 text-center ${bg}`}>
                          {c.departs ? (
                            <button
                              type="button"
                              className="w-full rounded hover:ring-1 hover:ring-brand"
                              title={`${l.destination}, ${i + 1} : ${c.departs} départ(s), ${c.vehicules} véhicule(s) affecté(s), ${c.reserves} personne(s) / ${c.places} places`}
                              onClick={() => onSelectDay?.(`${m}-${String(i + 1).padStart(2, "0")}`)}
                            >
                              <strong>{c.vehicules}</strong>
                              <span className="text-neutral-400">/</span>
                              <span className="text-brand">{c.reserves}</span>
                            </button>
                          ) : (
                            <span className="text-neutral-200">·</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="whitespace-nowrap px-2 py-1 text-right"><strong>{l.total.vehicules}</strong> / <span className="text-brand">{l.total.reserves}</span></td>
                  </tr>
                ))}
                <tr className="border-t-2 border-neutral-200 bg-neutral-50 font-semibold">
                  <th className="sticky left-0 z-10 bg-neutral-50 px-3 py-1.5 text-left">Total du jour</th>
                  {Array.from({ length: d.jours }, (_, i) => {
                    const t = totalJour(i);
                    return <td key={i} className="px-0.5 py-1 text-center">{t.vehicules || t.reserves ? <>{t.vehicules}<span className="text-neutral-400">/</span><span className="text-brand">{t.reserves}</span></> : ""}</td>;
                  })}
                  <td className="px-2 py-1 text-right">{d.lignes.reduce((s, l) => s + l.total.vehicules, 0)} / <span className="text-brand">{d.lignes.reduce((s, l) => s + l.total.reserves, 0)}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
    </section>
  );
}
