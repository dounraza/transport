import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Building2, Bus, LayoutGrid, List, Route, Search, UserRound } from "lucide-react";
import { api } from "../../api";
import { Badge, Pager, QueryState, useDebounced } from "../../components/ui";
import { TYPE_LIGNE, TYPE_LIGNE_COLOR, type LigneType } from "../reseau/types";
import { logoUrl } from "./types";

interface CoopAnnuaire {
  id: string;
  parseObjectId: string | null;
  name: string;
  sigle: string | null;
  codeReferentiel: string | null;
  typesLignes: LigneType[];
  phone: string | null;
  logoUrl: string | null;
  venteEnLigneActive: boolean;
  rattachements: { organisation: { id: string; nom: string; sigle: string | null } }[];
  users: { username: string }[];
  _count: { vehicules: number; chauffeurs: number; lignesReseau: number };
}
interface Annuaire { total: number; page: number; taille: number; items: CoopAnnuaire[]; parActivite: Record<LigneType, number>; toutes: number }

const ACTIVITES: LigneType[] = ["TAXI_BROUSSE", "TAXI_BE", "BUS_PERSONNEL", "NAVETTE", "AUTRE"];
const TAILLE = 24;
const nb = (n: number) => n.toLocaleString("fr-FR");

function lireVue(): "cartes" | "liste" {
  try {
    return localStorage.getItem("annuaire-coops-vue") === "liste" ? "liste" : "cartes";
  } catch {
    return "cartes";
  }
}

function Logo({ c }: { c: CoopAnnuaire }) {
  return c.logoUrl ? (
    <img src={logoUrl(c.logoUrl)} alt="" className="h-10 w-10 shrink-0 rounded-xl object-contain ring-1 ring-neutral-200" />
  ) : (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-white"><Building2 className="h-5 w-5" aria-hidden /></span>
  );
}

function Activites({ c }: { c: CoopAnnuaire }) {
  return c.typesLignes.length ? (
    <div className="flex flex-wrap gap-1">{c.typesLignes.map((t) => <Badge key={t} className={TYPE_LIGNE_COLOR[t]}>{TYPE_LIGNE[t]}</Badge>)}</div>
  ) : (
    <span className="text-xs text-neutral-400">Activité non précisée</span>
  );
}

