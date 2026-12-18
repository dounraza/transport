import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bus, CalendarClock, LayoutGrid, List, Search, UserRound } from "lucide-react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { DocDot, PageHeader, Pager, QueryState, StatutBadge, useDebounced } from "../../components/ui";
import { fileUrl, type ListeV2, type VehiculeResume } from "./types";
import { FiltreActivite } from "../../components/FiltreActivite";
import type { LigneType } from "../reseau/types";

type Vue = "liste" | "cartes";
const VUE_KEY = "cpp.vehiculesV2.vue";

function readVue(): Vue {
  try {
    return localStorage.getItem(VUE_KEY) === "liste" ? "liste" : "cartes";
  } catch {
    return "cartes";
  }
}

export function VehiculesV2Page() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [vue, setVue] = useState<Vue>(readVue);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statut, setStatut] = useState("");
  const [modeleId, setModeleId] = useState("");
  const [papiersKo, setPapiersKo] = useState(false);
  const [sort, setSort] = useState("numero");
  const [activite, setActivite] = useState<LigneType | "">("");
  const admin = user?.role === "ADMIN";
  const [coopSelection, setCoopSelection] = useState("");
  const coops = useQuery({
    queryKey: ["vehicle-cooperatives"],
    queryFn: () => api<{ id: string; name: string }[]>("coop-v2/cooperatives"),
    enabled: admin,
    staleTime: Infinity,
  });
  const cooperativeId = admin ? coopSelection : user?.cooperativeId ?? "";
  const q = useDebounced(search);

  useEffect(() => {
    try {
      localStorage.setItem(VUE_KEY, vue);
    } catch {
      /* stockage indisponible : sans conséquence */
    }
  }, [vue]);

  useEffect(() => {
    if (admin && !coopSelection && coops.data?.[0]?.id) setCoopSelection(coops.data[0].id);
  }, [admin, coopSelection, coops.data]);

  const models = useQuery({ queryKey: ["vehicle-models"], queryFn: () => api<{ id: string; name: string }[]>("vehicle-models"), staleTime: Infinity });
  const list = useQuery({
    queryKey: ["v2", "vehicules", cooperativeId, page, q, statut, modeleId, papiersKo, sort, vue, activite],
    queryFn: () =>
      api<ListeV2>(
        `v2/vehicules?page=${page}&pageSize=${vue === "cartes" ? 12 : 15}&cooperativeId=${encodeURIComponent(cooperativeId)}&search=${encodeURIComponent(q)}&statut=${statut}&modeleId=${modeleId}&sort=${sort}${papiersKo ? "&papiers=KO" : ""}${activite ? `&activite=${activite}` : ""}`,
      ),
    placeholderData: keepPreviousData,
    enabled: !admin || Boolean(cooperativeId),
  });
  const s = list.data?.synthese;
  const open = (v: VehiculeResume) => navigate(`/vehicules/${v.id}`);
  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const tiles: { label: string; value: number | undefined; active: boolean; onClick: () => void; tone: string }[] = [
    { label: "Véhicules", value: s?.total, active: !statut && !papiersKo, onClick: () => reset(() => { setStatut(""); setPapiersKo(false); }), tone: "text-neutral-900" },
    { label: "Disponibles", value: s?.parStatut.DISPONIBLE ?? 0, active: statut === "DISPONIBLE", onClick: () => reset(() => { setStatut("DISPONIBLE"); setPapiersKo(false); }), tone: "text-green-700" },
    { label: "En service", value: s?.parStatut.EN_SERVICE ?? 0, active: statut === "EN_SERVICE", onClick: () => reset(() => { setStatut("EN_SERVICE"); setPapiersKo(false); }), tone: "text-blue-700" },
    { label: "Maintenance", value: s?.parStatut.MAINTENANCE ?? 0, active: statut === "MAINTENANCE", onClick: () => reset(() => { setStatut("MAINTENANCE"); setPapiersKo(false); }), tone: "text-amber-700" },
    { label: "Hors service", value: s?.parStatut.HORS_SERVICE ?? 0, active: statut === "HORS_SERVICE", onClick: () => reset(() => { setStatut("HORS_SERVICE"); setPapiersKo(false); }), tone: "text-red-700" },
    { label: "Papiers à régulariser", value: s?.papiersAregulariser, active: papiersKo, onClick: () => reset(() => { setStatut(""); setPapiersKo(true); }), tone: "text-brand" },
  ];

  return (
    <>
      <PageHeader title="Véhicules" subtitle="Flotte de la coopérative : cliquez sur un véhicule pour ouvrir sa fiche complète" />
      {(admin || user?.cooperativeId) && (
        <label className="mb-4 flex max-w-md flex-col text-sm font-semibold">
          Coopérative
          <select className="input mt-1" value={cooperativeId} disabled={!admin} onChange={(e) => { setCoopSelection(e.target.value); setPage(1); }}>
            {admin ? coops.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>) : <option value={user?.cooperativeId ?? ""}>{user?.cooperativeName ?? "Ma coopérative"}</option>}
          </select>
        </label>
      )}
      <FiltreActivite className="mb-4" value={activite} onChange={(v) => reset(() => setActivite(v))} />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map((t) => (
          <button key={t.label} onClick={t.onClick} aria-pressed={t.active} className={`card p-4 text-left transition hover:ring-brand/40 ${t.active ? "ring-2 ring-brand" : ""}`}>
            <p className={`text-2xl font-bold ${t.tone}`}>{t.value ?? "—"}</p>
            <p className="text-xs text-neutral-500">{t.label}</p>
          </button>
        ))}
      </div>

      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="Immatriculation, marque ou chauffeur" aria-label="Rechercher" value={search} onChange={(e) => reset(() => setSearch(e.target.value))} />
        </div>
        <select className="input w-auto" aria-label="Modèle" value={modeleId} onChange={(e) => reset(() => setModeleId(e.target.value))}>
          <option value="">Tous les modèles</option>
          {models.data?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select className="input w-auto" aria-label="Trier par" value={sort} onChange={(e) => reset(() => setSort(e.target.value))}>
          <option value="numero">Tri : immatriculation</option>
          <option value="statut">Tri : statut</option>
          <option value="modele">Tri : modèle</option>
          <option value="recent">Tri : plus récents</option>
        </select>
        <div className="flex rounded-lg bg-neutral-100 p-1" role="group" aria-label="Affichage">
          <button aria-pressed={vue === "cartes"} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${vue === "cartes" ? "bg-white shadow-sm" : "text-neutral-500"}`} onClick={() => reset(() => setVue("cartes"))}>
            <LayoutGrid className="mr-1 inline h-4 w-4" /> Cartes
          </button>
          <button aria-pressed={vue === "liste"} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${vue === "liste" ? "bg-white shadow-sm" : "text-neutral-500"}`} onClick={() => reset(() => setVue("liste"))}>
            <List className="mr-1 inline h-4 w-4" /> Liste
          </button>
        </div>
      </div>

      <QueryState isLoading={list.isLoading} error={list.error} onRetry={() => list.refetch()} empty={list.data?.items.length === 0} emptyText="Aucun véhicule ne correspond à ces critères.">
        {vue === "cartes" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {list.data?.items.map((v) => <Carte key={v.id} v={v} onOpen={() => open(v)} />)}
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Véhicule</th>
                  <th>Coopérative</th>
                  <th>Modèle</th>
                  <th>Statut</th>
                  <th>Papiers</th>
                  <th>Titulaire</th>
                  <th>Prochain départ</th>
                  <th className="text-right">Départs 30 j</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((v) => (
                  <tr key={v.id} tabIndex={0} onClick={() => open(v)} onKeyDown={(e) => e.key === "Enter" && open(v)} className="cursor-pointer hover:bg-brand-soft/40 focus:bg-brand-soft/40 focus:outline-none">
                    <td>
                      <div className="flex items-center gap-3">
                        <Vignette v={v} small />
                        <div>
                          <p className="font-semibold">{v.numero}</p>
                          <p className="text-xs text-neutral-500">{v.marque ?? "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="font-medium text-green-700">{v.cooperative.name}</td>
                    <td>{v.modele?.name ?? "—"} <span className="text-neutral-400">· {v.placeMax} pl.</span></td>
                    <td><StatutBadge statut={v.statut} /></td>
                    <td><div className="flex gap-1.5">{v.papiers.map((p) => <DocDot key={p.type} type={p.type} etat={p.etat} date={p.dateValidite} />)}</div></td>
                    <td>{v.titulaire ?? <span className="text-neutral-400">Non affecté</span>}</td>
                    <td>{v.prochainDepart ? `${new Date(v.prochainDepart.date).toLocaleDateString("fr-FR")} ${v.prochainDepart.heure ?? ""} · ${v.prochainDepart.destination}` : <span className="text-neutral-400">—</span>}</td>
                    <td className="text-right font-semibold">{v.departs30j}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data && (
          <div className="card mt-4">
            <Pager page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} />
          </div>
        )}
      </QueryState>
    </>
  );
}

