import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Handshake, Plus, Printer, ShieldCheck } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, QueryState, TexteLong } from "../../components/ui";
import { AGREMENT, ar, fmtDate, OP_COLOR, OP_TYPE, type AgrementStatut, type OpType } from "./types";

/* ================================================================== */
/* Accords de distribution                                              */
/* ================================================================== */

interface Accord {
  id: string; libelle: string; description: string | null; dateDebut: string | null; dateFin: string | null; actif: boolean;
  partenaire: { id: string; nom: string; couleur: string }; organisation: { id: string; nom: string; sigle: string | null; type: string; maisonMere: { id: string; nom: string; sigle: string | null } | null };
  mandataire: { id: string; nom: string; sigle: string | null } | null; agrementStatut: AgrementStatut; agrementReference: string | null; commissionCoopPar: "PARTENAIRE" | "MANDATAIRE";
  operations: { id: string; libelle: string; type: OpType; prix: number; prixReference: number | null; modeCalcul: "DEDUITES" | "AJOUTEES"; comIntermediaireMode: "POURCENTAGE" | "MONTANT_FIXE"; comIntermediaire: number; actif: boolean }[];
  cooperatives: number; ventes: { nombre: number; montant: number; commissionOrganisation: number };
}

/** Accords partenaire × organisation centralisatrice : offres réservées aux coopératives de l'organisation. */
export function AccordsView({ partenaireId, titre = "Accords de distribution" }: { partenaireId?: string; titre?: string }) {
  const { user } = useAuth();
  const admin = user?.role === "ADMIN";
  const q = useQuery({ queryKey: ["services", "accords"], queryFn: () => api<Accord[]>("services/accords") });
  const [edit, setEdit] = useState<Accord | "new" | null>(null);
  const list = (q.data ?? []).filter((a) => !partenaireId || a.partenaire.id === partenaireId);
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <h2 className="flex items-center gap-2 font-semibold"><Handshake className="h-4 w-4" /> {titre}</h2>
        {admin && partenaireId && <button className="btn-primary" onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Nouvel accord</button>}
      </div>
      <p className="px-5 pt-3 text-sm text-neutral-500">CPP confie à une organisation centralisatrice (gare, collectif…) la diffusion des offres du partenaire : ces offres ne sont proposées qu'aux coopératives rattachées à l'organisation, qui touche une prime sur chaque vente.</p>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={list.length === 0} emptyText="Aucun accord de distribution.">
        <ul className="divide-y divide-neutral-100">
          {list.map((a) => (
            <li key={a.id} className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{a.libelle} {!a.actif && <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactif</Badge>}</p>
                  <p className="text-sm text-neutral-600"><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: a.partenaire.couleur }} />{a.partenaire.nom} × {a.organisation.nom} · {a.cooperatives} coopérative(s) couverte(s){a.dateDebut || a.dateFin ? ` · du ${fmtDate(a.dateDebut)} au ${fmtDate(a.dateFin)}` : ""}</p>
                  {a.organisation.maisonMere && <p className="text-xs text-neutral-500">{a.organisation.nom} est détenue par {a.organisation.maisonMere.nom}.</p>}
                  {a.mandataire && (
                    <p className="mt-1 text-sm">
                      Intermédiaire agréé : <strong>{a.mandataire.nom}</strong>{" "}
                      <Badge className={a.agrementStatut === "AGREE" ? "bg-green-50 text-green-700 ring-green-600/20" : a.agrementStatut === "SUSPENDU" ? "bg-red-50 text-red-700 ring-red-600/20" : "bg-amber-50 text-amber-700 ring-amber-600/20"}>{AGREMENT[a.agrementStatut]}{a.agrementReference ? ` · ${a.agrementReference}` : ""}</Badge>
                      <span className="block text-xs text-neutral-500">Il établit les contrats, reçoit les commissions et reverse la redevance système à CPP. Les coopératives sont rémunérées par <strong>{a.commissionCoopPar === "PARTENAIRE" ? a.partenaire.nom : a.mandataire.nom}</strong>.</span>
                    </p>
                  )}
                  <TexteLong texte={a.description} />
                </div>
                <div className="flex items-center gap-3 text-right text-sm">
                  <div><p className="font-bold">{a.ventes.nombre}</p><p className="text-xs text-neutral-500">ventes</p></div>
                  <div><p className="font-bold">{ar(a.ventes.montant)}</p><p className="text-xs text-neutral-500">montant</p></div>
                  <div><p className="font-bold text-green-700">{ar(a.ventes.commissionOrganisation)}</p><p className="text-xs text-neutral-500">primes {a.organisation.sigle ?? "organisation"}</p></div>
                  {admin && <button className="text-sm font-semibold text-brand hover:underline" onClick={() => setEdit(a)}>Modifier</button>}
                </div>
              </div>
              {a.operations.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {a.operations.map((o) => (
                    <li key={o.id} className="rounded-lg bg-neutral-50 px-3 py-1.5 text-xs">
                      <Badge className={OP_COLOR[o.type]}>{OP_TYPE[o.type]}</Badge> <strong>{o.libelle}</strong> · {o.prixReference && <s className="text-neutral-400">{ar(o.prixReference)}</s>} {ar(o.prix)} · prime {o.comIntermediaireMode === "POURCENTAGE" ? `${o.comIntermediaire} %` : ar(o.comIntermediaire)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </QueryState>
      {edit && partenaireId && <AccordForm partenaireId={partenaireId} a={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </section>
  );
}

function AccordForm({ partenaireId, a, onClose }: { partenaireId: string; a: Accord | null; onClose: () => void }) {
  const qc = useQueryClient();
  const orgs = useQuery({ queryKey: ["organisations"], queryFn: () => api<{ id: string; nom: string; sigle: string | null }[]>("organisations") });
  const [f, setF] = useState({ commissionCoopPar: a?.commissionCoopPar ?? ("MANDATAIRE" as "PARTENAIRE" | "MANDATAIRE"), mandataireId: a?.mandataire?.id ?? "", agrementStatut: a?.agrementStatut ?? ("EN_COURS" as AgrementStatut), agrementReference: a?.agrementReference ?? "", organisationId: a?.organisation.id ?? "", libelle: a?.libelle ?? "", description: a?.description ?? "", dateDebut: a?.dateDebut?.slice(0, 10) ?? "", dateFin: a?.dateFin?.slice(0, 10) ?? "", actif: a?.actif ?? true });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => { const b = { ...f, partenaireId, description: f.description || null, dateDebut: f.dateDebut || null, dateFin: f.dateFin || null, mandataireId: f.mandataireId || null, agrementReference: f.agrementReference || null }; return a ? put(`services/accords/${a.id}`, b) : post("services/accords", b); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title={a ? "Modifier l'accord" : "Nouvel accord de distribution"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <label className="block text-sm">Organisation centralisatrice<select className="input mt-1" value={f.organisationId} onChange={(e) => setF({ ...f, organisationId: e.target.value })} required disabled={!!a}><option value="">— Choisir —</option>{orgs.data?.map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}</select></label>
        <fieldset className="rounded-xl bg-indigo-50 p-3">
          <legend className="px-1 text-sm font-semibold">Intermédiaire agréé (facultatif)</legend>
          <select className="input" aria-label="Intermédiaire agréé" value={f.mandataireId} onChange={(e) => setF({ ...f, mandataireId: e.target.value })}><option value="">Aucun — commissions versées directement</option>{orgs.data?.map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}</select>
          {f.mandataireId && (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className="text-xs">Agrément<select className="input py-1" value={f.agrementStatut} onChange={(e) => setF({ ...f, agrementStatut: e.target.value as AgrementStatut })}>{(Object.keys(AGREMENT) as AgrementStatut[]).map((k) => <option key={k} value={k}>{AGREMENT[k]}</option>)}</select></label>
              <label className="text-xs">N° d'agrément<input className="input py-1" value={f.agrementReference} onChange={(e) => setF({ ...f, agrementReference: e.target.value })} /></label>
              <label className="text-xs sm:col-span-2">Rémunération des coopératives versée par<select className="input py-1" value={f.commissionCoopPar} onChange={(e) => setF({ ...f, commissionCoopPar: e.target.value as "PARTENAIRE" | "MANDATAIRE" })}><option value="MANDATAIRE">l'intermédiaire agréé</option><option value="PARTENAIRE">le partenaire (assureur)</option></select></label>
            </div>
          )}
          <p className="mt-1 text-xs text-indigo-800">L'intermédiaire établit les contrats, reçoit toutes les commissions, rémunère les coopératives et reverse la redevance système à CPP.</p>
        </fieldset>
        <label className="block text-sm">Libellé<input className="input mt-1" value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} required /></label>
        <label className="block text-sm">Description<textarea className="input mt-1" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Du<input type="date" className="input mt-1" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} /></label>
          <label className="text-sm">Au<input type="date" className="input mt-1" value={f.dateFin} onChange={(e) => setF({ ...f, dateFin: e.target.value })} /></label>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Accord actif</label>
        <p className="text-xs text-neutral-500">Rattachez ensuite les offres à cet accord dans le formulaire de l'opération (section « Distribution »).</p>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Relevés mensuels de commissions                                      */
/* ================================================================== */

interface Releve {
  mois: string;
  totaux: { aRecevoir?: number; aPayer?: number; total?: number; regle: number };
  lignes: {
    partenaireId: string; partenaire: string; debiteur: string; creancier: string; debiteurNom: string; creancierNom: string; montant: number;
    sens: "A_RECEVOIR" | "A_PAYER" | null; peutConfirmer: boolean;
    details: { motif: string; nombre: number; montant: number }[];
    reglement: { montant: number; reference: string | null; regleLe: string; reglePar: string | null; complet: boolean } | null;
  }[];
}

/** Qui doit quoi à qui ce mois-ci, selon le lieu d'encaissement ; le bénéficiaire confirme la réception. */
export function RelevesView({ partenaireId }: { partenaireId?: string }) {
  const { user } = useAuth();
  const [mois, setMois] = useState(new Date().toISOString().slice(0, 7));
  const qc = useQueryClient();
  const params = new URLSearchParams({ mois, ...(partenaireId && user?.role === "ADMIN" ? { partenaireId } : {}) });
  const q = useQuery({ queryKey: ["services", "releves", params.toString()], queryFn: () => api<Releve>(`services/releves?${params}`) });
  const [confirme, setConfirme] = useState<Releve["lignes"][number] | null>(null);
  const [ref, setRef] = useState("");
  const [err, setErr] = useState("");
  const regler = useMutation({
    mutationFn: (l: Releve["lignes"][number]) => post("services/releves/regler", { partenaireId: l.partenaireId, mois, debiteur: l.debiteur, creancier: l.creancier, reference: ref || null }),
    onSuccess: () => { setConfirme(null); setRef(""); qc.invalidateQueries({ queryKey: ["services", "releves"] }); },
    onError: (e: Error) => setErr(e.message),
  });
  const lignes = (q.data?.lignes ?? []).filter((l) => !partenaireId || l.partenaireId === partenaireId);
  const t = q.data?.totaux;
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <h2 className="font-semibold">Relevé de commissions</h2>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">Mois<input type="month" className="input py-1.5" value={mois} onChange={(e) => e.target.value && setMois(e.target.value)} /></label>
          <button className="btn-ghost" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</button>
        </div>
      </div>
      <p className="px-5 pt-3 text-sm text-neutral-500">Payé en agence : le partenaire doit les commissions. Payé en ligne : CPP doit le net et les commissions. Payé en caisse : la caisse garde sa commission et doit le reste. Assurance voyageur : la coopérative qui a vendu doit les parts du partenaire, de la gare et de CPP.</p>
      {t && (
        <div className="flex flex-wrap gap-6 px-5 py-3 text-sm">
          {t.aRecevoir != null && <span>À recevoir : <strong className="text-green-700">{ar(t.aRecevoir)}</strong></span>}
          {t.aPayer != null && <span>À payer : <strong className="text-brand">{ar(t.aPayer)}</strong></span>}
          {t.total != null && <span>Total des flux : <strong>{ar(t.total)}</strong></span>}
          <span>Réglé : <strong>{ar(t.regle)}</strong></span>
        </div>
      )}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={lignes.length === 0} emptyText="Aucune commission sur ce mois.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Partenaire</th><th>Débiteur</th><th>Bénéficiaire</th><th>Détail</th><th className="text-right">Montant</th><th>État</th></tr></thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={`${l.partenaireId}${l.debiteur}${l.creancier}`}>
                  <td>{l.partenaire}</td>
                  <td>{l.debiteurNom}{l.sens === "A_PAYER" && <Badge className="ml-1 bg-red-50 text-red-700 ring-red-600/20">vous</Badge>}</td>
                  <td>{l.creancierNom}{l.sens === "A_RECEVOIR" && <Badge className="ml-1 bg-green-50 text-green-700 ring-green-600/20">vous</Badge>}</td>
                  <td className="min-w-[220px] whitespace-normal text-xs text-neutral-600">{l.details.map((d) => <p key={d.motif}>{d.motif} · {d.nombre} · {ar(d.montant)}</p>)}</td>
                  <td className="text-right font-semibold">{ar(l.montant)}</td>
                  <td>
                    {l.reglement?.complet ? (
                      <span className="text-xs text-green-700"><CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />Réglé le {fmtDate(l.reglement.regleLe)}{l.reglement.reference ? ` · ${l.reglement.reference}` : ""}</span>
                    ) : l.peutConfirmer ? (
                      <button className="btn-ghost px-2 py-1 text-xs" onClick={() => { setErr(""); setConfirme(l); }}>{l.reglement ? "Compléter" : "Confirmer la réception"}</button>
                    ) : (
                      <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20">{l.reglement ? `Partiel (${ar(l.reglement.montant)})` : "À régler"}</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
      {confirme && (
        <Modal title="Confirmer la réception du règlement" onClose={() => setConfirme(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); regler.mutate(confirme); }}>
            <p className="text-sm">{confirme.debiteurNom} → {confirme.creancierNom} : <strong>{ar(confirme.montant)}</strong> ({mois}).</p>
            <label className="block text-sm">Référence du règlement (virement, Mobile Money, reçu)<input className="input mt-1" value={ref} onChange={(e) => setRef(e.target.value)} /></label>
            {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setConfirme(null)}>Annuler</button><button className="btn-primary" disabled={regler.isPending}>Confirmer</button></div>
          </form>
        </Modal>
      )}
    </section>
  );
}

/* ================================================================== */
/* Bordereau des voyageurs assurés                                      */
/* ================================================================== */

interface Bordereau { date: string; total: number; prime: number; departs: { departId: string; heure: string | null; ligne: string; vehicule: string | null; cooperative: string; assures: { reservation: string; siege: number; nom: string; prenom: string | null; cin: string | null }[] }[] }

/** Liste des voyageurs assurés d'un jour, par départ (à transmettre à l'assureur). */
export function BordereauView({ partenaireId }: { partenaireId?: string }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const params = new URLSearchParams({ date, ...(partenaireId ? { partenaireId } : {}) });
  const q = useQuery({ queryKey: ["services", "bordereau", params.toString()], queryFn: () => api<Bordereau>(`services/bordereau-assures?${params}`) });
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4" /> Voyageurs assurés</h2>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">Jour du départ<input type="date" className="input py-1.5" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
          <button className="btn-ghost" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</button>
        </div>
      </div>
      {q.data && <p className="px-5 pt-3 text-sm">{q.data.total} voyageur(s) assuré(s) · prime due : <strong>{ar(q.data.prime)}</strong></p>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.departs.length === 0} emptyText="Aucun voyageur assuré ce jour-là.">
        <div className="space-y-3 p-5">
          {q.data?.departs.map((d) => (
            <div key={d.departId} className="rounded-xl ring-1 ring-neutral-200">
              <p className="border-b border-neutral-100 bg-neutral-50 px-4 py-2 text-sm font-semibold">{d.heure ?? "—"} · {d.ligne} · {d.vehicule ?? "véhicule à affecter"} · {d.cooperative}</p>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Siège</th><th>Nom</th><th>Prénom</th><th>CIN</th><th>Réservation</th></tr></thead>
                  <tbody>{d.assures.map((a) => <tr key={`${a.reservation}${a.siege}`}><td>{a.siege}</td><td className="font-semibold">{a.nom}</td><td>{a.prenom ?? "—"}</td><td>{a.cin ?? "—"}</td><td className="font-mono text-xs">{a.reservation}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </QueryState>
    </section>
  );
}
