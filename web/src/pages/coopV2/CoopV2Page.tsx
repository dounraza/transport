import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, CheckCircle2, Handshake, RefreshCw, XCircle } from "lucide-react";
import { api, post } from "../../api";
import { useAuth } from "../../auth";
import { PageHeader, QueryState } from "../../components/ui";
import { TYPE_LIGNE } from "../reseau/types";
import type { ProfilV2 } from "./types";
import { OngletProfil } from "./tabs/Profil";
import { OngletCaracteristiques } from "./tabs/Caracteristiques";
import { OngletActivites } from "./tabs/Activites";
import { MesLocauxView, MesPointsVenteView } from "../locaux/MesLocaux";
import { OngletVersements } from "./tabs/Versements";
import { OngletCommissions } from "./tabs/Commissions";
import { OngletVenteEnLigne } from "./tabs/VenteEnLigne";
import { OngletMembres } from "./tabs/Membres";
import { OngletSecurite } from "./tabs/Securite";
import { logoUrl } from "./types";
import { AnnuaireCoops } from "./AnnuaireCoops";
import { ADHESION, type Partenaire } from "../services/types";

const ONGLETS = [
  ["profil", "Profil"],
  ["caracteristiques", "Caractéristiques"],
  ["activites", "Activités"],
  ["points-vente", "Points de vente"],
  ["versements", "Modèles de versement"],
  ["commissions", "Commissions"],
  ["vente", "Vente en ligne"],
  ["securite", "Sécurité"],
  ["membres", "Membres"],
  ["services", "Mes services"],
] as const;