function Vignette({ v, small }: { v: VehiculeResume; small?: boolean }) {
  const cls = small ? "h-10 w-14 rounded-md" : "h-40 w-full";
  return v.photo ? (
    <img src={fileUrl(v.photo)} alt={`Photo du véhicule ${v.numero}`} className={`${cls} object-cover`} loading="lazy" />
  ) : (
    <div className={`${cls} grid place-items-center bg-gradient-to-br from-neutral-800 to-neutral-950`} aria-hidden>
      <Bus className={small ? "h-5 w-5 text-neutral-500" : "h-12 w-12 text-neutral-600"} />
    </div>
  );
}

function Carte({ v, onOpen }: { v: VehiculeResume; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="card group overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-brand">
      <div className="relative">
        <Vignette v={v} />
        <div className="absolute left-3 top-3"><StatutBadge statut={v.statut} /></div>
        {!v.papiersOk && <span className="absolute right-3 top-3 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">Papiers à régulariser</span>}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-8">
          <p className="text-lg font-bold text-white">{v.numero}</p>
          <p className="text-xs text-neutral-300">{[v.marque, v.modele?.name].filter(Boolean).join(" · ") || "Modèle non renseigné"}</p>
        </div>
      </div>
      <div className="space-y-2 p-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-neutral-500">{v.placeMax} places</span>
          <div className="flex gap-1.5">{v.papiers.map((p) => <DocDot key={p.type} type={p.type} etat={p.etat} date={p.dateValidite} />)}</div>
        </div>
        <p className="flex items-center gap-2 truncate"><UserRound className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden /> {v.titulaire ?? <span className="text-neutral-400">Pas de chauffeur titulaire</span>}</p>
        <p className="flex items-center gap-2 truncate">
          <CalendarClock className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
          {v.prochainDepart ? `${new Date(v.prochainDepart.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} ${v.prochainDepart.heure ?? ""} → ${v.prochainDepart.destination}` : <span className="text-neutral-400">Aucun départ prévu</span>}
        </p>
        <p className="border-t border-neutral-100 pt-2 text-xs text-neutral-500"><strong className="text-neutral-800">{v.departs30j}</strong> départs sur 30 jours</p>
      </div>
    </button>
  );
}
