import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Check, Clock, Send, X } from "lucide-react";
import { api, post, put } from "../../api";
import { Badge, Modal, QueryState } from "../../components/ui";
import type { LigneReseau } from "./types";

export interface DemandeRetour {
  id: string;
  statut: "SOUMISE" | "ACCEPTEE" | "REFUSEE";
  message: string | null;
  reponse: string | null;
  demandePar: string | null;
  traitePar: string | null;
  traiteLe: string | null;
  createdAt: string;
  ligne: { id: string; code: string; nom: string; retourActif: boolean; villeDepart: { name: string }; villeArrivee: { name: string } };
  cooperative: { id: string; name: string };
  organisation: { id: string; nom: string; sigle: string | null };
}

const STATUT: Record<DemandeRetour["statut"], [string, string]> = {
  SOUMISE: ["En attente de la gare", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  ACCEPTEE: ["Acceptée", "bg-green-50 text-green-700 ring-green-600/20"],
  REFUSEE: ["Refusée", "bg-red-50 text-red-700 ring-red-600/20"],
};
const date = (d: string) => new Date(d).toLocaleDateString("fr-FR");

/**
 * Ligne exploitée en aller seulement : la coopérative active le retour elle-même (puis le publie)
 * ou le demande à sa gare de rattachement.
 */
export function RetourLigne({ ligne, canEdit, onActive }: { ligne: LigneReseau; canEdit: boolean; onActive: () => void }) {
  const qc = useQueryClient();
  const demandes = useQuery({ queryKey: ["reseau", "demandes-retour"], queryFn: () => api<DemandeRetour[]>("reseau/demandes-retour") });
  const miennes = (demandes.data ?? []).filter((d) => d.ligne.id === ligne.id);
  const enAttente = miennes.find((d) => d.statut === "SOUMISE");
  const derniere = miennes[0];
  const [demander, setDemander] = useState(false);
  const [message, setMessage] = useState("");
  const [err, setErr] = useState("");
  const activer = useMutation({
    mutationFn: () => post<LigneReseau>(`reseau/lignes/${ligne.id}/retour`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["reseau"] }); onActive(); },
    onError: (e: Error) => setErr(e.message),
  });
  const envoyer = useMutation({
    mutationFn: () => post(`reseau/lignes/${ligne.id}/demande-retour`, { message: message || null }),
    onSuccess: () => { setDemander(false); setMessage(""); qc.invalidateQueries({ queryKey: ["reseau", "demandes-retour"] }); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <section className="card p-5">
      <h2 className="mb-1 flex items-center gap-2 font-semibold"><ArrowLeftRight className="h-4 w-4" /> Sens retour</h2>
      <p className="text-sm text-neutral-600">Cette ligne est exploitée <strong>en aller seulement</strong> ({ligne.villeDepart.name} → {ligne.villeArrivee.name}).</p>
      {derniere && (
        <p className="mt-2 text-sm">
          <Badge className={STATUT[derniere.statut][1]}>{STATUT[derniere.statut][0]}</Badge>{" "}
          <span className="text-xs text-neutral-500">demande du {date(derniere.createdAt)} à {derniere.organisation.nom}{derniere.reponse ? ` — « ${derniere.reponse} »` : ""}</span>
        </p>
      )}
      {canEdit && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-primary" disabled={activer.isPending} onClick={() => { setErr(""); activer.mutate(); }}><Check className="h-4 w-4" /> Activer le retour</button>
          <button className="btn-ghost" disabled={!!enAttente} onClick={() => { setErr(""); setDemander(true); }}><Send className="h-4 w-4" /> {enAttente ? "Demande envoyée à la gare" : "Demander à la gare"}</button>
        </div>
      )}
      <p className="mt-2 text-xs text-neutral-500">Le retour reprend les arrêts de l'aller dans l'ordre inverse, avec les mêmes tarifs. Vous pourrez ensuite l'ajuster et le publier.</p>
      <p className="mt-1 text-xs text-neutral-500">Pour vendre et contrôler les billets au départ du retour, demandez l'installation d'un TPE ou d'une tablette à votre gare : <Link className="font-semibold text-brand hover:underline" to="/cooperative?onglet=activites">Ma coopérative → Activités</Link>.</p>
      {err && <p role="alert" className="mt-2 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      {demander && (
        <Modal title="Demander l'ouverture du retour" onClose={() => setDemander(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); envoyer.mutate(); }}>
            <p className="text-sm">La demande est envoyée à votre gare de rattachement, qui l'accepte ou la refuse depuis son espace.</p>
            <label className="block text-sm">Message (facultatif)<textarea className="input mt-1" rows={3} placeholder="Ex. départs retour le lendemain à 7 h" value={message} onChange={(e) => setMessage(e.target.value)} /></label>
            {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setDemander(false)}>Annuler</button><button className="btn-primary" disabled={envoyer.isPending}><Send className="h-4 w-4" /> Envoyer</button></div>
          </form>
        </Modal>
      )}
    </section>
  );
}

