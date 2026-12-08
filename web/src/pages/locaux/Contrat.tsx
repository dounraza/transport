import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, FileText, Trash2, Upload } from "lucide-react";
import { del, put } from "../../api";
import { Badge, Modal } from "../../components/ui";
import { upload } from "../vehiculesV2/upload";
import { ar, fmtDate } from "../services/types";
import { STATUT_LOCATION, occupantDe, occupantType, type Location, type TypePiece } from "./types";

export const TYPES_PIECE: [TypePiece, string][] = [["CONTRAT_SIGNE", "Contrat de location signé"], ["CIN", "Carte d'identité"], ["NIF_STAT", "NIF / STAT"], ["RCS", "Registre du commerce (RCS)"], ["AUTORISATION", "Autorisation d'exploitation"], ["AUTRE", "Autre pièce"]];
export const DUREES = [3, 6, 12, 24, 36, 60];
export const libelleDuree = (n: number | null | undefined) => (!n ? "Durée à préciser" : n % 12 === 0 ? `${n / 12} an${n > 12 ? "s" : ""}` : `${n} mois`);
export const contratSigne = (l: Location) => l.pieces?.some((p) => p.type === "CONTRAT_SIGNE") ?? false;

/** Jours avant la fin de la location (négatif : échue). */
export const joursAvantFin = (l: Location) => (l.dateFin ? Math.ceil((new Date(l.dateFin).getTime() - Date.now()) / 86400000) : null);

