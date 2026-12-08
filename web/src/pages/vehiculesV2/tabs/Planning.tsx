import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, type Paged } from "../../../api";
import { Badge, Pager, QueryState } from "../../../components/ui";
import { fmtDate, type DepartV2 } from "../types";
import { Section } from "./shared";

const STATUT = {
  PREVU: ["Prévu", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  AFFECTE: ["Affecté", "bg-green-50 text-green-700 ring-green-600/20"],
  PARTI: ["Parti", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  ANNULE: ["Annulé", "bg-neutral-100 text-neutral-500 ring-neutral-400/20"],
} as const;

export function OngletPlanning({ id }: { id: string }) {
  const [periode, setPeriode] = useState<"avenir" | "passe" | "tout">("avenir");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["v2", "veh", id, "departures", periode, page],
    queryFn: () => api<Paged<DepartV2>>(`v2/vehicules/${id}/departures?periode=${periode}&page=${page}&pageSize=15`),
    placeholderData: keepPreviousData,
  });
  return (
    <Section
      title="Planning du véhicule"
      actions={
        <div className="flex gap-1 rounded-lg bg-neutral-100 p-1" role="group" aria-label="Période">
          {(
            [
              ["avenir", "À venir"],
              ["passe", "Historique"],
              ["tout", "Tout"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} aria-pressed={periode === k} onClick={() => { setPeriode(k); setPage(1); }} className={`rounded-md px-3 py-1 text-sm font-semibold ${periode === k ? "bg-white shadow-sm" : "text-neutral-500"}`}>
              {l}
            </button>
          ))}
        </div>
      }
    >
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.items.length === 0} emptyText={periode === "avenir" ? "Aucun départ prévu." : "Aucun départ dans l'historique."}>
        <div className="-mx-5 overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Date</th>
                <th>Heure</th>
                <th>Destination</th>
                <th>Chauffeur</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {q.data?.items.map((d) => (
                <tr key={d.id}>
                  <td className="font-semibold">{fmtDate(d.date)} <span className="font-normal capitalize text-neutral-400">{new Date(d.date).toLocaleDateString("fr-FR", { weekday: "short", timeZone: "UTC" })}</span></td>
                  <td>{d.heure ?? "—"}</td>
                  <td>
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: d.ligne.color ?? "#999" }} aria-hidden />
                    {d.ligne.origine.name} → {d.ligne.destination.name}
                  </td>
                  <td>{d.chauffeur ? `${d.chauffeur.nom} ${d.chauffeur.prenom ?? ""}` : <span className="text-neutral-400">—</span>}</td>
                  <td><Badge className={STATUT[d.statut][1]}>{STATUT[d.statut][0]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {q.data && <div className="-mx-5 -mb-5 border-t border-neutral-100"><Pager page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} /></div>}
      </QueryState>
    </Section>
  );
}
