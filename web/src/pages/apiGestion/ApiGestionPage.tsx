import { Fragment, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Download, Plus, Search } from "lucide-react";
import { api, post, put } from "../../api";
import { Badge, PageHeader, Pager, QueryState, useDebounced } from "../../components/ui";
import { AfficherCle, Console, DOC, JournalVue, Kpi, SyntheseVue, TiersForm } from "./composants";
import { ar, moisLibelle, nb, STATUT_FACTURE, TYPE_TIERS, type Facture, type LigneCout, type StatutFacture, type Tiers, type Usage } from "./types";

const ONGLETS = [
  ["tableau", "Tableau de bord"],
  ["tiers", "Tiers"],
  ["journal", "Journal des appels"],
  ["facturation", "Facturation"],
  ["documentation", "Documentation"],
] as const;

/** Gestion des API (super admin) : rapports, statistiques, tiers, journal, coût et facturation, documentation. */
export function ApiGestionPage() {
  const [params, setParams] = useSearchParams();
  const onglet = ONGLETS.find(([k]) => k === params.get("onglet"))?.[0] ?? "tableau";
  const [nouveau, setNouveau] = useState(false);
  const [cle, setCle] = useState<{ nom: string; cle: string } | null>(null);
  return (
    <>
      <PageHeader
        title="Gestion des API"
        subtitle="Sites et applications tiers qui réservent sur les départs des coopératives : usage, coût et facturation"
        actions={<button className="btn-primary" onClick={() => setNouveau(true)}><Plus className="h-4 w-4" /> Nouveau tiers</button>}
      />
      <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
        <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
          {ONGLETS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setParams({ onglet: k }, { replace: true })} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>
          ))}
        </div>
      </nav>
      <div role="tabpanel">
        {onglet === "tableau" && <SyntheseVue />}
        {onglet === "tiers" && <TiersListe />}
        {onglet === "journal" && <JournalVue />}
        {onglet === "facturation" && <Facturation />}
        {onglet === "documentation" && (
          <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
            <section className="card p-5">
              <h3 className="mb-2 font-semibold">API publique de réservation v1</h3>
              <p className="mb-3 text-sm text-neutral-600">Disponibilités calculées sur le planning du jour demandé (places du véhicule ou du modèle prévu, moins les places réservées). Tarifs de la matrice de la ligne (enfant, standard, haute saison) et supplément premium. Un tiers ne voit que les coopératives autorisées et que ses propres réservations.</p>
              <pre className="overflow-x-auto whitespace-pre rounded-lg bg-neutral-900 p-3 text-[11px] leading-relaxed text-neutral-100">{DOC}</pre>
            </section>
            <Console />
          </div>
        )}
      </div>
      {nouveau && <TiersForm t={null} onClose={() => setNouveau(false)} onCle={setCle} />}
      {cle && <AfficherCle {...cle} onClose={() => setCle(null)} />}
    </>
  );
}

/* ------------------------------------------------------------------ */

function EtatTiers({ t }: { t: Pick<Tiers, "actif" | "motifSuspension"> }) {
  return t.actif ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Actif</Badge> : <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">{t.motifSuspension ? "Suspendu" : "Désactivé"}</Badge>;
}

