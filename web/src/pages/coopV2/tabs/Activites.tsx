import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, CheckCircle2, Clock, Phone } from "lucide-react";
import { api } from "../../../api";
import { useAuth } from "../../../auth";
import { Badge, QueryState } from "../../../components/ui";
import { TYPE_LIGNE_COLOR, type LigneType } from "../../reseau/types";
import { ADHESION, ar, type Partenaire } from "../../services/types";

interface ActivitesCoop {
  organisations: { id: string; nom: string; sigle: string | null; logo: string | null; telephone: string | null; typesActivite: LigneType[] }[];
  services: { id: string; catalogueId?: string; nom: string; description: string | null; adhesion: string | null; organisationId?: string | null }[];
  activites: {
    code: LigneType;
    nom: string;
    active: boolean;
    entite: { id: string; nom: string; sigle: string | null } | null;
    operation: { id: string; libelle: string; prix: number; partenaireId: string } | null;
    demande: { numero: string; statut: string; partenaireId: string } | null;
  }[];
}

/**
 * Onglet Activités (Ma coopérative) : activités de la coopérative et leur activation auprès de l'entité de
 * rattachement de sa billetterie (la gare pour le taxi-brousse), avec l'autorisation d'exploitation ; services de la gare.
 */
export function OngletActivites({ coopId }: { coopId: string }) {
  const { user } = useAuth();
  const admin = user?.role === "ADMIN";
  const q = useQuery({ queryKey: ["activites-cooperative", coopId], queryFn: () => api<ActivitesCoop>(`activites/cooperative${admin ? `?cooperativeId=${coopId}` : ""}`) });
  const servicesQ = useQuery({ queryKey: ["services", "partenaires"], queryFn: () => api<Partenaire[]>("services/partenaires"), enabled: !admin });
  const g = q.data;
  const catalogueService = (service: { id: string; nom?: string }) => servicesQ.data?.find((p) => p.id === service.id || p.nom === service.nom);
  const statutService = (service: { id: string; nom?: string; adhesion: string | null }) => catalogueService(service)?.adhesion?.statut ?? service.adhesion;
  const adherent = (partenaireId: string) => statutService(g?.services.find((s) => s.id === partenaireId) ?? { id: partenaireId, adhesion: null }) === "ACTIVE";
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      {g && (
        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="font-semibold">Activités de la coopérative</h2>
            <p className="mb-3 text-sm text-neutral-500">Seules les activités actives apparaissent dans les écrans (véhicules, arrêts, lignes, planning). Une nouvelle activité se demande à l'entité de rattachement, avec l'autorisation d'exploitation.</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {g.activites.map((a) => (
                <div key={a.code} className={`rounded-xl p-4 ring-1 ${a.active ? "bg-green-50/40 ring-green-600/20" : "ring-neutral-200"}`}>
                  <Badge className={TYPE_LIGNE_COLOR[a.code]}>{a.nom}</Badge>
                  <div className="mt-3 text-sm">
                    {a.active ? (
                      <p className="inline-flex items-center gap-1.5 font-semibold text-green-700"><CheckCircle2 className="h-4 w-4" aria-hidden /> Active</p>
                    ) : a.demande ? (
                      <p className="inline-flex items-center gap-1.5 font-semibold text-amber-700"><Clock className="h-4 w-4" aria-hidden /> Demande {a.demande.numero} {a.demande.statut === "EN_COURS" ? "en cours de traitement" : "envoyée"}</p>
                    ) : a.operation ? (
                      <>
                        <p className="text-neutral-600">Non active{a.entite ? ` · auprès de ${a.entite.sigle ?? a.entite.nom}` : ""}{a.operation.prix ? ` · ${ar(a.operation.prix)}` : ""}</p>
                        {!admin && (adherent(a.operation.partenaireId) ? (
                          <Link className="btn-primary mt-2 px-3 py-1.5" to={`/services/${a.operation.partenaireId}?operation=${a.operation.id}`}>Demander l'activation</Link>
                        ) : (
                          <Link className="mt-2 inline-block text-sm font-semibold text-brand hover:underline" to={`/services/${a.operation.partenaireId}?onglet=adhesion`}>Adhérer aux services de la gare pour la demander</Link>
                        ))}
                      </>
                    ) : (
                      <p className="text-neutral-500">Non proposée par l'entité de rattachement pour le moment.</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Entité de rattachement et services</h2>
            {g.organisations.length === 0 ? <p className="text-sm text-neutral-500">Aucune organisation de rattachement : contactez CPP.</p> : (
              <div className="grid gap-3 md:grid-cols-2">
                {g.organisations.map((o) => (
                  <div key={o.id} className="flex items-center gap-3 rounded-xl p-3 ring-1 ring-neutral-200">
                    {o.logo ? <img src={`/api/espace/logos/${o.logo}`} alt="" className="h-12 w-12 shrink-0 rounded-xl object-contain ring-1 ring-neutral-200" /> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink text-white"><Building2 className="h-6 w-6" aria-hidden /></span>}
                    <div className="min-w-0">
                      <p className="font-semibold">{o.nom}{o.sigle && <span className="ml-1 text-neutral-400">({o.sigle})</span>}</p>
                      <p className="text-xs text-neutral-500">{o.typesActivite.length ? `Billetterie : ${o.typesActivite.map((t) => g.activites.find((a) => a.code === t)?.nom ?? t).join(", ")}` : "Organisation de rattachement"}</p>
                      {o.telephone && <p className="inline-flex items-center gap-1 text-xs"><Phone className="h-3 w-3" aria-hidden /> {o.telephone}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {g.services.length === 0 && <p className="mt-3 text-sm text-neutral-500">Aucun service adhéré pour le moment.</p>}
            {g.services.map((s) => (
              <Link key={s.id} to={`/services/${s.catalogueId ?? catalogueService(s)?.id ?? s.id}`} className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-neutral-50 p-3 hover:ring-1 hover:ring-brand/40">
                <span className="text-sm"><b>{s.nom}</b><span className="block text-neutral-500">{s.description ?? "Service partenaire"}</span>{statutService(s) && ADHESION[statutService(s) as keyof typeof ADHESION] && <span className="mt-1 inline-block text-xs font-semibold text-green-700">{ADHESION[statutService(s) as keyof typeof ADHESION][0]}</span>}</span>
                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand">Ouvrir <ArrowRight className="h-4 w-4" aria-hidden /></span>
              </Link>
            ))}
          </section>
        </div>
      )}
    </QueryState>
  );
}
