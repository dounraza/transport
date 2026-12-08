import { MaterielPreteGare } from "../exploitation/ExploitationPage";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, PackagePlus, Plus } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, Pager, QueryState } from "../../components/ui";
import { ChoixDestination, CommandeForm, CommandesVue, ParcVue } from "./vues";
import { ar, CATEGORIE, EMPLACEMENT, MOUVEMENT, nomDemandeur, STATUT_CMD, type Article, type Categorie, type Commande, type Destination, type Mouvement, type Paged, type Statut, type StatutCommande, type TypeMouvement } from "./types";

const ONGLETS = [
  ["tableau", "Tableau de bord"],
  ["catalogue", "Catalogue et stock"],
  ["parc", "Parc"],
  ["commandes", "Commandes"],
  ["mouvements", "Entrées et sorties"],
] as const;

/** Gestion du matériel (super admin) : supervision centralisée du parc, du stock, des mouvements et des commandes. */
export function MaterielPage() {
  const [params, setParams] = useSearchParams();
  const onglet = ONGLETS.find(([k]) => k === params.get("onglet"))?.[0] ?? "tableau";
  const [commande, setCommande] = useState(false);
  return (
    <>
      <PageHeader
        title="Gestion du matériel"
        subtitle="TPE, tablettes, écrans… dans les bus, les points de vente des coopératives et des partenaires, et les gares"
        actions={<button className="btn-primary" onClick={() => setCommande(true)}><Plus className="h-4 w-4" /> Nouvelle commande</button>}
      />
      <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
        <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
          {ONGLETS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setParams({ onglet: k }, { replace: true })} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>
          ))}
        </div>
      </nav>
      <div role="tabpanel">
        {onglet === "tableau" && <Tableau onOnglet={(k) => setParams({ onglet: k }, { replace: true })} />}
        {onglet === "catalogue" && <Catalogue />}
        {onglet === "parc" && <ParcVue admin />}
        {onglet === "commandes" && <CommandesVue admin />}
        {onglet === "mouvements" && <Mouvements />}
      </div>
      {commande && <CommandeForm profil="ADMIN" onClose={() => setCommande(false)} />}
    </>
  );
}

/* ------------------------------------------------------------------ */

interface Tableau {
  parc: Partial<Record<Statut, number>>;
  parEmplacement: Partial<Record<keyof typeof EMPLACEMENT, number>>;
  parCategorie: { categorie: Categorie; total: number; enStock: number; installes: number }[];
  commandes: Partial<Record<StatutCommande, { nombre: number; montant: number }>>;
  valeurStock: number;
  alertes: { id: string; reference: string; libelle: string; disponible: number; seuil: number }[];
  enAttente: Commande[];
  derniersMouvements: Mouvement[];
}

