import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";

export type Jour = "LUN" | "MAR" | "MER" | "JEU" | "VEN" | "SAM" | "DIM";
export const JOURS: [Jour, string][] = [["LUN", "Lundi"], ["MAR", "Mardi"], ["MER", "Mercredi"], ["JEU", "Jeudi"], ["VEN", "Vendredi"], ["SAM", "Samedi"], ["DIM", "Dimanche"]];
export interface CreneauModele { jours: Jour[]; debut: string; fin: string; tache: string; effectif: number }
export interface ModeleHoraire { id: string; nom: string; couleur: string; actif: boolean; creneaux: CreneauModele[]; besoins?: { heure: number; effectif: number }[] }

const minutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
/** Effectif prévu par le modèle pendant l'heure h (créneaux du jour qui chevauchent [h, h+1[). */
export function prevuA(m: ModeleHoraire, jour: Jour, h: number) {
  return m.creneaux.filter((c) => c.jours.includes(jour) && minutes(c.debut) < (h + 1) * 60 && minutes(c.fin) > h * 60).reduce((s, c) => s + c.effectif, 0);
}
export const besoinA = (m: ModeleHoraire, h: number) => m.besoins?.find((b) => b.heure === h)?.effectif ?? 0;
export const jourCourant = (): Jour => JOURS[(new Date().getDay() + 6) % 7][0];

/** Plage affichée : heures couvertes par les créneaux et les besoins, au moins 4 h - 21 h (ouverture de la gare). */
function plage(modeles: ModeleHoraire[]) {
  let a = 4, b = 21;
  for (const m of modeles) {
    for (const c of m.creneaux) { a = Math.min(a, Math.floor(minutes(c.debut) / 60)); b = Math.max(b, Math.ceil(minutes(c.fin) / 60) - 1); }
    for (const x of m.besoins ?? []) { a = Math.min(a, x.heure); b = Math.max(b, x.heure); }
  }
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

/**
 * Profil horaire : effectif prévu par heure (barres empilées par modèle, couleur du modèle) et besoin par heure
 * (repère noir) ; un manque est signalé en rouge (« −n »). Survol : détail de l'heure. Tableau récapitulatif dessous.
 */
export function ProfilHoraire({ modeles, jour, compact = false }: { modeles: ModeleHoraire[]; jour: Jour; compact?: boolean }) {
  const heures = useMemo(() => plage(modeles), [modeles]);
  const lignes = heures.map((h) => {
    const parts = modeles.map((m) => ({ m, n: prevuA(m, jour, h) })).filter((p) => p.n > 0);
    return { h, parts, prevu: parts.reduce((s, p) => s + p.n, 0), besoin: modeles.reduce((s, m) => s + besoinA(m, h), 0) };
  });
  const max = Math.max(1, ...lignes.map((l) => Math.max(l.prevu, l.besoin)));
  const hauteur = compact ? 70 : 200;
  const [survol, setSurvol] = useState<number | null>(null);
  const manques = lignes.filter((l) => l.besoin > l.prevu);
  const avecBesoins = lignes.some((l) => l.besoin > 0);
  const pointe = lignes.reduce((a, l) => (l.besoin > a.besoin ? l : a), lignes[0]);
  return (
    <div>
      <div className="relative flex items-end gap-[2px]" style={{ height: hauteur + (compact ? 14 : 34) }} onMouseLeave={() => setSurvol(null)}>
        {lignes.map((l) => (
          <div key={l.h} className="group relative flex h-full flex-1 flex-col justify-end" onMouseEnter={() => setSurvol(l.h)} aria-label={`${l.h} h : ${l.prevu} prévu(s)${l.besoin ? `, besoin ${l.besoin}` : ""}`}>
            {!compact && l.besoin > l.prevu && <span className="absolute left-0 right-0 text-center text-[10px] font-bold text-red-700" style={{ bottom: (l.besoin / max) * hauteur + 18 }}>−{l.besoin - l.prevu}</span>}
            <div className="flex flex-col-reverse gap-[2px]" style={{ height: (l.prevu / max) * hauteur }}>
              {l.parts.map((p, i) => <div key={p.m.id} className={i === l.parts.length - 1 ? "rounded-t" : ""} style={{ flex: p.n, background: p.m.couleur, opacity: survol === null || survol === l.h ? 1 : 0.45 }} />)}
            </div>
            {l.besoin > 0 && <div className="absolute left-0 right-0 h-[2px] bg-neutral-900" style={{ bottom: (l.besoin / max) * hauteur + (compact ? 14 : 18) }} aria-hidden />}
            <span className={`mt-1 text-center text-[10px] text-neutral-500 ${compact && l.h % 2 ? "invisible" : ""}`}>{l.h}h</span>
          </div>
        ))}
        {survol !== null && !compact && (() => {
          const l = lignes.find((x) => x.h === survol)!;
          return (
            <div className="pointer-events-none absolute right-0 top-0 z-10 min-w-[180px] rounded-lg bg-white p-2 text-xs shadow-lg ring-1 ring-neutral-200">
              <p className="font-semibold">{l.h} h – {l.h + 1} h</p>
              {l.parts.map((p) => <p key={p.m.id} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: p.m.couleur }} />{p.m.nom} : {p.n}</p>)}
              <p className="mt-1 border-t border-neutral-100 pt-1">Prévu : <b>{l.prevu}</b>{l.besoin ? <> · besoin : <b>{l.besoin}</b></> : null}</p>
              {l.besoin > l.prevu && <p className="font-semibold text-red-700">Manque {l.besoin - l.prevu} personne(s)</p>}
            </div>
          );
        })()}
      </div>
      {!compact && (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-neutral-600">
          {modeles.filter((m) => lignes.some((l) => l.parts.some((p) => p.m.id === m.id))).map((m) => <span key={m.id} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: m.couleur }} />{m.nom}</span>)}
          {avecBesoins && <span className="inline-flex items-center gap-1.5"><span className="h-[2px] w-4 bg-neutral-900" />Besoin par heure</span>}
          {manques.length > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-red-700"><AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {manques.length} heure(s) sous le besoin : {manques.map((l) => `${l.h} h`).join(", ")}</span>
          ) : avecBesoins ? <span className="font-semibold text-green-700">Besoin couvert à chaque heure</span> : null}
          {avecBesoins && pointe && <span>· pointe : {pointe.h} h ({pointe.besoin} personnes)</span>}
        </div>
      )}
      {compact && manques.length > 0 && <p className="mt-1 text-[11px] font-semibold text-red-700">Sous le besoin : {manques.map((l) => `${l.h} h`).join(", ")}</p>}
    </div>
  );
}

