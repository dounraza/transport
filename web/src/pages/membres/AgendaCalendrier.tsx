import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { api, del, post } from "../../api";
import { Modal, QueryState } from "../../components/ui";
import { Section } from "../vehiculesV2/tabs/shared";
import type { TypeMembre } from "./types";

interface Agenda {
  id: string;
  type: "INDISPONIBILITE" | "RENDEZ_VOUS";
  titre: string;
  debut: string;
  fin: string;
  lieu: string | null;
  note: string | null;
  auteurNom: string | null;
}
interface Depart {
  id: string;
  date: string;
  heure: string | null;
  ligne: { origine: { name: string }; destination: { name: string }; color: string | null };
  vehicule: { numero: string } | null;
  chauffeur: { nom: string; prenom: string | null } | null;
}

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const AGENDA_STYLE = { INDISPONIBILITE: "bg-red-100 text-red-800", RENDEZ_VOUS: "bg-blue-100 text-blue-800" };
const AGENDA_LABEL = { INDISPONIBILITE: "Indisponibilité", RENDEZ_VOUS: "Rendez-vous" };

/** Vue calendrier du membre : départs planifiés (siens ou de ses véhicules), indisponibilités et rendez-vous. */
export function AgendaCalendrier({ t, id, canEdit }: { t: TypeMembre; id: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const [mois, setMois] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [ajout, setAjout] = useState<string | null>(null);
  const [info, setInfo] = useState("");
  const m = `${mois.getFullYear()}-${pad(mois.getMonth() + 1)}`;
  const agenda = useQuery({ queryKey: ["membre-agenda", t, id, m], queryFn: () => api<Agenda[]>(`membres/${t}/${id}/agenda?mois=${m}`) });
  const deps = useQuery({ queryKey: ["membre-planning", t, id, m], queryFn: () => api<{ applicable: boolean; items: Depart[] }>(`membres/${t}/${id}/planning?mois=${m}`), enabled: t !== "bureau" && t !== "personnel" });
  const suppr = useMutation({ mutationFn: (aid: string) => del(`membres/${t}/${id}/agenda/${aid}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["membre-agenda", t, id] }) });

  const debut = new Date(mois);
  debut.setDate(1 - ((mois.getDay() + 6) % 7));
  const cases = Array.from({ length: 42 }, (_, i) => new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + i));
  const today = ymd(new Date());
  const items = agenda.data ?? [];
  const departs = deps.data?.items ?? [];
  const entreesDu = (jour: string) => items.filter((a) => ymd(new Date(a.debut)) <= jour && ymd(new Date(a.fin)) >= jour);
  const departsDu = (jour: string) => departs.filter((d) => d.date.slice(0, 10) === jour);

  return (
    <div className="space-y-4">
      <Section
        title="Calendrier"
        actions={
          <div className="flex items-center gap-2">
            <button className="btn-ghost px-2 py-1" aria-label="Mois précédent" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></button>
            <span className="min-w-[140px] text-center text-sm font-semibold capitalize">{mois.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</span>
            <button className="btn-ghost px-2 py-1" aria-label="Mois suivant" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></button>
            {canEdit && <button className="btn-primary px-3 py-1" onClick={() => setAjout(today)}><CalendarPlus className="h-4 w-4" /> Ajouter</button>}
          </div>
        }
      >
        <QueryState isLoading={agenda.isLoading || deps.isLoading} error={agenda.error ?? deps.error} onRetry={() => { agenda.refetch(); deps.refetch(); }}>
          <div className="mb-2 flex flex-wrap gap-3 text-xs text-neutral-500">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-red-200" /> Indisponibilité</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-blue-200" /> Rendez-vous</span>
            {t !== "bureau" && <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-brand" /> Départ planifié</span>}
            {t !== "bureau" && <span className="flex items-center gap-1 text-red-700">⚠ départ pendant une indisponibilité</span>}
          </div>
          <div className="overflow-x-auto">
            <div className="grid min-w-[700px] grid-cols-7 gap-px overflow-hidden rounded-xl bg-neutral-200 ring-1 ring-neutral-200">
              {JOURS.map((j) => <div key={j} className="bg-neutral-50 px-2 py-1 text-center text-xs font-semibold text-neutral-500">{j}</div>)}
              {cases.map((d) => {
                const k = ymd(d);
                const dehors = d.getMonth() !== mois.getMonth();
                const e = entreesDu(k);
                const dp = departsDu(k);
                const conflit = dp.length > 0 && e.some((x) => x.type === "INDISPONIBILITE");
                return (
                  <button
                    key={k}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setAjout(k)}
                    className={`min-h-[92px] bg-white p-1.5 text-left align-top text-xs transition hover:bg-brand-soft/30 disabled:cursor-default ${dehors ? "opacity-40" : ""} ${conflit ? "ring-2 ring-inset ring-red-500" : ""}`}
                    aria-label={`${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} : ${dp.length} départ(s), ${e.length} entrée(s)`}
                  >
                    <span className={`mb-1 inline-grid h-5 w-5 place-items-center rounded-full text-[11px] font-semibold ${k === today ? "bg-brand text-white" : "text-neutral-600"}`}>{d.getDate()}</span>
                    {e.map((x) => <span key={x.id} className={`mb-0.5 block truncate rounded px-1 ${AGENDA_STYLE[x.type]}`} title={`${AGENDA_LABEL[x.type]} : ${x.titre}`}>{x.titre}</span>)}
                    {dp.slice(0, 3).map((x) => (
                      <span key={x.id} className="flex items-center gap-1 truncate" title={`${x.heure ?? ""} ${x.ligne.origine.name} → ${x.ligne.destination.name}${x.vehicule ? ` · ${x.vehicule.numero}` : ""}`}>
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: x.ligne.color ?? "#d61f26" }} />
                        {x.heure ?? ""} {x.ligne.destination.name}
                      </span>
                    ))}
                    {dp.length > 3 && <span className="text-neutral-400">+{dp.length - 3}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </QueryState>
      </Section>

      <Section title="Indisponibilités et rendez-vous du mois">
        {info && <p role="status" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{info}</p>}
        {items.length === 0 ? (
          <p className="text-sm text-neutral-500">Aucune entrée ce mois-ci.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 text-sm">
            {items.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className={`rounded px-2 py-0.5 text-xs font-semibold ${AGENDA_STYLE[a.type]}`}>{AGENDA_LABEL[a.type]}</span>
                <span className="min-w-0 flex-1">
                  <strong>{a.titre}</strong>
                  <span className="block text-xs text-neutral-500">
                    {new Date(a.debut).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })} → {new Date(a.fin).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}
                    {a.lieu ? ` · ${a.lieu}` : ""}{a.auteurNom ? ` · saisi par ${a.auteurNom}` : ""}
                  </span>
                </span>
                {canEdit && <button className="text-neutral-400 hover:text-brand" aria-label={`Supprimer ${a.titre}`} onClick={() => window.confirm(`Supprimer « ${a.titre} » ?`) && suppr.mutate(a.id)}><Trash2 className="h-4 w-4" /></button>}
              </li>
            ))}
          </ul>
        )}
      </Section>
      {ajout && (
        <AjoutAgenda
          t={t}
          id={id}
          jour={ajout}
          onClose={() => setAjout(null)}
          onDone={(conflits) => {
            setAjout(null);
            setInfo(conflits ? `Attention : ${conflits} départ(s) déjà affecté(s) à ce chauffeur pendant cette indisponibilité — réaffectez-les dans le planning.` : "");
            qc.invalidateQueries({ queryKey: ["membre-agenda", t, id] });
          }}
        />
      )}
    </div>
  );
}

function AjoutAgenda({ t, id, jour, onClose, onDone }: { t: TypeMembre; id: string; jour: string; onClose: () => void; onDone: (conflits: number) => void }) {
  const [f, setF] = useState({ type: "INDISPONIBILITE" as Agenda["type"], typeIndispoId: "", titre: "", debut: `${jour}T08:00`, fin: `${jour}T17:00`, lieu: "", note: "" });
  const types = useQuery({ queryKey: ["equipe", "types"], queryFn: () => api<{ id: string; libelle: string; cible: string }[]>("indisponibilites/types") });
  const save = useMutation({
    mutationFn: () => post<{ conflits: unknown[] }>(`membres/${t}/${id}/agenda`, { ...f, typeIndispoId: f.type === "INDISPONIBILITE" && f.typeIndispoId ? f.typeIndispoId : null, debut: new Date(f.debut).toISOString(), fin: new Date(f.fin).toISOString(), lieu: f.lieu || null, note: f.note || null }),
    onSuccess: (r) => onDone(r.conflits.length),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  return (
    <Modal title="Ajouter au calendrier" onClose={onClose}>
      <form className="space-y-3" onSubmit={submit}>
        <div className="flex gap-2" role="group" aria-label="Type">
          {(["INDISPONIBILITE", "RENDEZ_VOUS"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={f.type === k} onClick={() => setF({ ...f, type: k })} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ring-1 ${f.type === k ? "bg-ink text-white ring-ink" : "ring-neutral-200"}`}>{AGENDA_LABEL[k]}</button>
          ))}
        </div>
        {f.type === "INDISPONIBILITE" && (
          <label className="block text-sm">Type
            <select className="input" value={f.typeIndispoId} onChange={(e) => setF({ ...f, typeIndispoId: e.target.value, titre: f.titre || (types.data?.find((x) => x.id === e.target.value)?.libelle ?? "") })}>
              <option value="">Indisponibilité (générique)</option>
              {types.data?.filter((x) => x.cible !== "VEHICULE").map((x) => <option key={x.id} value={x.id}>{x.libelle}</option>)}
            </select>
          </label>
        )}
        <label className="block text-sm">Intitulé<input className="input" required value={f.titre} placeholder={f.type === "INDISPONIBILITE" ? "Congé, maladie, formation…" : "Visite médicale, réunion…"} onChange={(e) => setF({ ...f, titre: e.target.value })} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">Début<input type="datetime-local" className="input" required value={f.debut} onChange={(e) => setF({ ...f, debut: e.target.value })} /></label>
          <label className="text-sm">Fin<input type="datetime-local" className="input" required value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} /></label>
        </div>
        {f.type === "RENDEZ_VOUS" && <label className="block text-sm">Lieu<input className="input" value={f.lieu} onChange={(e) => setF({ ...f, lieu: e.target.value })} /></label>}
        <label className="block text-sm">Note<textarea className="input" rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
        {save.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(save.error as Error).message}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}
