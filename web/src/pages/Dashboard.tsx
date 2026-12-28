import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import { AlertTriangle, ArrowRight, Building2, Bus, CalendarDays, Loader2, MapPin, Route, UserRound, Wrench } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Badge, PageHeader, QueryState } from "../components/ui";
import { TYPE_LIGNE, TYPE_LIGNE_COLOR, type LigneType } from "./reseau/types";
import { FiltreActivite } from "../components/FiltreActivite";
import type { Arret } from "./reseau/types";

type Activite = LigneType | "NON_PRECISE";
interface HeureDepart { heure: number; departs: number; voyageurs: number }
interface JourVoyageurs { jour: string; departs: number; voyageurs: number }
interface DestinationStat { destination: string; vehicules: number; departs: number }
interface Chiffres { cooperatives: number; lignes: number; allerSeul: number; vehicules: number; disponibles: number; horsService: number; papiers: number; chauffeurs: number; arrets: number; departs: number; totalVoyageurs: number; vehiculesQuitus: number; parJour: JourVoyageurs[]; parHeure: HeureDepart[]; destinations: DestinationStat[] }
interface Tableau { activite: LigneType | null; kpi: Chiffres; parActivite: (Chiffres & { activite: Activite })[]; parJour: JourVoyageurs[]; parHeure: HeureDepart[] }

const NOM: Record<Activite, string> = { ...TYPE_LIGNE, NON_PRECISE: "Activité non précisée" };
const COULEUR: Record<Activite, string> = { ...TYPE_LIGNE_COLOR, NON_PRECISE: "bg-neutral-100 text-neutral-600 ring-neutral-300" };
const nb = (n: number) => n.toLocaleString("fr-FR");