/** Créneaux du jour, sur l'axe horaire (une ligne par créneau). */
export function FrisesCreneaux({ modeles, jour }: { modeles: ModeleHoraire[]; jour: Jour }) {
  const heures = plage(modeles);
  const a = heures[0] * 60, b = (heures.at(-1)! + 1) * 60;
  const rangs = modeles.flatMap((m) => m.creneaux.filter((c) => c.jours.includes(jour)).map((c) => ({ m, c })));
  if (!rangs.length) return <p className="text-sm text-neutral-500">Aucun créneau ce jour.</p>;
  return (
    <div className="space-y-1">
      <div className="relative ml-[170px] h-4 text-[10px] text-neutral-400">{heures.filter((h) => h % 2 === 0).map((h) => <span key={h} className="absolute -translate-x-1/2" style={{ left: `${((h * 60 - a) / (b - a)) * 100}%` }}>{h}h</span>)}</div>
      {rangs.map(({ m, c }, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          <span className="w-[162px] shrink-0 truncate" title={`${m.nom} — ${c.tache}`}><b>{m.nom}</b> · {c.tache}</span>
          <div className="relative h-5 flex-1 rounded bg-neutral-100">
            <div className="absolute inset-y-0 flex items-center justify-center rounded text-[10px] font-semibold text-white" title={`${c.debut}–${c.fin} · ${c.effectif} pers.`} style={{ left: `${((minutes(c.debut) - a) / (b - a)) * 100}%`, width: `${((minutes(c.fin) - minutes(c.debut)) / (b - a)) * 100}%`, background: m.couleur }}>{c.debut}–{c.fin} · {c.effectif}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Onglet « Vue horaire » : tous les modèles actifs pour un jour de la semaine. */
export function VueHoraire({ modeles }: { modeles: ModeleHoraire[] }) {
  const [jour, setJour] = useState<Jour>(jourCourant());
  const [choix, setChoix] = useState("");
  const actifs = modeles.filter((m) => m.actif && (!choix || m.id === choix));
  const heures = plage(actifs);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Jour de la semaine">
          {JOURS.map(([k, l]) => <button key={k} aria-pressed={jour === k} onClick={() => setJour(k)} className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${jour === k ? "bg-brand text-white ring-brand" : "bg-white text-neutral-600 ring-neutral-300"}`}>{l}</button>)}
        </div>
        <select className="input w-auto" aria-label="Modèle" value={choix} onChange={(e) => setChoix(e.target.value)}>
          <option value="">Tous les modèles actifs</option>
          {modeles.filter((m) => m.actif).map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
        </select>
      </div>
      {actifs.length === 0 ? <p className="card p-5 text-sm text-neutral-500">Aucun modèle actif : créez un modèle d'équipe.</p> : (
        <>
          <section className="card p-5">
            <h3 className="mb-1 font-semibold">Effectif par heure</h3>
            <p className="mb-3 text-xs text-neutral-500">Barres : personnes prévues par les créneaux des modèles ; trait noir : besoin par heure (pointes des premiers départs, de l'après-midi…). Survolez une heure pour le détail.</p>
            <ProfilHoraire modeles={actifs} jour={jour} />
          </section>
          <section className="card p-5">
            <h3 className="mb-3 font-semibold">Créneaux de la journée</h3>
            <FrisesCreneaux modeles={actifs} jour={jour} />
          </section>
          <section className="card overflow-x-auto">
            <table className="table-base text-xs">
              <thead><tr><th>Modèle</th>{heures.map((h) => <th key={h} className="text-center">{h}h</th>)}</tr></thead>
              <tbody>
                {actifs.map((m) => (
                  <tr key={m.id}>
                    <td className="whitespace-nowrap"><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: m.couleur }} />{m.nom}</td>
                    {heures.map((h) => { const p = prevuA(m, jour, h), b = besoinA(m, h); return <td key={h} className={`text-center ${b > p ? "font-bold text-red-700" : ""}`} title={b ? `prévu ${p} / besoin ${b}` : undefined}>{p || "·"}{b ? <span className="text-neutral-400">/{b}</span> : null}</td>; })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-4 pb-3 text-[11px] text-neutral-500">Prévu / besoin par heure ; en rouge, heures sous le besoin.</p>
          </section>
        </>
      )}
    </div>
  );
}
