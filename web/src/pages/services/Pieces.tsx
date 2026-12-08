import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, FileText, PenLine, Plus, Printer, Trash2, Upload, X } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, QueryState, TexteLong } from "../../components/ui";
import { upload } from "../vehiculesV2/upload";
import { fichierUrl, fmtDate, PIECE_TYPE, PRODUITS, ar, REFERENCE, type Champ, type ChampType, type DocDossier, type Formulaire, type Offre, type Operation, type Partenaire, type PieceFournie, type PieceOperation, type PieceType, type TypeReference } from "./types";

type Valeurs = Record<string, string | number | boolean | null>;

/* ================================================================== */
/* Formulaire : saisie (pré-remplie) et impression                      */
/* ================================================================== */

export function FormulaireModal({ formulaire, initial, onClose, onValider, lectureSeule }: { formulaire: Formulaire; initial: Valeurs; onClose: () => void; onValider?: (v: Valeurs) => void; lectureSeule?: boolean }) {
  const [v, setV] = useState<Valeurs>(initial);
  const [err, setErr] = useState("");
  const valider = () => {
    const manque = formulaire.champs.find((c) => c.obligatoire && (v[c.cle] === undefined || v[c.cle] === null || v[c.cle] === "" || v[c.cle] === false));
    if (manque) return setErr(`Le champ « ${manque.libelle} » est obligatoire.`);
    onValider?.(v);
  };
  return (
    <Modal title={formulaire.titre} onClose={onClose}>
      {formulaire.description && <p className="mb-3 text-sm text-neutral-500">{formulaire.description}</p>}
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); valider(); }}>
        {formulaire.champs.map((c) =>
          c.type === "REFERENCE" ? (
            <ChampReference key={c.cle} c={c} libelle={v[c.cle]} id={v[`${c.cle}__id`]} disabled={lectureSeule} onChange={(id, libelle) => setV({ ...v, [c.cle]: libelle, [`${c.cle}__id`]: id })} />
          ) : (
            <ChampInput key={c.cle} c={c} value={v[c.cle]} disabled={lectureSeule} onChange={(x) => setV({ ...v, [c.cle]: x })} />
          ),
        )}
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => imprimerFormulaire(formulaire, v)}><Printer className="h-4 w-4" /> Imprimer</button>
          {!lectureSeule && <button className="btn-primary">Enregistrer le formulaire</button>}
        </div>
      </form>
    </Modal>
  );
}

function ChampInput({ c, value, onChange, disabled }: { c: Champ; value: Valeurs[string] | undefined; onChange: (v: Valeurs[string]) => void; disabled?: boolean }) {
  const label = <span className="label">{c.libelle}{c.obligatoire ? " *" : ""}</span>;
  if (c.type === "CASE") return <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" disabled={disabled} checked={!!value} onChange={(e) => onChange(e.target.checked)} /> {c.libelle}</label>;
  return (
    <label className="block">
      {label}
      {c.type === "ZONE" ? (
        <textarea className="input" rows={3} disabled={disabled} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
      ) : c.type === "CHOIX" ? (
        <select className="input" disabled={disabled} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)}><option value="">—</option>{c.options?.map((o) => <option key={o}>{o}</option>)}</select>
      ) : (
        <input className="input" disabled={disabled} type={c.type === "NOMBRE" ? "number" : c.type === "DATE" ? "date" : "text"} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
      )}
      {c.aide && <span className="text-xs text-neutral-500">{c.aide}</span>}
    </label>
  );
}

/** Champ lié à la base : liste des éléments de la coopérative (véhicules, personnes, organisations). */
function ChampReference({ c, libelle, id, onChange, disabled }: { c: Champ; libelle: Valeurs[string] | undefined; id: Valeurs[string] | undefined; onChange: (id: string, libelle: string) => void; disabled?: boolean }) {
  const type = c.reference as TypeReference;
  const q = useQuery({ queryKey: ["services", "references", type], queryFn: () => api<{ id: string; libelle: string; detail: string }[]>(`services/references?type=${type}`), enabled: !disabled && !!type, staleTime: 60_000 });
  const label = <span className="label">{c.libelle}{c.obligatoire ? " *" : ""}</span>;
  if (disabled) return <label className="block">{label}<input className="input" disabled value={String(libelle ?? "")} /></label>;
  return (
    <label className="block">
      {label}
      <select className="input" value={String(id ?? "")} onChange={(e) => { const el = q.data?.find((x) => x.id === e.target.value); onChange(e.target.value, el?.libelle ?? ""); }}>
        <option value="">{q.isLoading ? "Chargement…" : `— ${REFERENCE[type] ?? "Élément"} —`}</option>
        {q.data?.map((x) => <option key={x.id} value={x.id}>{x.libelle}{x.detail ? ` · ${x.detail}` : ""}</option>)}
      </select>
      <span className="text-xs text-neutral-500">{c.aide ?? `${REFERENCE[type] ?? "Élément"} de votre coopérative`}</span>
    </label>
  );
}

