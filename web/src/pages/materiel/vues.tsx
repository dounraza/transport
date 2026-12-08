import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { api, post, put } from "../../api";
import { Badge, Modal, Pager, QueryState, useDebounced } from "../../components/ui";
import { ar, CATEGORIE, DEMANDEUR, EMPLACEMENT, MODE, MOUVEMENT, nomDemandeur, PROPRIETE, STATUT, STATUT_CMD, type Article, type Commande, type Destination, type Emplacement, type Materiel, type ModeCommande, type Paged, type Statut, type StatutCommande } from "./types";

const fmt = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString("fr-FR") : "—");
const erreur = (e: unknown) => (e ? <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(e as Error).message}</p> : null);

/* ------------------------------------------------------------------ */
/* Parc                                                                 */
/* ------------------------------------------------------------------ */

/** Parc de matériel (périmètre du profil) ; le super admin ouvre chaque unité pour la déplacer. */
export function ParcVue({ admin = false }: { admin?: boolean }) {
  const [saisie, setSaisie] = useState("");
  const q = useDebounced(saisie.trim());
  const [f, setF] = useState({ statut: "", emplacement: "", categorie: "" });
  const [page, setPage] = useState(1);
  const [ouvert, setOuvert] = useState<string | null>(null);
  useEffect(() => setPage(1), [q, f]);
  const qs = new URLSearchParams({ page: String(page), ...(q ? { q } : {}), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });
  const r = useQuery({ queryKey: ["materiel", "parc", qs.toString()], queryFn: () => api<Paged<Materiel>>(`materiel/parc?${qs}`), placeholderData: (x) => x });
  const sel = (k: keyof typeof f, label: string, options: Record<string, string | [string, string]>) => (
    <select className="input w-auto" aria-label={label} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
      <option value="">{label}</option>
      {Object.entries(options).map(([v, l]) => <option key={v} value={v}>{Array.isArray(l) ? l[0] : l}</option>)}
    </select>
  );
  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 p-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Rechercher</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="N° de série, article, véhicule, lieu" value={saisie} onChange={(e) => setSaisie(e.target.value)} />
        </label>
        {sel("categorie", "Toutes catégories", CATEGORIE)}
        {sel("statut", "Tous statuts", STATUT)}
        {sel("emplacement", "Tous emplacements", EMPLACEMENT)}
      </div>
      <QueryState isLoading={r.isLoading} error={r.error} onRetry={() => r.refetch()} empty={r.data?.items.length === 0} emptyText="Aucun matériel.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>N° de série</th><th>Article</th><th>Emplacement</th><th>Statut</th><th>Propriété</th><th>Installé le</th></tr></thead>
            <tbody>
              {r.data?.items.map((m) => (
                <tr key={m.id}>
                  <td><button className="font-mono text-sm font-semibold text-brand hover:underline" onClick={() => setOuvert(m.id)}>{m.numeroSerie}</button></td>
                  <td><p className="font-medium">{m.article.libelle}</p><p className="text-xs text-neutral-500">{CATEGORIE[m.article.categorie]}{m.article.marque ? ` · ${m.article.marque}` : ""}</p></td>
                  <td className="text-sm">{m.position}<span className="block text-xs text-neutral-500">{EMPLACEMENT[m.emplacement]}</span></td>
                  <td><Badge className={STATUT[m.statut][1]}>{STATUT[m.statut][0]}</Badge></td>
                  <td className="text-sm">{PROPRIETE[m.propriete] ?? m.propriete}</td>
                  <td className="text-sm">{fmt(m.installeLe)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {r.data && <Pager page={r.data.page} pageSize={r.data.taille} total={r.data.total} onPage={setPage} />}
      </QueryState>
      {ouvert && <FicheMateriel id={ouvert} admin={admin} onClose={() => setOuvert(null)} />}
    </section>
  );
}

function FicheMateriel({ id, admin, onClose }: { id: string; admin: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["materiel", "unite", id], queryFn: () => api<Materiel>(`materiel/parc/${id}`) });
  const [type, setType] = useState<"" | "INSTALLATION" | "TRANSFERT" | "RETOUR" | "REPARATION" | "REBUT" | "PERTE">("");
  const [dest, setDest] = useState<Destination>({ emplacement: "VEHICULE" });
  const [motif, setMotif] = useState("");
  const [propriete, setPropriete] = useState("");
  const mv = useMutation({
    mutationFn: () => post(`materiel/parc/${id}/mouvements`, { type, motif, destination: type === "INSTALLATION" || type === "TRANSFERT" ? dest : undefined, propriete: propriete || undefined }),
    onSuccess: () => { setType(""); setMotif(""); qc.invalidateQueries({ queryKey: ["materiel"] }); },
  });
  const m = q.data;
  return (
    <Modal title={m ? `${m.article.libelle} — ${m.numeroSerie}` : "Matériel"} onClose={onClose}>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {m && (
          <div className="space-y-4">
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-neutral-500">Emplacement</dt><dd className="font-medium">{m.position}</dd></div>
              <div><dt className="text-neutral-500">Statut</dt><dd><Badge className={STATUT[m.statut][1]}>{STATUT[m.statut][0]}</Badge></dd></div>
              <div><dt className="text-neutral-500">Propriété</dt><dd>{PROPRIETE[m.propriete]}</dd></div>
              <div><dt className="text-neutral-500">Garantie jusqu'au</dt><dd>{fmt(m.garantieJusquA)}</dd></div>
              {m.notes && <div className="sm:col-span-2"><dt className="text-neutral-500">Notes</dt><dd>{m.notes}</dd></div>}
            </dl>
            {admin && m.statut !== "PERDU" && (
              <form className="space-y-2 rounded-xl bg-neutral-50 p-3" onSubmit={(e) => { e.preventDefault(); mv.mutate(); }}>
                <label className="block text-sm font-semibold">Mouvement
                  <select className="input mt-1" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                    <option value="">— Choisir —</option>
                    <option value="INSTALLATION">Installer (bus, point de vente, gare…)</option>
                    <option value="TRANSFERT">Transférer vers un autre emplacement</option>
                    <option value="RETOUR">Retour au stock CPP</option>
                    <option value="REPARATION">Envoyer en réparation</option>
                    <option value="REBUT">Mettre au rebut (hors service)</option>
                    <option value="PERTE">Déclarer perdu</option>
                  </select>
                </label>
                {(type === "INSTALLATION" || type === "TRANSFERT") && (
                  <>
                    <ChoixDestination value={dest} onChange={setDest} />
                    <label className="block text-sm">Propriété<select className="input" value={propriete} onChange={(e) => setPropriete(e.target.value)}><option value="">Inchangée</option>{Object.entries(PROPRIETE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                  </>
                )}
                {type && <label className="block text-sm">Motif{type === "REBUT" || type === "PERTE" ? " (obligatoire)" : ""}<input className="input" value={motif} onChange={(e) => setMotif(e.target.value)} /></label>}
                {erreur(mv.error)}
                {type && <div className="flex justify-end"><button className="btn-primary" disabled={mv.isPending}>Enregistrer le mouvement</button></div>}
              </form>
            )}
            <div>
              <h3 className="mb-1 text-sm font-semibold">Historique</h3>
              <ul className="divide-y divide-neutral-100 text-sm">
                {m.mouvements?.map((x) => (
                  <li key={x.id} className="py-1.5">
                    <span className="font-semibold">{MOUVEMENT[x.type]}</span> · {new Date(x.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                    <span className="block text-xs text-neutral-500">{[x.depuis, x.vers].filter(Boolean).join(" → ")}{x.motif ? ` · ${x.motif}` : ""}{x.reference ? ` · ${x.reference}` : ""}{x.auteur ? ` · ${x.auteur}` : ""}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </QueryState>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Destination (super admin)                                            */
/* ------------------------------------------------------------------ */

interface Referentiels { organisations: { id: string; nom: string; sigle: string | null }[]; cooperatives: { id: string; name: string }[]; pointsVente: { id: string; nom: string; ville: string | null; partenaire: { id: string; nom: string } }[] }

export function ChoixDestination({ value, onChange, emplacements }: { value: Destination; onChange: (d: Destination) => void; emplacements?: Emplacement[] }) {
  const ref = useQuery({ queryKey: ["materiel", "referentiels"], queryFn: () => api<Referentiels>("materiel/referentiels"), staleTime: 300_000 });
  const coop = useQuery({ queryKey: ["materiel", "referentiels", value.cooperativeId], queryFn: () => api<{ vehicules: { id: string; numero: string }[]; arrets: { id: string; nom: string }[] }>(`materiel/referentiels/cooperatives/${value.cooperativeId}`), enabled: !!value.cooperativeId });
  const set = (p: Partial<Destination>) => onChange({ ...value, ...p });
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block text-sm">Emplacement
        <select className="input" value={value.emplacement} onChange={(e) => onChange({ emplacement: e.target.value as Emplacement, lieu: value.lieu })}>
          {(emplacements ?? (Object.keys(EMPLACEMENT) as Emplacement[])).map((k) => <option key={k} value={k}>{EMPLACEMENT[k]}</option>)}
        </select>
      </label>
      {value.emplacement === "ORGANISATION" && (
        <label className="block text-sm">Organisation<select className="input" value={value.organisationId ?? ""} onChange={(e) => set({ organisationId: e.target.value })}><option value="">— Choisir —</option>{ref.data?.organisations.map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}</select></label>
      )}
      {(value.emplacement === "VEHICULE" || value.emplacement === "POINT_VENTE_COOP") && (
        <label className="block text-sm">Coopérative<select className="input" value={value.cooperativeId ?? ""} onChange={(e) => set({ cooperativeId: e.target.value, vehiculeId: null, arretId: null })}><option value="">— Choisir —</option>{ref.data?.cooperatives.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      )}
      {value.emplacement === "VEHICULE" && value.cooperativeId && (
        <label className="block text-sm">Véhicule (bus)<select className="input" value={value.vehiculeId ?? ""} onChange={(e) => set({ vehiculeId: e.target.value })}><option value="">— Choisir —</option>{coop.data?.vehicules.map((v) => <option key={v.id} value={v.id}>{v.numero}</option>)}</select></label>
      )}
      {value.emplacement === "POINT_VENTE_COOP" && value.cooperativeId && (
        <label className="block text-sm">Point de vente (gare, guichet)<select className="input" value={value.arretId ?? ""} onChange={(e) => set({ arretId: e.target.value || null })}><option value="">Non précisé</option>{coop.data?.arrets.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</select></label>
      )}
      {value.emplacement === "POINT_VENTE_PARTENAIRE" && (
        <label className="block text-sm sm:col-span-2">Point de vente du partenaire<select className="input" value={value.pointVenteId ?? ""} onChange={(e) => set({ pointVenteId: e.target.value })}><option value="">— Choisir —</option>{ref.data?.pointsVente.map((p) => <option key={p.id} value={p.id}>{p.partenaire.nom} — {p.nom}{p.ville ? ` (${p.ville})` : ""}</option>)}</select></label>
      )}
      <label className="block text-sm sm:col-span-2">Précision du lieu<input className="input" placeholder="Box n° 4, guichet 2…" value={value.lieu ?? ""} onChange={(e) => set({ lieu: e.target.value })} /></label>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Commandes                                                            */
/* ------------------------------------------------------------------ */

export function CommandesVue({ admin = false, peutAnnuler = false }: { admin?: boolean; peutAnnuler?: boolean }) {
  const [statut, setStatut] = useState<StatutCommande | "">(admin ? "DEMANDEE" : "");
  const [page, setPage] = useState(1);
  const [ouverte, setOuverte] = useState<string | null>(null);
  useEffect(() => setPage(1), [statut]);
  const qs = new URLSearchParams({ page: String(page), ...(statut ? { statut } : {}) });
  const r = useQuery({ queryKey: ["materiel", "commandes", qs.toString()], queryFn: () => api<Paged<Commande> & { parStatut: Partial<Record<StatutCommande, number>> }>(`materiel/commandes?${qs}`), placeholderData: (x) => x });
  return (
    <section className="card">
      <div className="flex flex-wrap gap-2 border-b border-neutral-100 p-3" role="group" aria-label="Statut">
        {(["", "DEMANDEE", "VALIDEE", "LIVREE", "REFUSEE", "ANNULEE"] as const).map((s) => (
          <button key={s || "toutes"} aria-pressed={statut === s} className={statut === s ? "btn-primary px-3 py-1.5" : "btn-ghost px-3 py-1.5"} onClick={() => setStatut(s)}>
            {s ? STATUT_CMD[s][0] : "Toutes"}{s && r.data?.parStatut[s] ? ` (${r.data.parStatut[s]})` : ""}
          </button>
        ))}
      </div>
      <QueryState isLoading={r.isLoading} error={r.error} onRetry={() => r.refetch()} empty={r.data?.items.length === 0} emptyText="Aucune commande.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Commande</th><th>Demandeur</th><th>Articles</th><th>Destination</th><th className="text-right">Montant</th><th>Statut</th></tr></thead>
            <tbody>
              {r.data?.items.map((c) => (
                <tr key={c.id}>
                  <td><button className="font-mono text-sm font-semibold text-brand hover:underline" onClick={() => setOuverte(c.id)}>{c.numero}</button><span className="block text-xs text-neutral-500">{fmt(c.createdAt)}{c.demandeService ? ` · demande ${c.demandeService.numero}` : ""}</span></td>
                  <td className="text-sm">{nomDemandeur(c)}<span className="block text-xs text-neutral-500">{DEMANDEUR[c.demandeur]} · {MODE[c.mode]}</span></td>
                  <td className="text-sm">{c.lignes.map((l) => `${l.quantite} × ${l.article.libelle}`).join(", ")}</td>
                  <td className="max-w-[220px] text-sm">{c.destination}</td>
                  <td className="text-right">{ar(c.montant)}</td>
                  <td><Badge className={STATUT_CMD[c.statut][1]}>{STATUT_CMD[c.statut][0]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {r.data && <Pager page={r.data.page} pageSize={r.data.taille} total={r.data.total} onPage={setPage} />}
      </QueryState>
      {ouverte && <FicheCommande id={ouverte} admin={admin} peutAnnuler={peutAnnuler} onClose={() => setOuverte(null)} />}
    </section>
  );
}

function FicheCommande({ id, admin, peutAnnuler, onClose }: { id: string; admin: boolean; peutAnnuler: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["materiel", "commande", id], queryFn: () => api<Commande>(`materiel/commandes/${id}`) });
  const fait = () => qc.invalidateQueries({ queryKey: ["materiel"] });
  const statut = useMutation({ mutationFn: (v: { statut: "VALIDEE" | "REFUSEE"; motif?: string }) => put(`materiel/commandes/${id}/statut`, v), onSuccess: fait });
  const annuler = useMutation({ mutationFn: () => post(`materiel/commandes/${id}/annuler`, {}), onSuccess: fait });
  const [livrer, setLivrer] = useState(false);
  const c = q.data;
  return (
    <Modal title={c ? `Commande ${c.numero}` : "Commande"} onClose={onClose}>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {c && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2"><Badge className={STATUT_CMD[c.statut][1]}>{STATUT_CMD[c.statut][0]}</Badge><span>{MODE[c.mode]} · {DEMANDEUR[c.demandeur]} : <b>{nomDemandeur(c)}</b></span></div>
            <dl className="grid gap-2 sm:grid-cols-2">
              <div><dt className="text-neutral-500">Destination</dt><dd className="font-medium">{c.destination}</dd></div>
              <div><dt className="text-neutral-500">Vendeur</dt><dd>{c.vendeur ? (c.vendeur.sigle ?? c.vendeur.nom) : "CPP"}</dd></div>
              {c.demandeService && <div><dt className="text-neutral-500">Demande de service</dt><dd>{c.demandeService.numero}</dd></div>}
              {c.commentaire && <div className="sm:col-span-2"><dt className="text-neutral-500">Commentaire</dt><dd>{c.commentaire}</dd></div>}
              {c.motifRefus && <div className="sm:col-span-2"><dt className="text-neutral-500">Motif du refus</dt><dd>{c.motifRefus}</dd></div>}
            </dl>
            <table className="table-base">
              <thead><tr><th>Article</th><th className="text-right">Qté</th><th className="text-right">Livrée</th><th className="text-right">Prix unitaire</th></tr></thead>
              <tbody>{c.lignes.map((l) => <tr key={l.id}><td>{l.article.libelle}</td><td className="text-right">{l.quantite}</td><td className="text-right">{l.livree}</td><td className="text-right">{ar(l.prixUnitaire)}</td></tr>)}</tbody>
            </table>
            <p className="text-right font-semibold">Total : {ar(c.montant)}</p>
            {c.mouvements.length > 0 && (
              <div><h3 className="mb-1 font-semibold">Livraisons</h3><ul className="text-xs text-neutral-600">{c.mouvements.map((m) => <li key={m.id}>{new Date(m.date).toLocaleDateString("fr-FR")} · {m.materiel ? `n° ${m.materiel.numeroSerie}` : `${m.quantite} unité(s)`}{m.reference ? ` · ${m.reference}` : ""}</li>)}</ul></div>
            )}
            {erreur(statut.error ?? annuler.error)}
            <div className="flex flex-wrap justify-end gap-2">
              {admin && c.statut === "DEMANDEE" && !c.demandeService && (
                <>
                  <button className="btn-ghost" onClick={() => { const m = window.prompt("Motif du refus :"); if (m) statut.mutate({ statut: "REFUSEE", motif: m }); }}>Refuser</button>
                  <button className="btn-primary" onClick={() => statut.mutate({ statut: "VALIDEE" })}>Valider</button>
                </>
              )}
              {admin && c.statut === "DEMANDEE" && c.demandeService && <p className="text-xs text-neutral-500">Validée automatiquement quand la gare valide la demande {c.demandeService.numero}.</p>}
              {admin && c.statut === "VALIDEE" && <button className="btn-primary" onClick={() => setLivrer(true)}>Livrer / installer</button>}
              {(admin || peutAnnuler) && !c.demandeService && (c.statut === "DEMANDEE" || (admin && c.statut === "VALIDEE")) && <button className="btn-ghost" onClick={() => window.confirm("Annuler cette commande ?") && annuler.mutate()}>Annuler la commande</button>}
            </div>
            {livrer && <Livraison c={c} onClose={() => setLivrer(false)} />}
          </div>
        )}
      </QueryState>
    </Modal>
  );
}

/** Livraison : choix des unités en stock (numéros de série) ou de la quantité de consommables. */
function Livraison({ c, onClose }: { c: Commande; onClose: () => void }) {
  const qc = useQueryClient();
  const [choix, setChoix] = useState<Record<string, string[]>>({});
  const [quantites, setQuantites] = useState<Record<string, number>>({});
  const [reference, setReference] = useState("");
  const dispo = useQuery({
    queryKey: ["materiel", "dispo", c.id],
    queryFn: async () => Object.fromEntries(await Promise.all(c.lignes.filter((l) => l.article.suiviSerie).map(async (l) => [l.id, (await api<Paged<Materiel>>(`materiel/parc?articleId=${l.articleId}&statut=EN_STOCK&taille=100`)).items] as const))),
  });
  const go = useMutation({
    mutationFn: () => post(`materiel/commandes/${c.id}/livrer`, { reference, lignes: c.lignes.map((l) => ({ ligneId: l.id, materielIds: choix[l.id] ?? [], quantite: quantites[l.id] ?? 0 })) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["materiel"] }); onClose(); },
  });
  return (
    <form className="space-y-3 rounded-xl bg-neutral-50 p-3" onSubmit={(e) => { e.preventDefault(); go.mutate(); }}>
      <h3 className="font-semibold">Livraison vers : {c.destination}</h3>
      {c.lignes.filter((l) => l.livree < l.quantite).map((l) => (
        <fieldset key={l.id}>
          <legend className="text-sm font-semibold">{l.article.libelle} — {l.quantite - l.livree} à livrer</legend>
          {l.article.suiviSerie ? (
            <div className="mt-1 max-h-36 space-y-1 overflow-y-auto">
              {(dispo.data?.[l.id] ?? []).length === 0 && <p className="text-xs text-brand">Aucune unité en stock : enregistrez une entrée.</p>}
              {(dispo.data?.[l.id] ?? []).map((m) => {
                const pris = choix[l.id] ?? [];
                const coche = pris.includes(m.id);
                return (
                  <label key={m.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-brand" checked={coche} disabled={!coche && pris.length >= l.quantite - l.livree} onChange={() => setChoix({ ...choix, [l.id]: coche ? pris.filter((x) => x !== m.id) : [...pris, m.id] })} />
                    <span className="font-mono">{m.numeroSerie}</span> <span className="text-xs text-neutral-500">{m.position}</span>
                  </label>
                );
              })}
            </div>
          ) : (
            <input type="number" min={0} max={l.quantite - l.livree} className="input mt-1 w-32" aria-label={`Quantité de ${l.article.libelle}`} value={quantites[l.id] ?? 0} onChange={(e) => setQuantites({ ...quantites, [l.id]: Number(e.target.value) })} />
          )}
        </fieldset>
      ))}
      <label className="block text-sm">Bon de livraison<input className="input" value={reference} onChange={(e) => setReference(e.target.value)} /></label>
      {erreur(go.error)}
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Fermer</button><button className="btn-primary" disabled={go.isPending}>Livrer et installer</button></div>
    </form>
  );
}

/** Nouvelle commande : partenaire (ses points de vente), organisation (elle-même) ou super admin (tout demandeur). */
export function CommandeForm({ profil, organisationId, onClose }: { profil: "ADMIN" | "PARTENAIRE" | "ORGANISATION"; organisationId?: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const articles = useQuery({ queryKey: ["materiel", "articles"], queryFn: () => api<Article[]>("materiel/articles") });
  const pvs = useQuery({ queryKey: ["materiel", "mes-points-vente"], queryFn: () => api<{ id: string; nom: string; ville: string | null }[]>("materiel/mes-points-vente"), enabled: profil === "PARTENAIRE" });
  const [mode, setMode] = useState<ModeCommande>("VENTE");
  const [demandeur, setDemandeur] = useState("CPP");
  const [dest, setDest] = useState<Destination>(profil === "PARTENAIRE" ? { emplacement: "POINT_VENTE_PARTENAIRE" } : profil === "ORGANISATION" ? { emplacement: "ORGANISATION", organisationId } : { emplacement: "STOCK" });
  const [lignes, setLignes] = useState<{ articleId: string; quantite: number }[]>([{ articleId: "", quantite: 1 }]);
  const [commentaire, setCommentaire] = useState("");
  const go = useMutation({
    mutationFn: () => post("materiel/commandes", { mode, demandeur: profil === "ADMIN" ? demandeur : undefined, destination: dest, lignes: lignes.filter((l) => l.articleId), commentaire }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["materiel"] }); onClose(); },
  });
  const prix = (id: string) => {
    const a = articles.data?.find((x) => x.id === id);
    return mode === "VENTE" ? a?.prixVente : mode === "LOCATION" ? a?.prixLocationMois : 0;
  };
  const total = lignes.reduce((s, l) => s + (prix(l.articleId) ?? 0) * l.quantite, 0);
  return (
    <Modal title="Commander du matériel" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); go.mutate(); }}>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block text-sm">Mode<select className="input" value={mode} onChange={(e) => setMode(e.target.value as ModeCommande)}>{Object.entries(MODE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          {profil === "ADMIN" && <label className="block text-sm">Demandeur<select className="input" value={demandeur} onChange={(e) => setDemandeur(e.target.value)}>{Object.entries(DEMANDEUR).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
        </div>
        {profil === "PARTENAIRE" && (
          <label className="block text-sm">Point de vente<select className="input" required value={dest.pointVenteId ?? ""} onChange={(e) => setDest({ ...dest, pointVenteId: e.target.value })}><option value="">— Choisir —</option>{pvs.data?.map((p) => <option key={p.id} value={p.id}>{p.nom}{p.ville ? ` (${p.ville})` : ""}</option>)}</select></label>
        )}
        {profil === "ADMIN" && <ChoixDestination value={dest} onChange={setDest} />}
        {profil !== "ADMIN" && <label className="block text-sm">Précision du lieu<input className="input" value={dest.lieu ?? ""} onChange={(e) => setDest({ ...dest, lieu: e.target.value })} placeholder="Caisse principale, guichet 2…" /></label>}
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Articles</legend>
          {lignes.map((l, i) => (
            <div key={i} className="flex gap-2">
              <select className="input flex-1" aria-label="Article" value={l.articleId} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, articleId: e.target.value } : x)))}>
                <option value="">— Article —</option>
                {articles.data?.filter((a) => a.actif).map((a) => <option key={a.id} value={a.id}>{a.libelle} · {CATEGORIE[a.categorie]}{a.prixVente ? ` · ${ar(a.prixVente)}` : ""}{a.vendeur ? ` · vendu par ${a.vendeur.sigle ?? a.vendeur.nom}` : ""}</option>)}
              </select>
              <input type="number" min={1} className="input w-20" aria-label="Quantité" value={l.quantite} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, quantite: Math.max(1, Number(e.target.value)) } : x)))} />
            </div>
          ))}
          <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => setLignes([...lignes, { articleId: "", quantite: 1 }])}>+ Ajouter un article</button>
        </fieldset>
        <label className="block text-sm">Commentaire<textarea className="input" rows={2} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} /></label>
        <p className="text-right text-sm">Montant estimé : <b>{ar(total)}</b>{total === 0 && mode === "VENTE" ? " (prix communiqué par CPP)" : ""}</p>
        {erreur(go.error)}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={go.isPending}>Envoyer la commande</button></div>
      </form>
    </Modal>
  );
}

export function statutLibelle(s: Statut) {
  return STATUT[s][0];
}