function TiersListe() {
  const [saisie, setSaisie] = useState("");
  const q = useDebounced(saisie.trim());
  const [etat, setEtat] = useState("");
  const r = useQuery({ queryKey: ["api-clients", q, etat], queryFn: () => api<Tiers[]>(`admin/api-clients?${new URLSearchParams({ ...(q ? { q } : {}), ...(etat ? { etat } : {}) })}`), placeholderData: (x) => x });
  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 p-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Rechercher un tiers</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="Nom, contact ou début de clé" value={saisie} onChange={(e) => setSaisie(e.target.value)} />
        </label>
        <select className="input w-auto" aria-label="État" value={etat} onChange={(e) => setEtat(e.target.value)}>
          <option value="">Tous</option>
          <option value="actif">Actifs</option>
          <option value="suspendu">Suspendus</option>
        </select>
      </div>
      <QueryState isLoading={r.isLoading} error={r.error} onRetry={() => r.refetch()} empty={r.data?.length === 0} emptyText="Aucun tiers. Créez-en un avec « Nouveau tiers ».">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr><th>Tiers</th><th>Clé</th><th>Coopératives</th><th className="text-right">Appels du mois</th><th className="text-right">Réservations</th><th className="text-right">Ventes</th><th className="text-right">Coût du mois</th><th>État</th></tr>
            </thead>
            <tbody>
              {r.data?.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link className="font-semibold text-brand hover:underline" to={`/admin/api/tiers/${t.id}`}>{t.nom}</Link>
                    <p className="text-xs text-neutral-500">{TYPE_TIERS[t.type]}{t.contactNom ? ` · ${t.contactNom}` : ""}</p>
                  </td>
                  <td className="font-mono text-xs">cpp_{t.prefixe}_••••<span className="block font-sans text-neutral-500">{t.dernierAppel ? `dernier appel ${new Date(t.dernierAppel).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}` : "jamais utilisée"}</span></td>
                  <td className="text-xs">{t.cooperativeIds.length ? `${t.cooperativeIds.length} coopérative(s)` : "Toutes"}</td>
                  <td className="text-right">{nb(t.mois?.appels ?? 0)}{(t.mois?.erreurs ?? 0) > 0 && <span className="block text-xs text-brand">{nb(t.mois!.erreurs)} erreurs</span>}</td>
                  <td className="text-right">{nb(t.mois?.reservations ?? 0)}</td>
                  <td className="text-right">{ar(t.mois?.ca ?? 0)}</td>
                  <td className="text-right font-semibold">{ar(t.mois?.cout ?? 0)}<span className="block text-xs font-normal text-neutral-500">projeté {ar(t.mois?.projection ?? 0)}</span></td>
                  <td><EtatTiers t={t} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </section>
  );
}

/* ------------------------------------------------------------------ */

interface LigneFacturation { client: { id: string; nom: string; actif: boolean; type: string; contactEmail: string | null }; usage: Usage; detail: LigneCout[]; total: number; projection: number; facture: Facture | null }
interface Facturation { mois: string; enCours: boolean; termine: boolean; lignes: LigneFacturation[]; totaux: { potentiel: number; projection: number; facture: number; encaisse: number; aFacturer: number } }

const moisDecale = (m: string, n: number) => {
  const [a, b] = m.split("-").map(Number);
  return new Date(Date.UTC(a, b - 1 + n, 1)).toISOString().slice(0, 7);
};

