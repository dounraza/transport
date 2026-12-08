import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Repeat, Trash2, X } from "lucide-react";
import { api, del, post, put } from "../../api";
import { useAuth } from "../../auth";
import { PageHeader, QueryState } from "../../components/ui";
import { Carte } from "./Carte";
import { MatriceSection, VenteEnLigneLigne } from "./Matrice";
import { RetourLigne } from "./Retour";
import { ar, TYPE_ARRET, TYPE_LIGNE, type Arret, type LigneReseau, type LigneType, type Ville } from "./types";
import { useOptionsActivite } from "../../components/FiltreActivite";

interface PassageDraft {
  key: string;
  arretId: string;
  distanceKm: string;
  tempsMinutes: string;
  zoneNom: string;
}
interface ZoneDraft {
  key: string;
  id?: string;
  nom: string;
  couleur: string;
  tarifStandard: string;
  tarifMin: string;
  tarifMax: string;
}

let seq = 0;
const k = () => `k${++seq}`;
const ZONE_COLORS = ["#16a34a", "#ca8a04", "#ea580c", "#dc2626", "#9333ea", "#0891b2"];

export function LigneEditorPage() {
  const { id = "nouvelle" } = useParams();
  const isNew = id === "nouvelle";
  const q = useQuery({ queryKey: ["reseau", "ligne", id], queryFn: () => api<LigneReseau>(`reseau/lignes/${id}`), enabled: !isNew });
  if (!isNew && (q.isLoading || q.error || !q.data))
    return <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}><span /></QueryState>;
  return <Editor ligne={isNew ? null : q.data!} />;
}

