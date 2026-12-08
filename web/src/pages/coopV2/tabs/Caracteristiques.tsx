import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { put } from "../../../api";
import { Field, Section } from "../../vehiculesV2/tabs/shared";
import { fmtDate } from "../../vehiculesV2/types";
import { TYPE_LIGNE, type LigneType } from "../../reseau/types";
import { useCoopEditable } from "../CoopV2Page";
import type { ProfilV2 } from "../types";
import { useAuth } from "../../../auth";

const TYPES = Object.keys(TYPE_LIGNE) as LigneType[];

const dateIso = (value: unknown) => {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "iso" in value && typeof (value as { iso?: unknown }).iso === "string") return (value as { iso: string }).iso;
  return "";
};

export function OngletCaracteristiques({ p, qs }: { p: ProfilV2; qs: string }) {
  const canEdit = useCoopEditable();
  const { user } = useAuth();
  const admin = user?.role === "ADMIN";
  const qc = useQueryClient();
  const [edit, setEdit] = useState(false);
  const [msg, setMsg] = useState("");
  const [f, setF] = useState({
    nif: p.nif ?? "",
    stat: p.stat ?? "",
    numeroAgrement: p.numeroAgrement ?? "",
    dateCreation: dateIso(p.dateCreation).slice(0, 10),
    responsableNom: p.responsableNom ?? "",
    responsableTelephone: p.responsableTelephone ?? "",
    typesLignes: p.typesLignes,
  });
  const save = useMutation({
    mutationFn: () => put(`coop-v2/profil${qs}`, { ...f, dateCreation: f.dateCreation || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["coop-v2", "profil"] });
      setEdit(false);
    },
    onError: (e) => setMsg((e as Error).message),
  });
  const input = (k: Exclude<keyof typeof f, "typesLignes">, label: string, type = "text") => (
    <div><label className="label" htmlFor={`c-${k}`}>{label}</label><input id={`c-${k}`} type={type} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
  );

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="xl:col-span-2">
        <Section title="Identité et activité" actions={canEdit && !edit && <button className="btn-ghost" onClick={() => setEdit(true)}>Modifier</button>}>
          {!edit ? (
            <dl className="grid gap-5 sm:grid-cols-2">
              <Field label="Activités exploitées">{p.typesLignes.length ? p.typesLignes.map((t) => TYPE_LIGNE[t]).join(", ") : null}</Field>
              <Field label="N° d'agrément">{p.numeroAgrement}</Field>
              <Field label="NIF">{p.nif}</Field>
              <Field label="STAT">{p.stat}</Field>
              <Field label="Date de création">{dateIso(p.dateCreation) ? fmtDate(dateIso(p.dateCreation)) : null}</Field>
              <Field label="Responsable">{p.responsableNom ? `${p.responsableNom}${p.responsableTelephone ? ` · ${p.responsableTelephone}` : ""}` : null}</Field>
            </dl>
          ) : (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
              <fieldset>
                <legend className="label">Activités exploitées</legend>
                {!admin ? (
                  <p className="text-sm text-neutral-600">
                    {p.typesLignes.length ? p.typesLignes.map((t) => TYPE_LIGNE[t]).join(", ") : "Aucune activité active."} Une nouvelle activité s'active par une demande à votre gare, avec l'autorisation d'exploitation : <Link className="font-semibold text-brand hover:underline" to="/cooperative?onglet=activites">onglet Activités</Link>.
                  </p>
                ) : (
                <div>
                  <label className="label" htmlFor="c-typesLignes">Types de lignes</label>
                  <select
                    id="c-typesLignes"
                    multiple
                    className="input min-h-32"
                    value={f.typesLignes}
                    onChange={(e) => setF({ ...f, typesLignes: Array.from(e.target.selectedOptions, (option) => option.value as LigneType) })}
                  >
                    {TYPES.map((t) => <option key={t} value={t}>{TYPE_LIGNE[t]}</option>)}
                  </select>
                  <p className="mt-1 text-xs text-neutral-500">Maintenez Ctrl (Windows) ou Cmd (Mac) pour sélectionner plusieurs types.</p>
                </div>
                )}
              </fieldset>
              <div className="grid gap-4 sm:grid-cols-2">
                {input("numeroAgrement", "N° d'agrément")}
                {input("dateCreation", "Date de création", "date")}
                {input("nif", "NIF")}
                {input("stat", "STAT")}
                {input("responsableNom", "Responsable")}
                {input("responsableTelephone", "Téléphone du responsable")}
              </div>
              {msg && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{msg}</p>}
              <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(false)}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
            </form>
          )}
        </Section>
      </div>
      <Section title="Lignes du réseau par type" actions={<Link to="/reseau/lignes" className="text-sm font-semibold text-brand hover:underline">Gérer</Link>}>
        <ul className="space-y-2">
          {TYPES.map((t) => (
            <li key={t} className="flex items-center justify-between rounded-lg bg-neutral-50 px-3 py-2 text-sm">
              <span className={p.typesLignes.includes(t) ? "font-semibold" : "text-neutral-400"}>{TYPE_LIGNE[t]}</span>
              <span className="font-bold">{p.stats.lignesParType[t] ?? 0}</span>
            </li>
          ))}
        </ul>
        {TYPES.some((t) => (p.stats.lignesParType[t] ?? 0) > 0 && !p.typesLignes.includes(t)) && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Des lignes existent pour un type non déclaré dans les caractéristiques.</p>
        )}
      </Section>
    </div>
  );
}