export function CoopV2Page() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [params, setParams] = useSearchParams();
  const onglet = ONGLETS.find(([k]) => k === params.get("onglet"))?.[0] ?? "profil";
  const coopId = params.get("coop") ?? "";
  const parseCoopId = params.get("parseCoop") ?? "";
  const qs = isAdmin ? `?cooperativeId=${coopId}` : "";
  const parseQs = isAdmin ? `?cooperativeId=${parseCoopId || coopId}` : "";
  const set = (patch: Record<string, string>) => setParams({ ...Object.fromEntries(params), ...patch }, { replace: true });
  const qc = useQueryClient();
  const [adelyaMessage, setAdelyaMessage] = useState("");
  const synchroniserAdelya = useMutation({
    mutationFn: () => post<{ fidMember: string; fidMemberPayMg: string; dejaSynchronisee: boolean }>("coop-v2/adelya/synchroniser", { cooperativeId: coopId }),
    onSuccess: (result) => {
      setAdelyaMessage(result.dejaSynchronisee ? "Les deux comptes de cette coopérative sont déjà présents dans Adelya." : "Les comptes coopérative et paiement MG ont été synchronisés avec Adelya.");
      qc.invalidateQueries({ queryKey: ["coop-v2"] });
    },
    onError: (error) => setAdelyaMessage((error as Error).message),
  });

  const profil = useQuery({ queryKey: ["coop-v2", "profil", coopId, parseCoopId], queryFn: () => api<ProfilV2>(`coop-v2/profil${parseQs}`), enabled: !isAdmin || !!(parseCoopId || coopId) });
  const p = profil.data;

  return (
    <>
      <PageHeader title={isAdmin ? "Coopératives" : "Ma coopérative"} subtitle={isAdmin && !coopId ? "Annuaire des coopératives par type d'activité" : "Profil, caractéristiques, versements, commissions et vente en ligne CPP PAY"} />
      {isAdmin && coopId && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <button className="btn-ghost" onClick={() => setParams({}, { replace: false })}><ArrowLeft className="h-4 w-4" /> Toutes les coopératives</button>
        </div>
      )}
      {isAdmin && !coopId ? (
        <AnnuaireCoops onChoisir={(id, parseObjectId) => setParams({ coop: id, parseCoop: parseObjectId })} />
      ) : (
        <QueryState isLoading={profil.isLoading} error={profil.error} onRetry={() => profil.refetch()}>
          {p && (
            <>
              <header className="card mb-4 flex flex-wrap items-center gap-5 p-5">
                {p.logoUrl ? <img src={logoUrl(p.logoUrl)} alt={`Logo de ${p.name}`} className="h-14 w-14 rounded-2xl object-contain ring-1 ring-neutral-200" /> : <span className="grid h-14 w-14 place-items-center rounded-2xl bg-ink text-white"><Building2 className="h-7 w-7" /></span>}
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-bold">{p.name} {p.sigle && <span className="text-base font-semibold text-neutral-400">({p.sigle})</span>}</h2>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {p.typesLignes.length ? p.typesLignes.map((t) => <span key={t} className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold">{TYPE_LIGNE[t]}</span>) : <span className="text-sm text-neutral-400">Types de lignes non renseignés</span>}
                  </div>
                </div>
                <dl className="flex gap-6 text-sm">
                  <div><dt className="text-neutral-500">Véhicules</dt><dd className="text-lg font-bold">{p.stats.vehicules}</dd></div>
                  <div><dt className="text-neutral-500">Chauffeurs actifs</dt><dd className="text-lg font-bold">{p.stats.chauffeurs}</dd></div>
                  <div><dt className="text-neutral-500">Lignes</dt><dd className="text-lg font-bold">{Object.values(p.stats.lignesParType).reduce((s, n) => s + (n ?? 0), 0)}</dd></div>
                  <div><dt className="text-neutral-500">FidMember taxibrousse</dt><dd className="font-mono font-semibold">{p.fidMember ?? "Non synchronisé"}</dd></div>
                  <div><dt className="text-neutral-500">ID de paiement MG</dt><dd className="font-mono font-semibold">{p.fidMemberPayMg ?? "Non synchronisé"}</dd></div>
                </dl>
                <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${p.venteEnLigne.active ? "bg-green-50 text-green-700" : "bg-neutral-100 text-neutral-500"}`}>
                  {p.venteEnLigne.active ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                  Vente en ligne {p.venteEnLigne.active ? "active" : "inactive"}
                </span>
                {isAdmin && <button className="btn-ghost" disabled={synchroniserAdelya.isPending} onClick={() => synchroniserAdelya.mutate()} title="Synchroniser les comptes de cette coopérative avec Adelya">
                  <RefreshCw className={`h-4 w-4 ${synchroniserAdelya.isPending ? "animate-spin" : ""}`} /> Synchroniser les comptes Adelya
                </button>}
              </header>
              {isAdmin && adelyaMessage && <p role="status" className="mb-4 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{adelyaMessage}</p>}
              <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
                <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
                  {ONGLETS.map(([k, l]) => (
                    <button key={k} role="tab" aria-selected={onglet === k} onClick={() => set({ onglet: k })} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </nav>
              <div role="tabpanel">
                {onglet === "profil" && <OngletProfil p={p} qs={parseQs} />}
                {onglet === "caracteristiques" && <OngletCaracteristiques p={p} qs={parseQs} />}
                {onglet === "activites" && <OngletActivites coopId={p.id} />}
                {onglet === "points-vente" && (isAdmin ? <p className="card p-5 text-sm text-neutral-500">Les locaux des coopératives se gèrent dans « Locaux des gares ».</p> : <div className="space-y-4"><MesLocauxView titre="Locaux en gare (box, boutique…)" /><MesPointsVenteView /></div>)}
                {onglet === "versements" && <OngletVersements qs={qs} coopId={coopId} />}
                {onglet === "commissions" && <OngletCommissions qs={qs} coopId={coopId} p={p} />}
                {onglet === "securite" && <OngletSecurite qs={qs} coopId={coopId} />}
                {onglet === "vente" && <OngletVenteEnLigne p={p} qs={qs} />}
                {onglet === "membres" && <OngletMembres p={p} />}
                {onglet === "services" && <MesServicesOnglet isAdmin={isAdmin} />}
              </div>
            </>
          )}
        </QueryState>
      )}
    </>
  );
}

function MesServicesOnglet({ isAdmin }: { isAdmin: boolean }) {
  const q = useQuery({
    queryKey: ["services", "partenaires"],
    queryFn: () => api<Partenaire[]>("services/partenaires"),
    enabled: !isAdmin,
  });
  const services = (q.data ?? []).filter((service) => service.adhesion && service.adhesion.statut !== "BROUILLON");

  if (isAdmin) return <section className="card p-5 text-sm text-neutral-500">Cet onglet est disponible dans l’espace de la coopérative.</section>;
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={services.length === 0} emptyText="Aucun service auquel votre coopérative a adhéré.">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {services.map((service) => {
          const adhesion = service.adhesion!;
          const statut = ADHESION[adhesion.statut];
          return (
            <Link key={service.id} to={`/services/${service.id}`} className="card block p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="mb-3 flex items-start justify-between gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><Handshake className="h-5 w-5" /></span>
                <span className={`rounded-full px-2 py-1 text-xs font-semibold ring-1 ${statut[1]}`}>{statut[0]}</span>
              </div>
              <h2 className="font-semibold">{service.nom}</h2>
              <p className="mt-1 line-clamp-3 text-sm text-neutral-500">{service.description ?? "Service partenaire"}</p>
              <span className="mt-4 inline-block text-sm font-semibold text-brand">Consulter le service →</span>
            </Link>
          );
        })}
      </div>
    </QueryState>
  );
}

export function useCoopEditable() {
  const { user } = useAuth();
  return user?.role === "ADMIN" || user?.role === "COOPERATIVE";
}

export function useFormState<T>(init: () => T) {
  return useState<T>(init);
}
