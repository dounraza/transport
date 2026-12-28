import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, LayoutGrid, List, Phone, Plus, Search } from "lucide-react";
import { api, type Chauffeur, type Paged } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, Pager, QueryState, useDebounced } from "../../components/ui";
import { EpassBadge } from "./EpassCard";
import { MembreForm } from "./MembreForm";
import { CONFIG, FONCTION_LABEL, STATUT_LABEL, initiales, membreFileUrl, nomComplet, type MembreResume, type TypeMembre } from "./types";

type Vue = "liste" | "cartes";
const VUE_KEY = "cpp.membres.vue";
function readVue(): Vue {
  try {
    return localStorage.getItem(VUE_KEY) === "liste" ? "liste" : "cartes";
  } catch {
    return "cartes";
  }
}

export function Avatar({ m, size = "h-12 w-12" }: { m: { nom: string; prenom?: string | null; photo: string | null }; size?: string }) {
  return m.photo ? (
    <img src={membreFileUrl(m.photo)} alt={`Photo de ${nomComplet(m)}`} className={`${size} shrink-0 rounded-full object-cover`} loading="lazy" />
  ) : (
    <span className={`${size} grid shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand-dark`} aria-hidden>
      {initiales(m)}
    </span>
  );
}

export function MembresPage() {
  const { type = "chauffeurs" } = useParams();
  const t = (type in CONFIG ? type : "chauffeurs") as TypeMembre;
  const cfg = CONFIG[t];
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const [vue, setVue] = useState<Vue>(readVue);
  const [search, setSearch] = useState("");
  const [fonction, setFonction] = useState("");
  const [filtre, setFiltre] = useState<"" | "sansCarte" | "alertes">("");
  const [creer, setCreer] = useState(false);
  const [info, setInfo] = useState("");
  const [page, setPage] = useState(1);
  const [coopSelection, setCoopSelection] = useState("");
  const q = useDebounced(search);
  const admin = user?.role === "ADMIN";
  const coops = useQuery({ queryKey: ["membre-cooperatives"], queryFn: () => api<{ id: string; name: string }[]>("coop-v2/cooperatives"), enabled: admin, staleTime: Infinity });
  const cooperativeId = admin ? coopSelection : user?.cooperativeId ?? "";

  useEffect(() => {
    setFonction("");
    setFiltre("");
    setSearch("");
    setInfo("");
    setPage(1);
  }, [t]);
  useEffect(() => {
    try {
      localStorage.setItem(VUE_KEY, vue);
    } catch {
      /* stockage indisponible */
    }
  }, [vue]);

  useEffect(() => {
    if (admin && !coopSelection && coops.data?.[0]?.id) setCoopSelection(coops.data[0].id);
  }, [admin, coopSelection, coops.data]);
  useEffect(() => {
    setPage(1);
  }, [q, fonction]);

  const list = useQuery({
    queryKey: ["membres", t, q, fonction, cooperativeId, page],
    queryFn: async () => {
      if (t === "chauffeurs") {
        const r = await api<Paged<Chauffeur>>(`chauffeurs?cooperativeId=${encodeURIComponent(cooperativeId)}&search=${encodeURIComponent(q)}&page=${page}&pageSize=20`);
        const items = r.items.map((m) => ({ ...m, fonction: (m as Chauffeur & { fonction?: string }).fonction ?? "CHAUFFEUR", photo: null, actif: m.statut === "ACTIF", resume: m.numeroPermis ? `Permis ${m.numeroPermis}` : "Aucun permis renseigné", indicateur: 0, indicateurLibelle: "", lieu: null, epass: null, documentsAlertes: 0 }));
        return { items, total: r.total, page: r.page, pageSize: r.pageSize };
      }
      const items = await api<MembreResume[]>(`membres/${t}?search=${encodeURIComponent(q)}&fonction=${fonction}`);
      return { items, total: items.length, page: 1, pageSize: items.length || 1 };
    },
    enabled: t !== "chauffeurs" || !admin || Boolean(cooperativeId),
  });
  const all = (list.data?.items ?? []).filter((m) => !fonction || m.fonction === fonction);
  const items = all.filter((m) => (filtre === "sansCarte" ? !m.epass : filtre === "alertes" ? m.documentsAlertes > 0 : true));
  const open = (m: MembreResume) => navigate(`/membres/${t}/${m.id}`);

  const tiles = [
    { k: "" as const, label: cfg.titre, value: all.length, tone: "text-neutral-900" },
    { k: "sansCarte" as const, label: "Sans carte EPASS", value: all.filter((m) => !m.epass).length, tone: "text-amber-700" },
    { k: "alertes" as const, label: "Documents à régulariser", value: all.filter((m) => m.documentsAlertes > 0).length, tone: "text-brand" },
  ];

  return (
    <>
      <PageHeader
        title={cfg.titre}
        subtitle="Membres de la coopérative : cliquez sur une fiche pour voir détail, documents, statistiques, planning et carte CPP EPASS"
        actions={
          canEdit && (
            <>
              <button className="btn-primary" onClick={() => setCreer(true)}>
                <Plus className="h-4 w-4" /> Ajouter
              </button>
            </>
          )
        }
      />
      {(admin || user?.cooperativeId) && t === "chauffeurs" && (
        <label className="mb-4 flex max-w-md flex-col text-sm font-semibold">Coopérative
          <select className="input mt-1" value={cooperativeId} disabled={!admin} onChange={(e) => { setCoopSelection(e.target.value); setPage(1); }}>
            {admin ? coops.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>) : <option value={user?.cooperativeId ?? ""}>{user?.cooperativeName ?? "Ma coopérative"}</option>}
          </select>
        </label>
      )}
      {info && <p role="status" className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{info}</p>}

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tiles.map((x) => (
          <button key={x.k} onClick={() => setFiltre(x.k)} aria-pressed={filtre === x.k} className={`card p-4 text-left transition hover:ring-brand/40 ${filtre === x.k ? "ring-2 ring-brand" : ""}`}>
            <p className={`text-2xl font-bold ${x.tone}`}>{list.data ? x.value : "—"}</p>
            <p className="text-xs text-neutral-500">{x.label}</p>
          </button>
        ))}
      </div>

      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="Nom, prénom, CIN ou téléphone" aria-label="Rechercher" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {cfg.fonctions.length > 0 && (
          <select className="input w-auto" aria-label="Fonction" value={fonction} onChange={(e) => setFonction(e.target.value)}>
            <option value="">Toutes les fonctions</option>
            {cfg.fonctions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        )}
        <div className="flex rounded-lg bg-neutral-100 p-1" role="group" aria-label="Affichage">
          <button aria-pressed={vue === "cartes"} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${vue === "cartes" ? "bg-white shadow-sm" : "text-neutral-500"}`} onClick={() => setVue("cartes")}>
            <LayoutGrid className="mr-1 inline h-4 w-4" /> Cartes
          </button>
          <button aria-pressed={vue === "liste"} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${vue === "liste" ? "bg-white shadow-sm" : "text-neutral-500"}`} onClick={() => setVue("liste")}>
            <List className="mr-1 inline h-4 w-4" /> Liste
          </button>
        </div>
      </div>

      <QueryState isLoading={list.isLoading} error={list.error} onRetry={() => list.refetch()} empty={items.length === 0} emptyText="Aucun membre ne correspond à ces critères.">
        {vue === "cartes" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {items.map((m) => (
              <button key={m.id} onClick={() => open(m)} className="card p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-brand">
                <div className="flex items-center gap-3">
                  <Avatar m={m} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{nomComplet(m)}</p>
                    <p className="text-xs text-neutral-500">{FONCTION_LABEL[m.fonction] ?? m.fonction}</p>
                  </div>
                  <StatutMembre s={m.statut} />
                </div>
                <div className="mt-3 space-y-1.5 text-sm">
                  <p className="truncate text-neutral-600">{m.resume}</p>
                  {m.telephone && <p className="flex items-center gap-1.5 text-neutral-500"><Phone className="h-3.5 w-3.5" aria-hidden /> {m.telephone}</p>}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3">
                  <EpassBadge c={m.epass} />
                  {m.documentsAlertes > 0 && <Badge className="bg-brand-soft text-brand-dark ring-brand/20"><AlertTriangle className="mr-1 h-3 w-3" aria-hidden /> {m.documentsAlertes} document(s)</Badge>}
                </div>
                <p className="mt-2 text-xs text-neutral-500"><strong className="text-neutral-800">{m.indicateur}</strong> {m.indicateurLibelle}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Membre</th>
                  <th>Fonction</th>
                  <th>{cfg.rattachement}</th>
                  <th>Téléphone</th>
                  <th>Carte EPASS</th>
                  <th>Documents</th>
                  <th className="text-right">Indicateur</th>
                </tr>
              </thead>
              <tbody>
                {items.map((m) => (
                  <tr key={m.id} tabIndex={0} onClick={() => open(m)} onKeyDown={(e) => e.key === "Enter" && open(m)} className="cursor-pointer hover:bg-brand-soft/40 focus:bg-brand-soft/40 focus:outline-none">
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar m={m} size="h-9 w-9 text-xs" />
                        <div>
                          <p className="font-semibold">{nomComplet(m)}</p>
                          <StatutMembre s={m.statut} />
                        </div>
                      </div>
                    </td>
                    <td>{FONCTION_LABEL[m.fonction] ?? m.fonction}</td>
                    <td className="max-w-[220px] truncate">{m.resume}</td>
                    <td>{m.telephone ?? "—"}</td>
                    <td>{m.epass ? <span className="font-mono text-xs">{m.epass.numero}</span> : <EpassBadge c={null} />}</td>
                    <td>{m.documentsAlertes > 0 ? <span className="font-semibold text-brand">{m.documentsAlertes} à régulariser</span> : <span className="text-green-700">À jour</span>}</td>
                    <td className="text-right" title={m.indicateurLibelle}><strong>{m.indicateur}</strong> <span className="text-xs text-neutral-500">{m.indicateurLibelle}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>

      {t === "chauffeurs" && list.data && <div className="card mt-4"><Pager page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} /></div>}

      {creer && (
        <Modal title={`Ajouter un ${cfg.singulier}`} onClose={() => setCreer(false)}>
          <MembreForm
            type={t}
            cooperativeId={cooperativeId}
            onDone={(id) => {
              setCreer(false);
              qc.invalidateQueries({ queryKey: ["membres"] });
              navigate(`/membres/${t}/${id}`);
            }}
          />
        </Modal>
      )}
    </>
  );
}

export function StatutMembre({ s }: { s: string }) {
  const [l, cls] = STATUT_LABEL[s] ?? [s, "bg-neutral-100 text-neutral-600 ring-neutral-500/20"];
  return <Badge className={cls}>{l}</Badge>;
}
