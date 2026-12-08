import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, put, type VehiculeStatut } from "../../../api";
import { QueryState } from "../../../components/ui";
import { EpassPanel } from "../../membres/EpassCard";
import type { Epass } from "../../membres/types";
import { DOC_LABEL, DocDot, StatutBadge } from "../../../components/ui";
import { fmtDate, type Fiche } from "../types";
import { ErrorMsg, Field, Section, useRefreshVehicule } from "./shared";

const STATUTS: [VehiculeStatut, string][] = [
  ["DISPONIBLE", "Disponible"],
  ["EN_SERVICE", "En service"],
  ["MAINTENANCE", "Maintenance"],
  ["HORS_SERVICE", "Hors service"],
];
const ETAT_LABEL = { OK: "Valide", EXPIRE_BIENTOT: "Expire bientôt", EXPIRE: "Expiré", MANQUANT: "Manquant" } as const;

export function OngletDetail({ f, canEdit, goto }: { f: Fiche; canEdit: boolean; goto: (o: string) => void }) {
  const refresh = useRefreshVehicule(f.id);
  const [statut, setStatut] = useState<VehiculeStatut>(f.statut);
  const [motif, setMotif] = useState("");
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => put(`v2/vehicules/${f.id}`, { statut, motif: motif || undefined }),
    onSuccess: () => {
      setMotif("");
      refresh();
    },
    onError: (e) => setErr((e as Error).message),
  });
  const titulaire = f.equipe.find((e) => e.role === "TITULAIRE");
  const r = f.dernierRecensement;

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        <Section title="Identification">
          <dl className="grid gap-4 sm:grid-cols-3">
            <Field label="Immatriculation">{f.numero}</Field>
            <Field label="Coopérative">{f.cooperative.name}</Field>
            <Field label="Propriétaire">{f.proprietaire ? `${f.proprietaire.nom}${f.proprietaire.telephone ? ` · ${f.proprietaire.telephone}` : ""}` : null}</Field>
            <Field label="Modèle">{f.modele?.name}</Field>
            <Field label="Places">{f.placeMax}</Field>
            <Field label="Chauffeur titulaire">{titulaire ? (titulaire.chauffeur ? `${titulaire.chauffeur.nom} ${titulaire.chauffeur.prenom ?? ""}` : titulaire.nom) : null}</Field>
          </dl>
        </Section>

        <Section title="Papiers" actions={<button className="text-sm font-semibold text-brand hover:underline" onClick={() => goto("documents")}>Gérer les documents</button>}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {f.papiers.map((p) => (
              <li key={p.type} className="flex items-center gap-3 rounded-lg bg-neutral-50 px-3 py-2">
                <DocDot type={p.type} etat={p.etat} date={p.dateValidite} />
                <span className="flex-1 font-medium">{DOC_LABEL[p.type]}</span>
                <span className="text-sm text-neutral-500">{ETAT_LABEL[p.etat]} · {fmtDate(p.dateValidite)}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Prochains départs" actions={<button className="text-sm font-semibold text-brand hover:underline" onClick={() => goto("planning")}>Tout le planning</button>}>
          {f.prochainsDeparts.length === 0 ? (
            <p className="text-sm text-neutral-500">Aucun départ prévu pour ce véhicule.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {f.prochainsDeparts.map((d) => (
                <li key={d.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: d.ligne.color ?? "#999" }} aria-hidden />
                  <span className="w-28 font-semibold">{fmtDate(d.date)} {d.heure}</span>
                  <span className="flex-1">{d.ligne.origine.name} → {d.ligne.destination.name}</span>
                  <span className="text-neutral-500">{d.chauffeur ? d.chauffeur.nom : "Chauffeur à affecter"}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <div className="space-y-4">
        <Section title="Statut">
          <div className="mb-3"><StatutBadge statut={f.statut} /></div>
          {canEdit && (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
              <select className="input" aria-label="Nouveau statut" value={statut} onChange={(e) => setStatut(e.target.value as VehiculeStatut)}>
                {STATUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <input className="input" placeholder="Motif (facultatif, inscrit au journal)" value={motif} onChange={(e) => setMotif(e.target.value)} />
              <ErrorMsg msg={err} />
              <button className="btn-primary w-full" disabled={statut === f.statut || save.isPending}>Changer le statut</button>
            </form>
          )}
        </Section>
        <Section title="Dernier recensement" actions={<button className="text-sm font-semibold text-brand hover:underline" onClick={() => goto("recensement")}>Voir</button>}>
          {r ? (
            <dl className="grid gap-3 text-sm">
              <Field label="Date">{fmtDate(r.date)}{r.lieu ? ` · ${r.lieu}` : ""}</Field>
              <Field label="État général">{{ BON: "Bon", MOYEN: "Moyen", MAUVAIS: "Mauvais" }[r.etatGeneral]}</Field>
              <Field label="Points non conformes">{r.controles.filter((c) => !c.ok).map((c) => c.point).join(", ") || "Aucun"}</Field>
            </dl>
          ) : (
            <p className="text-sm text-neutral-500">Aucun recensement.</p>
          )}
        </Section>
        <EpassVehicule f={f} canEdit={canEdit} />
      </div>
    </div>
  );
}

/** Carte CPP EPASS du véhicule : facilite le passage aux points de vente des partenaires (station, assurance…). */
function EpassVehicule({ f, canEdit }: { f: Fiche; canEdit: boolean }) {
  const qc = useQueryClient();
  const key = ["epass", "VEHICULE", f.id];
  const cartes = useQuery({ queryKey: key, queryFn: () => api<Epass[]>(`epass?titulaireType=VEHICULE&titulaireId=${f.id}`) });
  return (
    <Section title="Carte CPP EPASS">
      <QueryState isLoading={cartes.isLoading} error={cartes.error} onRetry={() => cartes.refetch()}>
        <EpassPanel titulaireType="VEHICULE" titulaireId={f.id} cartes={cartes.data ?? []} nom={f.numero} sousTitre={f.modele?.name ?? "Véhicule"} canEdit={canEdit} invalidate={() => qc.invalidateQueries({ queryKey: key })} />
      </QueryState>
    </Section>
  );
}