/** Tableau de bord : chiffres calculés par le serveur, filtrés et regroupés par type d'activité. */
export function DashboardPage() {
  const { user } = useAuth();
  const admin = user?.role === "ADMIN";
  const [activite, setActivite] = useState<LigneType | "">("");
  const [dateRecherche, setDateRecherche] = useState(() => new Date().toISOString().slice(0, 10));
  const [onglet, setOnglet] = useState<"resume" | "destinations">("resume");
  const q = useQuery({
    queryKey: ["tableau-de-bord", activite, dateRecherche],
    queryFn: () => api<Tableau>(`tableau-de-bord?${new URLSearchParams({ ...(activite ? { activite } : {}), date: dateRecherche })}`),
    placeholderData: (p) => p,
  });
  const arrets = useQuery({
    queryKey: ["dashboard", "arrets", activite],
    queryFn: () => api<Arret[]>(`reseau/arrets${activite ? `?activite=${encodeURIComponent(activite)}` : ""}`),
    placeholderData: (p) => p,
  });
  const k = q.data?.kpi;
  const stats = k
    ? [
        ...(admin ? [{ label: "Coopératives", value: k.cooperatives, icon: Building2, to: "/admin/organisations" }] : []),
        { label: "Lignes", value: k.lignes, icon: Route, to: "/reseau/lignes", sub: k.allerSeul ? `${nb(k.allerSeul)} en aller seulement` : undefined },
        { label: "Arrêts et gares", value: k.arrets, icon: MapPin, to: "/reseau/arrets" },
        { label: "Véhicules", value: k.vehicules, icon: Bus, to: "/vehicules", sub: `${nb(k.disponibles)} disponibles` },
        { label: "Hors service / maintenance", value: k.horsService, icon: Wrench, to: "/vehicules" },
        { label: "Papiers à régulariser", value: k.papiers, icon: AlertTriangle, to: "/documents", sub: "manquants ou expirant sous 30 jours" },
        { label: "Chauffeurs", value: k.chauffeurs, icon: UserRound, to: "/membres/chauffeurs" },
        { label: "Départs du jour", value: k.departs, icon: CalendarDays, to: "/planning" },
      ]
    : [];

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle={`Bienvenue, ${user?.displayName}`} />
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-4 bg-ink p-6 text-white">
        <div>
          <p className="text-xs uppercase tracking-widest text-brand">Activité du réseau</p>
          <p className="mt-1 text-lg font-semibold">Journée du {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <Link to="/planning" className="btn-primary"><CalendarDays className="h-4 w-4" /> Ouvrir le planning</Link>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <FiltreActivite toujours value={activite} onChange={setActivite} />
        <label className="text-sm font-medium text-neutral-700">
          <span className="flex items-center gap-2">
            Rechercher une journée
            {q.isFetching && <Loader2 className="h-4 w-4 animate-spin text-brand" aria-label="Recherche en cours" />}
          </span>
          <input type="date" value={dateRecherche} onChange={(event) => setDateRecherche(event.target.value)} className="input mt-1 block" />
        </label>
      </div>
      <div className="mb-4 flex gap-2 border-b border-neutral-200">
        <button type="button" className={`border-b-2 px-4 py-2 text-sm font-semibold ${onglet === "resume" ? "border-brand text-brand" : "border-transparent text-neutral-500"}`} onClick={() => setOnglet("resume")}>Résumé</button>
        <button type="button" className={`border-b-2 px-4 py-2 text-sm font-semibold ${onglet === "destinations" ? "border-brand text-brand" : "border-transparent text-neutral-500"}`} onClick={() => setOnglet("destinations")}>Destinations</button>
      </div>

      <div className={q.isFetching && q.data ? "relative" : ""} aria-busy={q.isFetching}>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, to, sub }) => (
            <Link key={label} to={to} className="card p-4 transition hover:ring-brand/40">
              <Icon className="h-5 w-5 text-brand" aria-hidden />
              <p className="mt-2 text-2xl font-bold">{nb(value)}</p>
              <p className="text-sm text-neutral-600">{label}</p>
              {sub && <p className="text-xs text-neutral-500">{sub}</p>}
            </Link>
          ))}
        </div>

        {q.data && q.data.parActivite.length > 0 && (
          <section className="card mt-4">
            <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Regroupement par type d'activité</h2>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Activité</th>
                    {admin && <th className="text-right">Coopératives</th>}
                    <th className="text-right">Lignes</th>
                    <th className="text-right">Aller seulement</th>
                    <th className="text-right">Arrêts</th>
                    <th className="text-right">Véhicules</th>
                    <th className="text-right">Disponibles</th>
                    <th className="text-right">Papiers</th>
                    <th className="text-right">Chauffeurs</th>
                    <th className="text-right">Départs du jour</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {q.data.parActivite.map((g) => (
                    <tr key={g.activite} className={activite && g.activite === activite ? "bg-brand-soft/30" : ""}>
                      <td><Badge className={COULEUR[g.activite]}>{NOM[g.activite]}</Badge></td>
                      {admin && <td className="text-right">{nb(g.cooperatives)}</td>}
                      <td className="text-right">{nb(g.lignes)}</td>
                      <td className="text-right">{g.allerSeul ? nb(g.allerSeul) : "—"}</td>
                      <td className="text-right">{nb(g.arrets)}</td>
                      <td className="text-right font-semibold">{nb(g.vehicules)}</td>
                      <td className="text-right">{nb(g.disponibles)}</td>
                      <td className={`text-right ${g.papiers ? "text-amber-700" : ""}`}>{nb(g.papiers)}</td>
                      <td className="text-right">{nb(g.chauffeurs)}</td>
                      <td className="text-right">{nb(g.departs)}</td>
                      <td>{g.activite !== "NON_PRECISE" && <button className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline" onClick={() => setActivite(g.activite as LigneType)}>Filtrer <ArrowRight className="h-3.5 w-3.5" /></button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="px-5 py-3 text-xs text-neutral-500">Une coopérative peut exercer plusieurs activités : elle compte dans chacune. Les véhicules sans activité renseignée se règlent dans leur fiche (onglet Caractéristiques).</p>
          </section>
        )}

        {q.data && onglet === "resume" && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="card p-4"><p className="text-2xl font-bold">{nb(q.data.kpi.totalVoyageurs)}</p><p className="text-sm text-neutral-600">Voyageurs avec quitus</p><p className="text-xs text-neutral-500">sur les 7 derniers jours</p></div>
              <div className="card p-4"><p className="text-2xl font-bold">{nb(q.data.kpi.vehiculesQuitus)}</p><p className="text-sm text-neutral-600">Véhicules avec quitus</p><p className="text-xs text-neutral-500">sur les 7 derniers jours</p></div>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <HistogrammeVoyageurs parJour={q.data.parJour} />
              <HistogrammeDeparts parHeure={q.data.parHeure} />
            </div>
          </>
        )}
        {q.data && onglet === "destinations" && <TableauDestinations destinations={q.data.kpi.destinations} />}
        {q.data && onglet === "resume" && <DashboardCarte arrets={arrets.data ?? []} destinations={q.data.kpi.destinations} isLoading={arrets.isLoading} />}
      </QueryState>
      {q.isFetching && q.data && <div className="pointer-events-none absolute inset-0 z-10 rounded-xl bg-white/35" aria-hidden />}
      </div>
    </>
  );
}

interface Cluster { id: string; label: string; lat: number; lng: number; departs: number; vehicules: number }

function DashboardCarte({ arrets, destinations, isLoading }: { arrets: Arret[]; destinations: DestinationStat[]; isLoading: boolean }) {
  const [geocoded, setGeocoded] = useState<Record<string, { lat: number; lng: number }>>({});
  const [geocoding, setGeocoding] = useState(false);

  useEffect(() => {
    const normaliser = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase();
    const local = new Set<string>();
    for (const arret of arrets) {
      for (const value of [arret.city?.name, arret.city?.code, arret.nom]) if (value) local.add(normaliser(value));
    }
    const aChercher = destinations.filter((d) => !local.has(normaliser(d.destination)) && !geocoded[normaliser(d.destination)]);
    if (!aChercher.length) return;
    const controller = new AbortController();
    setGeocoding(true);
    void (async () => {
      const trouve: Record<string, { lat: number; lng: number }> = {};
      for (const destination of aChercher) {
        try {
          const params = new URLSearchParams({ format: "jsonv2", limit: "1", countrycodes: "mg", q: `${destination.destination}, Madagascar` });
          const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { signal: controller.signal });
          const rows = await response.json() as { lat?: string; lon?: string }[];
          const first = rows[0];
          if (first?.lat && first.lon) trouve[normaliser(destination.destination)] = { lat: Number(first.lat), lng: Number(first.lon) };
        } catch { /* destination non géocodée : elle reste visible dans le tableau */ }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      if (!controller.signal.aborted) { setGeocoded((current) => ({ ...current, ...trouve })); setGeocoding(false); }
    })();
    return () => controller.abort();
  }, [arrets, destinations, geocoded]);

  const clusters = useMemo<Cluster[]>(() => {
    const normaliser = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase();
    const coordinates = new Map<string, { lat: number; lng: number }[]>();
    for (const arret of arrets) {
      if (!Number.isFinite(arret.lat) || !Number.isFinite(arret.lng)) continue;
      const point = { lat: arret.lat, lng: arret.lng };
      for (const value of [arret.city?.name, arret.city?.code, arret.nom]) {
        const key = normaliser(value ?? "");
        if (key) coordinates.set(key, [...(coordinates.get(key) ?? []), point]);
      }
    }
    return destinations.flatMap((destination) => {
      const wanted = normaliser(destination.destination);
      const points = coordinates.get(wanted) ?? [...coordinates.entries()]
        .filter(([key]) => key.length > 2 && (wanted.includes(key) || key.includes(wanted)))
        .flatMap(([, values]) => values);
      const geo = geocoded[wanted];
      if (!points?.length && !geo) return [];
      return [{
        id: destination.destination,
        label: destination.destination,
        lat: geo?.lat ?? points.reduce((sum, point) => sum + point.lat, 0) / points.length,
        lng: geo?.lng ?? points.reduce((sum, point) => sum + point.lng, 0) / points.length,
        vehicules: destination.vehicules,
        departs: destination.departs,
      }];
    });
  }, [arrets, destinations, geocoded]);
  const bounds = useMemo<[number, number][] | null>(() => {
    const points = clusters.map((cluster) => [cluster.lat, cluster.lng] as [number, number]);
    return points.length ? points : null;
  }, [clusters]);

  return (
    <section className="card mt-4 overflow-hidden">
      <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
        <div><h2 className="font-semibold">Destinations des quitus</h2><p className="text-xs text-neutral-500">Une zone par destination de CppQuitus, avec cadrage automatique</p></div>
        <span className="text-sm text-neutral-600">{isLoading || geocoding ? "Recherche des destinations…" : `${clusters.length} zone${clusters.length > 1 ? "s" : ""}`}</span>
      </div>
      {clusters.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucune destination géocodée pour cette période.</p> : (
        <div className="relative h-[360px]">
          <MapContainer center={[-19.5, 47]} zoom={6} scrollWheelZoom style={{ height: "100%", width: "100%" }}>
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {bounds && <DashboardFitBounds bounds={bounds} />}
            {clusters.map((cluster) => (
              <CircleMarker key={cluster.id} center={[cluster.lat, cluster.lng]} radius={Math.min(34, 14 + Math.sqrt(cluster.departs) * 5)} pathOptions={{ color: "#fff", weight: 3, fillColor: "#d61f26", fillOpacity: 0.82 }}>
                <Tooltip direction="center" permanent className="dashboard-zone-label">{cluster.departs}</Tooltip>
                <Tooltip>{cluster.label} · {cluster.departs} départ{cluster.departs > 1 ? "s" : ""} · {cluster.vehicules} véhicule{cluster.vehicules > 1 ? "s" : ""}</Tooltip>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      )}
    </section>
  );
}

function DashboardFitBounds({ bounds }: { bounds: [number, number][] }) {
  const map = useMap();
  const key = JSON.stringify(bounds);
  useEffect(() => {
    if (bounds.length === 1) map.setView(bounds[0] as [number, number], 11);
    else map.fitBounds(bounds, { padding: [32, 32], maxZoom: 10 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

function TableauDestinations({ destinations }: { destinations: DestinationStat[] }) {
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-neutral-100 px-5 py-4">
        <h2 className="font-semibold">Véhicules par destination</h2>
        <p className="text-xs text-neutral-500">Journée sélectionnée · source : CppQuitus</p>
      </div>
      {destinations.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucune destination trouvée pour cette période.</p> : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Destination</th><th className="text-right">Nombre de véhicules</th><th className="text-right">Départs</th></tr></thead>
            <tbody>{destinations.map((ligne) => <tr key={ligne.destination}><td className="font-medium text-green-700">{ligne.destination}</td><td className="text-right font-semibold">{nb(ligne.vehicules)}</td><td className="text-right">{nb(ligne.departs)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function HistogrammeVoyageurs({ parJour }: { parJour: JourVoyageurs[] }) {
  const maximum = Math.max(1, ...parJour.map((x) => x.voyageurs));
  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div><h2 className="font-semibold">Voyageurs par jour</h2><p className="text-xs text-neutral-500">7 derniers jours · source : CppQuitus</p></div>
        <span className="text-sm text-neutral-600">{nb(parJour.reduce((total, x) => total + x.voyageurs, 0))} voyageurs</span>
      </div>
      <div className="flex h-56 items-end gap-2 border-b border-l border-neutral-200 px-2 pt-4">
        {parJour.map((x) => {
          const hauteur = x.voyageurs ? Math.max(8, (x.voyageurs / maximum) * 100) : 2;
          return <div key={x.jour} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${x.jour} : ${x.departs} départ(s), ${x.voyageurs} voyageur(s)`}>
            <span className="text-[10px] text-neutral-500 opacity-0 group-hover:opacity-100">{x.voyageurs || ""}</span>
            <div className="w-full rounded-t bg-brand transition group-hover:bg-ink" style={{ height: `${hauteur}%` }} />
            <span className="text-[10px] text-neutral-500">{x.jour.slice(8, 10)}/{x.jour.slice(5, 7)}</span>
          </div>;
        })}
      </div>
      <p className="mt-2 text-xs text-neutral-500">Survolez une barre pour voir les départs et voyageurs du jour.</p>
    </section>
  );
}

function HistogrammeDeparts({ parHeure }: { parHeure: HeureDepart[] }) {
  const maximum = Math.max(1, ...parHeure.map((x) => x.voyageurs));
  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div><h2 className="font-semibold">Départs par heure</h2><p className="text-xs text-neutral-500">Aujourd’hui · source : CppQuitus</p></div>
        <span className="text-sm text-neutral-600">{nb(parHeure.reduce((total, x) => total + x.voyageurs, 0))} voyageurs</span>
      </div>
      <div className="flex h-56 items-end gap-1 overflow-x-auto border-b border-l border-neutral-200 px-2 pt-4">
        {parHeure.map((x) => {
          const hauteur = x.voyageurs ? Math.max(8, (x.voyageurs / maximum) * 100) : 2;
          return <div key={x.heure} className="group flex h-full min-w-[1.25rem] flex-1 flex-col items-center justify-end gap-1" title={`${String(x.heure).padStart(2, "0")}h : ${x.departs} départ(s), ${x.voyageurs} voyageur(s)`}>
            <span className="text-[10px] text-neutral-500 opacity-0 group-hover:opacity-100">{x.voyageurs || ""}</span>
            <div className="w-full rounded-t bg-brand transition group-hover:bg-ink" style={{ height: `${hauteur}%` }} />
            <span className="text-[10px] text-neutral-500">{String(x.heure).padStart(2, "0")}h</span>
          </div>;
        })}
      </div>
      <p className="mt-2 text-xs text-neutral-500">Survolez une barre pour voir les départs et voyageurs du créneau.</p>
    </section>
  );
}
