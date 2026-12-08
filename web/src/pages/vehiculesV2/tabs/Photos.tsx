import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Star, Trash2 } from "lucide-react";
import { del, put } from "../../../api";
import { Modal } from "../../../components/ui";
import { fileUrl, fmtDate, PHOTO_LABEL, type Fiche, type Photo } from "../types";
import { upload } from "../upload";
import { ErrorMsg, Section, useRefreshVehicule } from "./shared";

export function OngletPhotos({ f, canEdit }: { f: Fiche; canEdit: boolean }) {
  const refresh = useRefreshVehicule(f.id);
  const fileRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState("AVANT");
  const [legende, setLegende] = useState("");
  const [err, setErr] = useState("");
  const [zoom, setZoom] = useState<Photo | null>(null);
  const [filtre, setFiltre] = useState("");

  const send = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("type", type);
      if (legende) form.append("legende", legende);
      form.append("fichier", file);
      return upload(`v2/vehicules/${f.id}/photos`, form);
    },
    onSuccess: () => {
      setLegende("");
      setErr("");
      if (fileRef.current) fileRef.current.value = "";
      refresh();
    },
    onError: (e) => setErr((e as Error).message),
  });
  const principale = useMutation({ mutationFn: (pid: string) => put(`v2/vehicules/${f.id}/photos/${pid}/principale`, {}), onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (pid: string) => del(`v2/vehicules/${f.id}/photos/${pid}`),
    onSuccess: () => {
      setZoom(null);
      refresh();
    },
  });
  const photos = f.photos.filter((p) => !filtre || p.type === filtre);

  return (
    <div className="space-y-4">
      {canEdit && (
        <Section title="Ajouter une photo">
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const file = fileRef.current?.files?.[0];
              if (!file) return setErr("Choisissez un fichier.");
              if (file.size > 8 * 1024 * 1024) return setErr("Fichier trop volumineux (8 Mo maximum).");
              send.mutate(file);
            }}
          >
            <div>
              <label className="label" htmlFor="ptype">Vue</label>
              <select id="ptype" className="input" value={type} onChange={(e) => setType(e.target.value)}>
                {Object.entries(PHOTO_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
            <div className="min-w-[180px] flex-1">
              <label className="label" htmlFor="leg">Légende</label>
              <input id="leg" className="input" value={legende} onChange={(e) => setLegende(e.target.value)} placeholder="Facultatif" />
            </div>
            <div>
              <label className="label" htmlFor="pfile">Image (JPEG, PNG, WebP · 8 Mo max)</label>
              <input id="pfile" ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="block text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-2 file:font-semibold" />
            </div>
            <button className="btn-primary" disabled={send.isPending}><ImagePlus className="h-4 w-4" /> Envoyer</button>
          </form>
          <div className="mt-3"><ErrorMsg msg={err} /></div>
        </Section>
      )}

      <Section
        title={`Galerie (${f.photos.length})`}
        actions={
          <select className="input w-auto py-1" aria-label="Filtrer par vue" value={filtre} onChange={(e) => setFiltre(e.target.value)}>
            <option value="">Toutes les vues</option>
            {Object.entries(PHOTO_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        }
      >
        {photos.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">Aucune photo{filtre ? " pour cette vue" : ""}.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((p) => (
              <figure key={p.id} className="group relative overflow-hidden rounded-xl ring-1 ring-neutral-200">
                <button className="block w-full" onClick={() => setZoom(p)} aria-label={`Agrandir la photo ${PHOTO_LABEL[p.type]}`}>
                  <img src={fileUrl(p.fichier)} alt={p.legende ?? PHOTO_LABEL[p.type]} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                </button>
                {p.principale && <span className="absolute left-2 top-2 rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">Principale</span>}
                <figcaption className="px-3 py-2 text-xs">
                  <span className="font-semibold">{PHOTO_LABEL[p.type]}</span>
                  {p.legende && <span className="text-neutral-500"> · {p.legende}</span>}
                  <span className="block text-neutral-400">{fmtDate(p.createdAt)}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </Section>

      {zoom && (
        <Modal title={`${PHOTO_LABEL[zoom.type]}${zoom.legende ? ` · ${zoom.legende}` : ""}`} onClose={() => setZoom(null)}>
          <img src={fileUrl(zoom.fichier)} alt={zoom.legende ?? PHOTO_LABEL[zoom.type]} className="w-full rounded-lg" />
          {canEdit && (
            <div className="mt-4 flex justify-end gap-2">
              {!zoom.principale && (
                <button className="btn-ghost" onClick={() => { principale.mutate(zoom.id); setZoom(null); }}>
                  <Star className="h-4 w-4" /> Définir comme principale
                </button>
              )}
              <button className="btn-ghost text-brand" onClick={() => remove.mutate(zoom.id)}>
                <Trash2 className="h-4 w-4" /> Supprimer
              </button>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
