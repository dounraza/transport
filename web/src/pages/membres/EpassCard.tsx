import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, Wifi } from "lucide-react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { Badge } from "../../components/ui";
import type { Epass } from "./types";

const STATUT: Record<Epass["statut"], [string, string]> = {
  ACTIVE: ["Active", "bg-green-50 text-green-700 ring-green-600/20"],
  SUSPENDUE: ["Suspendue", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  PERDUE: ["Perdue", "bg-red-50 text-red-700 ring-red-600/20"],
  REMPLACEE: ["Remplacée", "bg-neutral-100 text-neutral-600 ring-neutral-500/20"],
};

export function EpassBadge({ c }: { c: Epass | null }) {
  if (!c) return <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-400/20">Sans carte EPASS</Badge>;
  const [l, cls] = STATUT[c.statut];
  return (
    <Badge className={cls}>
      <CreditCard className="mr-1 h-3 w-3" aria-hidden /> EPASS {l.toLowerCase()}
    </Badge>
  );
}

/** Visuel de la carte CPP EPASS (format carte bancaire). */
export function EpassVisuel({ c, nom, sousTitre }: { c: Epass; nom: string; sousTitre: string }) {
  const off = c.statut !== "ACTIVE";
  return (
    <div className={`relative aspect-[1.586] w-full max-w-sm overflow-hidden rounded-2xl bg-gradient-to-br from-neutral-900 via-neutral-800 to-brand-dark p-5 text-white shadow-lg ${off ? "opacity-60 grayscale" : ""}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-bold tracking-widest text-brand">CPP</p>
          <p className="text-lg font-bold tracking-wide">EPASS</p>
        </div>
        <Wifi className="h-6 w-6 rotate-90 text-white/70" aria-hidden />
      </div>
      <div className="mt-3 h-8 w-11 rounded-md bg-gradient-to-br from-yellow-200 to-yellow-500" aria-hidden />
      <p className="mt-3 font-mono text-lg tracking-[0.18em]">{c.numero}</p>
      <div className="mt-2 flex items-end justify-between gap-2 text-xs">
        <div className="min-w-0">
          <p className="truncate font-semibold uppercase">{nom}</p>
          <p className="truncate text-white/60">{sousTitre}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase text-white/60">Expire</p>
          <p className="font-semibold">{new Date(c.expireLe).toLocaleDateString("fr-FR", { month: "2-digit", year: "2-digit" })}</p>
        </div>
      </div>
      {off && <span className="absolute right-4 top-14 rounded bg-white/90 px-2 py-0.5 text-xs font-bold uppercase text-red-700">{STATUT[c.statut][0]}</span>}
    </div>
  );
}

interface ServiceEpass { operationId: string; libelle: string; prix: number; modesPaiement: string[]; partenaire: { id: string; nom: string }; adhesionActive: boolean; gare: { id: string; nom: string; sigle: string | null } | null }
const ar = (n: number) => `${n.toLocaleString("fr-FR")} Ar`;

/**
 * Carte courante + actions + historique.
 * Super admin : émission directe, suspension, perte, remplacement.
 * Coopérative : la carte se commande auprès de sa gare (demande de service payée en caisse, carte émise à la validation) ;
 * la perte se déclare par une déclaration de service qui désactive la carte.
 */
export function EpassPanel({ titulaireType, titulaireId, cartes, nom, sousTitre, canEdit, invalidate }: { titulaireType: string; titulaireId: string; cartes: Epass[]; nom: string; sousTitre: string; canEdit: boolean; invalidate: () => void }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const coop = user?.role === "COOPERATIVE";
  const [err, setErr] = useState("");
  const [info, setInfo] = useState<{ texte: string; partenaireId: string } | null>(null);
  const service = useQuery({
    queryKey: ["epass", "service", titulaireType, titulaireId],
    queryFn: () =>
      api<{ emission: ServiceEpass | null; perte: ServiceEpass | null; enCours: { numero: string; paiementStatut: string; operation: { partenaireId: string } } | null }>(
        `epass/service?titulaireType=${titulaireType}&titulaireId=${encodeURIComponent(titulaireId)}`,
      ),
    enabled: coop && canEdit,
  });
  const emission = service.data?.emission ?? null;
  const perte = service.data?.perte ?? null;
  const enCours = service.data?.enCours ?? null;
  const courante = cartes.find((c) => c.statut === "ACTIVE" || c.statut === "SUSPENDUE") ?? null;
  const done = () => {
    setErr("");
    invalidate();
    qc.invalidateQueries({ queryKey: ["membres"] });
    qc.invalidateQueries({ queryKey: ["epass"] });
  };
  const emettre = useMutation({ mutationFn: () => api("epass", { method: "POST", body: JSON.stringify({ titulaireType, titulaireId }) }), onSuccess: done, onError: (e: Error) => setErr(e.message) });
  const action = useMutation({
    mutationFn: (a: string) => api(`epass/${courante!.id}`, { method: "PUT", body: JSON.stringify({ action: a }) }),
    onSuccess: done,
    onError: (e: Error) => setErr(e.message),
  });
  const confirmer = (a: string, msg: string) => window.confirm(msg) && action.mutate(a);
  const demander = useMutation({
    mutationFn: (v: { s: ServiceEpass; caisse: boolean }) =>
      api<{ numero: string }>("services/demandes", {
        method: "POST",
        body: JSON.stringify({ operationId: v.s.operationId, refId: titulaireId, ...(v.caisse && v.s.gare ? { modePaiement: "CAISSE_GARE", caisseId: v.s.gare.id } : {}) }),
      }),
    onSuccess: (d, v) => {
      done();
      qc.invalidateQueries({ queryKey: ["services"] });
      setInfo({
        partenaireId: v.s.partenaire.id,
        texte: v.caisse
          ? `Commande ${d.numero} envoyée à ${v.s.gare?.sigle || v.s.gare?.nom || "la gare"} : réglez ${ar(v.s.prix)} à la caisse de la gare ; la carte sera émise à la validation.`
          : `Déclaration ${d.numero} enregistrée : la carte est désactivée. Vous pouvez commander une nouvelle carte.`,
      });
    },
    onError: (e: Error) => setErr(e.message),
  });
  const commander = () => emission && window.confirm(`Commander une carte CPP EPASS pour ${nom} auprès de ${emission.gare?.nom ?? emission.partenaire.nom} (${ar(emission.prix)}, à régler à la caisse de la gare) ?`) && demander.mutate({ s: emission, caisse: true });
  const declarerPerte = () => perte && window.confirm(`Déclarer la perte de la carte ${courante?.numero} ? Elle sera désactivée tout de suite.`) && demander.mutate({ s: perte, caisse: false });

  return (
    <div className="space-y-4">
      {courante ? (
        <EpassVisuel c={courante} nom={nom} sousTitre={sousTitre} />
      ) : (
        <div className="grid aspect-[1.586] w-full max-w-sm place-items-center rounded-2xl border-2 border-dashed border-neutral-300 text-center text-sm text-neutral-500">
          <div>
            <CreditCard className="mx-auto mb-2 h-8 w-8 text-neutral-400" aria-hidden />
            Aucune carte CPP EPASS active
          </div>
        </div>
      )}
      {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      {info && !(enCours && !courante) && (
        <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
          {info.texte} <Link className="font-semibold underline" to={`/services/${info.partenaireId}?onglet=demandes`}>Suivre la demande</Link>
        </p>
      )}
      {canEdit && coop && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {!courante && !enCours && emission?.adhesionActive && (
              <button className="btn-primary" disabled={demander.isPending} onClick={commander}><CreditCard className="h-4 w-4" /> Commander la carte ({ar(emission.prix)})</button>
            )}
            {courante?.statut === "ACTIVE" && <button className="btn-ghost" onClick={() => confirmer("SUSPENDRE", "Suspendre cette carte ? Elle sera refusée aux points de vente jusqu'à réactivation.")}>Suspendre</button>}
            {courante?.statut === "SUSPENDUE" && <button className="btn-ghost" onClick={() => action.mutate("REACTIVER")}>Réactiver</button>}
            {courante && perte?.adhesionActive && <button className="btn-ghost" disabled={demander.isPending} onClick={declarerPerte}>Déclarer la perte</button>}
          </div>
          {enCours && !courante && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Commande {enCours.numero} en cours{enCours.paiementStatut === "PAYE" ? " : paiement reçu, carte en préparation à la gare." : " : à régler à la caisse de la gare ; la carte sera émise à la validation."}{" "}
              <Link className="font-semibold underline" to={`/services/${enCours.operation.partenaireId}?onglet=demandes`}>Suivre</Link>
            </p>
          )}
          {service.isSuccess && !courante && !emission && <p className="text-sm text-neutral-500">Aucune gare ne propose encore la commande de carte CPP EPASS à votre coopérative.</p>}
          {emission && !emission.adhesionActive && (
            <p className="text-sm text-neutral-600">
              La carte se commande auprès de {emission.gare?.nom ?? emission.partenaire.nom} ({ar(emission.prix)}).{" "}
              <Link className="font-semibold text-brand hover:underline" to={`/services/${emission.partenaire.id}?onglet=adhesion`}>Adhérer aux services de la gare</Link>
            </p>
          )}
          {emission?.adhesionActive && (
            <p className="text-xs text-neutral-500">
              Carte délivrée par {emission.gare?.nom ?? emission.partenaire.nom}. Porte-badge et suivi des commandes : <Link className="font-semibold text-brand hover:underline" to={`/services/${emission.partenaire.id}`}>services de la gare</Link>.
            </p>
          )}
        </div>
      )}
      {canEdit && !coop && (
        <div className="flex flex-wrap gap-2">
          {!courante && <button className="btn-primary" disabled={emettre.isPending} onClick={() => emettre.mutate()}>Émettre une carte</button>}
          {courante?.statut === "ACTIVE" && <button className="btn-ghost" onClick={() => confirmer("SUSPENDRE", "Suspendre cette carte ? Elle sera refusée aux points de vente jusqu'à réactivation.")}>Suspendre</button>}
          {courante?.statut === "SUSPENDUE" && <button className="btn-ghost" onClick={() => action.mutate("REACTIVER")}>Réactiver</button>}
          {courante && <button className="btn-ghost" onClick={() => confirmer("DECLARER_PERDUE", "Déclarer la carte perdue ? Elle sera définitivement désactivée.")}>Déclarer perdue</button>}
          {courante && <button className="btn-ghost" onClick={() => confirmer("REMPLACER", "Remplacer la carte ? Un nouveau numéro sera émis et l'ancienne carte désactivée.")}>Remplacer</button>}
        </div>
      )}
      {cartes.length > 0 && (
        <div>
          <p className="mb-1 text-xs uppercase tracking-wide text-neutral-500">Historique des cartes</p>
          <ul className="divide-y divide-neutral-100 text-sm">
            {cartes.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <span className="font-mono">{c.numero}</span>
                <span className="text-xs text-neutral-500">
                  {c.emiseLe ? `émise le ${new Date(c.emiseLe).toLocaleDateString("fr-FR")}` : ""} {c.motif ? `· ${c.motif}` : ""}
                </span>
                <Badge className={STATUT[c.statut][1]}>{STATUT[c.statut][0]}</Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