function Tableau({ onOnglet }: { onOnglet: (k: string) => void }) {
  const q = useQuery({ queryKey: ["materiel", "tableau"], queryFn: () => api<Tableau>("materiel/tableau-de-bord") });
  const t = q.data;
  const nb = (n?: number) => (n ?? 0).toLocaleString("fr-FR");
  const total = t ? Object.entries(t.parc).filter(([k]) => k !== "PERDU").reduce((s, [, n]) => s + (n ?? 0), 0) : 0;
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      {t && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Parc (hors pertes)", nb(total), `${nb(t.parc.INSTALLE)} installés`],
              ["En stock", nb(t.parc.EN_STOCK), `valeur d'achat ${ar(t.valeurStock)}`],
              ["En réparation / hors service", `${nb(t.parc.EN_REPARATION)} / ${nb(t.parc.HORS_SERVICE)}`, `${nb(t.parc.PERDU)} perdus`],
              ["Commandes à traiter", nb((t.commandes.DEMANDEE?.nombre ?? 0) + (t.commandes.VALIDEE?.nombre ?? 0)), `${nb(t.commandes.DEMANDEE?.nombre)} en attente · ${nb(t.commandes.VALIDEE?.nombre)} à livrer`],
            ].map(([l, v, s]) => (
              <div key={l} className="card p-4"><p className="text-sm text-neutral-500">{l}</p><p className="mt-1 text-2xl font-bold">{v}</p><p className="text-xs text-neutral-500">{s}</p></div>
            ))}
          </div>
          {t.alertes.length > 0 && (
            <section className="card border-l-4 border-amber-500 p-4">
              <h3 className="mb-1 flex items-center gap-2 font-semibold text-amber-800"><AlertTriangle className="h-4 w-4" aria-hidden /> Stock au seuil d'alerte</h3>
              <ul className="text-sm">{t.alertes.map((a) => <li key={a.id}>{a.libelle} ({a.reference}) : <b>{a.disponible}</b> disponible(s), seuil {a.seuil}</li>)}</ul>
            </section>
          )}
          <div className="grid gap-4 xl:grid-cols-2">
            <section className="card">
              <h3 className="border-b border-neutral-100 px-5 py-3 font-semibold">Où est le matériel ?</h3>
              <ul className="divide-y divide-neutral-100 text-sm">{(Object.keys(EMPLACEMENT) as (keyof typeof EMPLACEMENT)[]).map((k) => <li key={k} className="flex justify-between px-5 py-2"><span>{EMPLACEMENT[k]}</span><b>{nb(t.parEmplacement[k])}</b></li>)}</ul>
            </section>
            <section className="card">
              <h3 className="border-b border-neutral-100 px-5 py-3 font-semibold">Par catégorie</h3>
              {t.parCategorie.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucun matériel enregistré.</p> : (
                <table className="table-base"><thead><tr><th>Catégorie</th><th className="text-right">Total</th><th className="text-right">En stock</th><th className="text-right">Installés</th></tr></thead>
                  <tbody>{t.parCategorie.map((c) => <tr key={c.categorie}><td>{CATEGORIE[c.categorie]}</td><td className="text-right font-semibold">{c.total}</td><td className="text-right">{c.enStock}</td><td className="text-right">{c.installes}</td></tr>)}</tbody></table>
              )}
            </section>
            <section className="card">
              <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3"><h3 className="font-semibold">Commandes à traiter</h3><button className="text-sm font-semibold text-brand hover:underline" onClick={() => onOnglet("commandes")}>Toutes les commandes</button></div>
              {t.enAttente.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucune commande en attente.</p> : (
                <ul className="divide-y divide-neutral-100 text-sm">{t.enAttente.map((c) => <li key={c.id} className="px-5 py-2"><span className="font-mono font-semibold">{c.numero}</span> · {nomDemandeur(c)} <Badge className={STATUT_CMD[c.statut][1]}>{STATUT_CMD[c.statut][0]}</Badge><span className="block text-xs text-neutral-500">{c.lignes.map((l) => `${l.quantite} × ${l.article.libelle}`).join(", ")} → {c.destination}</span></li>)}</ul>
              )}
            </section>
            <section className="card">
              <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3"><h3 className="font-semibold">Derniers mouvements</h3><button className="text-sm font-semibold text-brand hover:underline" onClick={() => onOnglet("mouvements")}>Tout le journal</button></div>
              {t.derniersMouvements.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucun mouvement.</p> : (
                <ul className="divide-y divide-neutral-100 text-sm">{t.derniersMouvements.map((m) => <li key={m.id} className="px-5 py-2"><b>{MOUVEMENT[m.type]}</b> · {m.article?.libelle}{m.materiel ? ` n° ${m.materiel.numeroSerie}` : ` × ${m.quantite}`}<span className="block text-xs text-neutral-500">{new Date(m.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} · {[m.depuis, m.vers].filter(Boolean).join(" → ")}</span></li>)}</ul>
              )}
            </section>
          </div>
        </div>
      )}
    </QueryState>
  );
}

/* ------------------------------------------------------------------ */