/** Espace de la gare : demandes d'ouverture du retour reçues des coopératives rattachées. */
export function DemandesRetourGare() {
  const qc = useQueryClient();
  const [statut, setStatut] = useState<"SOUMISE" | "">("SOUMISE");
  const q = useQuery({ queryKey: ["reseau", "demandes-retour", statut], queryFn: () => api<DemandeRetour[]>(`reseau/demandes-retour${statut ? `?statut=${statut}` : ""}`) });
  const [refus, setRefus] = useState<DemandeRetour | null>(null);
  const [motif, setMotif] = useState("");
  const [err, setErr] = useState("");
  const decider = useMutation({
    mutationFn: ({ d, decision, reponse }: { d: DemandeRetour; decision: "ACCEPTEE" | "REFUSEE"; reponse?: string }) => put(`reseau/demandes-retour/${d.id}`, { decision, reponse: reponse || null }),
    onSuccess: () => { setRefus(null); setMotif(""); setErr(""); qc.invalidateQueries({ queryKey: ["reseau", "demandes-retour"] }); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <h2 className="flex items-center gap-2 font-semibold"><ArrowLeftRight className="h-4 w-4" /> Demandes d'ouverture du retour</h2>
        <select className="input w-auto py-1.5" aria-label="Filtrer les demandes" value={statut} onChange={(e) => setStatut(e.target.value as "SOUMISE" | "")}>
          <option value="SOUMISE">À traiter</option>
          <option value="">Toutes</option>
        </select>
      </div>
      <p className="px-5 pt-3 text-sm text-neutral-500">Les trajets sont exploités en aller seulement. Accepter une demande active le retour de la ligne pour la coopérative.</p>
      {err && <p role="alert" className="mx-5 mt-2 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText={statut ? "Aucune demande à traiter." : "Aucune demande."}>
        <ul className="divide-y divide-neutral-100">
          {q.data?.map((d) => (
            <li key={d.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{d.cooperative.name}</p>
                <p className="text-sm">{d.ligne.villeArrivee.name} → {d.ligne.villeDepart.name} <span className="font-mono text-xs text-neutral-400">{d.ligne.code}</span></p>
                <p className="text-xs text-neutral-500"><Clock className="mr-1 inline h-3 w-3" />{date(d.createdAt)}{d.demandePar ? ` · ${d.demandePar}` : ""}{d.message ? ` — « ${d.message} »` : ""}</p>
                {d.reponse && <p className="text-xs text-neutral-500">Réponse : {d.reponse}</p>}
              </div>
              {d.statut === "SOUMISE" ? (
                <div className="flex gap-2">
                  <button className="btn-ghost px-3 py-1.5 text-sm" onClick={() => { setErr(""); setRefus(d); }}><X className="h-4 w-4" /> Refuser</button>
                  <button className="btn-primary px-3 py-1.5 text-sm" disabled={decider.isPending} onClick={() => decider.mutate({ d, decision: "ACCEPTEE" })}><Check className="h-4 w-4" /> Accepter</button>
                </div>
              ) : <Badge className={STATUT[d.statut][1]}>{STATUT[d.statut][0]}</Badge>}
            </li>
          ))}
        </ul>
      </QueryState>
      {refus && (
        <Modal title="Refuser la demande" onClose={() => setRefus(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); decider.mutate({ d: refus, decision: "REFUSEE", reponse: motif }); }}>
            <p className="text-sm">{refus.cooperative.name} — retour {refus.ligne.villeArrivee.name} → {refus.ligne.villeDepart.name}</p>
            <label className="block text-sm">Motif<textarea className="input mt-1" rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} required /></label>
            {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setRefus(null)}>Annuler</button><button className="btn-primary" disabled={decider.isPending}>Refuser</button></div>
          </form>
        </Modal>
      )}
    </section>
  );
}
