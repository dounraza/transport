import { useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, FileText, Plus } from "lucide-react";
import { api } from "../../../api";
import { DOC_LABEL, DocDot, Modal, QueryState } from "../../../components/ui";
import { fileUrl, fmtDate, type DocGroupe } from "../types";
import { upload } from "../upload";
import { ErrorMsg, useRefreshVehicule } from "./shared";

const LABEL: Record<string, string> = { ...DOC_LABEL, AUTRE: "Autres documents" };
const ETAT_TXT = { OK: "Valide", EXPIRE_BIENTOT: "Expire bientôt", EXPIRE: "Expiré", MANQUANT: "Manquant" } as const;

export function OngletDocuments({ id, canEdit }: { id: string; canEdit: boolean }) {
  const q = useQuery({ queryKey: ["v2", "veh", id, "documents"], queryFn: () => api<DocGroupe[]>(`v2/vehicules/${id}/documents`) });
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState<string | null>(null);

  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      <div className="space-y-3">
        {q.data?.map((g) => {
          const c = g.courante;
          const isOpen = open[g.type];
          return (
            <section key={g.type} className="card overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                {g.etat ? <DocDot type={g.type} etat={g.etat} date={c?.dateValidite ?? null} /> : <FileText className="h-4 w-4 text-neutral-400" />}
                <div className="min-w-[220px] flex-1">
                  <h2 className="font-semibold">{LABEL[g.type]}</h2>
                  {c ? (
                    <p className="text-sm text-neutral-500">
                      {g.type === "AUTRE" ? `${g.versions.length} document(s)` : `Version ${c.version} · ${c.numero ?? "sans n°"} · ${c.origine ?? "origine non précisée"} · valide jusqu'au ${fmtDate(c.dateValidite)}`}
                    </p>
                  ) : (
                    <p className="text-sm text-neutral-500">Aucun document enregistré.</p>
                  )}
                </div>
                {g.etat && <span className={`text-sm font-semibold ${g.etat === "OK" ? "text-green-700" : g.etat === "EXPIRE_BIENTOT" ? "text-amber-700" : "text-red-700"}`}>{ETAT_TXT[g.etat]}</span>}
                {c?.fichier && <a className="btn-ghost px-3 py-1.5" href={fileUrl(c.fichier)} target="_blank" rel="noreferrer">Voir le fichier</a>}
                {canEdit && (
                  <button className="btn-primary px-3 py-1.5" onClick={() => setAdding(g.type)}>
                    <Plus className="h-4 w-4" /> Nouvelle version
                  </button>
                )}
                {g.versions.length > 0 && (
                  <button className="btn-ghost px-2 py-1.5" aria-expanded={!!isOpen} aria-label={`Historique ${LABEL[g.type]}`} onClick={() => setOpen({ ...open, [g.type]: !isOpen })}>
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />} {g.versions.length}
                  </button>
                )}
              </div>
              {isOpen && (
                <div className="overflow-x-auto border-t border-neutral-100">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Version</th>
                        {g.type === "AUTRE" && <th>Document</th>}
                        <th>N°</th>
                        <th>Origine / émetteur</th>
                        <th>Émis le</th>
                        <th>Début</th>
                        <th>Fin de validité</th>
                        <th>Fichier</th>
                        <th>Ajouté par</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.versions.map((v, i) => (
                        <tr key={v.id} className={i === 0 ? "bg-brand-soft/30" : "text-neutral-500"}>
                          <td className="font-semibold">v{v.version}{i === 0 && g.type !== "AUTRE" && <span className="ml-2 rounded bg-brand px-1.5 text-[10px] text-white">en cours</span>}</td>
                          {g.type === "AUTRE" && <td>{v.libelle}</td>}
                          <td>{v.numero ?? "—"}</td>
                          <td>{v.origine ?? "—"}</td>
                          <td>{fmtDate(v.dateEmission)}</td>
                          <td>{fmtDate(v.dateDebut)}</td>
                          <td>{fmtDate(v.dateValidite)}</td>
                          <td>{v.fichier ? <a className="font-semibold text-brand hover:underline" href={fileUrl(v.fichier)} target="_blank" rel="noreferrer">Ouvrir</a> : "—"}</td>
                          <td title={v.commentaire ?? undefined}>{v.auteurNom ?? "—"} · {fmtDate(v.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {adding && <NouvelleVersion id={id} type={adding} groupe={q.data?.find((g) => g.type === adding)} onClose={() => setAdding(null)} />}
    </QueryState>
  );
}

function NouvelleVersion({ id, type, groupe, onClose }: { id: string; type: string; groupe?: DocGroupe; onClose: () => void }) {
  const refresh = useRefreshVehicule(id);
  const fileRef = useRef<HTMLInputElement>(null);
  const prev = groupe?.courante;
  const [f, setF] = useState({ libelle: "", numero: "", origine: type === "AUTRE" ? "" : prev?.origine ?? "", dateEmission: "", dateDebut: "", dateValidite: "", commentaire: "" });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.append("type", type);
      for (const [k, v] of Object.entries(f)) if (v) form.append(k, v);
      const file = fileRef.current?.files?.[0];
      if (file) form.append("fichier", file);
      return upload(`v2/vehicules/${id}/documents`, form);
    },
    onSuccess: () => {
      refresh();
      onClose();
    },
    onError: (e) => setErr((e as Error).message),
  });
  const input = (k: keyof typeof f, label: string, t = "text", required = false) => (
    <div>
      <label className="label" htmlFor={`d-${k}`}>{label}{required && " *"}</label>
      <input id={`d-${k}`} type={t} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} required={required} />
    </div>
  );

  return (
    <Modal title={`${LABEL[type]} — nouvelle version${prev && type !== "AUTRE" ? ` (v${prev.version + 1})` : ""}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        {type === "AUTRE" && input("libelle", "Nom du document", "text", true)}
        <div className="grid gap-3 sm:grid-cols-2">
          {input("numero", "Numéro")}
          {input("origine", "Origine / organisme émetteur")}
          {input("dateEmission", "Date d'émission", "date")}
          {input("dateDebut", "Début de validité", "date")}
          {input("dateValidite", "Fin de validité", "date", type !== "AUTRE")}
        </div>
        <div>
          <label className="label" htmlFor="d-file">Fichier (PDF ou image, 8 Mo max)</label>
          <input id="d-file" ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="block text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-2 file:font-semibold" />
        </div>
        <textarea className="input" rows={2} placeholder="Commentaire" value={f.commentaire} onChange={(e) => setF({ ...f, commentaire: e.target.value })} />
        {type !== "AUTRE" && <p className="text-xs text-neutral-500">Cette version devient la version en cours : l'état des papiers et les contrôles du planning sont mis à jour.</p>}
        <ErrorMsg msg={err} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn-primary" disabled={save.isPending}>Enregistrer la version</button>
        </div>
      </form>
    </Modal>
  );
}
