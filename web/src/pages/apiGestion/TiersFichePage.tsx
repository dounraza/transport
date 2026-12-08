import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, KeyRound, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { api, del, post } from "../../api";
import { Badge, PageHeader, QueryState } from "../../components/ui";
import { AfficherCle, JournalVue, SyntheseVue, TiersForm } from "./composants";
import { Factures } from "./ApiGestionPage";
import { ar, MODES, nb, TYPE_TIERS, type Tiers } from "./types";

const ONGLETS = [
  ["fiche", "Fiche et accès"],
  ["statistiques", "Statistiques"],
  ["journal", "Journal des appels"],
  ["factures", "Factures"],
] as const;

/** Fiche d'un tiers : informations, accès et tarification, statistiques, journal, factures et actions de gestion. */
export function TiersFichePage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const onglet = ONGLETS.find(([k]) => k === params.get("onglet"))?.[0] ?? "fiche";
  const [edit, setEdit] = useState(false);
  const [cle, setCle] = useState<{ nom: string; cle: string } | null>(null);
  const [err, setErr] = useState("");
  const q = useQuery({ queryKey: ["api-client", id], queryFn: () => api<Tiers>(`admin/api-clients/${id}`) });
  const t = q.data;
  const fait = () => {
    setErr("");
    qc.invalidateQueries({ queryKey: ["api-client", id] });
    qc.invalidateQueries({ queryKey: ["api-clients"] });
  };
  const onError = (e: Error) => setErr(e.message);
  const suspendre = useMutation({ mutationFn: (motif: string) => post(`admin/api-clients/${id}/suspendre`, { motif }), onSuccess: fait, onError });
  const reactiver = useMutation({ mutationFn: () => post(`admin/api-clients/${id}/reactiver`, {}), onSuccess: fait, onError });
  const regenerer = useMutation({ mutationFn: () => post<Tiers & { cle: string }>(`admin/api-clients/${id}/regenerer`, {}), onSuccess: (r) => { fait(); setCle({ nom: r.nom, cle: r.cle }); }, onError });
  const supprimer = useMutation({ mutationFn: () => del(`admin/api-clients/${id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["api-clients"] }); nav("/admin/api?onglet=tiers"); }, onError });

  return (
    <>
      <Link to="/admin/api?onglet=tiers" className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"><ArrowLeft className="h-4 w-4" /> Gestion des API</Link>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {t && (
          <>
            <PageHeader
              title={t.nom}
              subtitle={`${TYPE_TIERS[t.type]} · clé cpp_${t.prefixe}_•••• · créé le ${new Date(t.createdAt).toLocaleDateString("fr-FR")}${t.creePar ? ` par ${t.creePar}` : ""}`}
              actions={
                <div className="flex flex-wrap gap-2">
                  <button className="btn-ghost" onClick={() => setEdit(true)}><Pencil className="h-4 w-4" /> Modifier</button>
                  <button className="btn-ghost" disabled={regenerer.isPending} onClick={() => window.confirm(`Générer une nouvelle clé pour ${t.nom} ? L'ancienne cessera de fonctionner immédiatement.`) && regenerer.mutate()}><KeyRound className="h-4 w-4" /> Nouvelle clé</button>
                  {t.actif ? (
                    <button className="btn-ghost" onClick={() => { const m = window.prompt(`Motif de la suspension de ${t.nom} (communiqué au tiers) :`); if (m) suspendre.mutate(m); }}><Pause className="h-4 w-4" /> Suspendre</button>
                  ) : (
                    <button className="btn-primary" onClick={() => reactiver.mutate()}><Play className="h-4 w-4" /> Réactiver</button>
                  )}
                  {t._count.reservations === 0 && t._count.factures === 0 && <button className="btn-ghost text-brand" onClick={() => window.confirm(`Supprimer définitivement ${t.nom} et son journal d'appels ?`) && supprimer.mutate()}><Trash2 className="h-4 w-4" /> Supprimer</button>}
                </div>
              }
            />
            {!t.actif && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Accès suspendu{t.motifSuspension ? ` : ${t.motifSuspension}` : ""}. Les appels reçoivent une erreur 403.</p>}
            {err && <p role="alert" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
            <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
              <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
                {ONGLETS.map(([k, l]) => (
                  <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setParams({ onglet: k }, { replace: true })} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>
                ))}
              </div>
            </nav>
            <div role="tabpanel">
              {onglet === "fiche" && <Fiche t={t} />}
              {onglet === "statistiques" && <SyntheseVue clientId={t.id} />}
              {onglet === "journal" && <JournalVue clientId={t.id} />}
              {onglet === "factures" && <Factures clientId={t.id} />}
            </div>
            {edit && <TiersForm t={t} onClose={() => setEdit(false)} />}
          </>
        )}
      </QueryState>
      {cle && <AfficherCle {...cle} onClose={() => setCle(null)} />}
    </>
  );
}

