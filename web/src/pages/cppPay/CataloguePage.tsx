import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Pencil, X } from "lucide-react";
import { put } from "../../api";
import { useAuth } from "../../auth";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search, Store } from "lucide-react";
import { api } from "../../api";
import { Badge, PageHeader, QueryState } from "../../components/ui";
import { isoDay } from "../planning/types";
import { ar, TYPE_LIGNE, TYPE_LIGNE_COLOR, type LigneType } from "../reseau/types";
import { BoutonSynchro } from "../reseau/Synchro";
import { NouvelleReservation } from "../reservations/NouvelleReservation";
import { Ticket } from "lucide-react";

type TypePrix = "ENFANT" | "STANDARD" | "HAUTE_SAISON";
interface Categorie {
  id: string;
  nom: string;
  typePrix: TypePrix;
  couleur: string | null;
  dateDebut: string | null;
  dateFin: string | null;
  visible: boolean;
}
interface Variante {
  id: string;
  code: string;
  libelle: string;
  libelleCourt: string;
  libelleCourtManuel: boolean;
  description: string;
  zoneDepart: string;
  zoneArrivee: string;
  statut: "PUBLIE" | "RETIRE";
  version: number;
  publieLe: string;
  prix: Record<TypePrix, number>;
}
interface Catalogue {
  date: string;
  categories: Categorie[];
  catalogues: {
    id: string;
    nom: string;
    ville: string;
    lignes: { id: string; code: string; nom: string; type: LigneType; typeAutre: string | null; couleur: string; villeDepartId: string; villeArriveeId: string; cooperative: { id: string; name: string }; variantes: Variante[] }[];
  }[];
  totaux: { produits: number; gares: number; lignes: number };
}

const PRIX_LABEL: Record<TypePrix, string> = { ENFANT: "Enfant", STANDARD: "Standard", HAUTE_SAISON: "Haute saison" };
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "…");