/** Échéance et état du contrat (badges). */
export function EtatContrat({ l }: { l: Location }) {
  const j = joursAvantFin(l);
  return (
    <span className="inline-flex flex-wrap gap-1">
      {l.statut === "ACCEPTEE" && (contratSigne(l) ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Contrat signé</Badge> : <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20">Contrat signé à déposer</Badge>)}
      {l.statut === "ACCEPTEE" && j !== null && j <= 60 && <Badge className={j < 0 ? "bg-red-50 text-red-700 ring-red-600/20" : "bg-amber-50 text-amber-700 ring-amber-600/20"}>{j < 0 ? `Échue depuis ${-j} j` : `Fin dans ${j} j`}</Badge>}
    </span>
  );
}

/** Pièces jointes d'une demande ou d'une location : liste, téléchargement, dépôt, retrait. */
export function PiecesLocation({ l, peutDeposer, peutRetirer }: { l: Location; peutDeposer: boolean; peutRetirer: boolean }) {
  const qc = useQueryClient();
  const [type, setType] = useState<TypePiece>(contratSigne(l) ? "CIN" : "CONTRAT_SIGNE");
  const [err, setErr] = useState("");
  const deposer = useMutation({
    mutationFn: (f: File) => { const fd = new FormData(); fd.append("type", type); fd.append("fichier", f); return upload(`locaux/locations/${l.id}/pieces`, fd); },
    onSuccess: () => { setErr(""); qc.invalidateQueries({ queryKey: ["locaux"] }); },
    onError: (e: Error) => setErr(e.message),
  });
  const retirer = useMutation({ mutationFn: (id: string) => del(`locaux/pieces/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["locaux"] }), onError: (e: Error) => setErr(e.message) });
  const pieces = l.pieces ?? [];
  return (
    <div className="space-y-2">
      {pieces.length === 0 ? <p className="text-sm text-neutral-500">Aucune pièce jointe.</p> : (
        <ul className="divide-y divide-neutral-100 text-sm">
          {pieces.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
              <a href={`/api/locaux/pieces/${p.id}/fichier`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
                {p.type === "CONTRAT_SIGNE" ? <CheckCircle2 className="h-4 w-4 text-green-600" aria-hidden /> : <FileText className="h-4 w-4" aria-hidden />}{p.libelle}
              </a>
              <span className="flex items-center gap-2 text-xs text-neutral-500">{p.nomFichier} · {fmtDate(p.createdAt)}{p.auteurNom ? ` · ${p.auteurNom}` : ""}
                {peutRetirer && <button className="text-neutral-400 hover:text-red-700" aria-label={`Retirer ${p.libelle}`} onClick={() => window.confirm(`Retirer « ${p.libelle} » ?`) && retirer.mutate(p.id)}><Trash2 className="h-3.5 w-3.5" /></button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {peutDeposer && (
        <div className="flex flex-wrap items-center gap-2">
          <select className="input w-auto py-1 text-sm" aria-label="Type de pièce" value={type} onChange={(e) => setType(e.target.value as TypePiece)}>{TYPES_PIECE.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <label className={`btn-ghost cursor-pointer py-1 text-sm ${deposer.isPending ? "opacity-50" : ""}`}><Upload className="h-4 w-4" /> {deposer.isPending ? "Envoi…" : "Déposer (PDF, image)"}
            <input type="file" className="sr-only" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={deposer.isPending} onChange={(e) => { const f = e.target.files?.[0]; if (f) deposer.mutate(f); e.target.value = ""; }} />
          </label>
        </div>
      )}
      {err && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
    </div>
  );
}

const d10 = (s: string | null) => (s ? s.slice(0, 10) : "");

/** Fiche d'une location pour la gare : locataire, contrat (référence, durée, dates, loyer, préavis), pièces, historique. */
export function FicheLocation({ l, onClose }: { l: Location; onClose: () => void }) {
  const qc = useQueryClient();
  const modifiable = l.statut === "DEMANDEE" || l.statut === "ACCEPTEE";
  const [f, setF] = useState({
    occupantNom: l.occupantNom, nomCommercial: l.nomCommercial ?? "", occupantContact: l.occupantContact ?? "", occupantAdresse: l.occupantAdresse ?? "",
    nif: l.nif ?? "", stat: l.stat ?? "", rcs: l.rcs ?? "", codeClient: l.codeClient ?? "", referenceContrat: l.referenceContrat ?? "",
    dureeMois: l.dureeMois ? String(l.dureeMois) : "", dateDebut: d10(l.dateDebut), dateFin: d10(l.dateFin), loyerMensuel: l.loyerMensuel != null ? String(l.loyerMensuel) : "",
    preavisMois: l.preavisMois != null ? String(l.preavisMois) : "", renouvellementAuto: l.renouvellementAuto ?? false,
  });
  const [finAuto, setFinAuto] = useState(true);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const n = (v: string) => v.trim() || null;
  const save = useMutation({
    mutationFn: () => put(`locaux/locations/${l.id}`, {
      occupantNom: f.occupantNom, nomCommercial: n(f.nomCommercial), occupantContact: n(f.occupantContact), occupantAdresse: n(f.occupantAdresse), nif: n(f.nif), stat: n(f.stat), rcs: n(f.rcs),
      codeClient: n(f.codeClient), referenceContrat: n(f.referenceContrat), dureeMois: f.dureeMois ? Number(f.dureeMois) : null, dateDebut: f.dateDebut || null,
      ...(finAuto && f.dureeMois ? {} : { dateFin: f.dateFin || null }), loyerMensuel: f.loyerMensuel ? Number(f.loyerMensuel) : null, preavisMois: f.preavisMois ? Number(f.preavisMois) : null, renouvellementAuto: f.renouvellementAuto,
    }),
    onSuccess: () => { setErr(""); setOk("Contrat enregistré."); qc.invalidateQueries({ queryKey: ["locaux"] }); },
    onError: (e: Error) => { setOk(""); setErr(e.message); },
  });
  const champ = (k: keyof typeof f, label: string, props: Record<string, unknown> = {}) => (
    <label className="block text-sm">{label}<input className="input mt-0.5" value={String(f[k])} disabled={!modifiable} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></label>
  );
  return (
    <Modal title={`Location ${l.numero}`} onClose={onClose}>
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={STATUT_LOCATION[l.statut][1]}>{STATUT_LOCATION[l.statut][0]}</Badge>
          <span className="font-semibold">{l.typeLocal.libelle}{l.local ? ` ${l.local.numero}` : ""}</span>
          <EtatContrat l={l} />
        </div>
        <p className="text-neutral-600">{occupantDe(l)} · {occupantType(l)}{l.source ? ` · ${l.source}` : ""}</p>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <fieldset className="grid gap-2 rounded-xl bg-neutral-50 p-3 sm:grid-cols-2">
            <legend className="px-1 font-semibold">Locataire</legend>
            {champ("occupantNom", "Nom du locataire")}
            {champ("nomCommercial", "Nom commercial")}
            {champ("occupantContact", "Contact")}
            {champ("occupantAdresse", "Adresse")}
            {champ("nif", "NIF")}
            {champ("stat", "STAT")}
            {champ("rcs", "RCS")}
            {champ("codeClient", "Code client")}
          </fieldset>
          <fieldset className="grid gap-2 rounded-xl bg-neutral-50 p-3 sm:grid-cols-2">
            <legend className="px-1 font-semibold">Contrat et délais</legend>
            {champ("referenceContrat", "Référence du contrat", { placeholder: "GRV/COM/…" })}
            <label className="block text-sm">Durée de la location
              <select className="input mt-0.5" value={f.dureeMois} disabled={!modifiable} onChange={(e) => setF({ ...f, dureeMois: e.target.value })}>
                <option value="">À préciser</option>
                {[...new Set([...DUREES, ...(l.dureeMois ? [l.dureeMois] : [])])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{libelleDuree(d)}</option>)}
              </select>
            </label>
            {champ("dateDebut", "Début", { type: "date" })}
            <label className="block text-sm">Fin
              <input type="date" className="input mt-0.5" value={f.dateFin} disabled={!modifiable || (finAuto && !!f.dureeMois)} onChange={(e) => setF({ ...f, dateFin: e.target.value })} />
              {f.dureeMois && <span className="mt-0.5 flex items-center gap-1 text-xs text-neutral-500"><input type="checkbox" checked={finAuto} onChange={(e) => setFinAuto(e.target.checked)} /> calculée d'après la durée</span>}
            </label>
            {champ("loyerMensuel", "Loyer (Ar / mois)", { type: "number", min: 0 })}
            {champ("preavisMois", "Préavis (mois)", { type: "number", min: 0, max: 24 })}
            <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" checked={f.renouvellementAuto} disabled={!modifiable} onChange={(e) => setF({ ...f, renouvellementAuto: e.target.checked })} /> Renouvellement par tacite reconduction</label>
          </fieldset>
          {err && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{err}</p>}
          {ok && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-green-800">{ok}</p>}
          {modifiable && <div className="flex justify-end"><button className="btn-primary" disabled={save.isPending}>Enregistrer le contrat</button></div>}
        </form>
        <section className="rounded-xl p-3 ring-1 ring-neutral-200">
          <h3 className="mb-2 font-semibold">Pièces jointes</h3>
          <PiecesLocation l={l} peutDeposer={modifiable || l.statut === "RESILIEE"} peutRetirer />
        </section>
        {l.historique.length > 0 && (
          <section>
            <h3 className="mb-1 font-semibold">Historique</h3>
            <ul className="space-y-0.5 text-xs text-neutral-600">{[...l.historique].reverse().map((h, i) => <li key={i}>{new Date(h.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} · {h.libelle} · {h.auteur}</li>)}</ul>
          </section>
        )}
        <p className="text-xs text-neutral-400">Loyer actuel : {ar(l.loyerMensuel ?? l.typeLocal.loyerMensuel)} / mois</p>
      </div>
    </Modal>
  );
}