function Ligne({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 py-2 text-sm">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

function Fiche({ t }: { t: Tiers }) {
  const gratuit = !t.forfaitMensuel && !t.prixMilleAppels && !t.prixReservation && !t.commissionPct;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card p-5">
        <h3 className="mb-2 font-semibold">Contact</h3>
        <dl className="divide-y divide-neutral-100">
          <Ligne label="Statut">{t.actif ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Actif</Badge> : <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">Suspendu</Badge>}</Ligne>
          <Ligne label="Contact">{t.contactNom ?? "—"}</Ligne>
          <Ligne label="Email">{t.contactEmail ? <a className="text-brand hover:underline" href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> : "—"}</Ligne>
          <Ligne label="Téléphone">{t.contactTelephone ?? "—"}</Ligne>
          <Ligne label="Site">{t.siteUrl ? <a className="text-brand hover:underline" href={t.siteUrl} target="_blank" rel="noreferrer noopener">{t.siteUrl.replace(/^https?:\/\//, "")}</a> : "—"}</Ligne>
          <Ligne label="Appels (total)">{nb(t.appels)}</Ligne>
          <Ligne label="Dernier appel">{t.dernierAppel ? new Date(t.dernierAppel).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "jamais"}</Ligne>
          <Ligne label="Réservations (total)">{nb(t._count.reservations)}</Ligne>
        </dl>
        {t.notes && <p className="mt-3 whitespace-pre-line rounded-lg bg-neutral-50 p-3 text-sm text-neutral-700">{t.notes}</p>}
      </section>
      <section className="card p-5">
        <h3 className="mb-2 font-semibold">Accès et limites</h3>
        <dl className="divide-y divide-neutral-100">
          <Ligne label="Coopératives">{t.cooperatives?.length ? t.cooperatives.map((c) => c.name).join(", ") : "Toutes"}</Ligne>
          <Ligne label="Appels par minute">{nb(t.limiteMinute)}</Ligne>
          <Ligne label="Quota par jour">{t.quotaJour ? nb(t.quotaJour) : "illimité"}</Ligne>
          <Ligne label="Adresses IP">{t.ipAutorisees.length ? <span className="font-mono text-xs">{t.ipAutorisees.join(", ")}</span> : "toutes"}</Ligne>
          <Ligne label="Modes de paiement">{t.modesPaiement.length ? t.modesPaiement.map((m) => MODES[m]).join(", ") : "ceux de la coopérative"}</Ligne>
        </dl>
      </section>
      <section className="card p-5">
        <h3 className="mb-2 font-semibold">Tarification</h3>
        {gratuit ? <p className="text-sm text-neutral-600">Accès gratuit.</p> : (
          <dl className="divide-y divide-neutral-100">
            <Ligne label="Forfait mensuel">{ar(t.forfaitMensuel)}</Ligne>
            <Ligne label="Appels inclus / mois">{nb(t.appelsInclus)}</Ligne>
            <Ligne label="1 000 appels au-delà">{ar(t.prixMilleAppels)}</Ligne>
            <Ligne label="Par réservation confirmée">{ar(t.prixReservation)}</Ligne>
            <Ligne label="Commission sur les ventes">{t.commissionPct.toLocaleString("fr-FR")} %</Ligne>
          </dl>
        )}
        <p className="mt-3 text-xs text-neutral-500">Le coût du mois et sa projection se suivent dans l'onglet Statistiques et dans Gestion des API → Facturation.</p>
      </section>
    </div>
  );
}
