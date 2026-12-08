import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Plus } from "lucide-react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { Badge, PageHeader, QueryState } from "../../components/ui";
import { Carte } from "./Carte";
import { BoutonSynchro } from "./Synchro";
import { ar, TYPE_LIGNE, TYPE_LIGNE_COLOR, type LigneReseau, type LigneType } from "./types";
import { FiltreActivite } from "../../components/FiltreActivite";

export function LignesReseauPage() {
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const [type, setType] = useState<LigneType | "">("");
  // Super admin : une coopérative à la fois (le référentiel compte plus de 400 lignes)
  const admin = user?.role === "ADMIN";
  const coops = useQuery({ queryKey: ["reseau", "cooperatives-parse"], queryFn: () => api<{ id: string; name: string; _count: { lignesReseau: number } }[]>("reseau/cooperatives"), enabled: admin });
  const [coop, setCoop] = useState("");
  const coopId = admin ? coop || coops.data?.[0]?.id || "" : "";
  const q = useQuery({ queryKey: ["reseau", "lignes", type, coopId], queryFn: () => api<LigneReseau[]>(`reseau/lignes?type=${type}${coopId ? `&cooperativeId=${coopId}` : ""}`), enabled: !admin || !!coopId });
  const [hover, setHover] = useState<string | null>(null);
  const lignes = q.data ?? [];

  return (
    <>
      <PageHeader
        title="Lignes du réseau"
        subtitle="Itinéraires aller et retour, arrêts desservis et zones tarifaires"
        actions={canEdit && <><BoutonSynchro /><Link to="/reseau/lignes/nouvelle" className="btn-primary"><Plus className="h-4 w-4" /> Nouvelle ligne</Link></>}
      />
      {admin && (
        <label className="mb-3 flex max-w-md flex-col text-sm">Coopérative
          <select className="input mt-1" value={coopId} onChange={(e) => setCoop(e.target.value)}>
            {coops.data?.map((c) => <option key={c.id} value={c.id}>{c.name} ({c._count.lignesReseau})</option>)}
          </select>
        </label>
      )}
      <FiltreActivite className="mb-4" toujours value={type} onChange={setType} />
      <div className="grid gap-4 xl:grid-cols-[1fr_460px]">
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={lignes.length === 0} emptyText="Aucune ligne : créez la première.">
          <div className="grid gap-3 lg:grid-cols-2">
            {lignes.map((l) => {
              const tarifs = l.zones.map((z) => z.tarifStandard);
              return (
                <Link
                  key={l.id}
                  to={`/reseau/lignes/${l.id}`}
                  onMouseEnter={() => setHover(l.id)}
                  onMouseLeave={() => setHover(null)}
                  className="card block overflow-hidden transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-brand"
                  style={{ borderTop: `4px solid ${l.couleur}` }}
                >
                  <div className="p-4">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="rounded px-1.5 py-0.5 font-mono text-xs font-bold text-white" style={{ background: l.couleur }}>{l.code}</span>
                      <Badge className={TYPE_LIGNE_COLOR[l.type]}>{l.type === "AUTRE" ? l.typeAutre : TYPE_LIGNE[l.type]}</Badge>
                      {!l.actif && <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactive</Badge>}
                      {!l.retourActif && <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20">Aller seulement</Badge>}
                    </div>
                    <h2 className="font-semibold">{l.nom}</h2>
                    {l.libelleCourt && <p className="font-mono text-xs text-neutral-500">{l.libelleCourt}</p>}
                    <p className="text-xs">{l.publication.produitsPublies ? <span className="text-green-700">Prix publiés le {new Date(l.publication.publieLe!).toLocaleDateString("fr-FR")}{l.publication.modifieDepuis ? <span className="font-semibold text-amber-700"> · modifiés depuis</span> : null}</span> : <span className="text-neutral-400">Prix non publiés</span>}</p>
                    <p className="mt-1 flex items-center gap-1 text-sm text-neutral-500">
                      {l.villeDepart.name} <ArrowRight className="h-3 w-3" /> {l.villeArrivee.name}
                      {l.distanceKm != null && ` · ${l.distanceKm} km`}
                      {l.dureeMinutes != null && ` · ${Math.floor(l.dureeMinutes / 60)} h ${String(l.dureeMinutes % 60).padStart(2, "0")}`}
                    </p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-neutral-50 py-2"><p className="text-lg font-bold">{l.aller.length}</p>arrêts aller</div>
                      <div className="rounded-lg bg-neutral-50 py-2"><p className="text-lg font-bold">{l.retourActif ? l.retour.length : "—"}</p>arrêts retour</div>
                      <div className="rounded-lg bg-neutral-50 py-2"><p className="text-lg font-bold">{l.zones.length}</p>zone{l.zones.length > 1 ? "s" : ""}</div>
                    </div>
                    {tarifs.length > 0 && (
                      <p className="mt-3 text-sm">
                        Tarif standard : <strong>{tarifs.length === 1 ? ar(tarifs[0]) : `${ar(Math.min(...tarifs))} à ${ar(Math.max(...tarifs))}`}</strong>
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </QueryState>
        <div className="xl:sticky xl:top-20 xl:self-start">
          <Carte
            height={560}
            traces={lignes
              .filter((l) => !hover || l.id === hover)
              .flatMap((l) => [
                { id: `${l.id}-a`, points: l.aller.map((p) => [p.arret.lat, p.arret.lng] as [number, number]), color: l.couleur, label: `${l.code} aller` },
                { id: `${l.id}-r`, points: l.retour.map((p) => [p.arret.lat, p.arret.lng] as [number, number]), color: l.couleur, dashed: true, label: `${l.code} retour` },
              ])}
          />
          <p className="mt-2 text-xs text-neutral-500">Trait plein : aller · pointillés : retour. Survolez une ligne pour l'isoler.</p>
        </div>
      </div>
    </>
  );
}
