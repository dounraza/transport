import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, QueryState, useDebounced } from "../../components/ui";
import { Carte } from "./Carte";
import type { Ville } from "./types";

export function VillesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const villes = useQuery({ queryKey: ["reseau", "villes", q], queryFn: () => api<Ville[]>(`reseau/villes?search=${encodeURIComponent(q)}`) });
  const [editing, setEditing] = useState<Ville | "new" | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const withGps = (villes.data ?? []).filter((v) => v.lat != null && v.lng != null);

  return (
    <>
      <PageHeader
        title="Villes"
        subtitle="Référentiel des villes du réseau : code, région et position GPS"
        actions={isAdmin && <button className="btn-primary" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> Nouvelle ville</button>}
      />
      {!isAdmin && <p className="mb-4 rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-800">Référentiel commun à tout le réseau : seul l'administrateur peut le modifier.</p>}
      <div className="grid gap-4 xl:grid-cols-[1fr_440px]">
        <div className="card">
          <div className="border-b border-neutral-100 p-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
              <input className="input pl-9" placeholder="Nom, code ou région" aria-label="Rechercher une ville" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          <QueryState isLoading={villes.isLoading} error={villes.error} onRetry={() => villes.refetch()} empty={villes.data?.length === 0} emptyText="Aucune ville.">
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Ville</th>
                    <th>Région</th>
                    <th>GPS</th>
                    <th className="text-right">Arrêts</th>
                    <th className="text-right">Lignes</th>
                    {isAdmin && <th />}
                  </tr>
                </thead>
                <tbody>
                  {villes.data?.map((v) => (
                    <tr key={v.id} onClick={() => setSelected(v.id)} className={`cursor-pointer hover:bg-neutral-50 ${selected === v.id ? "bg-brand-soft/40" : ""}`}>
                      <td><span className="rounded bg-ink px-1.5 py-0.5 font-mono text-xs font-bold text-white">{v.code}</span></td>
                      <td className="font-semibold">{v.name} {!v.actif && <Badge className="ml-1 bg-neutral-100 text-neutral-500 ring-neutral-300">Inactive</Badge>}</td>
                      <td>{v.region ?? <span className="text-neutral-400">—</span>}</td>
                      <td className="font-mono text-xs">{v.lat != null ? `${v.lat.toFixed(4)}, ${v.lng!.toFixed(4)}` : <span className="font-sans text-amber-700">À renseigner</span>}</td>
                      <td className="text-right"><Link className="font-semibold text-brand hover:underline" to={`/reseau/arrets?ville=${v.id}`} onClick={(e) => e.stopPropagation()}>{v._count.arrets}</Link></td>
                      <td className="text-right">{v._count.reseauDeparts + v._count.reseauArrivees}</td>
                      {isAdmin && <td className="text-right"><button className="text-sm font-semibold text-brand hover:underline" onClick={(e) => { e.stopPropagation(); setEditing(v); }}>Modifier</button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </QueryState>
        </div>
        <div className="xl:sticky xl:top-20 xl:self-start">
          <Carte
            height={520}
            points={withGps.filter((v) => !selected || v.id === selected).map((v) => ({ id: v.id, lat: v.lat!, lng: v.lng!, label: `${v.name} (${v.code})`, big: true }))}
          />
          {selected && <button className="mt-2 text-sm font-semibold text-brand hover:underline" onClick={() => setSelected(null)}>Afficher toutes les villes</button>}
        </div>
      </div>
      {editing && <VilleForm ville={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function VilleForm({ ville, onClose }: { ville: Ville | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: ville?.name ?? "", code: ville?.code ?? "", region: ville?.region ?? "", lat: ville?.lat?.toString() ?? "", lng: ville?.lng?.toString() ?? "", actif: ville?.actif ?? true });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, region: f.region || null, lat: f.lat ? Number(f.lat) : null, lng: f.lng ? Number(f.lng) : null };
      return ville ? put(`reseau/villes/${ville.id}`, body) : post("reseau/villes", body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reseau"] });
      onClose();
    },
    onError: (e) => setErr((e as Error).message),
  });
  return (
    <Modal title={ville ? `Modifier ${ville.name}` : "Nouvelle ville"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div className="grid grid-cols-[1fr_100px] gap-3">
          <div><label className="label" htmlFor="vn">Nom</label><input id="vn" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></div>
          <div><label className="label" htmlFor="vc">Code</label><input id="vc" className="input font-mono uppercase" maxLength={3} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} required /></div>
        </div>
        <div><label className="label" htmlFor="vr">Région</label><input id="vr" className="input" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="vlat">Latitude</label><input id="vlat" className="input font-mono" value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></div>
          <div><label className="label" htmlFor="vlng">Longitude</label><input id="vlng" className="input font-mono" value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} /></div>
        </div>
        <p className="text-xs text-neutral-500">Cliquez sur la carte pour placer la ville.</p>
        <Carte height={240} onPick={(lat, lng) => setF({ ...f, lat: String(lat), lng: String(lng) })} pick={f.lat && f.lng ? { lat: Number(f.lat), lng: Number(f.lng) } : null} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Ville active</label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn-primary" disabled={save.isPending}>Enregistrer</button>
        </div>
      </form>
    </Modal>
  );
}
