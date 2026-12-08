import { TYPE_LIGNE, type LigneType } from "./types";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2 } from "lucide-react";
import { api, del, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, QueryState, useDebounced } from "../../components/ui";
import { Carte } from "./Carte";
import { TYPE_ARRET, type Arret, type ArretType, type Ville } from "./types";
import { FiltreActivite } from "../../components/FiltreActivite";
import { useOptionsActivite } from "../../components/FiltreActivite";

const TYPE_COLOR: Record<ArretType, string> = { GARE_ROUTIERE: "#d61f26", ARRET: "#2563eb", PARKING: "#6b7280", POINT_DE_VENTE: "#16a34a" };

export function ArretsPage() {
  const { user } = useAuth();
  const canCreate = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const [params, setParams] = useSearchParams();
  const villeId = params.get("ville") ?? "";
  const [search, setSearch] = useState("");
  const [activite, setActivite] = useState<LigneType | "">("");
  const q = useDebounced(search);
  const villes = useQuery({ queryKey: ["reseau", "villes", ""], queryFn: () => api<Ville[]>("reseau/villes") });
  const arrets = useQuery({ queryKey: ["reseau", "arrets", villeId, q, activite], queryFn: () => api<Arret[]>(`reseau/arrets?villeId=${villeId}&search=${encodeURIComponent(q)}${activite ? `&activite=${activite}` : ""}`) });
  const [editing, setEditing] = useState<Arret | "new" | null>(null);
  const [focus, setFocus] = useState<string | null>(null);

  // regroupement par ville
  const groupes = new Map<string, Arret[]>();
  for (const a of arrets.data ?? []) groupes.set(a.city.name, [...(groupes.get(a.city.name) ?? []), a]);
  const shown = (arrets.data ?? []).filter((a) => !focus || a.id === focus);

  return (
    <>
      <PageHeader
        title="Arrêts"
        subtitle="Gares, arrêts, parkings et points de vente, par ville, avec position GPS"
        actions={canCreate && <button className="btn-primary" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> Nouvel arrêt</button>}
      />
      <FiltreActivite className="mb-4" value={activite} onChange={(v) => { setFocus(null); setActivite(v); }} />
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <select className="input w-auto" aria-label="Ville" value={villeId} onChange={(e) => { setFocus(null); setParams(e.target.value ? { ville: e.target.value } : {}); }}>
          <option value="">Toutes les villes</option>
          {villes.data?.map((v) => <option key={v.id} value={v.id}>{v.name} ({v._count.arrets})</option>)}
        </select>
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="Nom ou code de l'arrêt" aria-label="Rechercher un arrêt" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-neutral-600">
          {Object.entries(TYPE_ARRET).map(([k, l]) => (
            <span key={k} className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: TYPE_COLOR[k as ArretType] }} /> {l}</span>
          ))}
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_480px]">
        <QueryState isLoading={arrets.isLoading} error={arrets.error} onRetry={() => arrets.refetch()} empty={arrets.data?.length === 0} emptyText="Aucun arrêt pour ces critères.">
          <div className="space-y-4">
            {[...groupes.entries()].map(([ville, list]) => (
              <section key={ville} className="card overflow-hidden">
                <h2 className="border-b border-neutral-100 bg-neutral-50 px-4 py-2 text-sm font-bold">{ville} <span className="font-normal text-neutral-500">· {list.length} arrêt{list.length > 1 ? "s" : ""}</span></h2>
                <ul className="divide-y divide-neutral-100">
                  {list.map((a) => (
                    <li key={a.id} className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-neutral-50 ${focus === a.id ? "bg-brand-soft/40" : ""}`} onClick={() => setFocus(focus === a.id ? null : a.id)}>
                      <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: TYPE_COLOR[a.type] }} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{a.nom} {a.code && <span className="font-mono text-xs text-neutral-400">{a.code}</span>}</p>
                        <p className="text-xs text-neutral-500">{TYPE_ARRET[a.type]}{a.typesLignes?.length ? ` · ${a.typesLignes.map((t) => TYPE_LIGNE[t]).join(", ")}` : ""} · <span className="font-mono">{a.lat.toFixed(4)}, {a.lng.toFixed(4)}</span> · {a._count.passages} passage{a._count.passages > 1 ? "s" : ""} de ligne</p>
                      </div>
                      {a.commun ? <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">Commun</Badge> : <Badge className="bg-brand-soft text-brand-dark ring-brand/20">Coopérative</Badge>}
                      {!a.actif && <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactif</Badge>}
                      {a.modifiable && <button className="text-sm font-semibold text-brand hover:underline" onClick={(e) => { e.stopPropagation(); setEditing(a); }}>Modifier</button>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </QueryState>
        <div className="xl:sticky xl:top-20 xl:self-start">
          <Carte height={560} points={shown.map((a) => ({ id: a.id, lat: a.lat, lng: a.lng, label: `${a.nom} — ${a.city.name}`, color: TYPE_COLOR[a.type], big: a.type === "GARE_ROUTIERE" }))} />
        </div>
      </div>
      {editing && <ArretForm arret={editing === "new" ? null : editing} villes={villes.data ?? []} defaultVille={villeId} onClose={() => setEditing(null)} />}
    </>
  );
}

function ArretForm({ arret, villes, defaultVille, onClose }: { arret: Arret | null; villes: Ville[]; defaultVille: string; onClose: () => void }) {
  const optionsActivite = useOptionsActivite(...(arret?.typesLignes ?? []));
  const qc = useQueryClient();
  const { user } = useAuth();
  const [f, setF] = useState({
    cityId: arret?.cityId ?? defaultVille ?? "",
    nom: arret?.nom ?? "",
    code: arret?.code ?? "",
    type: arret?.type ?? ("ARRET" as ArretType),
    lat: arret?.lat?.toString() ?? "",
    lng: arret?.lng?.toString() ?? "",
    adresse: arret?.adresse ?? "",
    actif: arret?.actif ?? true,
    typesLignes: arret?.typesLignes ?? ([] as LigneType[]),
  });
  const [err, setErr] = useState("");
  const ville = villes.find((v) => v.id === f.cityId);
  const done = () => {
    qc.invalidateQueries({ queryKey: ["reseau"] });
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, code: f.code || null, adresse: f.adresse || null, lat: Number(f.lat), lng: Number(f.lng), ...(user?.role === "ADMIN" && !arret ? { commun: true } : {}) };
      return arret ? put(`reseau/arrets/${arret.id}`, body) : post("reseau/arrets", body);
    },
    onSuccess: done,
    onError: (e) => setErr((e as Error).message),
  });
  const remove = useMutation({ mutationFn: () => del(`reseau/arrets/${arret!.id}`), onSuccess: done, onError: (e) => setErr((e as Error).message) });
  const pick = f.lat && f.lng ? { lat: Number(f.lat), lng: Number(f.lng) } : null;

  return (
    <Modal title={arret ? `Modifier « ${arret.nom} »` : "Nouvel arrêt"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); if (!f.lat || !f.lng) return setErr("Placez l'arrêt sur la carte ou saisissez ses coordonnées GPS."); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="ac">Ville</label>
            <select id="ac" className="input" value={f.cityId} onChange={(e) => setF({ ...f, cityId: e.target.value })} required>
              <option value="">— Choisir —</option>
              {villes.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.code})</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="at">Type</label>
            <select id="at" className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as ArretType })}>
              {Object.entries(TYPE_ARRET).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        </div>
        <fieldset className="text-sm">
          <legend className="label">Activités desservies</legend>
          <div className="flex flex-wrap gap-3">{optionsActivite.map((t) => <label key={t} className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.typesLignes.includes(t)} onChange={() => setF({ ...f, typesLignes: f.typesLignes.includes(t) ? f.typesLignes.filter((x) => x !== t) : [...f.typesLignes, t] })} />{TYPE_LIGNE[t]}</label>)}</div>
        </fieldset>
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <div><label className="label" htmlFor="an">Nom</label><input id="an" className="input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} required /></div>
          <div><label className="label" htmlFor="acd">Code</label><input id="acd" className="input font-mono" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></div>
        </div>
        <div><label className="label" htmlFor="aad">Adresse / repère</label><input id="aad" className="input" value={f.adresse} onChange={(e) => setF({ ...f, adresse: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="alat">Latitude</label><input id="alat" className="input font-mono" value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></div>
          <div><label className="label" htmlFor="alng">Longitude</label><input id="alng" className="input font-mono" value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} /></div>
        </div>
        <p className="text-xs text-neutral-500">Cliquez sur la carte pour placer l'arrêt{ville ? ` (centrée sur ${ville.name})` : ""}.</p>
        <Carte
          height={260}
          points={!pick && ville?.lat != null ? [{ id: ville.id, lat: ville.lat, lng: ville.lng!, label: ville.name, color: "#9ca3af" }] : []}
          onPick={(lat, lng) => setF({ ...f, lat: String(lat), lng: String(lng) })}
          pick={pick}
        />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Arrêt actif</label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-between gap-2">
          {arret ? (
            <button type="button" className="btn-ghost text-brand" disabled={remove.isPending} onClick={() => remove.mutate()}><Trash2 className="h-4 w-4" /> Supprimer</button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Annuler</button>
            <button className="btn-primary" disabled={save.isPending}>Enregistrer</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
