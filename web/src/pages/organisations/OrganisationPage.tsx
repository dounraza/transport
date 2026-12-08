import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Building2, Landmark, MapPin, Percent, Store } from "lucide-react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, QueryState } from "../../components/ui";
import { TYPE_LIGNE, TYPE_LIGNE_COLOR, type LigneType } from "../reseau/types";
import { CommissionEditor } from "./CommissionEditor";
import { CANAL_TXT, fmtCommission, montant, nomCommission, ORG_COLOR, ORG_TYPE, type CommissionConsolidee, type CommissionOrg, type OrganisationVue } from "./types";

/** Espace d'une organisation (gare, régulateur, collectif) : vue de l'utilisateur de l'organisation ou du super admin. */
export function OrganisationPage() {
  const { user } = useAuth();
  const params = useParams();
  const isAdmin = user?.role === "ADMIN";
  const id = params.id ?? user?.organisationId ?? "";
  const q = useQuery({ queryKey: ["org", id], queryFn: () => api<OrganisationVue>(`organisations/${id}`), enabled: !!id });
  const [edit, setEdit] = useState<{ coopId: string | null; titre: string; actuelle: CommissionOrg | null } | null>(null);
  const [fiche, setFiche] = useState<string | null>(null);
  const o = q.data;

  return (
    <>
      {isAdmin && <Link to="/admin/organisations" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-neutral-500 hover:text-brand"><ArrowLeft className="h-4 w-4" /> Toutes les organisations</Link>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {o && (
          <>
            <PageHeader title={o.nom} subtitle={o.description ?? undefined} />
            <div className="mb-4 grid gap-4 lg:grid-cols-3">
              <div className="card flex items-center gap-4 p-5">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink text-white"><Landmark className="h-6 w-6" /></span>
                <div>
                  <div className="flex items-center gap-2"><Badge className={ORG_COLOR[o.type]}>{ORG_TYPE[o.type]}</Badge>{o.sigle && <span className="font-mono text-sm font-bold">{o.sigle}</span>}</div>
                  {o.arret && <p className="mt-1 flex items-center gap-1 text-sm text-neutral-500"><MapPin className="h-3.5 w-3.5" /> {o.arret.nom} · {o.arret.city.name}</p>}
                  {(o.telephone || o.email) && <p className="text-sm text-neutral-500">{[o.telephone, o.email].filter(Boolean).join(" · ")}</p>}
                </div>
              </div>
              <div className="card p-5">
                <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-neutral-500"><Percent className="h-3.5 w-3.5" /> Commission système par défaut</p>
                {o.commissionDefaut ? (
                  <>
                    <p className="mt-1 text-2xl font-bold">{fmtCommission(o.commissionDefaut)}</p>
                    <p className="text-sm text-neutral-500">{o.commissionDefaut.libelle} · {CANAL_TXT[o.commissionDefaut.canal]}{o.commissionDefaut.actif ? "" : " · inactive"}</p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-neutral-500">Aucune commission prélevée.</p>
                )}
                {isAdmin ? (
                  <button className="mt-2 text-sm font-semibold text-brand hover:underline" onClick={() => setEdit({ coopId: null, titre: "Commission système par défaut", actuelle: o.commissionDefaut })}>
                    {o.commissionDefaut ? "Modifier" : "Définir une commission"}
                  </button>
                ) : (
                  <p className="mt-2 text-xs text-neutral-500">Commission système fixée par le super admin CPP.</p>
                )}
              </div>
              <div className="card grid grid-cols-3 gap-2 p-5 text-center">
                <div><p className="text-2xl font-bold">{o.cooperatives.length}</p><p className="text-xs text-neutral-500">coopératives</p></div>
                <div><p className="text-2xl font-bold">{o.cooperatives.reduce((s, c) => s + c._count.vehicules, 0)}</p><p className="text-xs text-neutral-500">véhicules</p></div>
                <div><p className="text-2xl font-bold">{o.cooperatives.reduce((s, c) => s + c._count.payProduits, 0)}</p><p className="text-xs text-neutral-500">produits publiés (CPP PAY)</p></div>
              </div>
            </div>

            {o.type === "GARE" && !isAdmin && (
              <Link to="/cpp-pay/catalogue" className="card mb-4 flex items-center gap-3 p-4 hover:ring-brand/40">
                <Store className="h-5 w-5 text-brand" />
                <span className="flex-1 text-sm"><strong>Catalogue de la gare</strong> — produits en vente au départ de {o.arret?.nom}.</span>
                <span className="text-sm font-semibold text-brand">Ouvrir</span>
              </Link>
            )}

            <section className="card">
              <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Coopératives rattachées</h2>
              {o.cooperatives.length === 0 ? (
                <p className="p-6 text-center text-sm text-neutral-500">Aucune coopérative rattachée. Le rattachement est fait par le super admin CPP.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table-base">
                    <thead><tr><th>Coopérative</th><th>Types de lignes</th><th className="text-right">Véhicules</th><th className="text-right">Lignes</th><th>Vente en ligne</th><th>Commission appliquée</th><th /></tr></thead>
                    <tbody>
                      {o.cooperatives.map((c) => {
                        const applique = c.commission ?? o.commissionDefaut;
                        return (
                          <tr key={c.id}>
                            <td><button className="font-semibold hover:text-brand" onClick={() => setFiche(c.id)}>{c.name}</button>{c.sigle && <span className="ml-1 text-xs text-neutral-400">({c.sigle})</span>}<p className="text-xs text-neutral-400">rattachée le {new Date(c.depuis).toLocaleDateString("fr-FR")}</p></td>
                            <td><div className="flex flex-wrap gap-1">{c.typesLignes.map((t) => <Badge key={t} className={TYPE_LIGNE_COLOR[t]}>{TYPE_LIGNE[t]}</Badge>)}</div></td>
                            <td className="text-right">{c._count.vehicules}</td>
                            <td className="text-right">{c._count.lignesReseau}</td>
                            <td>{c.venteEnLigneActive ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Active · {c._count.payProduits} produits</Badge> : <span className="text-neutral-400">Inactive</span>}</td>
                            <td>
                              {applique ? <strong>{fmtCommission(applique)}</strong> : <span className="text-neutral-400">—</span>}
                              <span className="ml-1 text-xs text-neutral-500">{c.commission ? "spécifique" : applique ? "par défaut" : ""}</span>
                            </td>
                            <td className="text-right">{isAdmin && <button className="text-sm font-semibold text-brand hover:underline" onClick={() => setEdit({ coopId: c.id, titre: `Commission — ${c.name}`, actuelle: c.commission })}>Ajuster</button>}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {isAdmin && o.users && (
              <section className="card mt-4 p-5">
                <h2 className="mb-2 font-semibold">Comptes de l'organisation</h2>
                {o.users.length ? (
                  <ul className="text-sm">{o.users.map((u) => <li key={u.id}><span className="font-mono">{u.username}</span> · {u.displayName}{u.mustChangePassword && <span className="ml-1 text-xs text-amber-700">(mot de passe temporaire)</span>}</li>)}</ul>
                ) : <p className="text-sm text-neutral-500">Aucun compte : créez-en un depuis la liste des organisations.</p>}
              </section>
            )}
          </>
        )}
      </QueryState>
      {edit && o && <CommissionEditor orgId={o.id} cooperativeId={edit.coopId} titre={edit.titre} actuelle={edit.actuelle} defaut={o.commissionDefaut} onClose={() => setEdit(null)} />}
      {fiche && o && <FicheCoop orgId={o.id} coopId={fiche} onClose={() => setFiche(null)} />}
    </>
  );
}

function FicheCoop({ orgId, coopId, onClose }: { orgId: string; coopId: string; onClose: () => void }) {
  const q = useQuery({
    queryKey: ["org", orgId, "coop", coopId],
    queryFn: () =>
      api<{
        name: string; sigle: string | null; address: string | null; phone: string | null; email: string | null; numeroAgrement: string | null; responsableNom: string | null;
        typesLignes: LigneType[]; venteEnLigneActive: boolean; _count: { vehicules: number; chauffeurs: number };
        lignes: { id: string; code: string; nom: string; type: LigneType; couleur: string; venteEnLigne: boolean; actif: boolean }[];
        commissions: CommissionConsolidee[];
      }>(`organisations/${orgId}/cooperatives/${coopId}`),
  });
  const c = q.data;
  return (
    <Modal title={c ? c.name : "Coopérative"} onClose={onClose}>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {c && (
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-2 gap-3">
              <div><dt className="text-xs text-neutral-500">Agrément</dt><dd className="font-medium">{c.numeroAgrement ?? "—"}</dd></div>
              <div><dt className="text-xs text-neutral-500">Responsable</dt><dd className="font-medium">{c.responsableNom ?? "—"}</dd></div>
              <div><dt className="text-xs text-neutral-500">Contact</dt><dd className="font-medium">{[c.phone, c.email].filter(Boolean).join(" · ") || "—"}</dd></div>
              <div><dt className="text-xs text-neutral-500">Flotte</dt><dd className="font-medium">{c._count.vehicules} véhicules · {c._count.chauffeurs} chauffeurs</dd></div>
            </dl>
            <div>
              <p className="mb-1 font-semibold"><Building2 className="mr-1 inline h-4 w-4" />Lignes ({c.lignes.length})</p>
              <ul className="space-y-1">{c.lignes.map((l) => <li key={l.id} className="flex items-center gap-2"><span className="rounded px-1.5 font-mono text-[11px] font-bold text-white" style={{ background: l.couleur }}>{l.code}</span><span className="flex-1 truncate">{l.nom}</span>{l.venteEnLigne && <Badge className="bg-green-50 text-green-700 ring-green-600/20">en ligne</Badge>}</li>)}</ul>
            </div>
            <div>
              <p className="mb-1 font-semibold">Commissions prélevées (pour 10 000 Ar vendus en gare)</p>
              <ul className="divide-y divide-neutral-100">
                {c.commissions.map((x) => <li key={x.cle} className="flex justify-between py-1"><span>{nomCommission(x)} <span className="text-xs text-neutral-400">{fmtCommission(x)}</span></span><span>{montant(x, 10000, "GARE").toLocaleString("fr-FR")} Ar</span></li>)}
              </ul>
            </div>
          </div>
        )}
      </QueryState>
    </Modal>
  );
}
