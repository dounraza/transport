import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CarFront, Plus, Settings2, Users, X } from "lucide-react";
import { GestionDepartModal } from "../departs/GestionDepart";
import { api, post, put } from "../../api";
import { Badge, QueryState } from "../../components/ui";
import { ligneLabel, type Available, type Departure, type Ligne } from "./types";

const STATUT: Record<Departure["statut"], [string, string]> = {
  PREVU: ["À affecter", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  AFFECTE: ["Affecté", "bg-green-50 text-green-700 ring-green-600/20"],
  PARTI: ["Parti", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  ANNULE: ["Annulé", "bg-neutral-100 text-neutral-500 ring-neutral-400/20"],
};

export function DayPanel({ day, lignes, ligneId, activite = "", onClose }: { day: string; lignes: Ligne[]; ligneId: string; activite?: string; onClose: () => void }) {
  const qc = useQueryClient();
  const deps = useQuery({ queryKey: ["planning", "day", day, activite], queryFn: () => api<Departure[]>(`planning/day?date=${day}${activite ? `&activite=${activite}` : ""}`) });
  const avail = useQuery({ queryKey: ["planning", "available", day], queryFn: () => api<Available>(`planning/available?date=${day}`) });
  const [err, setErr] = useState("");
  const [success, setSuccess] = useState("");
  const [adding, setAdding] = useState(false);
  const [gerer, setGerer] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: ["planning"] });
  const assign = useMutation({
    mutationFn: ({ id, ...body }: { id: string; vehiculeId?: string | null; chauffeurId?: string | null; heure?: string | null; statut?: string }) =>
      put(`planning/departures/${id}`, body),
    onSuccess: () => {
      setErr("");
      setSuccess("Véhicule/chauffeur affecté avec succès.");
      refresh();
    },
    onError: (e) => { setSuccess(""); setErr((e as Error).message); },
  });

  const list = (deps.data ?? []).filter((d) => !ligneId || d.ligne.id === ligneId);
  const date = new Date(`${day}T12:00:00`);

  return (
    <aside className="card flex flex-col" aria-label="Départs du jour">
      <div className="flex items-start justify-between gap-2 border-b border-neutral-100 p-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-brand">Départs du</p>
          <h2 className="font-semibold capitalize">{date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</h2>
        </div>
        <button className="text-neutral-400 hover:text-neutral-700" aria-label="Fermer" onClick={onClose}>
          <X className="h-5 w-5" />
        </button>
      </div>
      {err && <p role="alert" className="mx-4 mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      {success && <p role="status" className="mx-4 mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{success}</p>}
      <QueryState isLoading={deps.isLoading} error={deps.error} onRetry={() => deps.refetch()} empty={list.length === 0} emptyText="Aucun départ prévu ce jour.">
        <ul className="divide-y divide-neutral-100">
          {list.map((d) => {
            const vehs = avail.data?.vehicules ?? [];
            const chs = avail.data?.chauffeurs ?? [];
            return (
              <li key={d.id} className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.ligne.color ?? "#999" }} aria-hidden />
                    {d.vehicule && <CarFront className="h-4 w-4 shrink-0 text-green-600" aria-label="Véhicule affecté" />}
                    <span className="truncate text-sm font-semibold">{ligneLabel(d.ligne)}</span>
                    <span className="text-xs text-neutral-400">#{d.slot}</span>
                  </div>
                  <Badge className={STATUT[d.statut][1]}>{STATUT[d.statut][0]}</Badge>
                </div>
                <Remplissage d={d} />
                <div className="grid grid-cols-[80px_1fr] gap-2">
                  <input
                    type="time"
                    aria-label="Heure"
                    className="input px-2 py-1.5"
                    defaultValue={d.heure ?? ""}
                    onBlur={(e) => e.target.value !== (d.heure ?? "") && assign.mutate({ id: d.id, heure: e.target.value || null })}
                  />
                  <select
                    aria-label="Véhicule"
                    className="input py-1.5"
                    value={d.vehicule?.id ?? ""}
                    onChange={(e) => assign.mutate({ id: d.id, vehiculeId: e.target.value || null })}
                  >
                    <option value="">Véhicule à affecter</option>
                    {d.vehicule && <option value={d.vehicule.id}>{d.vehicule.numero}</option>}
                    {vehs
                      .filter((v) => v.id !== d.vehicule?.id)
                      .map((v) => (
                        <option key={v.id} value={v.id} disabled={!v.disponible}>
                          {v.numero} · {v.placeMax} pl.{v.motif ? ` — ${v.motif}` : ""}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <select
                    aria-label="Chauffeur"
                    className="input flex-1 py-1.5"
                    value={d.chauffeur?.id ?? ""}
                    onChange={(e) => assign.mutate({ id: d.id, chauffeurId: e.target.value || null })}
                  >
                    <option value="">Chauffeur à affecter</option>
                    {d.chauffeur && <option value={d.chauffeur.id}>{d.chauffeur.nom} {d.chauffeur.prenom ?? ""}</option>}
                    {chs
                      .filter((c) => c.id !== d.chauffeur?.id)
                      .map((c) => (
                        <option key={c.id} value={c.id} disabled={!c.disponible}>
                          {c.nom} {c.prenom ?? ""}{c.disponible ? "" : " — déjà affecté"}
                        </option>
                      ))}
                  </select>
                  <button className="btn-ghost px-3" onClick={() => setGerer(d.id)} aria-label={`Gérer le départ ${ligneLabel(d.ligne)}`}>
                    <Settings2 className="h-4 w-4" /> Gérer
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </QueryState>
      <div className="border-t border-neutral-100 p-4">
        {adding ? (
          <AddDeparture day={day} lignes={lignes} defaultLigne={ligneId} onDone={() => { setAdding(false); refresh(); }} onError={setErr} />
        ) : (
          <button className="btn-ghost w-full" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Ajouter un départ
          </button>
        )}
      </div>
      {gerer && <GestionDepartModal id={gerer} onClose={() => setGerer(null)} />}
    </aside>
  );
}

/** Personnes ayant réservé / capacité du véhicule (ou du modèle prévu) et taux de remplissage. */
function Remplissage({ d }: { d: Departure }) {
  if (d.capacite == null) return <p className="text-xs text-neutral-400">Capacité inconnue (ni véhicule ni modèle prévu)</p>;
  const t = d.taux ?? 0;
  return (
    <div className="flex items-center gap-2 text-xs" title={`${d.reserves} personne(s) ont réservé sur ${d.capacite} places`}>
      <Users className="h-3.5 w-3.5 text-neutral-400" aria-hidden />
      <span className="whitespace-nowrap font-semibold">{d.reserves ?? 0} / {d.capacite}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200"><div className={`h-full ${t >= 90 ? "bg-red-500" : t >= 50 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${Math.min(100, t)}%` }} /></div>
      <span className="w-9 text-right text-neutral-500">{t} %</span>
    </div>
  );
}

function AddDeparture({ day, lignes, defaultLigne, onDone, onError }: { day: string; lignes: Ligne[]; defaultLigne: string; onDone: () => void; onError: (m: string) => void }) {
  const [ligneId, setLigneId] = useState(defaultLigne || lignes[0]?.id || "");
  const [heure, setHeure] = useState("");
  const m = useMutation({
    mutationFn: () => post("planning/departures", { ligneId, date: day, heure: heure || null }),
    onSuccess: onDone,
    onError: (e) => onError((e as Error).message),
  });
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
      <select aria-label="Ligne" className="input" value={ligneId} onChange={(e) => setLigneId(e.target.value)} required>
        {lignes.map((l) => <option key={l.id} value={l.id}>{ligneLabel(l)}</option>)}
      </select>
      <div className="flex gap-2">
        <input type="time" aria-label="Heure" className="input" value={heure} onChange={(e) => setHeure(e.target.value)} />
        <button className="btn-primary" disabled={m.isPending}>Ajouter</button>
      </div>
    </form>
  );
}