function Editor({ ligne }: { ligne: LigneReseau | null }) {
  const optionsActivite = useOptionsActivite(ligne?.type);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const villes = useQuery({ queryKey: ["reseau", "villes", ""], queryFn: () => api<Ville[]>("reseau/villes") });
  const arrets = useQuery({ queryKey: ["reseau", "arrets", "", ""], queryFn: () => api<Arret[]>("reseau/arrets?villeId=&search=") });

  const [info, setInfo] = useState({
    code: ligne?.code ?? "",
    nom: ligne?.nom ?? "",
    type: ligne?.type ?? ("TAXI_BROUSSE" as LigneType),
    typeAutre: ligne?.typeAutre ?? "",
    couleur: ligne?.couleur ?? "#d61f26",
    actif: ligne?.actif ?? true,
    retourActif: ligne?.retourActif ?? false,
    villeDepartId: ligne?.villeDepart.id ?? "",
    villeArriveeId: ligne?.villeArrivee.id ?? "",
    distanceKm: ligne?.distanceKm?.toString() ?? "",
    dureeMinutes: ligne?.dureeMinutes?.toString() ?? "",
    libelleCourt: ligne?.libelleCourt ?? "",
    supplementPremium: ligne?.supplementPremium?.toString() ?? "0",
  });
  const toDraft = (p: LigneReseau["aller"][number]): PassageDraft => ({ key: k(), arretId: p.arretId, distanceKm: p.distanceKm?.toString() ?? "", tempsMinutes: p.tempsMinutes?.toString() ?? "", zoneNom: p.zoneNom ?? "" });
  const [aller, setAller] = useState<PassageDraft[]>(() => ligne?.aller.map(toDraft) ?? []);
  const [retour, setRetour] = useState<PassageDraft[]>(() => ligne?.retour.map(toDraft) ?? []);
  const [zones, setZones] = useState<ZoneDraft[]>(
    () => ligne?.zones.map((z) => ({ key: k(), id: z.id, nom: z.nom, couleur: z.couleur ?? "", tarifStandard: String(z.tarifStandard), tarifMin: String(z.tarifMin), tarifMax: String(z.tarifMax) })) ?? [],
  );
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  useEffect(() => setOk(""), [info, aller, retour, zones]);

  const arretById = new Map((arrets.data ?? []).map((a) => [a.id, a]));
  const num = (s: string) => (s.trim() === "" ? null : Number(s));
  const body = () => ({
    ...info,
    typeAutre: info.type === "AUTRE" ? info.typeAutre : null,
    distanceKm: num(info.distanceKm),
    dureeMinutes: num(info.dureeMinutes),
    libelleCourt: info.libelleCourt.trim() || undefined,
    supplementPremium: Number(info.supplementPremium || 0),
    zones: zones.map((z) => ({ id: z.id, nom: z.nom, couleur: z.couleur || null, tarifStandard: Number(z.tarifStandard), tarifMin: Number(z.tarifMin), tarifMax: Number(z.tarifMax) })),
    aller: aller.map((p) => ({ arretId: p.arretId, distanceKm: num(p.distanceKm), tempsMinutes: num(p.tempsMinutes), zoneNom: p.zoneNom || null })),
    retour: info.retourActif ? retour.map((p) => ({ arretId: p.arretId, distanceKm: num(p.distanceKm), tempsMinutes: num(p.tempsMinutes), zoneNom: p.zoneNom || null })) : [],
  });

  const save = useMutation({
    mutationFn: () => (ligne ? put<LigneReseau>(`reseau/lignes/${ligne.id}`, body()) : post<LigneReseau>("reseau/lignes", body())),
    onSuccess: (l) => {
      qc.invalidateQueries({ queryKey: ["reseau"] });
      setOk("Ligne enregistrée.");
      if (!ligne) navigate(`/reseau/lignes/${l.id}`, { replace: true });
    },
    onError: (e) => setErr((e as Error).message),
  });
  const remove = useMutation({
    mutationFn: () => del(`reseau/lignes/${ligne!.id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reseau"] });
      navigate("/reseau/lignes");
    },
  });

  const copierRetour = () =>
    setRetour(
      [...aller].reverse().map((p, i, arr) => {
        const total = num(aller[aller.length - 1]?.distanceKm ?? "");
        const d = num(p.distanceKm);
        return { ...p, key: k(), distanceKm: total != null && d != null ? String(total - d) : "", tempsMinutes: "", zoneNom: arr[i + 1] ? p.zoneNom : aller[0]?.zoneNom ?? p.zoneNom };
      }),
    );

  const trace = (list: PassageDraft[]) => list.map((p) => arretById.get(p.arretId)).filter((a): a is Arret => !!a).map((a) => [a.lat, a.lng] as [number, number]);
  const pointsCarte = [...new Set([...aller, ...retour].map((p) => p.arretId))]
    .map((id) => arretById.get(id))
    .filter((a): a is Arret => !!a)
    .map((a) => ({ id: a.id, lat: a.lat, lng: a.lng, label: `${a.nom} (${a.city.name})`, color: info.couleur, big: a.type === "GARE_ROUTIERE" }));

  return (
    <>
      <Link to="/reseau/lignes" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-neutral-500 hover:text-brand"><ArrowLeft className="h-4 w-4" /> Toutes les lignes</Link>
      <PageHeader
        title={ligne ? `${ligne.code} — ${ligne.nom}` : "Nouvelle ligne"}
        actions={
          canEdit && (
            <div className="flex items-center gap-2">
              {ok && <span className="text-sm font-semibold text-green-700">{ok}</span>}
              {ligne && <button className="btn-ghost text-brand" onClick={() => window.confirm(`Supprimer la ligne ${ligne.code} ?`) && remove.mutate()}><Trash2 className="h-4 w-4" /> Supprimer</button>}
              <button className="btn-primary" disabled={save.isPending} onClick={() => { setErr(""); save.mutate(); }}>Enregistrer la ligne</button>
            </div>
          )
        }
      />
      {err && <p role="alert" className="mb-4 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}

      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <div className="space-y-4">
          {/* Informations générales */}
          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Informations générales</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div><label className="label" htmlFor="lc">Code</label><input id="lc" className="input font-mono uppercase" value={info.code} onChange={(e) => setInfo({ ...info, code: e.target.value.toUpperCase() })} placeholder="TB-TNR-FNR" /></div>
              <div className="lg:col-span-2"><label className="label" htmlFor="ln">Nom</label><input id="ln" className="input" value={info.nom} onChange={(e) => setInfo({ ...info, nom: e.target.value })} /></div>
              <div>
                <label className="label" htmlFor="lcol">Couleur</label>
                <input id="lcol" type="color" className="h-10 w-full cursor-pointer rounded-lg border border-neutral-300" value={info.couleur} onChange={(e) => setInfo({ ...info, couleur: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="lt">Type de ligne</label>
                <select id="lt" className="input" value={info.type} onChange={(e) => setInfo({ ...info, type: e.target.value as LigneType })}>
                  {optionsActivite.map((v) => <option key={v} value={v}>{TYPE_LIGNE[v]}</option>)}
                </select>
              </div>
              {info.type === "AUTRE" && <div><label className="label" htmlFor="lta">Préciser le type</label><input id="lta" className="input" value={info.typeAutre} onChange={(e) => setInfo({ ...info, typeAutre: e.target.value })} placeholder="Ex. navette scolaire" /></div>}
              <div>
                <label className="label" htmlFor="lvd">Ville de départ</label>
                <select id="lvd" className="input" value={info.villeDepartId} onChange={(e) => setInfo({ ...info, villeDepartId: e.target.value })}>
                  <option value="">—</option>
                  {villes.data?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="lva">Ville d'arrivée</label>
                <select id="lva" className="input" value={info.villeArriveeId} onChange={(e) => setInfo({ ...info, villeArriveeId: e.target.value })}>
                  <option value="">—</option>
                  {villes.data?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
              <div><label className="label" htmlFor="ld">Distance (km)</label><input id="ld" type="number" className="input" value={info.distanceKm} onChange={(e) => setInfo({ ...info, distanceKm: e.target.value })} /></div>
              <div><label className="label" htmlFor="ldu">Durée (minutes)</label><input id="ldu" type="number" className="input" value={info.dureeMinutes} onChange={(e) => setInfo({ ...info, dureeMinutes: e.target.value })} /></div>
              <div>
                <label className="label" htmlFor="llc">Libellé court</label>
                <input id="llc" className="input font-mono uppercase" maxLength={24} placeholder={libelleAuto(villes.data, info.villeDepartId, info.villeArriveeId)} value={info.libelleCourt} onChange={(e) => setInfo({ ...info, libelleCourt: e.target.value })} />
                <span className="text-xs text-neutral-500">Vide : 10 caractères ville départ -&gt; 10 caractères ville arrivée.</span>
              </div>
              <div><label className="label" htmlFor="lsp">Supplément place premium (Ar)</label><input id="lsp" type="number" min={0} step={500} className="input" value={info.supplementPremium} onChange={(e) => setInfo({ ...info, supplementPremium: e.target.value })} /><span className="text-xs text-neutral-500">Ajouté au tarif d'une place marquée premium dans le modèle du véhicule.</span></div>
              <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={info.actif} onChange={(e) => setInfo({ ...info, actif: e.target.checked })} /> Ligne active</label>
            </div>
          </section>

          {/* Zones tarifaires */}
          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-semibold">Zones tarifaires</h2>
                <p className="text-sm text-neutral-500">Chaque arrêt est rattaché à une zone ; le tarif standard s'applique, le guichet peut ajuster entre le minimum et le maximum.</p>
              </div>
              <button className="btn-ghost" onClick={() => setZones([...zones, { key: k(), nom: `Z${zones.length + 1}`, couleur: ZONE_COLORS[zones.length % ZONE_COLORS.length], tarifStandard: "", tarifMin: "", tarifMax: "" }])}>
                <Plus className="h-4 w-4" /> Ajouter une zone
              </button>
            </div>
            {zones.length === 0 ? (
              <p className="rounded-lg bg-neutral-50 py-4 text-center text-sm text-neutral-500">Aucune zone : ajoutez-en au moins une pour tarifer la ligne.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Zone</th><th>Couleur</th><th>Tarif minimum</th><th>Tarif standard</th><th>Tarif maximum</th><th /></tr></thead>
                  <tbody>
                    {zones.map((z, i) => {
                      const [mi, st, ma] = [Number(z.tarifMin), Number(z.tarifStandard), Number(z.tarifMax)];
                      const bad = z.tarifMin && z.tarifStandard && z.tarifMax && !(mi <= st && st <= ma);
                      const set = (patch: Partial<ZoneDraft>) => setZones(zones.map((x) => (x.key === z.key ? { ...x, ...patch } : x)));
                      return (
                        <tr key={z.key} className={bad ? "bg-red-50" : ""}>
                          <td>
                            <input
                              className="input w-36 py-1"
                              aria-label={`Nom de la zone ${i + 1}`}
                              value={z.nom}
                              onChange={(e) => {
                                const old = z.nom;
                                set({ nom: e.target.value });
                                const ren = (l: PassageDraft[]) => l.map((p) => (p.zoneNom === old ? { ...p, zoneNom: e.target.value } : p));
                                setAller(ren);
                                setRetour(ren);
                              }}
                            />
                          </td>
                          <td><input type="color" aria-label="Couleur de la zone" className="h-8 w-12 cursor-pointer rounded border border-neutral-300" value={z.couleur || "#999999"} onChange={(e) => set({ couleur: e.target.value })} /></td>
                          {(["tarifMin", "tarifStandard", "tarifMax"] as const).map((f) => (
                            <td key={f}>
                              <div className="relative w-32">
                                <input type="number" min={0} step={100} className={`input py-1 pr-8 ${f === "tarifStandard" ? "font-semibold" : ""}`} aria-label={f} value={z[f]} onChange={(e) => set({ [f]: e.target.value })} />
                                <span className="absolute right-2 top-1.5 text-xs text-neutral-400">Ar</span>
                              </div>
                            </td>
                          ))}
                          <td><button className="text-neutral-400 hover:text-brand" aria-label="Supprimer la zone" onClick={() => { setZones(zones.filter((x) => x.key !== z.key)); const clr = (l: PassageDraft[]) => l.map((p) => (p.zoneNom === z.nom ? { ...p, zoneNom: "" } : p)); setAller(clr); setRetour(clr); }}><X className="h-4 w-4" /></button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {zones.some((z) => z.tarifMin && z.tarifStandard && z.tarifMax && !(Number(z.tarifMin) <= Number(z.tarifStandard) && Number(z.tarifStandard) <= Number(z.tarifMax))) && (
                  <p className="mt-2 text-sm text-red-700">Pour chaque zone : minimum ≤ standard ≤ maximum.</p>
                )}
              </div>
            )}
          </section>

          {/* Sens aller / retour */}
          <div className="grid gap-4 2xl:grid-cols-2">
            <SensEditor titre="Sens aller" sousTitre="De la ville de départ à la ville d'arrivée" list={aller} setList={setAller} arrets={arrets.data ?? []} zones={zones} couleur={info.couleur} />
            {!info.retourActif && ligne ? (
              <RetourLigne ligne={ligne} canEdit={canEdit} onActive={() => { setInfo((i) => ({ ...i, retourActif: true })); copierRetour(); }} />
            ) : !info.retourActif ? (
              <section className="card p-5 text-sm">
                <p className="font-semibold">Sens retour</p>
                <p className="mt-1 text-neutral-600">Ligne exploitée en aller seulement.</p>
                <label className="mt-2 flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={info.retourActif} onChange={(e) => setInfo({ ...info, retourActif: e.target.checked })} /> Exploiter aussi le retour</label>
              </section>
            ) : (
            <SensEditor
              titre="Sens retour"
              sousTitre="Peut emprunter d'autres arrêts que l'aller"
              list={retour}
              setList={setRetour}
              arrets={arrets.data ?? []}
              zones={zones}
              couleur={info.couleur}
              dashed
              action={<span className="flex gap-2">{!ligne && <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setInfo({ ...info, retourActif: false })}>Aller seulement</button>}<button className="btn-ghost px-3 py-1.5 text-xs" onClick={copierRetour} disabled={aller.length < 2}><Repeat className="h-3.5 w-3.5" /> Copier l'aller inversé</button></span>}
            />
            )}
          </div>

          {ligne ? (
            <>
              <MatriceSection ligne={ligne} canEdit={canEdit} zonesModifiees={zones.length !== ligne.zones.length || zones.some((z, i) => z.id !== ligne.zones[i]?.id || z.nom !== ligne.zones[i]?.nom)} />
              <VenteEnLigneLigne ligne={ligne} canEdit={canEdit} />
            </>
          ) : (
            <p className="card p-5 text-sm text-neutral-500">Enregistrez la ligne pour saisir la matrice tarifaire et activer la vente en ligne.</p>
          )}
        </div>

        <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <Carte
            height={480}
            points={pointsCarte}
            traces={[
              { id: "aller", points: trace(aller), color: info.couleur, label: "Aller" },
              { id: "retour", points: trace(retour), color: info.couleur, dashed: true, label: "Retour" },
            ]}
          />
          <p className="text-xs text-neutral-500">Trait plein : aller · pointillés : retour.</p>
          {zones.length > 0 && (
            <div className="card p-4">
              <h3 className="mb-2 text-sm font-semibold">Grille tarifaire</h3>
              <ul className="space-y-1.5 text-sm">
                {zones.map((z) => (
                  <li key={z.key} className="flex items-center gap-2">
                    <span className="inline-block h-3 w-3 rounded-full" style={{ background: z.couleur || "#999" }} />
                    <span className="flex-1 font-medium">{z.nom}</span>
                    <span className="font-semibold">{z.tarifStandard ? ar(Number(z.tarifStandard)) : "—"}</span>
                    <span className="w-40 text-right text-xs text-neutral-500">{z.tarifMin && z.tarifMax ? `${ar(Number(z.tarifMin))} – ${ar(Number(z.tarifMax))}` : ""}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function SensEditor({
  titre,
  sousTitre,
  list,
  setList,
  arrets,
  zones,
  couleur,
  dashed,
  action,
}: {
  titre: string;
  sousTitre: string;
  list: PassageDraft[];
  setList: (l: PassageDraft[]) => void;
  arrets: Arret[];
  zones: ZoneDraft[];
  couleur: string;
  dashed?: boolean;
  action?: React.ReactNode;
}) {
  const [choix, setChoix] = useState("");
  const byId = new Map(arrets.map((a) => [a.id, a]));
  const used = new Set(list.map((p) => p.arretId));
  const villes = [...new Set(arrets.map((a) => a.city.name))];
  const move = (i: number, d: number) => {
    const l = [...list];
    [l[i], l[i + d]] = [l[i + d], l[i]];
    setList(l);
  };
  const set = (key: string, patch: Partial<PassageDraft>) => setList(list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <span className="inline-block w-6 border-t-[3px]" style={{ borderColor: couleur, borderStyle: dashed ? "dashed" : "solid" }} aria-hidden />
            {titre} <span className="text-sm font-normal text-neutral-500">({list.length} arrêts)</span>
          </h2>
          <p className="text-xs text-neutral-500">{sousTitre}</p>
        </div>
        {action}
      </div>
      <ol className="divide-y divide-neutral-100">
        {list.map((p, i) => {
          const a = byId.get(p.arretId);
          const zone = zones.find((z) => z.nom === p.zoneNom);
          return (
            <li key={p.key} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: couleur }}>{i + 1}</span>
              <div className="min-w-[160px] flex-1">
                <p className="text-sm font-semibold">{a?.nom ?? "Arrêt introuvable"}</p>
                <p className="text-xs text-neutral-500">{a ? `${a.city.name} · ${TYPE_ARRET[a.type]}` : ""}</p>
              </div>
              <input type="number" min={0} className="input w-20 px-2 py-1 text-xs" placeholder="km" aria-label={`Distance depuis le départ, arrêt ${i + 1}`} value={p.distanceKm} onChange={(e) => set(p.key, { distanceKm: e.target.value })} />
              <input type="number" min={0} className="input w-20 px-2 py-1 text-xs" placeholder="min" aria-label={`Temps depuis le départ, arrêt ${i + 1}`} value={p.tempsMinutes} onChange={(e) => set(p.key, { tempsMinutes: e.target.value })} />
              <select className="input w-32 px-2 py-1 text-xs" aria-label={`Zone de l'arrêt ${i + 1}`} value={p.zoneNom} onChange={(e) => set(p.key, { zoneNom: e.target.value })} style={zone?.couleur ? { borderColor: zone.couleur, borderWidth: 2 } : undefined}>
                <option value="">Sans zone</option>
                {zones.map((z) => <option key={z.key} value={z.nom}>{z.nom}</option>)}
              </select>
              <div className="flex">
                <button className="p-1 text-neutral-400 hover:text-neutral-800 disabled:opacity-20" disabled={i === 0} aria-label="Monter" onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></button>
                <button className="p-1 text-neutral-400 hover:text-neutral-800 disabled:opacity-20" disabled={i === list.length - 1} aria-label="Descendre" onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></button>
                <button className="p-1 text-neutral-400 hover:text-brand" aria-label="Retirer l'arrêt" onClick={() => setList(list.filter((x) => x.key !== p.key))}><X className="h-4 w-4" /></button>
              </div>
            </li>
          );
        })}
      </ol>
      <form
        className="flex gap-2 border-t border-neutral-100 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!choix) return;
          setList([...list, { key: k(), arretId: choix, distanceKm: "", tempsMinutes: "", zoneNom: "" }]);
          setChoix("");
        }}
      >
        <select className="input flex-1" aria-label={`Ajouter un arrêt (${titre})`} value={choix} onChange={(e) => setChoix(e.target.value)}>
          <option value="">— Ajouter un arrêt —</option>
          {villes.map((v) => (
            <optgroup key={v} label={v}>
              {arrets.filter((a) => a.city.name === v && !used.has(a.id) && a.actif).map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}
            </optgroup>
          ))}
        </select>
        <button className="btn-primary" disabled={!choix}><Plus className="h-4 w-4" /> Ajouter</button>
      </form>
    </section>
  );
}

/** Aperçu du libellé court automatique (même règle que le serveur). */
function libelleAuto(villes: { id: string; name: string }[] | undefined, dep: string, arr: string) {
  const a = (id: string) =>
    (villes?.find((v) => v.id === id)?.name ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .slice(0, 10)
      .trim();
  return dep && arr ? `${a(dep)} -> ${a(arr)}` : "VILLE DEP. -> VILLE ARR.";
}