export function Facturation() {
  const qc = useQueryClient();
  const [mois, setMois] = useState(() => new Date().toISOString().slice(0, 7));
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const q = useQuery({ queryKey: ["api-gestion", "facturation", mois], queryFn: () => api<Facturation>(`admin/api/facturation?mois=${mois}`), placeholderData: (x) => x });
  const rafraichir = () => {
    setErr("");
    qc.invalidateQueries({ queryKey: ["api-gestion"] });
  };
  const emettre = useMutation({ mutationFn: (clientId: string) => post("admin/api/factures", { clientId, mois }), onSuccess: rafraichir, onError: (e: Error) => setErr(e.message) });
  const d = q.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-ghost px-3 py-1.5" onClick={() => setMois(moisDecale(mois, -1))} aria-label="Mois précédent">‹</button>
        <input type="month" className="input w-auto" aria-label="Mois" value={mois} max={new Date().toISOString().slice(0, 7)} onChange={(e) => e.target.value && setMois(e.target.value)} />
        <button className="btn-ghost px-3 py-1.5" disabled={mois >= new Date().toISOString().slice(0, 7)} onClick={() => setMois(moisDecale(mois, 1))} aria-label="Mois suivant">›</button>
        <span className="text-sm font-semibold capitalize">{moisLibelle(mois)}</span>
        <a className="btn-ghost ml-auto" href={`/api/admin/api/rapport.csv?mois=${mois}`}><Download className="h-4 w-4" /> Rapport CSV</a>
      </div>
      {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {d && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi label={d.enCours ? "Coût à date" : "Coût du mois"} valeur={ar(d.totaux.potentiel)} sous={d.enCours ? `projection fin de mois ${ar(d.totaux.projection)}` : undefined} ton="ok" />
              <Kpi label="Facturé" valeur={ar(d.totaux.facture)} />
              <Kpi label="Encaissé" valeur={ar(d.totaux.encaisse)} />
              <Kpi label="Tiers à facturer" valeur={nb(d.totaux.aFacturer)} sous={d.termine ? "mois terminé" : "facturation possible après la fin du mois"} ton={d.termine && d.totaux.aFacturer ? "alerte" : undefined} />
            </div>
            <section className="card">
              <h3 className="border-b border-neutral-100 px-5 py-3 font-semibold">Coût par tiers</h3>
              {d.lignes.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucun tiers sur ce mois.</p> : (
                <div className="overflow-x-auto">
                  <table className="table-base">
                    <thead><tr><th /><th>Tiers</th><th className="text-right">Appels</th><th className="text-right">Réserv.</th><th className="text-right">Ventes</th><th className="text-right">Coût</th>{d.enCours && <th className="text-right">Projection</th>}<th>Facture</th><th /></tr></thead>
                    <tbody>
                      {d.lignes.map((l) => (
                        <Fragment key={l.client.id}>
                          <tr>
                            <td><button aria-label={ouvert === l.client.id ? "Masquer le détail" : "Voir le détail"} aria-expanded={ouvert === l.client.id} onClick={() => setOuvert(ouvert === l.client.id ? null : l.client.id)}>{ouvert === l.client.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</button></td>
                            <td><Link className="font-semibold text-brand hover:underline" to={`/admin/api/tiers/${l.client.id}`}>{l.client.nom}</Link>{!l.client.actif && <span className="ml-1 text-xs text-neutral-500">(suspendu)</span>}</td>
                            <td className="text-right">{nb(l.usage.appels)}</td>
                            <td className="text-right">{nb(l.usage.reservations)}</td>
                            <td className="text-right">{ar(l.usage.ca)}</td>
                            <td className="text-right font-semibold">{ar(l.total)}</td>
                            {d.enCours && <td className="text-right text-neutral-600">{ar(l.projection)}</td>}
                            <td>{l.facture ? <span className="text-sm"><Badge className={STATUT_FACTURE[l.facture.statut][1]}>{STATUT_FACTURE[l.facture.statut][0]}</Badge> <span className="font-mono text-xs">{l.facture.numero}</span></span> : <span className="text-xs text-neutral-500">—</span>}</td>
                            <td className="text-right">
                              {d.termine && l.total > 0 && (!l.facture || l.facture.statut === "ANNULEE") && (
                                <button className="btn-primary px-3 py-1" disabled={emettre.isPending} onClick={() => window.confirm(`Émettre la facture de ${l.client.nom} pour ${moisLibelle(mois)} : ${ar(l.total)} ?`) && emettre.mutate(l.client.id)}>Émettre</button>
                              )}
                            </td>
                          </tr>
                          {ouvert === l.client.id && (
                            <tr className="bg-neutral-50">
                              <td />
                              <td colSpan={d.enCours ? 8 : 7}>
                                {l.detail.length === 0 ? <p className="text-sm text-neutral-500">Accès gratuit ou aucune activité facturable.</p> : (
                                  <ul className="space-y-0.5 text-sm">
                                    {l.detail.map((x) => <li key={x.code} className="flex justify-between gap-4"><span>{x.libelle}{x.code !== "FORFAIT" && x.code !== "COMMISSION" ? ` : ${nb(x.quantite)} × ${ar(x.prixUnitaire)}` : x.code === "COMMISSION" ? ` sur ${ar(x.quantite)}` : ""}</span><b>{ar(x.montant)}</b></li>)}
                                  </ul>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </QueryState>
      <Factures />
    </div>
  );
}

export function Factures({ clientId }: { clientId?: string }) {
  const qc = useQueryClient();
  const [statut, setStatut] = useState<StatutFacture | "">("");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [statut]);
  const qs = new URLSearchParams({ page: String(page), ...(statut ? { statut } : {}), ...(clientId ? { clientId } : {}) });
  const q = useQuery({ queryKey: ["api-gestion", "factures", qs.toString()], queryFn: () => api<{ total: number; page: number; taille: number; items: Facture[]; resume: Partial<Record<StatutFacture, { nombre: number; montant: number }>> }>(`admin/api/factures?${qs}`), placeholderData: (x) => x });
  const [err, setErr] = useState("");
  const maj = useMutation({
    mutationFn: (v: { id: string; statut: StatutFacture; reference?: string }) => put(`admin/api/factures/${v.id}`, v),
    onSuccess: () => {
      setErr("");
      qc.invalidateQueries({ queryKey: ["api-gestion"] });
    },
    onError: (e: Error) => setErr(e.message),
  });
  const payer = (f: Facture) => {
    const reference = window.prompt(`Référence du paiement de ${f.numero} (${ar(f.montant)}) :`);
    if (reference) maj.mutate({ id: f.id, statut: "PAYEE", reference });
  };
  const r = q.data?.resume;
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <h3 className="font-semibold">Factures</h3>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {r && (["EMISE", "PAYEE"] as const).map((s) => r[s] && <span key={s}>{STATUT_FACTURE[s][0]} : <b>{ar(r[s]!.montant)}</b> ({r[s]!.nombre})</span>)}
          <select className="input w-auto py-1.5" aria-label="Statut des factures" value={statut} onChange={(e) => setStatut(e.target.value as StatutFacture | "")}>
            <option value="">Toutes</option>
            <option value="EMISE">Émises (à payer)</option>
            <option value="PAYEE">Payées</option>
            <option value="ANNULEE">Annulées</option>
          </select>
        </div>
      </div>
      {err && <p role="alert" className="mx-5 mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.items.length === 0} emptyText="Aucune facture.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Numéro</th>{!clientId && <th>Tiers</th>}<th>Mois</th><th className="text-right">Montant</th><th>Échéance</th><th>Statut</th><th /></tr></thead>
            <tbody>
              {q.data?.items.map((f) => (
                <tr key={f.id}>
                  <td className="font-mono text-xs">{f.numero}</td>
                  {!clientId && <td>{f.client && <Link className="text-brand hover:underline" to={`/admin/api/tiers/${f.client.id}`}>{f.client.nom}</Link>}</td>}
                  <td className="capitalize">{moisLibelle(f.periode)}</td>
                  <td className="text-right font-semibold">{ar(f.montant)}</td>
                  <td className={f.enRetard ? "font-semibold text-brand" : ""}>{f.echeance ? new Date(f.echeance).toLocaleDateString("fr-FR") : "—"}{f.enRetard && " · en retard"}</td>
                  <td><Badge className={STATUT_FACTURE[f.statut][1]}>{STATUT_FACTURE[f.statut][0]}</Badge>{f.reference && <span className="block text-xs text-neutral-500">{f.reference}</span>}</td>
                  <td className="whitespace-nowrap text-right text-sm">
                    {f.statut === "EMISE" && <button className="font-semibold text-brand hover:underline" onClick={() => payer(f)}>Payée</button>}
                    {f.statut === "PAYEE" && <button className="font-semibold text-neutral-600 hover:underline" onClick={() => window.confirm("Annuler l'enregistrement du paiement ?") && maj.mutate({ id: f.id, statut: "EMISE" })}>Paiement erroné</button>}
                    {f.statut !== "ANNULEE" && <button className="ml-3 font-semibold text-neutral-600 hover:underline" onClick={() => window.confirm(`Annuler la facture ${f.numero} ? Une nouvelle pourra être émise.`) && maj.mutate({ id: f.id, statut: "ANNULEE" })}>Annuler</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {q.data && <Pager page={q.data.page} pageSize={q.data.taille} total={q.data.total} onPage={setPage} />}
      </QueryState>
    </section>
  );
}