const echapper = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Version imprimable du formulaire complété (à signer puis joindre). */
export function imprimerFormulaire(f: Formulaire, v: Valeurs, entete?: { partenaire?: string; logo?: string | null; numero?: string }) {
  const w = window.open("", "_blank", "width=820,height=1000");
  if (!w) return;
  const val = (c: Champ) => (c.type === "CASE" ? (v[c.cle] ? "☑ Oui" : "☐ Non") : echapper(String(v[c.cle] ?? "")));
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${echapper(f.titre)}</title>
<style>body{font-family:Arial,sans-serif;color:#111;margin:32px}h1{font-size:20px;margin:8px 0}table{width:100%;border-collapse:collapse;margin-top:16px}td{border:1px solid #999;padding:8px;font-size:13px;vertical-align:top}td.l{width:40%;background:#f4f4f4;font-weight:bold}.sig{display:flex;gap:24px;margin-top:48px}.sig div{flex:1;border-top:1px solid #333;padding-top:6px;font-size:12px;height:70px}img{height:42px}.m{color:#555;font-size:12px}</style></head><body>
${entete?.logo ? `<img src="${location.origin}${fichierUrl(entete.logo)}" alt="">` : ""}
<h1>${echapper(f.titre)}</h1><p class="m">${echapper(entete?.partenaire ?? "")}${entete?.numero ? ` — demande ${echapper(entete.numero)}` : ""}${f.description ? `<br>${echapper(f.description)}` : ""}</p>
<table>${f.champs.map((c) => `<tr><td class="l">${echapper(c.libelle)}</td><td>${val(c).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>
<div class="sig"><div>Fait à ………………………… le ……………………</div><div>Signature et cachet du demandeur</div></div>
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

/* ================================================================== */
/* Nouvelle demande : pièces à joindre                                  */
/* ================================================================== */

export interface PiecesSaisie {
  fichiers: Record<string, File | undefined>;
  formulaires: Record<string, Valeurs | undefined>;
  dossier?: Record<string, boolean>; // pièce = document du dossier de l'objet (dernière version)
}

const fmtDossier = (d: DocDossier) => `${d.libelle}${d.numero ? ` n° ${d.numero}` : ""} — version ${d.version}${d.dateValidite ? `, valable jusqu'au ${fmtDate(d.dateValidite)}` : ""}`;

/** Saisie des pièces d'une opération (fichiers, modèles, formulaires) avant l'envoi de la demande. */
export function PiecesDemande({ op, refId, partenaire, saisie, setSaisie }: { op: Operation; refId?: string; partenaire: Partenaire; saisie: PiecesSaisie; setSaisie: (s: PiecesSaisie) => void }) {
  const [ouvert, setOuvert] = useState<PieceOperation | null>(null);
  const pre = useQuery({ queryKey: ["services", "pre", op.id, refId], queryFn: () => api<Record<string, string>>(`services/operations/${op.id}/preremplissage${refId ? `?refId=${refId}` : ""}`), enabled: !!op.pieces?.some((p) => p.type === "FORMULAIRE") });
  const initial = (p: PieceOperation): Valeurs => saisie.formulaires[p.id] ?? Object.fromEntries((p.formulaire?.champs ?? []).map((c) => [c.cle, c.source ? pre.data?.[c.source] ?? "" : c.type === "CASE" ? false : ""]));
  const dossier = useQuery({ queryKey: ["services", "dossier", op.id, refId], queryFn: () => api<Record<string, DocDossier>>(`services/operations/${op.id}/dossier${refId ? `?refId=${refId}` : ""}`), enabled: !!op.pieces?.some((p) => p.type !== "FORMULAIRE" && p.typeDocumentId) && (op.cible === "COOPERATIVE" || !!refId) });
  const lier = (pieceId: string, oui: boolean) => setSaisie({ ...saisie, dossier: { ...(saisie.dossier ?? {}), [pieceId]: oui }, fichiers: oui ? { ...saisie.fichiers, [pieceId]: undefined } : saisie.fichiers });
  if (!op.pieces?.length) return null;
  return (
    <fieldset className="space-y-2 rounded-xl bg-neutral-50 p-3">
      <legend className="px-1 text-sm font-semibold">Pièces à joindre</legend>
      {op.pieces.map((p) => {
        const fichier = saisie.fichiers[p.id];
        const rempli = !!saisie.formulaires[p.id];
        const doc = p.type !== "FORMULAIRE" ? dossier.data?.[p.id] : undefined;
        const lie = !!saisie.dossier?.[p.id] && !!doc?.disponible;
        const ok = p.type === "FORMULAIRE" ? rempli && (!p.signatureRequise || !!fichier) : !!fichier || lie;
        return (
          <div key={p.id} className="rounded-lg bg-white p-2 ring-1 ring-neutral-200">
            <div className="flex flex-wrap items-center gap-2">
              {ok ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <span className={`h-4 w-4 rounded-full border-2 ${p.obligatoire ? "border-brand" : "border-neutral-300"}`} />}
              <span className="flex-1 text-sm font-semibold">{p.libelle}{p.obligatoire ? <span className="text-brand"> *</span> : <span className="text-xs font-normal text-neutral-500"> (facultatif)</span>}</span>
              <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">{PIECE_TYPE[p.type]}</Badge>
            </div>
            {p.description && <div className="ml-6"><TexteLong texte={p.description} /></div>}
            {doc && (
              <div className={`ml-6 mt-1 rounded-lg px-2 py-1.5 text-xs ${lie ? "bg-green-50 text-green-800" : "bg-blue-50 text-blue-800"}`}>
                <p><b>Dans le dossier :</b> {fmtDossier(doc)}{doc.disponible ? "" : " (sans fichier)"}</p>
                {doc.disponible && (
                  <label className="mt-1 flex items-center gap-1.5 font-semibold">
                    <input type="checkbox" className="h-3.5 w-3.5 accent-brand" checked={lie} onChange={(e) => lier(p.id, e.target.checked)} />
                    Utiliser le document du dossier (le partenaire verra toujours sa dernière version)
                  </label>
                )}
              </div>
            )}
            <div className="ml-6 mt-1 flex flex-wrap items-center gap-2">
              {p.type === "MODELE" && p.modeleFichier && <a className="btn-ghost px-2 py-1 text-xs" href={fichierUrl(p.modeleFichier)} target="_blank" rel="noreferrer"><Download className="h-3.5 w-3.5" /> Télécharger le modèle</a>}
              {p.type === "FORMULAIRE" && p.formulaire && (
                <>
                  <button type="button" className={rempli ? "btn-ghost px-2 py-1 text-xs" : "btn-primary px-2 py-1 text-xs"} onClick={() => setOuvert(p)}><PenLine className="h-3.5 w-3.5" /> {rempli ? "Modifier le formulaire" : "Remplir le formulaire"}</button>
                  {rempli && <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => imprimerFormulaire(p.formulaire!, saisie.formulaires[p.id]!, { partenaire: partenaire.nom, logo: partenaire.logo })}><Printer className="h-3.5 w-3.5" /> Imprimer pour signature</button>}
                </>
              )}
              {(p.type !== "FORMULAIRE" || p.signatureRequise) && !lie && (
                <label className="btn-ghost cursor-pointer px-2 py-1 text-xs">
                  <Upload className="h-3.5 w-3.5" /> {fichier ? fichier.name.slice(0, 28) : p.type === "FORMULAIRE" ? "Joindre la version signée" : doc?.disponible ? "Joindre un autre fichier" : "Joindre le fichier"}
                  <input type="file" className="hidden" accept="application/pdf,image/*" onChange={(e) => setSaisie({ ...saisie, fichiers: { ...saisie.fichiers, [p.id]: e.target.files?.[0] } })} />
                </label>
              )}
            </div>
          </div>
        );
      })}
      <p className="text-xs text-neutral-500">Les formulaires sont transmis au partenaire avec leurs réponses ; imprimez-les pour les signer puis joignez la version signée.</p>
      {ouvert?.formulaire && (
        <FormulaireModal formulaire={ouvert.formulaire} initial={initial(ouvert)} onClose={() => setOuvert(null)} onValider={(v) => { setSaisie({ ...saisie, formulaires: { ...saisie.formulaires, [ouvert.id]: v } }); setOuvert(null); }} />
      )}
    </fieldset>
  );
}

/** Pièces obligatoires non encore saisies (contrôle avant envoi). */
export function piecesManquantes(op: Operation | undefined, s: PiecesSaisie) {
  return (op?.pieces ?? []).filter((p) => p.obligatoire && (p.type === "FORMULAIRE" ? !s.formulaires[p.id] || (p.signatureRequise && !s.fichiers[p.id]) : !s.fichiers[p.id] && !s.dossier?.[p.id])).map((p) => p.libelle);
}

/** Envoi des fichiers après la création de la demande. */
export async function envoyerPieces(demandeId: string, s: PiecesSaisie) {
  for (const [pieceId, oui] of Object.entries(s.dossier ?? {})) if (oui && !s.fichiers[pieceId]) await post(`services/demandes/${demandeId}/pieces/${pieceId}/dossier`, {});
  for (const [pieceId, f] of Object.entries(s.fichiers)) {
    if (!f) continue;
    const fd = new FormData();
    fd.append("fichier", f);
    await upload(`services/demandes/${demandeId}/pieces/${pieceId}`, fd);
  }
}

/* ================================================================== */
/* Demande : pièces fournies (coopérative, partenaire, CPP)             */
/* ================================================================== */

export function PiecesDemandeDetail({ demandeId, numero, statut, pieces, partenaire }: { demandeId: string; numero: string; statut: string; pieces: { piece: PieceOperation; fournie: PieceFournie | null; dossier?: DocDossier | null; complete: boolean }[]; partenaire: { nom: string; logo?: string | null } }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [voir, setVoir] = useState<{ p: PieceOperation; v: Valeurs } | null>(null);
  const [err, setErr] = useState("");
  const coop = user?.role === "COOPERATIVE";
  const modifiable = coop && (statut === "SOUMISE" || statut === "EN_COURS");
  const joindre = useMutation({
    mutationFn: ({ pieceId, f }: { pieceId: string; f: File }) => { const fd = new FormData(); fd.append("fichier", f); return upload(`services/demandes/${demandeId}/pieces/${pieceId}`, fd); },
    onSuccess: () => { setErr(""); qc.invalidateQueries({ queryKey: ["services", "demande", demandeId] }); },
    onError: (e: Error) => setErr(e.message),
  });
  const lierDossier = useMutation({
    mutationFn: (pieceId: string) => post(`services/demandes/${demandeId}/pieces/${pieceId}/dossier`, {}),
    onSuccess: () => { setErr(""); qc.invalidateQueries({ queryKey: ["services", "demande", demandeId] }); },
    onError: (e: Error) => setErr(e.message),
  });
  const valeurs = useMutation({
    mutationFn: ({ pieceId, v }: { pieceId: string; v: Valeurs }) => put(`services/demandes/${demandeId}/pieces/${pieceId}/valeurs`, { valeurs: v }),
    onSuccess: () => { setErr(""); setVoir(null); qc.invalidateQueries({ queryKey: ["services", "demande", demandeId] }); },
    onError: (e: Error) => setErr(e.message),
  });
  if (!pieces.length) return null;
  return (
    <div className="rounded-xl bg-neutral-50 p-3">
      <p className="mb-2 font-semibold">Pièces jointes</p>
      <ul className="space-y-1.5">
        {pieces.map(({ piece: p, fournie: f, dossier, complete }) => (
          <li key={p.id} className="flex flex-wrap items-center gap-2">
            {complete ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <span className={`h-4 w-4 rounded-full border-2 ${p.obligatoire ? "border-brand" : "border-neutral-300"}`} />}
            <span className="flex-1">{p.libelle}{p.obligatoire ? "" : <span className="text-xs text-neutral-500"> (facultatif)</span>}</span>
            {f?.valeurs && p.formulaire && <button type="button" className="text-xs font-semibold text-brand hover:underline" onClick={() => setVoir({ p, v: f.valeurs! })}>Réponses</button>}
            {f?.fichier && <a className="text-xs font-semibold text-brand hover:underline" href={fichierUrl(f.fichier)} target="_blank" rel="noreferrer"><FileText className="mr-0.5 inline h-3.5 w-3.5" />{f.original ?? "Fichier"}</a>}
            {f?.lienDossier && f.document?.url && <a className="text-xs font-semibold text-brand hover:underline" href={f.document.url} target="_blank" rel="noreferrer" title="Document du dossier : toujours la dernière version"><FileText className="mr-0.5 inline h-3.5 w-3.5" />{fmtDossier(f.document)} <Badge className="ml-1 bg-green-50 text-green-700 ring-green-600/20">dernière version</Badge></a>}
            {f?.lienDossier && !f.document?.disponible && <span className="text-xs text-brand">document du dossier sans fichier</span>}
            {modifiable && !f?.lienDossier && dossier?.disponible && <button type="button" className="text-xs font-semibold text-brand hover:underline" disabled={lierDossier.isPending} onClick={() => lierDossier.mutate(p.id)}>Utiliser le document du dossier (v{dossier.version})</button>}
            {p.type === "MODELE" && p.modeleFichier && modifiable && <a className="text-xs text-neutral-500 hover:underline" href={fichierUrl(p.modeleFichier)} target="_blank" rel="noreferrer">modèle</a>}
            {modifiable && p.type === "FORMULAIRE" && p.formulaire && !f?.valeurs && <button type="button" className="text-xs font-semibold text-brand hover:underline" onClick={() => setVoir({ p, v: {} })}>Remplir</button>}
            {modifiable && (p.type !== "FORMULAIRE" || p.signatureRequise) && (
              <label className="cursor-pointer text-xs font-semibold text-brand hover:underline">
                {f?.fichier ? "Remplacer" : "Joindre"}
                <input type="file" className="hidden" accept="application/pdf,image/*" onChange={(e) => e.target.files?.[0] && joindre.mutate({ pieceId: p.id, f: e.target.files[0] })} />
              </label>
            )}
          </li>
        ))}
      </ul>
      {err && <p role="alert" className="mt-2 text-sm text-brand-dark">{err}</p>}
      {voir?.p.formulaire && (
        <FormulaireModal
          formulaire={voir.p.formulaire}
          initial={voir.v}
          lectureSeule={!modifiable}
          onClose={() => setVoir(null)}
          onValider={modifiable ? (v) => valeurs.mutate({ pieceId: voir.p.id, v }) : undefined}
        />
      )}
      {voir && !modifiable && <span className="hidden">{numero}{partenaire.nom}</span>}
    </div>
  );
}

/* ================================================================== */
/* Partenaire : paramétrage des pièces et des formulaires               */
/* ================================================================== */

const CHAMP_TYPE: Record<ChampType, string> = { TEXTE: "Texte", ZONE: "Texte long", NOMBRE: "Nombre", DATE: "Date", CHOIX: "Liste de choix", CASE: "Case à cocher", REFERENCE: "Élément de la base" };

export function PiecesParametrage({ p }: { p: Partenaire }) {
  const forms = useQuery({ queryKey: ["services", "formulaires", p.id], queryFn: () => api<Formulaire[]>(`services/partenaires/${p.id}/formulaires`) });
  const [op, setOp] = useState<Operation | null>(null);
  const [form, setForm] = useState<Formulaire | "new" | null>(null);
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <section className="card">
        <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Pièces jointes demandées par opération</h2>
        <ul className="divide-y divide-neutral-100">
          {p.operations.map((o) => (
            <li key={o.id} className="px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{o.libelle}</p>
                <button className="text-sm font-semibold text-brand hover:underline" onClick={() => setOp(o)}>Paramétrer</button>
              </div>
              {o.pieces?.length ? (
                <ul className="mt-1 flex flex-wrap gap-1">
                  {o.pieces.map((x) => <li key={x.id}><Badge className={x.type === "FORMULAIRE" ? "bg-blue-50 text-blue-700 ring-blue-600/20" : x.type === "MODELE" ? "bg-violet-50 text-violet-700 ring-violet-600/20" : "bg-neutral-100 text-neutral-700 ring-neutral-300"}>{x.libelle}{x.obligatoire ? "" : " (facultatif)"}</Badge></li>)}
                </ul>
              ) : <p className="text-xs text-neutral-500">{o.piecesRequises.length ? `Ancienne liste : ${o.piecesRequises.join(", ")}` : "Aucune pièce demandée."}</p>}
            </li>
          ))}
        </ul>
      </section>
      <section className="card h-fit">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3"><h2 className="font-semibold">Formulaires</h2><button className="btn-primary px-3 py-1" onClick={() => setForm("new")}><Plus className="h-4 w-4" /> Nouveau</button></div>
        <QueryState isLoading={forms.isLoading} error={forms.error} onRetry={() => forms.refetch()} empty={forms.data?.length === 0} emptyText="Aucun formulaire.">
          <ul className="divide-y divide-neutral-100">
            {forms.data?.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm">
                <span><strong>{f.titre}</strong><span className="block text-xs text-neutral-500">{f.champs.length} champ(s) · utilisé dans {f._count?.pieces ?? 0} opération(s){f.actif === false ? " · inactif" : ""}</span></span>
                <button className="font-semibold text-brand hover:underline" onClick={() => setForm(f)}>Modifier</button>
              </li>
            ))}
          </ul>
        </QueryState>
      </section>
      {op && <PiecesEditor op={op} formulaires={forms.data ?? []} onClose={() => setOp(null)} />}
      {form && <FormulaireEditor partenaireId={p.id} f={form === "new" ? null : form} onClose={() => setForm(null)} />}
    </div>
  );
}

type PieceDraft = { id?: string; libelle: string; description: string; type: PieceType; obligatoire: boolean; typeDocumentId: string; formulaireId: string; signatureRequise: boolean; modeleFichier?: string | null; nouveauModele?: File };

function PiecesEditor({ op, formulaires, onClose }: { op: Operation; formulaires: Formulaire[]; onClose: () => void }) {
  const qc = useQueryClient();
  const types = useQuery({ queryKey: ["services", "types-documents"], queryFn: () => api<{ id: string; libelle: string; cible: string }[]>("services/types-documents") });
  const [list, setList] = useState<PieceDraft[]>(
    (op.pieces ?? []).map((p) => ({ id: p.id, libelle: p.libelle, description: p.description ?? "", type: p.type, obligatoire: p.obligatoire, typeDocumentId: p.typeDocumentId ?? "", formulaireId: p.formulaireId ?? "", signatureRequise: p.signatureRequise, modeleFichier: p.modeleFichier })),
  );
  const [err, setErr] = useState("");
  const set = (i: number, patch: Partial<PieceDraft>) => setList(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = useMutation({
    mutationFn: async () => {
      const r = await put<PieceOperation[]>(`services/operations/${op.id}/pieces`, { pieces: list.map((p) => ({ id: p.id, libelle: p.libelle, description: p.description || null, type: p.type, obligatoire: p.obligatoire, typeDocumentId: p.typeDocumentId || null, formulaireId: p.type === "FORMULAIRE" ? p.formulaireId || null : null, signatureRequise: p.signatureRequise })) });
      // modèles à téléverser (même ordre)
      for (const [i, p] of list.entries()) {
        if (p.type === "MODELE" && p.nouveauModele) {
          const fd = new FormData();
          fd.append("fichier", p.nouveauModele);
          await upload(`services/pieces/${r[i].id}/modele`, fd);
        }
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title={`Pièces jointes — ${op.libelle}`} onClose={onClose}>
      <div className="space-y-3">
        {list.map((p, i) => (
          <div key={p.id ?? `n${i}`} className="space-y-2 rounded-xl bg-neutral-50 p-3">
            <div className="flex gap-2">
              <input className="input flex-1 py-1" placeholder="Nom de la pièce" aria-label="Nom de la pièce" value={p.libelle} onChange={(e) => set(i, { libelle: e.target.value })} />
              <button type="button" className="text-neutral-400 hover:text-brand" aria-label={`Retirer ${p.libelle}`} onClick={() => setList(list.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select className="input py-1" aria-label="Type de pièce" value={p.type} onChange={(e) => set(i, { type: e.target.value as PieceType })}>{Object.entries(PIECE_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              {p.type === "FORMULAIRE" ? (
                <select className="input py-1" aria-label="Formulaire" value={p.formulaireId} onChange={(e) => set(i, { formulaireId: e.target.value })}><option value="">— Formulaire —</option>{formulaires.map((f) => <option key={f.id} value={f.id}>{f.titre}</option>)}</select>
              ) : (
                <select className="input py-1" aria-label="Type de document" value={p.typeDocumentId} onChange={(e) => set(i, { typeDocumentId: e.target.value })}><option value="">Type de document (facultatif ; lié au dossier de l'objet)</option>{types.data?.map((t) => <option key={t.id} value={t.id}>{t.libelle}</option>)}</select>
              )}
            </div>
            <input className="input py-1 text-xs" placeholder="Consigne (facultatif)" aria-label="Consigne" value={p.description} onChange={(e) => set(i, { description: e.target.value })} />
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={p.obligatoire} onChange={(e) => set(i, { obligatoire: e.target.checked })} /> Obligatoire</label>
              {p.type === "FORMULAIRE" && <label className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={p.signatureRequise} onChange={(e) => set(i, { signatureRequise: e.target.checked })} /> Version signée à joindre</label>}
              {p.type === "MODELE" && (
                <label className="btn-ghost cursor-pointer px-2 py-1">
                  <Upload className="h-3.5 w-3.5" /> {p.nouveauModele ? p.nouveauModele.name.slice(0, 24) : p.modeleFichier ? "Remplacer le modèle" : "Déposer le modèle"}
                  <input type="file" className="hidden" accept="application/pdf,image/*" onChange={(e) => set(i, { nouveauModele: e.target.files?.[0] })} />
                </label>
              )}
              {p.modeleFichier && <a className="text-brand hover:underline" href={fichierUrl(p.modeleFichier)} target="_blank" rel="noreferrer">modèle actuel</a>}
            </div>
          </div>
        ))}
        <button type="button" className="btn-ghost w-full" onClick={() => setList([...list, { libelle: "", description: "", type: "DOCUMENT", obligatoire: true, typeDocumentId: "", formulaireId: "", signatureRequise: false }])}><Plus className="h-4 w-4" /> Ajouter une pièce</button>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending} onClick={() => save.mutate()}>Enregistrer</button></div>
      </div>
    </Modal>
  );
}

function FormulaireEditor({ partenaireId, f, onClose }: { partenaireId: string; f: Formulaire | null; onClose: () => void }) {
  const qc = useQueryClient();
  const sources = useQuery({ queryKey: ["services", "sources"], queryFn: () => api<{ cle: string; libelle: string }[]>("services/sources-preremplissage"), staleTime: Infinity });
  const [x, setX] = useState({ code: f?.code ?? "", titre: f?.titre ?? "", description: f?.description ?? "", actif: f?.actif ?? true });
  const [champs, setChamps] = useState<(Champ & { optionsTexte?: string })[]>(f?.champs.map((c) => ({ ...c, optionsTexte: c.options?.join("\n") })) ?? []);
  const [err, setErr] = useState("");
  const set = (i: number, patch: Partial<Champ & { optionsTexte?: string }>) => setChamps(champs.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const save = useMutation({
    mutationFn: () => {
      const b = { ...x, description: x.description || null, champs: champs.map(({ optionsTexte, ...c }) => ({ ...c, source: c.type === "REFERENCE" ? null : c.source || null, aide: c.aide || null, reference: c.type === "REFERENCE" ? c.reference || null : null, options: c.type === "CHOIX" ? (optionsTexte ?? "").split("\n").map((s) => s.trim()).filter(Boolean) : undefined })) };
      return f ? put(`services/formulaires/${f.id}`, b) : post(`services/partenaires/${partenaireId}/formulaires`, b);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title={f ? `Formulaire — ${f.titre}` : "Nouveau formulaire"} onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-[120px_1fr] gap-2">
          <input className="input font-mono uppercase" placeholder="CODE" aria-label="Code" value={x.code} onChange={(e) => setX({ ...x, code: e.target.value.toUpperCase() })} />
          <input className="input" placeholder="Titre du formulaire" aria-label="Titre" value={x.titre} onChange={(e) => setX({ ...x, titre: e.target.value })} />
        </div>
        <textarea className="input" rows={2} placeholder="Consigne (affichée et imprimée)" aria-label="Description" value={x.description} onChange={(e) => setX({ ...x, description: e.target.value })} />
        {champs.map((c, i) => (
          <div key={i} className="space-y-1.5 rounded-xl bg-neutral-50 p-2">
            <div className="flex gap-2">
              <input className="input flex-1 py-1" placeholder="Libellé du champ" aria-label="Libellé du champ" value={c.libelle} onChange={(e) => set(i, { libelle: e.target.value, cle: c.cle || cleDe(e.target.value) })} />
              <select className="input w-36 py-1" aria-label="Type du champ" value={c.type} onChange={(e) => set(i, { type: e.target.value as ChampType })}>{Object.entries(CHAMP_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <button type="button" className="text-neutral-400 hover:text-brand" aria-label="Retirer le champ" onClick={() => setChamps(champs.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input className="input w-32 py-1 font-mono text-xs" placeholder="cle" aria-label="Clé du champ" value={c.cle} onChange={(e) => set(i, { cle: e.target.value })} />
              <select className="input w-auto flex-1 py-1 text-xs" aria-label="Pré-remplissage" value={c.source ?? ""} onChange={(e) => set(i, { source: e.target.value || null })}><option value="">Sans pré-remplissage</option>{sources.data?.map((s) => <option key={s.cle} value={s.cle}>{s.libelle}</option>)}</select>
              <label className="flex items-center gap-1"><input type="checkbox" className="h-3.5 w-3.5 accent-brand" checked={c.obligatoire} onChange={(e) => set(i, { obligatoire: e.target.checked })} /> obligatoire</label>
            </div>
            {c.type === "CHOIX" && <textarea className="input py-1 text-xs" rows={2} placeholder="Un choix par ligne" aria-label="Choix" value={c.optionsTexte ?? ""} onChange={(e) => set(i, { optionsTexte: e.target.value })} />}
            {c.type === "REFERENCE" && (
              <label className="flex items-center gap-2 text-xs">Élément proposé à la coopérative
                <select className="input w-auto py-1 text-xs" aria-label="Élément de la base" value={c.reference ?? ""} onChange={(e) => set(i, { reference: (e.target.value || null) as TypeReference | null })}>
                  <option value="">— Choisir —</option>
                  {(Object.keys(REFERENCE) as TypeReference[]).map((k) => <option key={k} value={k}>{REFERENCE[k]}</option>)}
                </select>
              </label>
            )}
          </div>
        ))}
        <button type="button" className="btn-ghost w-full" onClick={() => setChamps([...champs, { cle: "", libelle: "", type: "TEXTE", obligatoire: false }])}><Plus className="h-4 w-4" /> Ajouter un champ</button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={x.actif} onChange={(e) => setX({ ...x, actif: e.target.checked })} /> Formulaire actif</label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending} onClick={() => save.mutate()}>Enregistrer</button></div>
      </div>
    </Modal>
  );
}
const cleDe = (s: string) => {
  const m = s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean).slice(0, 4);
  return m.length ? m.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("") : "";
};

/* ================================================================== */
/* Gestion documentaire : réponses aux formulaires                      */
/* ================================================================== */

interface Recu {
  id: string;
  valeurs: Valeurs;
  fichier: string | null;
  updatedAt: string;
  auteurNom: string | null;
  piece: { formulaire: { id: string; titre: string; champs: Champ[] } | null } | null;
  demande: { id: string; numero: string; statut: string; libelleCible: string; cooperative: { name: string }; operation: { libelle: string } };
}

export function FormulairesRecus({ p }: { p: Partenaire }) {
  const forms = useQuery({ queryKey: ["services", "formulaires", p.id], queryFn: () => api<Formulaire[]>(`services/partenaires/${p.id}/formulaires`) });
  const [fid, setFid] = useState("");
  useEffect(() => { if (!fid && forms.data?.[0]) setFid(forms.data[0].id); }, [forms.data, fid]);
  const q = useQuery({ queryKey: ["services", "recus", p.id, fid], queryFn: () => api<Recu[]>(`services/partenaires/${p.id}/formulaires-recus?formulaireId=${fid}`), enabled: !!fid });
  const f = forms.data?.find((x) => x.id === fid);
  const exporter = () => {
    if (!f || !q.data) return;
    const cols = ["Demande", "Coopérative", "Bénéficiaire", "Date", ...f.champs.map((c) => c.libelle)];
    const rows = q.data.map((r) => [r.demande.numero, r.demande.cooperative.name, r.demande.libelleCible, fmtDate(r.updatedAt), ...f.champs.map((c) => String(r.valeurs?.[c.cle] ?? ""))]);
    const csv = [cols, ...rows].map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `${f.code}-reponses.csv`;
    a.click();
  };
  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-3 border-b border-neutral-100 px-5 py-3">
        <h2 className="font-semibold">Formulaires reçus</h2>
        <select className="input w-auto" aria-label="Formulaire" value={fid} onChange={(e) => setFid(e.target.value)}>{forms.data?.map((x) => <option key={x.id} value={x.id}>{x.titre}</option>)}</select>
        <button className="btn-ghost ml-auto" disabled={!q.data?.length} onClick={exporter}><Download className="h-4 w-4" /> Exporter (CSV)</button>
      </div>
      <QueryState isLoading={q.isLoading || forms.isLoading} error={q.error ?? forms.error} onRetry={() => q.refetch()} empty={!fid || q.data?.length === 0} emptyText="Aucune réponse reçue pour ce formulaire.">
        {f && (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Demande</th><th>Coopérative</th>{f.champs.map((c) => <th key={c.cle}>{c.libelle}</th>)}<th>Signé</th><th /></tr></thead>
              <tbody>
                {q.data?.map((r) => (
                  <tr key={r.id}>
                    <td><span className="font-mono text-xs">{r.demande.numero}</span><span className="block text-xs text-neutral-500">{fmtDate(r.updatedAt)} · {r.demande.libelleCible}</span></td>
                    <td className="text-sm">{r.demande.cooperative.name}</td>
                    {f.champs.map((c) => <td key={c.cle} className="max-w-[200px] truncate text-sm" title={String(r.valeurs?.[c.cle] ?? "")}>{c.type === "CASE" ? (r.valeurs?.[c.cle] ? "Oui" : "Non") : String(r.valeurs?.[c.cle] ?? "")}</td>)}
                    <td>{r.fichier ? <a className="text-sm font-semibold text-brand hover:underline" href={fichierUrl(r.fichier)} target="_blank" rel="noreferrer">PDF</a> : "—"}</td>
                    <td><button className="text-sm font-semibold text-brand hover:underline" onClick={() => imprimerFormulaire(f, r.valeurs, { partenaire: p.nom, logo: p.logo, numero: r.demande.numero })}>Imprimer</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
    </section>
  );
}

/* ================================================================== */
/* Cagnotte des cartes                                                  */
/* ================================================================== */

interface CarteCagnotte {
  id: string;
  libelle: string;
  cible: string;
  operation: string;
  cooperative: { id: string; name: string };
  depuis: string;
  solde: number;
  mouvements: { id: string; sens: "CREDIT" | "DEBIT"; montant: number; achatMontant: number | null; produit: string | null; libelle: string; createdAt: string }[];
}

export function CagnotteView({ p }: { p: Partenaire }) {
  const { user } = useAuth();
  const operateur = user?.role === "PARTENAIRE" || user?.role === "ADMIN";
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["services", "cagnotte", p.id], queryFn: () => api<CarteCagnotte[]>(`services/partenaires/${p.id}/cagnotte`) });
  const offres = p.offres.filter((o: Offre) => (o.cashbackPourcent ?? 0) > 0 && o.actif);
  const [f, setF] = useState({ carte: "", offre: offres[0]?.id ?? "", produit: offres[0]?.produits?.[0] ?? "", montant: "" });
  const [u, setU] = useState({ carte: "", montant: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const done = (text: string) => { setMsg({ ok: true, text }); qc.invalidateQueries({ queryKey: ["services", "cagnotte", p.id] }); };
  const achat = useMutation({ mutationFn: () => post<{ montant: number }>(`services/partenaires/${p.id}/cagnotte/achats`, { membreServiceId: f.carte, offreId: f.offre, produit: f.produit || undefined, montantAchat: Number(f.montant) }), onSuccess: (r) => done(`${ar(r.montant)} crédités sur la cagnotte.`), onError: (e: Error) => setMsg({ ok: false, text: e.message }) });
  const util = useMutation({ mutationFn: () => post(`services/partenaires/${p.id}/cagnotte/utilisations`, { membreServiceId: u.carte, montant: Number(u.montant) }), onSuccess: () => done("Achat payé avec la cagnotte."), onError: (e: Error) => setMsg({ ok: false, text: e.message }) });
  const total = (q.data ?? []).reduce((s, c) => s + c.solde, 0);
  return (
    <div className="space-y-4">
      {offres.length > 0 && (
        <div className="grid gap-3 md:grid-cols-3">
          {offres.map((o) => <div key={o.id} className="card p-4"><p className="text-2xl font-bold text-green-700">{o.cashbackPourcent} %</p><p className="text-sm font-semibold">{o.titre}</p><p className="text-xs text-neutral-500">crédités sur la cagnotte de la carte, utilisable pour les achats futurs</p></div>)}
        </div>
      )}
      {operateur && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form className="card space-y-2 p-4" onSubmit={(e) => { e.preventDefault(); achat.mutate(); }}>
            <p className="font-semibold">Enregistrer un achat en offre (cashback)</p>
            <select className="input" aria-label="Carte" required value={f.carte} onChange={(e) => setF({ ...f, carte: e.target.value })}><option value="">— Carte —</option>{q.data?.map((c) => <option key={c.id} value={c.id}>{c.libelle} · {c.cooperative.name}</option>)}</select>
            <div className="grid grid-cols-2 gap-2">
              <select className="input" aria-label="Offre" value={f.offre} onChange={(e) => { const o = offres.find((x) => x.id === e.target.value); setF({ ...f, offre: e.target.value, produit: o?.produits?.[0] ?? "" }); }}>{offres.map((o) => <option key={o.id} value={o.id}>{o.titre}</option>)}</select>
              <input className="input" type="number" min={1} placeholder="Montant de l'achat (Ar)" aria-label="Montant de l'achat" required value={f.montant} onChange={(e) => setF({ ...f, montant: e.target.value })} />
            </div>
            <button className="btn-primary w-full" disabled={achat.isPending}>Créditer {f.montant && offres.find((o) => o.id === f.offre) ? ar(Math.round((Number(f.montant) * (offres.find((o) => o.id === f.offre)!.cashbackPourcent ?? 0)) / 100)) : ""}</button>
          </form>
          <form className="card space-y-2 p-4" onSubmit={(e) => { e.preventDefault(); util.mutate(); }}>
            <p className="font-semibold">Payer un achat avec la cagnotte</p>
            <select className="input" aria-label="Carte à débiter" required value={u.carte} onChange={(e) => setU({ ...u, carte: e.target.value })}><option value="">— Carte —</option>{q.data?.map((c) => <option key={c.id} value={c.id}>{c.libelle} · solde {ar(c.solde)}</option>)}</select>
            <input className="input" type="number" min={1} placeholder="Montant (Ar)" aria-label="Montant à débiter" required value={u.montant} onChange={(e) => setU({ ...u, montant: e.target.value })} />
            <button className="btn-ghost w-full" disabled={util.isPending}>Débiter la cagnotte</button>
          </form>
        </div>
      )}
      {msg && <p role="alert" className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-brand-soft text-brand-dark"}`}>{msg.text}</p>}
      <section className="card">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3"><h2 className="font-semibold">Cagnotte des cartes</h2><span className="text-sm">Total : <strong>{ar(total)}</strong></span></div>
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucune carte active.">
          <ul className="divide-y divide-neutral-100">
            {q.data?.map((c) => (
              <li key={c.id} className="px-5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><span><strong>{c.libelle}</strong> <span className="text-xs text-neutral-500">{c.operation}{operateur ? ` · ${c.cooperative.name}` : ""}</span></span><span className="text-lg font-bold text-green-700">{ar(c.solde)}</span></div>
                {c.mouvements.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs text-neutral-600">
                    {c.mouvements.slice(0, 5).map((m) => <li key={m.id} className="flex justify-between gap-2"><span>{fmtDate(m.createdAt)} · {m.libelle}{m.produit ? ` (${PRODUITS[m.produit] ?? m.produit}${m.achatMontant ? ` ${ar(m.achatMontant)}` : ""})` : ""}</span><span className={m.sens === "CREDIT" ? "text-green-700" : "text-brand"}>{m.sens === "CREDIT" ? "+" : "−"} {ar(m.montant)}</span></li>)}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </QueryState>
      </section>
    </div>
  );
}