export function CataloguePage() {
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const [date, setDate] = useState(isoDay(new Date()));
  const [tous, setTous] = useState(false);
  const [gareId, setGareId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const q = useQuery({ queryKey: ["pay", "catalogue", date, tous], queryFn: () => api<Catalogue>(`pay/catalogue?date=${date}${tous ? "&statut=tous" : ""}`) });
  const data = q.data;
  const visibles = data?.categories.filter((c) => c.visible) ?? [];
  const gare = data?.catalogues.find((c) => c.id === gareId) ?? data?.catalogues[0];
  const s = search.trim().toLowerCase();
  const peutReserver = user?.role === "ADMIN" || user?.role === "COOPERATIVE" || user?.role === "AGENT";
  const [reserver, setReserver] = useState<{ depart: string; arrivee: string } | null>(null);
  const match = (v: Variante, l: { code: string; nom: string }) => !s || [v.code, v.libelle, v.libelleCourt, v.description, l.code, l.nom].some((x) => x.toLowerCase().includes(s));

  return (
    <>
      <PageHeader
        title="Vente — Catalogue"
        subtitle="Catalogues par gare de départ, produits par ligne, prix par catégorie de vente"
        actions={
          <>
            {canEdit && <BoutonSynchro />}
            {peutReserver && <button className="btn-primary" onClick={() => setReserver({ depart: "", arrivee: "" })}><Ticket className="h-4 w-4" /> Réserver</button>}
          </>
        }
      />
      {reserver && <NouvelleReservation prefill={reserver} onClose={() => setReserver(null)} />}

      <div className="card mb-4 flex flex-wrap items-center gap-4 p-4">
        <div>
          <label className="label text-xs" htmlFor="d">Affichage dans l'outil de vente au</label>
          <input id="d" type="date" className="input w-auto" value={date} onChange={(e) => setDate(e.target.value || isoDay(new Date()))} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="label text-xs">Catégories affichées à cette date</p>
          <div className="flex flex-wrap gap-1.5">
            {data?.categories.map((c) => (
              <span key={c.id} title={`${fmt(c.dateDebut)} → ${fmt(c.dateFin)}`} className={`inline-flex max-w-full flex-wrap items-center gap-x-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${c.visible ? "text-white" : "bg-neutral-100 text-neutral-400 line-through"}`} style={c.visible ? { background: c.couleur ?? "#111" } : undefined}>
                {c.nom}
                {(c.dateDebut || c.dateFin) && <span className="font-normal opacity-80">{fmt(c.dateDebut)} → {fmt(c.dateFin)}</span>}
              </span>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={tous} onChange={(e) => setTous(e.target.checked)} /> Inclure les produits retirés</label>
        <Link to="/cpp-pay/categories" className="text-sm font-semibold text-brand hover:underline">Catégories de vente</Link>
      </div>

      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={data?.catalogues.length === 0} emptyText="Aucun produit publié : activez la vente en ligne d'une ligne et publiez ses tarifs (Réseau → Lignes).">
        {data && gare && (
          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <aside className="card self-start overflow-hidden" aria-label="Catalogues (gares de départ)">
              <p className="border-b border-neutral-100 bg-neutral-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                {data.totaux.gares} catalogue{data.totaux.gares > 1 ? "s" : ""} · {data.totaux.produits} produits
              </p>
              <ul>
                {data.catalogues.map((c) => {
                  const n = c.lignes.reduce((s, l) => s + l.variantes.length, 0);
                  return (
                    <li key={c.id}>
                      <button onClick={() => setGareId(c.id)} className={`flex w-full items-start gap-3 border-l-4 px-4 py-3 text-left hover:bg-neutral-50 ${gare.id === c.id ? "border-brand bg-brand-soft/40" : "border-transparent"}`}>
                        <Store className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{c.nom}</span>
                          <span className="text-xs text-neutral-500">{c.ville} · {c.lignes.length} ligne{c.lignes.length > 1 ? "s" : ""} · {n} produit{n > 1 ? "s" : ""}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-brand">Catalogue</p>
                  <h2 className="text-lg font-bold">{gare.nom} <span className="font-normal text-neutral-500">· {gare.ville}</span></h2>
                </div>
                <div className="relative w-full max-w-xs">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
                  <input className="input pl-9" placeholder="Code, libellé, trajet, ligne" aria-label="Rechercher un produit" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
              </div>
              {gare.lignes.map((l) => {
                const vs = l.variantes.filter((v) => match(v, l));
                if (!vs.length) return null;
                return (
                  <section key={l.id} className="card overflow-hidden" style={{ borderTop: `4px solid ${l.couleur}` }}>
                    <div className="flex flex-wrap items-center gap-2 px-5 py-3">
                      <span className="rounded px-1.5 py-0.5 font-mono text-xs font-bold text-white" style={{ background: l.couleur }}>{l.code}</span>
                      <h3 className="font-semibold">{l.nom}</h3>
                      <Badge className={TYPE_LIGNE_COLOR[l.type]}>{l.type === "AUTRE" ? l.typeAutre : TYPE_LIGNE[l.type]}</Badge>
                      <span className="ml-auto text-xs text-neutral-500">{l.cooperative.name}</span>
                      {peutReserver && <button className="btn-ghost px-3 py-1 text-xs" onClick={() => setReserver({ depart: l.villeDepartId, arrivee: l.villeArriveeId })}><Ticket className="h-3.5 w-3.5" /> Réserver</button>}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="table-base">
                        <thead>
                          <tr>
                            <th>Code produit</th>
                            <th>Article (libellé court et description)</th>
                            {(["ENFANT", "STANDARD", "HAUTE_SAISON"] as TypePrix[]).map((t) => {
                              const on = visibles.some((c) => c.typePrix === t);
                              return <th key={t} className={`text-right ${on ? "text-neutral-900" : "text-neutral-300"}`}>{PRIX_LABEL[t]}{on ? " ●" : ""}</th>;
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          {vs.map((v) => (
                            <tr key={v.id} className={v.statut === "RETIRE" ? "text-neutral-400 line-through" : ""}>
                              <td className="font-mono text-xs font-semibold">{v.code}</td>
                              <td className="min-w-[320px] whitespace-normal">
                                <LibelleCourt v={v} canEdit={canEdit && v.statut === "PUBLIE"} />
                                <p className="mt-1 text-xs leading-snug text-neutral-500">{v.description || v.libelle}</p>
                              </td>
                              {(["ENFANT", "STANDARD", "HAUTE_SAISON"] as TypePrix[]).map((t) => {
                                const on = visibles.some((c) => c.typePrix === t);
                                return <td key={t} className={`text-right font-semibold ${on ? "" : "font-normal text-neutral-300"}`}>{ar(v.prix[t])}</td>;
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                );
              })}
              <p className="text-xs text-neutral-500">● colonne affichée dans l'outil de vente à la date choisie (selon les dates de publication des catégories). Les autres prix restent enregistrés.</p>
            </div>
          </div>
        )}
      </QueryState>
    </>
  );
}

/** Libellé court affiché en caisse et sur le ticket (24 caractères, sans accent), modifiable sur place. */
function LibelleCourt({ v, canEdit }: { v: Variante; canEdit: boolean }) {
  const qc = useQueryClient();
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(v.libelleCourt);
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: (libelleCourt: string) => put(`pay/produits/${v.id}/libelle-court`, { libelleCourt }),
    onSuccess: () => {
      setEdit(false);
      setErr("");
      qc.invalidateQueries({ queryKey: ["pay", "catalogue"] });
    },
    onError: (e) => setErr((e as Error).message),
  });
  if (!edit)
    return (
      <div className="flex items-center gap-2">
        <span className="rounded bg-ink px-2 py-0.5 font-mono text-xs font-bold tracking-wide text-white" title="Libellé court (caisse, ticket)">{v.libelleCourt}</span>
        {v.libelleCourtManuel && <span className="text-[10px] uppercase text-neutral-400">personnalisé</span>}
        {canEdit && (
          <button className="text-neutral-400 hover:text-brand" aria-label={`Modifier le libellé court de ${v.code}`} onClick={() => { setVal(v.libelleCourt); setEdit(true); }}>
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  return (
    <form className="flex flex-wrap items-center gap-1" onSubmit={(e) => { e.preventDefault(); save.mutate(val.trim()); }}>
      <input
        autoFocus
        maxLength={24}
        aria-label="Libellé court"
        className="input w-56 py-1 font-mono text-xs uppercase"
        value={val}
        onChange={(e) => setVal(e.target.value.toUpperCase())}
      />
      <span className="w-10 text-right text-[10px] text-neutral-400">{val.length}/24</span>
      <button className="rounded p-1 text-green-700 hover:bg-green-50" aria-label="Enregistrer"><Check className="h-4 w-4" /></button>
      <button type="button" className="rounded p-1 text-neutral-400 hover:bg-neutral-100" aria-label="Annuler" onClick={() => setEdit(false)}><X className="h-4 w-4" /></button>
      {v.libelleCourtManuel && (
        <button type="button" className="text-[11px] font-semibold text-brand hover:underline" onClick={() => save.mutate("")}>Revenir à l'automatique</button>
      )}
      {err && <p role="alert" className="w-full text-xs text-brand-dark">{err}</p>}
    </form>
  );
}
