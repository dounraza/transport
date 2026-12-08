import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { api, del, post, put } from "../../api";
import { Badge, Modal, QueryState } from "../../components/ui";
import { fmtRdv, STATUT, type Partenaire } from "./types";

const JOURS = ["LUN", "MAR", "MER", "JEU", "VEN", "SAM", "DIM"] as const;
const JOUR_LIB: Record<string, string> = { LUN: "Lun", MAR: "Mar", MER: "Mer", JEU: "Jeu", VEN: "Ven", SAM: "Sam", DIM: "Dim" };
const isoJ = (d: Date) => d.toISOString().slice(0, 10);

interface Creneau {
  debut: string;
  fin: string;
  jour: string;
  heure: string;
  modele: string;
  couleur: string;
  lieu: string | null;
  pointVente?: { id: string; nom: string; ville: string | null } | null;
  capacite: number;
  libres: number;
}

/** Choix d'un créneau proposé par le planning de prestation du partenaire (rendez-vous). */
export function CreneauPicker({ operationId, value, pointVenteId = null, onChange }: { operationId: string; value: string | null; pointVenteId?: string | null; onChange: (v: string | null, pointVenteId?: string | null) => void }) {
  const [debut, setDebut] = useState(() => isoJ(new Date()));
  const [filtrePv, setFiltrePv] = useState("");
  const au = isoJ(new Date(new Date(`${debut}T12:00:00Z`).getTime() + 13 * 86400000));
  const q = useQuery({ queryKey: ["services", "creneaux", operationId, debut], queryFn: () => api<Creneau[]>(`services/operations/${operationId}/creneaux?du=${debut}&au=${au}`) });
  // points de vente proposant des créneaux (choix du lieu)
  const pvs = useMemo(() => [...new Map((q.data ?? []).filter((c) => c.pointVente).map((c) => [c.pointVente!.id, c.pointVente!])).values()], [q.data]);
  const parJour = useMemo(() => {
    const m = new Map<string, Creneau[]>();
    for (const c of (q.data ?? []).filter((x) => !filtrePv || x.pointVente?.id === filtrePv)) m.set(c.jour, [...(m.get(c.jour) ?? []), c]);
    return [...m.entries()];
  }, [q.data, filtrePv]);
  const choisi = (c: Creneau) => value === c.debut && (pointVenteId ?? null) === (c.pointVente?.id ?? null);
  const decaler = (n: number) => setDebut(isoJ(new Date(new Date(`${debut}T12:00:00Z`).getTime() + n * 86400000)));
  return (
    <fieldset className="rounded-xl bg-teal-50/60 p-3">
      <legend className="px-1 text-sm font-semibold">Créneau de rendez-vous</legend>
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <button type="button" className="btn-ghost px-2 py-1" disabled={debut <= isoJ(new Date())} onClick={() => decaler(-14)} aria-label="Semaines précédentes"><ChevronLeft className="h-4 w-4" /></button>
        <span>du {new Date(`${debut}T12:00:00`).toLocaleDateString("fr-FR")} au {new Date(`${au}T12:00:00`).toLocaleDateString("fr-FR")}</span>
        <button type="button" className="btn-ghost px-2 py-1" onClick={() => decaler(14)} aria-label="Semaines suivantes"><ChevronRight className="h-4 w-4" /></button>
      </div>
      {pvs.length > 1 && (
        <label className="mb-2 block text-xs font-semibold">Point de vente
          <select className="input mt-1 py-1 text-sm" value={filtrePv} onChange={(e) => { setFiltrePv(e.target.value); onChange(null, null); }}>
            <option value="">Tous les points de vente ({pvs.length})</option>
            {pvs.map((p) => <option key={p.id} value={p.id}>{p.nom}{p.ville ? ` — ${p.ville}` : ""}</option>)}
          </select>
        </label>
      )}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={parJour.length === 0} emptyText="Aucun créneau proposé sur cette période : le prestataire fixera la date.">
        <div className="max-h-64 space-y-2 overflow-y-auto">
          {parJour.map(([jour, cs]) => (
            <div key={jour}>
              <p className="text-xs font-semibold capitalize text-neutral-600">{new Date(`${jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {cs.map((c) => (
                  <button
                    key={c.debut + c.modele}
                    type="button"
                    disabled={c.libres < 1}
                    aria-pressed={choisi(c)}
                    title={`${c.modele}${c.lieu ? ` — ${c.lieu}` : ""} · ${c.libres}/${c.capacite} place(s)`}
                    onClick={() => (choisi(c) ? onChange(null, null) : onChange(c.debut, c.pointVente?.id ?? null))}
                    className={`rounded-md px-2 py-1 text-xs font-semibold ring-1 disabled:cursor-not-allowed disabled:opacity-40 ${choisi(c) ? "bg-ink text-white ring-ink" : "bg-white ring-neutral-200 hover:ring-teal-500"}`}
                    style={choisi(c) ? undefined : { borderLeft: `3px solid ${c.couleur}` }}
                  >
                    {c.heure}{!filtrePv && pvs.length > 1 && c.pointVente ? <span className="ml-1 font-normal opacity-70">· {c.pointVente.nom}</span> : null}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </QueryState>
      {value && <p className="mt-2 text-xs font-semibold text-teal-800">Choisi : {fmtRdv(value)}{pointVenteId ? ` — ${pvs.find((p) => p.id === pointVenteId)?.nom ?? ""}` : ""}</p>}
    </fieldset>
  );
}

/* ================================================================== */
/* Planning de prestation (partenaire)                                  */
/* ================================================================== */

interface ModelePrestation {
  id: string;
  operationId: string;
  nom: string;
  couleur: string;
  dureeMinutes: number;
  capacite: number;
  jours: string[];
  heures: string[];
  lieu: string | null;
  pointVenteId?: string | null;
  pointVente?: { id: string; nom: string; ville: string | null } | null;
  actif: boolean;
}
interface Rdv {
  id: string;
  numero: string;
  statut: keyof typeof STATUT;
  confirme: boolean;
  debut: string;
  jour: string;
  operation: { id: string; libelle: string };
  couleur: string;
  cooperative: string;
  beneficiaire: string;
  lieu: string | null;
}

export function PlanningPrestation({ p }: { p: Partenaire }) {
  const [mois, setMois] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const m = `${mois.getFullYear()}-${String(mois.getMonth() + 1).padStart(2, "0")}`;
  const q = useQuery({ queryKey: ["services", "prestation", p.id, m], queryFn: () => api<{ jours: number; modeles: ModelePrestation[]; rendezvous: Rdv[] }>(`services/partenaires/${p.id}/planning-prestation?mois=${m}`) });
  const [jour, setJour] = useState<string | null>(null);
  const [edit, setEdit] = useState<ModelePrestation | "new" | null>(null);
  const prestations = p.operations.filter((o) => o.type === "RENDEZ_VOUS");
  const debutGrille = new Date(mois);
  debutGrille.setDate(1 - ((mois.getDay() + 6) % 7));
  const cases = Array.from({ length: 42 }, (_, i) => new Date(debutGrille.getFullYear(), debutGrille.getMonth(), debutGrille.getDate() + i));
  const k = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const rdvDu = (j: string) => (q.data?.rendezvous ?? []).filter((r) => r.jour === j);
  return (
    <div className="space-y-4">
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
          <h2 className="font-semibold">Planning de prestation</h2>
          <div className="flex items-center gap-2">
            <button className="btn-ghost px-2 py-1" aria-label="Mois précédent" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></button>
            <span className="min-w-[140px] text-center text-sm font-semibold capitalize">{mois.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</span>
            <button className="btn-ghost px-2 py-1" aria-label="Mois suivant" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
          <div className="grid gap-4 p-4 xl:grid-cols-[1fr_340px]">
            <div className="overflow-x-auto">
              <div className="grid min-w-[620px] grid-cols-7 gap-px overflow-hidden rounded-xl bg-neutral-200 ring-1 ring-neutral-200">
                {JOURS.map((j) => <div key={j} className="bg-neutral-50 py-1 text-center text-xs font-semibold text-neutral-500">{JOUR_LIB[j]}</div>)}
                {cases.map((d) => {
                  const j = k(d);
                  const r = rdvDu(j);
                  return (
                    <button key={j} type="button" onClick={() => setJour(j)} className={`min-h-[80px] bg-white p-1.5 text-left text-xs hover:bg-teal-50 ${d.getMonth() !== mois.getMonth() ? "opacity-40" : ""} ${jour === j ? "ring-2 ring-inset ring-teal-600" : ""}`}>
                      <span className="font-semibold text-neutral-600">{d.getDate()}</span>
                      {r.length > 0 && (
                        <span className="mt-1 block space-y-0.5">
                          <span className="block font-semibold text-teal-800">{r.length} rendez-vous</span>
                          {r.slice(0, 3).map((x) => <span key={x.id} className="flex items-center gap-1 truncate"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: x.couleur }} />{new Date(x.debut).toLocaleTimeString("fr-FR", { timeZone: "Indian/Antananarivo", hour: "2-digit", minute: "2-digit" })} {x.beneficiaire}{x.confirme ? "" : " ?"}</span>)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-semibold">{jour ? new Date(`${jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : "Choisissez un jour"}</p>
              {jour && (rdvDu(jour).length === 0 ? <p className="text-sm text-neutral-500">Aucun rendez-vous.</p> : (
                <ul className="space-y-2">
                  {rdvDu(jour).map((x) => (
                    <li key={x.id} className="rounded-lg p-2 text-sm ring-1 ring-neutral-200" style={{ borderLeft: `4px solid ${x.couleur}` }}>
                      <p className="flex justify-between gap-2"><strong>{new Date(x.debut).toLocaleTimeString("fr-FR", { timeZone: "Indian/Antananarivo", hour: "2-digit", minute: "2-digit" })} · {x.beneficiaire}</strong><Badge className={x.confirme ? "bg-teal-50 text-teal-700 ring-teal-600/20" : "bg-amber-50 text-amber-700 ring-amber-600/20"}>{x.confirme ? "Confirmé" : "À confirmer"}</Badge></p>
                      <p className="text-xs text-neutral-500">{x.operation.libelle} · {x.cooperative} · <span className="font-mono">{x.numero}</span>{x.lieu ? ` · ${x.lieu}` : ""}</p>
                    </li>
                  ))}
                </ul>
              ))}
              <p className="text-xs text-neutral-500">Les rendez-vous « à confirmer » se valident dans l'onglet Demandes (date, durée, lieu).</p>
            </div>
          </div>
        </QueryState>
      </section>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
          <div><h2 className="font-semibold">Modèles de planning de prestation</h2><p className="text-xs text-neutral-500">Créneaux proposés aux coopératives lors d'une demande de rendez-vous.</p></div>
          <button className="btn-primary" disabled={!prestations.length} onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Nouveau modèle</button>
        </div>
        {!prestations.length && <p className="p-5 text-sm text-neutral-500">Aucune opération de type « rendez-vous » : demandez à CPP d'en créer une.</p>}
        <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
          {q.data?.modeles.map((x) => (
            <article key={x.id} className={`rounded-xl p-4 ring-1 ring-neutral-200 ${x.actif ? "" : "opacity-60"}`} style={{ borderTop: `4px solid ${x.couleur}` }}>
              <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{x.nom}</h3><button className="text-neutral-400 hover:text-brand" aria-label={`Modifier ${x.nom}`} onClick={() => setEdit(x)}><Pencil className="h-4 w-4" /></button></div>
              <p className="text-xs text-neutral-500">{prestations.find((o) => o.id === x.operationId)?.libelle}</p>
              <p className="mt-1 text-sm">{x.jours.map((j) => JOUR_LIB[j]).join(", ")} · {x.heures.length} créneau(x) de {x.dureeMinutes} min · {x.capacite} place(s)</p>
              <p className="text-xs text-neutral-500">{x.heures[0]} → {x.heures[x.heures.length - 1]}{x.pointVente ? ` · ${x.pointVente.nom}` : ""}{x.lieu ? ` · ${x.lieu}` : ""}</p>
            </article>
          ))}
        </div>
      </section>
      {edit && <ModeleForm p={p} m={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function ModeleForm({ p, m, onClose }: { p: Partenaire; m: ModelePrestation | null; onClose: () => void }) {
  const qc = useQueryClient();
  const prestations = p.operations.filter((o) => o.type === "RENDEZ_VOUS");
  const [f, setF] = useState({ operationId: m?.operationId ?? prestations[0]?.id ?? "", nom: m?.nom ?? "", couleur: m?.couleur ?? "#0f766e", dureeMinutes: String(m?.dureeMinutes ?? 30), capacite: String(m?.capacite ?? 1), jours: m?.jours ?? ["LUN", "MAR", "MER", "JEU", "VEN"], heures: (m?.heures ?? []).join(" "), lieu: m?.lieu ?? "", pointVenteId: m?.pointVenteId ?? "", actif: m?.actif ?? true });
  const [gen, setGen] = useState({ de: "08:00", a: "16:00", pas: "30" });
  const [err, setErr] = useState("");
  const generer = () => {
    const [h1, m1] = gen.de.split(":").map(Number);
    const [h2, m2] = gen.a.split(":").map(Number);
    const out: string[] = [];
    for (let t = h1 * 60 + m1; t < h2 * 60 + m2; t += Number(gen.pas) || 30) out.push(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
    setF({ ...f, heures: out.join(" ") });
  };
  const save = useMutation({
    mutationFn: () => {
      const b = { ...f, dureeMinutes: Number(f.dureeMinutes), capacite: Number(f.capacite), heures: f.heures.split(/[\s,;]+/).filter(Boolean), lieu: f.lieu || null, pointVenteId: f.pointVenteId || null };
      return m ? put(`services/modeles-prestation/${m.id}`, b) : post(`services/partenaires/${p.id}/modeles-prestation`, b);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); },
    onError: (e: Error) => setErr(e.message),
  });
  const suppr = useMutation({ mutationFn: () => del(`services/modeles-prestation/${m!.id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); } });
  return (
    <Modal title={m ? `Modèle — ${m.nom}` : "Nouveau modèle de prestation"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <label className="block text-sm">Prestation<select className="input" value={f.operationId} onChange={(e) => setF({ ...f, operationId: e.target.value })}>{prestations.map((o) => <option key={o.id} value={o.id}>{o.libelle}</option>)}</select></label>
        <div className="grid grid-cols-[1fr_70px] gap-2">
          <label className="text-sm">Nom<input className="input" required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
          <label className="text-sm">Couleur<input type="color" className="h-10 w-full rounded-lg border border-neutral-300" value={f.couleur} onChange={(e) => setF({ ...f, couleur: e.target.value })} /></label>
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Jours">
          {JOURS.map((j) => <button key={j} type="button" aria-pressed={f.jours.includes(j)} onClick={() => setF({ ...f, jours: f.jours.includes(j) ? f.jours.filter((x) => x !== j) : [...f.jours, j] })} className={`rounded-md px-2.5 py-1 text-xs font-semibold ring-1 ${f.jours.includes(j) ? "bg-ink text-white ring-ink" : "ring-neutral-200"}`}>{JOUR_LIB[j]}</button>)}
        </div>
        <div className="rounded-xl bg-neutral-50 p-2">
          <div className="flex flex-wrap items-end gap-2 text-xs">
            <label>De<input type="time" className="input py-1" value={gen.de} onChange={(e) => setGen({ ...gen, de: e.target.value })} /></label>
            <label>À<input type="time" className="input py-1" value={gen.a} onChange={(e) => setGen({ ...gen, a: e.target.value })} /></label>
            <label>Toutes les (min)<input type="number" min={5} className="input w-20 py-1" value={gen.pas} onChange={(e) => setGen({ ...gen, pas: e.target.value })} /></label>
            <button type="button" className="btn-ghost py-1" onClick={generer}>Générer les heures</button>
          </div>
          <textarea className="input mt-2 font-mono text-xs" rows={2} aria-label="Heures des créneaux" placeholder="08:00 08:30 09:00…" value={f.heures} onChange={(e) => setF({ ...f, heures: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm">Durée (min)<input type="number" min={5} className="input" value={f.dureeMinutes} onChange={(e) => setF({ ...f, dureeMinutes: e.target.value })} /></label>
          <label className="text-sm">Places par créneau<input type="number" min={1} className="input" value={f.capacite} onChange={(e) => setF({ ...f, capacite: e.target.value })} /></label>
        </div>
        {p.pointsVente.length > 0 && (
          <label className="block text-sm">Point de vente
            <select className="input" value={f.pointVenteId} onChange={(e) => setF({ ...f, pointVenteId: e.target.value })}>
              <option value="">Aucun (lieu libre)</option>
              {p.pointsVente.filter((pv) => pv.actif && (!f.operationId || pv.operations.some((o) => o.id === f.operationId))).map((pv) => <option key={pv.id} value={pv.id}>{pv.nom}{pv.ville ? ` — ${pv.ville}` : ""}</option>)}
            </select>
            <span className="text-xs text-neutral-500">Les créneaux se réservent dans ce point de vente ; chaque point de vente a sa propre capacité.</span>
          </label>
        )}
        <label className="block text-sm">Lieu (précision)<input className="input" value={f.lieu} onChange={(e) => setF({ ...f, lieu: e.target.value })} placeholder={f.pointVenteId ? "Adresse du point de vente par défaut" : ""} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Modèle actif (créneaux proposés)</label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-between gap-2">
          {m ? <button type="button" className="btn-ghost text-brand" onClick={() => window.confirm("Supprimer ce modèle ?") && suppr.mutate()}><Trash2 className="h-4 w-4" /> Supprimer</button> : <span />}
          <div className="flex gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
        </div>
      </form>
    </Modal>
  );
}