function Catalogue() {
  const q = useQuery({ queryKey: ["materiel", "articles"], queryFn: () => api<Article[]>("materiel/articles") });
  const [edit, setEdit] = useState<Article | "new" | null>(null);
  const [entree, setEntree] = useState<Article | null>(null);
  return (
    <section className="card">
      <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3">
        <h3 className="font-semibold">Articles et stock</h3>
        <button className="btn-primary px-3 py-1.5" onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Nouvel article</button>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun article : créez le premier (TPE, tablette, écran…).">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Article</th><th>Vendu par</th><th className="text-right">Prix de vente</th><th className="text-right">Disponible</th><th className="text-right">Chez le vendeur</th><th className="text-right">Installés</th><th className="text-right">Réparation / HS</th><th /></tr></thead>
            <tbody>
              {q.data?.map((a) => (
                <tr key={a.id} className={a.actif ? "" : "opacity-60"}>
                  <td><button className="font-semibold text-brand hover:underline" onClick={() => setEdit(a)}>{a.libelle}</button><span className="block text-xs text-neutral-500">{a.reference} · {CATEGORIE[a.categorie]}{a.marque ? ` · ${a.marque} ${a.modele ?? ""}` : ""}{a.suiviSerie ? "" : " · suivi en quantité"}{a.actif ? "" : " · retiré"}</span></td>
                  <td className="text-sm">{a.vendeur ? (a.vendeur.sigle ?? a.vendeur.nom) : "CPP"}</td>
                  <td className="text-right">{ar(a.prixVente)}{a.prixLocationMois ? <span className="block text-xs text-neutral-500">location {ar(a.prixLocationMois)}/mois</span> : null}</td>
                  <td className={`text-right font-semibold ${a.alerte ? "text-brand" : ""}`}>{a.disponible ?? 0}{a.alerte && <span className="block text-xs font-normal">seuil {a.seuilAlerte}</span>}</td>
                  <td className="text-right">{a.suiviSerie ? a.stock?.stockVendeur ?? 0 : "—"}</td>
                  <td className="text-right">{a.suiviSerie ? a.stock?.installes ?? 0 : "—"}</td>
                  <td className="text-right">{a.suiviSerie ? `${a.stock?.reparation ?? 0} / ${a.stock?.horsService ?? 0}` : "—"}</td>
                  <td className="text-right"><button className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline" onClick={() => setEntree(a)}><PackagePlus className="h-4 w-4" /> Entrée</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
      {edit && <ArticleForm a={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
      {entree && <EntreeForm a={entree} onClose={() => setEntree(null)} />}
    </section>
  );
}

function ArticleForm({ a, onClose }: { a: Article | null; onClose: () => void }) {
  const qc = useQueryClient();
  const orgs = useQuery({ queryKey: ["materiel", "referentiels"], queryFn: () => api<{ organisations: { id: string; nom: string }[] }>("materiel/referentiels"), staleTime: 300_000 });
  const s = (v: number | null | undefined) => (v == null ? "" : String(v));
  const [f, setF] = useState({ reference: a?.reference ?? "", libelle: a?.libelle ?? "", categorie: a?.categorie ?? ("TPE" as Categorie), marque: a?.marque ?? "", modele: a?.modele ?? "", description: a?.description ?? "", suiviSerie: a?.suiviSerie ?? true, prixAchat: s(a?.prixAchat), prixVente: s(a?.prixVente), prixLocationMois: s(a?.prixLocationMois), seuilAlerte: s(a?.seuilAlerte ?? 0), vendeurId: a?.vendeurId ?? "", actif: a?.actif ?? true });
  const save = useMutation({ mutationFn: () => (a ? put(`materiel/articles/${a.id}`, f) : post("materiel/articles", f)), onSuccess: () => { qc.invalidateQueries({ queryKey: ["materiel"] }); onClose(); } });
  const t = (k: keyof typeof f, l: string, type = "text") => <label className="block text-sm">{l}<input type={type} min={type === "number" ? 0 : undefined} className="input" value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (
    <Modal title={a ? `Modifier ${a.libelle}` : "Nouvel article"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          {t("reference", "Référence")}
          {t("libelle", "Libellé")}
          <label className="block text-sm">Catégorie<select className="input" value={f.categorie} onChange={(e) => setF({ ...f, categorie: e.target.value as Categorie })}>{Object.entries(CATEGORIE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="block text-sm">Vendu par<select className="input" value={f.vendeurId} onChange={(e) => setF({ ...f, vendeurId: e.target.value })}><option value="">CPP</option>{orgs.data?.organisations.map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}</select></label>
          {t("marque", "Marque")}
          {t("modele", "Modèle")}
          {t("prixAchat", "Prix d'achat (Ar)", "number")}
          {t("prixVente", "Prix de vente (Ar)", "number")}
          {t("prixLocationMois", "Location / mois (Ar)", "number")}
          {t("seuilAlerte", "Seuil d'alerte du stock", "number")}
        </div>
        <label className="block text-sm">Description<textarea className="input" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.suiviSerie} onChange={(e) => setF({ ...f, suiviSerie: e.target.checked })} /> Suivi par numéro de série (décocher pour un consommable suivi en quantité)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Proposé au catalogue</label>
        {save.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(save.error as Error).message}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

function EntreeForm({ a, onClose }: { a: Article; onClose: () => void }) {
  const qc = useQueryClient();
  const [series, setSeries] = useState("");
  const [quantite, setQuantite] = useState("1");
  const [f, setF] = useState({ reference: "", fournisseur: "", prixUnitaire: a.prixAchat ? String(a.prixAchat) : "" });
  const [dest, setDest] = useState<Destination>({ emplacement: "STOCK" });
  const liste = series.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const go = useMutation({ mutationFn: () => post<{ recus: number }>("materiel/entrees", { articleId: a.id, ...f, destination: dest, ...(a.suiviSerie ? { numerosSerie: liste } : { quantite: Number(quantite) }) }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["materiel"] }); onClose(); } });
  return (
    <Modal title={`Entrée en stock — ${a.libelle}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); go.mutate(); }}>
        {a.suiviSerie ? (
          <label className="block text-sm">Numéros de série reçus ({liste.length})<textarea className="input font-mono" rows={5} placeholder="Un numéro par ligne" value={series} onChange={(e) => setSeries(e.target.value)} /></label>
        ) : (
          <label className="block text-sm">Quantité reçue<input type="number" min={1} className="input" value={quantite} onChange={(e) => setQuantite(e.target.value)} /></label>
        )}
        <ChoixDestination value={dest} onChange={setDest} emplacements={["STOCK", "ORGANISATION"]} />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">Bon de livraison<input className="input" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></label>
          <label className="block text-sm">Fournisseur<input className="input" value={f.fournisseur} onChange={(e) => setF({ ...f, fournisseur: e.target.value })} /></label>
          <label className="block text-sm">Prix unitaire (Ar)<input type="number" min={0} className="input" value={f.prixUnitaire} onChange={(e) => setF({ ...f, prixUnitaire: e.target.value })} /></label>
        </div>
        {go.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(go.error as Error).message}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={go.isPending}>Enregistrer l'entrée</button></div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

function Mouvements() {
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [sortie, setSortie] = useState(false);
  useEffect(() => setPage(1), [type]);
  const qs = new URLSearchParams({ page: String(page), ...(type ? { type } : {}) });
  const q = useQuery({ queryKey: ["materiel", "mouvements", qs.toString()], queryFn: () => api<Paged<Mouvement>>(`materiel/mouvements?${qs}`), placeholderData: (x) => x });
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 p-3">
        <select className="input w-auto" aria-label="Type de mouvement" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Tous les mouvements</option>
          {(Object.keys(MOUVEMENT) as TypeMouvement[]).map((k) => <option key={k} value={k}>{MOUVEMENT[k]}</option>)}
        </select>
        <button className="btn-ghost" onClick={() => setSortie(true)}>Sortie de consommables</button>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.items.length === 0} emptyText="Aucun mouvement.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Date</th><th>Type</th><th>Article</th><th>De → vers</th><th>Référence</th><th>Par</th></tr></thead>
            <tbody>
              {q.data?.items.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap text-xs">{new Date(m.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="text-sm font-semibold">{MOUVEMENT[m.type]}</td>
                  <td className="text-sm">{m.article?.libelle}{m.materiel ? <span className="block font-mono text-xs">{m.materiel.numeroSerie}</span> : <span className="block text-xs text-neutral-500">× {m.quantite}</span>}</td>
                  <td className="max-w-[300px] text-xs">{[m.depuis, m.vers].filter(Boolean).join(" → ")}{m.motif ? <span className="block text-neutral-500">{m.motif}</span> : null}</td>
                  <td className="text-xs">{m.reference ?? ""}{m.commande ? <span className="block font-mono">{m.commande.numero}</span> : null}</td>
                  <td className="text-xs">{m.auteur}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {q.data && <Pager page={q.data.page} pageSize={q.data.taille} total={q.data.total} onPage={setPage} />}
      </QueryState>
      {sortie && <SortieForm onClose={() => setSortie(false)} />}
    </section>
  );
}

function SortieForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const articles = useQuery({ queryKey: ["materiel", "articles"], queryFn: () => api<Article[]>("materiel/articles") });
  const [f, setF] = useState({ articleId: "", quantite: "1", motif: "", reference: "" });
  const go = useMutation({ mutationFn: () => post("materiel/sorties", f), onSuccess: () => { qc.invalidateQueries({ queryKey: ["materiel"] }); onClose(); } });
  return (
    <Modal title="Sortie de consommables" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); go.mutate(); }}>
        <label className="block text-sm">Article<select className="input" required value={f.articleId} onChange={(e) => setF({ ...f, articleId: e.target.value })}><option value="">— Choisir —</option>{articles.data?.filter((a) => !a.suiviSerie).map((a) => <option key={a.id} value={a.id}>{a.libelle} ({a.disponible} en stock)</option>)}</select></label>
        <label className="block text-sm">Quantité<input type="number" min={1} className="input" value={f.quantite} onChange={(e) => setF({ ...f, quantite: e.target.value })} /></label>
        <label className="block text-sm">Motif<input className="input" required value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })} placeholder="Usage interne, casse…" /></label>
        <label className="block text-sm">Référence<input className="input" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></label>
        {go.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(go.error as Error).message}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={go.isPending}>Enregistrer la sortie</button></div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

/** Mon matériel (coopérative, partenaire, organisation) : matériel installé chez soi et commandes. */
export function MonMaterielPage() {
  const { user } = useAuth();
  const role = user?.role;
  const [params, setParams] = useSearchParams();
  const onglet = params.get("onglet") === "commandes" ? "commandes" : "parc";
  const [commande, setCommande] = useState(false);
  const me = useQuery({ queryKey: ["espace", "profil"], queryFn: () => api<{ id: string }>("espace/profil"), enabled: role === "ORGANISATION" });
  const peutCommander = role === "PARTENAIRE" || role === "ORGANISATION";
  return (
    <>
      <PageHeader
        title="Mon matériel"
        subtitle={role === "COOPERATIVE" ? "TPE, tablettes et écrans installés dans vos bus et vos points de vente. Commandes : services de la gare (menu Services)." : "Matériel installé dans vos points de vente et vos commandes"}
        actions={peutCommander && <button className="btn-primary" onClick={() => setCommande(true)}><Plus className="h-4 w-4" /> Commander du matériel</button>}
      />
      <div className="mb-4 flex gap-2" role="tablist">
        <button role="tab" aria-selected={onglet === "parc"} className={onglet === "parc" ? "btn-primary" : "btn-ghost"} onClick={() => setParams({}, { replace: true })}>Matériel</button>
        <button role="tab" aria-selected={onglet === "commandes"} className={onglet === "commandes" ? "btn-primary" : "btn-ghost"} onClick={() => setParams({ onglet: "commandes" }, { replace: true })}>Commandes</button>
      </div>
      {onglet === "parc" ? <ParcVue /> : <CommandesVue peutAnnuler={peutCommander} />}
      {role === "COOPERATIVE" && onglet === "parc" && <MaterielPreteGare />}
      {commande && <CommandeForm profil={role as "PARTENAIRE" | "ORGANISATION"} organisationId={me.data?.id ?? null} onClose={() => setCommande(false)} />}
    </>
  );
}

