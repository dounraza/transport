import { useState } from "react";
import { Download } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { PageHeader, QueryState } from "../components/ui";

interface Rapport { from: string; to: string; totalVoyageurs: number; totalVehicules: number; series: { mois: string; voyageurs: number; vehicules: number; departs: number }[] }
const nb = (value: number) => value.toLocaleString("fr-FR");

export function RapportsPage() {
  const moisCourant = new Date().toISOString().slice(0, 7);
  const [mode, setMode] = useState<"month" | "year" | "range">("month");
  const [mois, setMois] = useState(moisCourant);
  const [annee, setAnnee] = useState(moisCourant.slice(0, 4));
  const [from, setFrom] = useState(`${moisCourant}-01`);
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const params = new URLSearchParams(mode === "month" ? { mode, mois } : mode === "year" ? { mode, annee } : { mode, from, to });
  const q = useQuery({ queryKey: ["rapport-cooperative", mode, mois, annee, from, to], queryFn: () => api<Rapport>(`rapport-cooperative?${params}`) });
  const exportUrl = `/api/rapport-cooperative.xlsx?${params}`;
  const maxVoyageurs = Math.max(1, ...(q.data?.series.map((x) => x.voyageurs) ?? [1]));
  const maxVehicules = Math.max(1, ...(q.data?.series.map((x) => x.vehicules) ?? [1]));

  return <>
    <PageHeader title="Rapports" subtitle="Analyse des voyageurs et véhicules depuis CppQuitus" actions={<a className="btn-primary" href={exportUrl}><Download className="h-4 w-4" /> Exporter XLSX</a>} />
    <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
      <label className="text-sm font-medium">Période<select className="input mt-1 block" value={mode} onChange={(e) => setMode(e.target.value as "month" | "year" | "range")}><option value="month">Mensuelle</option><option value="year">Annuelle</option><option value="range">Entre deux dates</option></select></label>
      {mode === "month" ? <label className="text-sm font-medium">Mois<input className="input mt-1 block" type="month" value={mois} onChange={(e) => setMois(e.target.value)} /></label> : mode === "year" ? <label className="text-sm font-medium">Année<input className="input mt-1 block" type="number" min="2000" max="2100" value={annee} onChange={(e) => setAnnee(e.target.value)} /></label> : <><label className="text-sm font-medium">Du<input className="input mt-1 block" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="text-sm font-medium">Au<input className="input mt-1 block" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></>}
    </div>
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      {q.data && <>
        <div className="mb-4 grid grid-cols-2 gap-3"><div className="card p-4"><p className="text-2xl font-bold">{nb(q.data.totalVoyageurs)}</p><p className="text-sm text-neutral-600">Voyageurs</p></div><div className="card p-4"><p className="text-2xl font-bold">{nb(q.data.totalVehicules)}</p><p className="text-sm text-neutral-600">Véhicules distincts</p></div></div>
        <div className="grid gap-4 lg:grid-cols-2"><Histogramme title="Voyageurs par mois" rows={q.data.series} field="voyageurs" maximum={maxVoyageurs} color="bg-brand" /><Histogramme title="Véhicules par mois" rows={q.data.series} field="vehicules" maximum={maxVehicules} color="bg-green-600" /></div>
        <div className="card mt-4 overflow-x-auto"><table className="table-base"><thead><tr><th>Mois</th><th className="text-right">Voyageurs</th><th className="text-right">Véhicules</th><th className="text-right">Départs</th></tr></thead><tbody>{q.data.series.map((x) => <tr key={x.mois}><td>{x.mois}</td><td className="text-right">{nb(x.voyageurs)}</td><td className="text-right">{nb(x.vehicules)}</td><td className="text-right">{nb(x.departs)}</td></tr>)}</tbody></table></div>
      </>}
    </QueryState>
  </>;
}

function Histogramme({ title, rows, field, maximum, color }: { title: string; rows: Rapport["series"]; field: "voyageurs" | "vehicules"; maximum: number; color: string }) {
  return <section className="card p-5"><h2 className="mb-4 font-semibold">{title}</h2><div className="flex h-56 items-end gap-2 border-b border-l border-neutral-200 px-2 pt-4">{rows.length === 0 ? <p className="p-4 text-sm text-neutral-500">Aucune donnée.</p> : rows.map((x) => <div key={x.mois} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${x.mois} : ${x[field]}`}><span className="text-[10px] text-neutral-500 opacity-0 group-hover:opacity-100">{nb(x[field])}</span><div className={`w-full rounded-t ${color}`} style={{ height: `${Math.max(2, (x[field] / maximum) * 100)}%` }} /><span className="text-[10px] text-neutral-500">{x.mois}</span></div>)}</div></section>;
}
