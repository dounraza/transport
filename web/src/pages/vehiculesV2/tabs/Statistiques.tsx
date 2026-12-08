import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { api, type Paged } from "../../../api";
import { QueryState } from "../../../components/ui";
import type { DepartV2, Fiche, Stats } from "../types";
import { Section } from "./shared";

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function OngletStatistiques({ f }: { f: Fiche }) {
  const [months, setMonths] = useState(6);
  const q = useQuery({ queryKey: ["v2", "veh", f.id, "stats", months], queryFn: () => api<Stats>(`v2/vehicules/${f.id}/stats?months=${months}`) });
  const [exporting, setExporting] = useState(false);
  const s = q.data;

  async function exportCsv() {
    setExporting(true);
    try {
      const rows: DepartV2[] = [];
      for (let page = 1; page < 50; page++) {
        const r = await api<Paged<DepartV2>>(`v2/vehicules/${f.id}/departures?periode=passe&page=${page}&pageSize=100`);
        rows.push(...r.items);
        if (rows.length >= r.total || r.items.length === 0) break;
      }
      const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
      const lines = [
        ["Date", "Heure", "Origine", "Destination", "Distance (km)", "Chauffeur", "Statut", "Places"].join(";"),
        ...rows.map((d) =>
          [d.date.slice(0, 10), d.heure ?? "", d.ligne.origine.name, d.ligne.destination.name, String(d.ligne.distanceKm), d.chauffeur ? `${d.chauffeur.nom} ${d.chauffeur.prenom ?? ""}`.trim() : "", d.statut, String(f.placeMax)].map(esc).join(";"),
        ),
      ];
      const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `rapport-${f.numero.replace(/\s+/g, "-")}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    } finally {
      setExporting(false);
    }
  }

  const maxMois = Math.max(1, ...(s?.parMois.map((m) => m.departs) ?? [1]));
  const maxDest = Math.max(1, ...(s?.parDestination.map((d) => d.departs) ?? [1]));
  const maxJour = Math.max(1, ...(s?.parJourSemaine ?? [1]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg bg-white p-1 ring-1 ring-neutral-200" role="group" aria-label="Période">
          {[3, 6, 12].map((m) => (
            <button key={m} aria-pressed={months === m} onClick={() => setMonths(m)} className={`rounded-md px-3 py-1 text-sm font-semibold ${months === m ? "bg-ink text-white" : "text-neutral-500"}`}>
              {m} mois
            </button>
          ))}
        </div>
        <button className="btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Download className="h-4 w-4" /> {exporting ? "Export…" : "Exporter le rapport (CSV)"}
        </button>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {s && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {[
                ["Départs", s.totaux.departs.toLocaleString("fr-FR")],
                ["Jours d'activité", `${s.totaux.joursActifs} / ${s.periode.jours}`],
                ["Taux d'activité", `${s.totaux.tauxActivite} %`],
                ["Places offertes", s.totaux.placesOffertes.toLocaleString("fr-FR")],
                ["Km parcourus (aller)", s.totaux.kmParcourus.toLocaleString("fr-FR")],
              ].map(([l, v]) => (
                <div key={l} className="card p-4">
                  <p className="text-2xl font-bold">{v}</p>
                  <p className="text-xs text-neutral-500">{l}</p>
                </div>
              ))}
            </div>

            <Section title="Départs par mois">
              <div className="flex h-48 items-end gap-2" role="img" aria-label="Histogramme des départs par mois">
                {s.parMois.map((m) => (
                  <div key={m.mois} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-xs font-semibold">{m.departs || ""}</span>
                    <div className="w-full rounded-t-md bg-brand transition-all" style={{ height: `${(m.departs / maxMois) * 150}px`, minHeight: m.departs ? 4 : 0 }} title={`${m.mois} : ${m.departs} départs`} />
                    <span className="text-[11px] capitalize text-neutral-500">{new Date(`${m.mois}-15`).toLocaleDateString("fr-FR", { month: "short" })}</span>
                  </div>
                ))}
              </div>
            </Section>

            <div className="grid gap-4 lg:grid-cols-2">
              <Section title="Par destination">
                {s.parDestination.length === 0 ? (
                  <p className="text-sm text-neutral-500">Aucun départ sur la période.</p>
                ) : (
                  <ul className="space-y-2">
                    {s.parDestination.map((d) => (
                      <li key={d.destination}>
                        <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{d.destination}</span><span className="text-neutral-500">{d.departs} départs · {d.km.toLocaleString("fr-FR")} km</span></div>
                        <div className="h-2.5 rounded-full bg-neutral-100"><div className="h-2.5 rounded-full" style={{ width: `${(d.departs / maxDest) * 100}%`, background: d.color ?? "#999" }} /></div>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
              <Section title="Par jour de la semaine">
                <div className="flex h-32 items-end gap-2" role="img" aria-label="Départs par jour de la semaine">
                  {s.parJourSemaine.map((n, i) => (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-xs font-semibold">{n || ""}</span>
                      <div className="w-full rounded-t-md bg-ink" style={{ height: `${(n / maxJour) * 90}px`, minHeight: n ? 4 : 0 }} />
                      <span className="text-[11px] text-neutral-500">{JOURS[i]}</span>
                    </div>
                  ))}
                </div>
              </Section>
            </div>
          </>
        )}
      </QueryState>
    </div>
  );
}
