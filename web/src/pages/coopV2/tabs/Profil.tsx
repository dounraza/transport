import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Camera, Share2 as Facebook } from "lucide-react";
import { put } from "../../../api";
import { PaiementFields, PaiementResume, paiementPayload, type MoyenPaiement } from "../../../components/Paiement";
import { upload } from "../../vehiculesV2/upload";
import { Field, Section } from "../../vehiculesV2/tabs/shared";
import { useCoopEditable } from "../CoopV2Page";
import { logoUrl, type ProfilV2 } from "../types";
import { TYPE_LIGNE, type LigneType } from "../../reseau/types";

const TYPES_LIGNES = Object.keys(TYPE_LIGNE) as LigneType[];

export function OngletProfil({ p, qs }: { p: ProfilV2; qs: string }) {
  const canEdit = useCoopEditable();
  const qc = useQueryClient();
  const [edit, setEdit] = useState(false);
  const [msg, setMsg] = useState("");
  const [f, setF] = useState({ sigle: p.sigle ?? "", address: p.address ?? "", phone: p.phone ?? "", email: p.email ?? "", siteWeb: p.siteWeb ?? "", facebookUrl: p.facebookUrl ?? "", description: p.description ?? "", typesLignes: p.typesLignes });
  const [pai, setPai] = useState<MoyenPaiement>(p);
  const save = useMutation({
    mutationFn: () => put(`coop-v2/profil${qs}`, { ...f, ...paiementPayload(pai) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["coop-v2", "profil"] });
      setEdit(false);
      setMsg("");
    },
    onError: (e) => setMsg((e as Error).message),
  });
  const input = (k: keyof typeof f, label: string, type = "text", placeholder?: string) => (
    <div>
      <label className="label" htmlFor={`p-${k}`}>{label}</label>
      <input id={`p-${k}`} type={type} placeholder={placeholder} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[260px_1fr]">
      <Logo p={p} qs={qs} canEdit={canEdit} />
      <Section title="Profil et contact" actions={canEdit && !edit && <button className="btn-ghost" onClick={() => setEdit(true)}>Modifier</button>}>
        {!edit ? (
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Nom">{p.name}</Field>
            <Field label="Sigle">{p.sigle}</Field>
            <Field label="Adresse du siège">{p.address}</Field>
            <Field label="Téléphone">{p.phone}</Field>
            <Field label="Email">{p.email}</Field>
            <Field label="Site web">{p.siteWeb}</Field>
            <Field label="Page Facebook">
              {p.facebookUrl ? (
                <a href={p.facebookUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
                  <Facebook className="h-4 w-4" aria-hidden /> {p.facebookUrl.replace(/^https:\/\/(www\.)?/, "")}
                </a>
              ) : null}
            </Field>
            <Field label="Moyen de paiement (versements reçus)"><PaiementResume v={p} /></Field>
            <div className="sm:col-span-2 lg:col-span-3"><Field label="Présentation">{p.description}</Field></div>
          </dl>
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div><label className="label">Nom</label><input className="input bg-neutral-50" value={p.name} disabled /></div>
              {input("sigle", "Sigle")}
              {input("address", "Adresse du siège")}
              {input("phone", "Téléphone")}
              {input("email", "Email", "email")}
              {input("siteWeb", "Site web")}
              <div className="sm:col-span-2 lg:col-span-3">{input("facebookUrl", "Page Facebook", "url", "https://www.facebook.com/ma-cooperative")}</div>
            </div>
            <div>
              <label className="label" htmlFor="p-typesLignes">Types de lignes</label>
              <select
                id="p-typesLignes"
                multiple
                className="input min-h-32"
                value={f.typesLignes}
                onChange={(e) => setF({ ...f, typesLignes: Array.from(e.target.selectedOptions, (option) => option.value as LigneType) })}
              >
                {TYPES_LIGNES.map((t) => <option key={t} value={t}>{TYPE_LIGNE[t]}</option>)}
              </select>
              <p className="mt-1 text-xs text-neutral-500">Maintenez Ctrl (Windows) ou Cmd (Mac) pour sélectionner plusieurs types.</p>
            </div>
            <div><label className="label" htmlFor="p-desc">Présentation</label><textarea id="p-desc" rows={4} className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
            <PaiementFields value={pai} onChange={setPai} />
            {msg && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{msg}</p>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(false)}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
          </form>
        )}
      </Section>
    </div>
  );
}

function Logo({ p, qs, canEdit }: { p: ProfilV2; qs: string; canEdit: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const [err, setErr] = useState("");
  const send = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("fichier", file);
      return upload(`coop-v2/logo${qs}`, fd);
    },
    onSuccess: () => {
      setErr("");
      qc.invalidateQueries({ queryKey: ["coop-v2", "profil"] });
    },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Section title="Logo">
      <div className="flex flex-col items-center gap-3">
        {p.logoUrl ? (
          <img src={logoUrl(p.logoUrl)} alt={`Logo de ${p.name}`} className="h-36 w-36 rounded-2xl object-contain ring-1 ring-neutral-200" />
        ) : (
          <span className="grid h-36 w-36 place-items-center rounded-2xl bg-neutral-100 text-neutral-400" aria-hidden><Building2 className="h-12 w-12" /></span>
        )}
        {canEdit && (
          <>
            <button className="btn-ghost" disabled={send.isPending} onClick={() => ref.current?.click()}><Camera className="h-4 w-4" /> {p.logoUrl ? "Changer le logo" : "Ajouter un logo"}</button>
            <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const x = e.target.files?.[0]; if (x) send.mutate(x); e.target.value = ""; }} />
            <p className="text-center text-xs text-neutral-500">PNG ou JPEG carré, fond clair. Affiché sur les billets et le catalogue.</p>
          </>
        )}
        {err && <p role="alert" className="text-xs text-brand">{err}</p>}
      </div>
    </Section>
  );
}
