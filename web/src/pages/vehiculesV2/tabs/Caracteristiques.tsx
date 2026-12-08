import { TYPE_LIGNE } from "../../reseau/types";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, put } from "../../../api";
import { fmtDate, type Fiche } from "../types";
import { ErrorMsg, Field, Section, useRefreshVehicule } from "./shared";
import { useOptionsActivite } from "../../../components/FiltreActivite";

const ENERGIES = ["Diesel", "Essence", "Hybride", "Électrique", "GPL"];

export const CLASSE: Record<Fiche["caracteristiques"]["classe"], string> = { ECONOMIQUE: "Économique", STANDARD: "Standard", VIP: "VIP" };

export function OngletCaracteristiques({ f, canEdit }: { f: Fiche; canEdit: boolean }) {
  return (
    <div className="space-y-4">
      <Techniques f={f} canEdit={canEdit} />
      <ConfortVersement f={f} canEdit={canEdit} />
    </div>
  );
}

/** Options de confort (critères de recherche des réservations) et entité qui effectue les versements. */
function ConfortVersement({ f, canEdit }: { f: Fiche; canEdit: boolean }) {
  const optionsActivite = useOptionsActivite(f.caracteristiques.typeActivite);
  const refresh = useRefreshVehicule(f.id);
  const c = f.caracteristiques;
  const [form, setForm] = useState({ typeActivite: c.typeActivite ?? "", clim: c.clim, classe: c.classe, confortPlus: c.confortPlus, entiteVersement: f.versement.entite, organisationVersementId: f.versement.organisationId ?? "" });
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);
  const save = useMutation({
    mutationFn: () => put(`v2/vehicules/${f.id}`, { ...form, typeActivite: form.typeActivite || null, organisationVersementId: form.entiteVersement === "GARE" ? form.organisationVersementId || null : null }),
    onSuccess: () => { setErr(""); setOk(true); refresh(); },
    onError: (e) => { setOk(false); setErr((e as Error).message); },
  });
  const gare = f.versement.gares.find((g) => g.id === f.versement.organisationId);
  return (
    <Section title="Confort et versements">
      {!canEdit ? (
        <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Activité">{c.typeActivite ? TYPE_LIGNE[c.typeActivite] : "Non précisée"}</Field>
          <Field label="Climatisation">{c.clim ? "Oui" : "Non"}</Field>
          <Field label="Classe">{CLASSE[c.classe]}</Field>
          <Field label="Confort plus">{c.confortPlus ? "Oui" : "Non"}</Field>
          <Field label="Versements effectués par">{f.versement.entite === "GARE" ? `Gare ${gare?.sigle ?? gare?.nom ?? ""}` : "La coopérative"}</Field>
        </dl>
      ) : (
        <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <label className="text-sm">Activité<select className="input" value={form.typeActivite} onChange={(e) => setForm({ ...form, typeActivite: e.target.value as typeof form.typeActivite })}><option value="">Non précisée</option>{optionsActivite.map((k) => <option key={k} value={k}>{TYPE_LIGNE[k]}</option>)}</select></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={form.clim} onChange={(e) => setForm({ ...form, clim: e.target.checked })} /> Climatisation</label>
          <label className="text-sm">Classe<select className="input" value={form.classe} onChange={(e) => setForm({ ...form, classe: e.target.value as typeof form.classe })}>{Object.entries(CLASSE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={form.confortPlus} onChange={(e) => setForm({ ...form, confortPlus: e.target.checked })} /> Confort plus</label>
          <div className="text-sm">
            Versements effectués par
            <select className="input" value={form.entiteVersement === "GARE" ? form.organisationVersementId || "GARE" : "COOPERATIVE"} onChange={(e) => setForm(e.target.value === "COOPERATIVE" ? { ...form, entiteVersement: "COOPERATIVE", organisationVersementId: "" } : { ...form, entiteVersement: "GARE", organisationVersementId: e.target.value })}>
              <option value="COOPERATIVE">La coopérative</option>
              {f.versement.gares.map((g) => <option key={g.id} value={g.id}>Gare {g.sigle ?? g.nom}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
            <button className="btn-primary" disabled={save.isPending}>Enregistrer</button>
            {ok && <span className="text-sm text-green-700">Enregistré.</span>}
            <ErrorMsg msg={err} />
          </div>
        </form>
      )}
    </Section>
  );
}

function Techniques({ f, canEdit }: { f: Fiche; canEdit: boolean }) {
  const refresh = useRefreshVehicule(f.id);
  const c = f.caracteristiques;
  const [edit, setEdit] = useState(false);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    marque: c.marque ?? "",
    modeleCommercial: c.modeleCommercial ?? "",
    annee: c.annee?.toString() ?? "",
    couleur: c.couleur ?? "",
    energie: c.energie ?? "",
    numeroChassis: c.numeroChassis ?? "",
    kilometrage: c.kilometrage?.toString() ?? "",
    dateMiseEnService: c.dateMiseEnService?.slice(0, 10) ?? "",
    placeMax: String(f.placeMax),
    modeleId: f.modele?.id ?? "",
    proprietaireId: f.proprietaire?.id ?? "",
  });
  const models = useQuery({ queryKey: ["vehicle-models"], queryFn: () => api<{ id: string; name: string }[]>("vehicle-models"), staleTime: Infinity, enabled: edit });
  const proprietaires = useQuery({ queryKey: ["vehicle-proprietaires"], queryFn: () => api<{ id: string; nom: string; telephone?: string | null }[]>("membres/proprietaires"), staleTime: Infinity, enabled: edit });

  const save = useMutation({
    mutationFn: () => {
      const n = (s: string) => (s.trim() === "" ? null : s.trim());
      return put(`v2/vehicules/${f.id}`, {
        marque: n(form.marque),
        modeleCommercial: n(form.modeleCommercial),
        annee: form.annee ? Number(form.annee) : null,
        couleur: n(form.couleur),
        energie: n(form.energie),
        numeroChassis: n(form.numeroChassis),
        kilometrage: form.kilometrage ? Number(form.kilometrage) : null,
        dateMiseEnService: form.dateMiseEnService || null,
        placeMax: Number(form.placeMax),
        modeleId: form.modeleId || null,
        proprietaireId: form.proprietaireId || null,
      });
    },
    onSuccess: () => {
      setEdit(false);
      refresh();
    },
    onError: (e) => setErr((e as Error).message),
  });

  const input = (k: keyof typeof form, label: string, type = "text") => (
    <div>
      <label className="label" htmlFor={k}>{label}</label>
      <input id={k} type={type} className="input" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
    </div>
  );

  return (
    <Section
      title="Caractéristiques techniques"
      actions={canEdit && !edit && <button className="btn-ghost" onClick={() => setEdit(true)}>Modifier</button>}
    >
      {!edit ? (
        <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Marque">{c.marque}</Field>
          <Field label="Modèle commercial">{c.modeleCommercial}</Field>
          <Field label="Année">{c.annee}</Field>
          <Field label="Couleur">{c.couleur}</Field>
          <Field label="Énergie">{c.energie}</Field>
          <Field label="N° de châssis"><span className="font-mono text-sm">{c.numeroChassis ?? "—"}</span></Field>
          <Field label="Kilométrage">{c.kilometrage != null ? `${c.kilometrage.toLocaleString("fr-FR")} km` : null}</Field>
          <Field label="Mise en service">{c.dateMiseEnService ? fmtDate(c.dateMiseEnService) : null}</Field>
          <Field label="Places">{f.placeMax}</Field>
          <Field label="Modèle (plan des sièges)">{f.modele?.name}</Field>
        </dl>
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {input("marque", "Marque")}
            {input("modeleCommercial", "Modèle commercial")}
            {input("annee", "Année", "number")}
            {input("couleur", "Couleur")}
            <div>
              <label className="label" htmlFor="energie">Énergie</label>
              <select id="energie" className="input" value={form.energie} onChange={(e) => setForm({ ...form, energie: e.target.value })}>
                <option value="">—</option>
                {ENERGIES.map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            {input("numeroChassis", "N° de châssis")}
            {input("kilometrage", "Kilométrage", "number")}
            {input("dateMiseEnService", "Mise en service", "date")}
            {input("placeMax", "Places", "number")}
            <div>
              <label className="label" htmlFor="modeleId">Modèle (plan des sièges)</label>
              <select id="modeleId" className="input" value={form.modeleId} onChange={(e) => setForm({ ...form, modeleId: e.target.value })}>
                <option value="">—</option>
                {models.data?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="proprietaireId">Propriétaire</label>
              <select id="proprietaireId" className="input" value={form.proprietaireId} onChange={(e) => setForm({ ...form, proprietaireId: e.target.value })}>
                <option value="">Aucun propriétaire</option>
                {proprietaires.data?.map((p) => <option key={p.id} value={p.id}>{p.nom}{p.telephone ? ` · ${p.telephone}` : ""}</option>)}
              </select>
            </div>
          </div>
          <ErrorMsg msg={err} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setEdit(false)}>Annuler</button>
            <button className="btn-primary" disabled={save.isPending}>Enregistrer</button>
          </div>
        </form>
      )}
    </Section>
  );
}