/** Annuaire des coopératives (super admin) : cartes ou liste, filtre par activité, recherche et pagination côté serveur. */
export function AnnuaireCoops({ onChoisir }: { onChoisir: (id: string, parseObjectId: string) => void }) {
  const [activite, setActivite] = useState<LigneType | "">("");
  const [saisie, setSaisie] = useState("");
  const q = useDebounced(saisie.trim());
  const [page, setPage] = useState(1);
  const [vue, setVue] = useState(lireVue);
  useEffect(() => setPage(1), [activite, q]);
  const changerVue = (v: "cartes" | "liste") => {
    setVue(v);
    try {
      localStorage.setItem("annuaire-coops-vue", v);
    } catch {
      /* stockage indisponible */
    }
  };

  const params = new URLSearchParams({ page: String(page), taille: String(TAILLE) });
  if (activite) params.set("activite", activite);
  if (q) params.set("q", q);
  const r = useQuery({ queryKey: ["coop-v2", "annuaire", activite, q, page], queryFn: () => api<Annuaire>(`coop-v2/annuaire?${params}`), placeholderData: (p) => p });
  const d = r.data;

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Type d'activité">
        {(["", ...ACTIVITES] as const).map((t) => {
          const n = d ? (t ? d.parActivite[t] : d.toutes) : null;
          return (
            <button key={t || "toutes"} aria-pressed={activite === t} onClick={() => setActivite(t)} className={activite === t ? "btn-primary px-3 py-1.5" : "btn-ghost px-3 py-1.5"}>
              {t ? TYPE_LIGNE[t] : "Toutes"} {n !== null && <span className="opacity-70">({nb(n)})</span>}
            </button>
          );
        })}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[240px] flex-1">
          <span className="sr-only">Rechercher une coopérative</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="Nom, sigle ou code (C-…)" value={saisie} onChange={(e) => setSaisie(e.target.value)} />
        </label>
        <div className="flex gap-1" role="group" aria-label="Affichage">
          <button aria-pressed={vue === "cartes"} title="Cartes" onClick={() => changerVue("cartes")} className={vue === "cartes" ? "btn-primary px-3 py-2" : "btn-ghost px-3 py-2"}><LayoutGrid className="h-4 w-4" /> <span className="sr-only sm:not-sr-only">Cartes</span></button>
          <button aria-pressed={vue === "liste"} title="Liste" onClick={() => changerVue("liste")} className={vue === "liste" ? "btn-primary px-3 py-2" : "btn-ghost px-3 py-2"}><List className="h-4 w-4" /> <span className="sr-only sm:not-sr-only">Liste</span></button>
        </div>
      </div>

      <QueryState isLoading={r.isLoading} error={r.error} onRetry={() => r.refetch()} empty={!!d && d.items.length === 0} emptyText="Aucune coopérative ne correspond.">
        {d && (
          <>
            <p className="mb-2 text-sm text-neutral-500">{nb(d.total)} coopérative{d.total > 1 ? "s" : ""}{activite ? ` · ${TYPE_LIGNE[activite]}` : ""}</p>
            {vue === "cartes" ? (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {d.items.map((c) => (
                  <li key={c.id}>
                    <button disabled={!c.parseObjectId} onClick={() => c.parseObjectId && onChoisir(c.id, c.parseObjectId)} className="card flex h-full w-full flex-col gap-3 p-4 text-left transition hover:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-50">
                      <div className="flex items-center gap-3">
                        <Logo c={c} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{c.name}</p>
                          <p className="truncate text-xs text-neutral-500">{[c.sigle, c.codeReferentiel].filter(Boolean).join(" · ") || "—"}</p>
                        </div>
                      </div>
                      <Activites c={c} />
                      <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-600">
                        <span className="inline-flex items-center gap-1"><Bus className="h-4 w-4 text-brand" aria-hidden /> {nb(c._count.vehicules)} véhicules</span>
                        <span className="inline-flex items-center gap-1"><UserRound className="h-4 w-4 text-brand" aria-hidden /> {nb(c._count.chauffeurs)} chauffeurs</span>
                        <span className="inline-flex items-center gap-1"><Route className="h-4 w-4 text-brand" aria-hidden /> {nb(c._count.lignesReseau)} lignes</span>
                      </div>
                      {c.rattachements.length > 0 && <p className="truncate text-xs text-neutral-500">Gare : {c.rattachements.map((x) => x.organisation.sigle || x.organisation.nom).join(", ")}</p>}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="card overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Coopérative</th>
                      <th>Activité</th>
                      <th>Gare</th>
                      <th className="text-right">Véhicules</th>
                      <th className="text-right">Chauffeurs</th>
                      <th className="text-right">Lignes</th>
                      <th>Compte</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((c) => (
                      <tr key={c.id} className="cursor-pointer hover:bg-neutral-50" onClick={() => c.parseObjectId && onChoisir(c.id, c.parseObjectId)}>
                        <td>
                          <button disabled={!c.parseObjectId} className="flex items-center gap-2 text-left font-semibold hover:text-brand disabled:cursor-not-allowed" onClick={(e) => { e.stopPropagation(); if (c.parseObjectId) onChoisir(c.id, c.parseObjectId); }}>
                            <Logo c={c} />
                            <span>{c.name}<span className="block text-xs font-normal text-neutral-500">{[c.sigle, c.codeReferentiel].filter(Boolean).join(" · ")}</span></span>
                          </button>
                        </td>
                        <td><Activites c={c} /></td>
                        <td className="text-sm">{c.rattachements.map((x) => x.organisation.sigle || x.organisation.nom).join(", ") || "—"}</td>
                        <td className="text-right">{nb(c._count.vehicules)}</td>
                        <td className="text-right">{nb(c._count.chauffeurs)}</td>
                        <td className="text-right">{nb(c._count.lignesReseau)}</td>
                        <td className="text-xs text-neutral-500">{c.users[0]?.username ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-3"><Pager page={d.page} pageSize={d.taille} total={d.total} onPage={setPage} /></div>
          </>
        )}
      </QueryState>
    </section>
  );
}
