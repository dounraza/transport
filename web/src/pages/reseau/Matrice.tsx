import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, Send, Wand2 } from "lucide-react";
import { api, post, put } from "../../api";
import { ar, type Cellule, type LigneReseau } from "./types";

type Prix = "prixEnfant" | "prixStandard" | "prixHauteSaison";
const PRIX: [Prix, string, string][] = [
  ["prixEnfant", "Enfant (minimum)", "bg-green-600"],
  ["prixStandard", "Standard", "bg-blue-600"],
  ["prixHauteSaison", "Haute saison (maximum)", "bg-red-600"],
];
type Grid = Record<string, Record<Prix, string>>;
const key = (d: string, a: string) => `${d}|${a}`;

/** Matrice tarifaire zone de départ → zone d'arrivée, par catégorie de prix. */
export function MatriceSection({ ligne, canEdit, zonesModifiees }: { ligne: LigneReseau; canEdit: boolean; zonesModifiees: boolean }) {
  const qc = useQueryClient();
  const zones = ligne.zones;
  const init = (): Grid => Object.fromEntries(ligne.matrice.map((c) => [key(c.zoneDepartId, c.zoneArriveeId), { prixEnfant: String(c.prixEnfant), prixStandard: String(c.prixStandard), prixHauteSaison: String(c.prixHauteSaison) }]));
  const [grid, setGrid] = useState<Grid>(init);
  const [prix, setPrix] = useState<Prix>("prixStandard");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [regle, setRegle] = useState({ enfant: 60, haute: 125 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setGrid(init()), [ligne.matrice]);

  const cell = (d: string, a: string) => grid[key(d, a)];
  const setCell = (d: string, a: string, v: string) => {
    const cur = cell(d, a) ?? { prixEnfant: "", prixStandard: "", prixHauteSaison: "" };
    setGrid({ ...grid, [key(d, a)]: { ...cur, [prix]: v } });
  };
  const invalide = (c?: Record<Prix, string>) => {
    if (!c || !c.prixEnfant || !c.prixStandard || !c.prixHauteSaison) return false;
    const [e, s, h] = [Number(c.prixEnfant), Number(c.prixStandard), Number(c.prixHauteSaison)];
    return !(e <= s && s <= h);
  };
  const incompletes = Object.values(grid).filter((c) => (c.prixEnfant || c.prixStandard || c.prixHauteSaison) && !(c.prixEnfant && c.prixStandard && c.prixHauteSaison)).length;

  /** Préremplit depuis les tarifs de zone (écart de tarif standard) et les règles enfant / haute saison. */
  const preremplir = () => {
    const g: Grid = {};
    for (const zd of zones)
      for (const za of zones) {
        const std = zd.id === za.id ? za.tarifStandard : Math.abs(za.tarifStandard - zd.tarifStandard);
        if (!std) continue;
        const r = (n: number) => String(Math.round(n / 100) * 100);
        g[key(zd.id, za.id)] = { prixStandard: String(std), prixEnfant: r((std * regle.enfant) / 100), prixHauteSaison: r((std * regle.haute) / 100) };
      }
    setGrid(g);
  };

  const save = useMutation({
    mutationFn: () => {
      const cellules: Cellule[] = Object.entries(grid)
        .filter(([, c]) => c.prixEnfant && c.prixStandard && c.prixHauteSaison)
        .map(([k, c]) => {
          const [zoneDepartId, zoneArriveeId] = k.split("|");
          return { zoneDepartId, zoneArriveeId, prixEnfant: Number(c.prixEnfant), prixStandard: Number(c.prixStandard), prixHauteSaison: Number(c.prixHauteSaison) };
        });
      return put(`reseau/lignes/${ligne.id}/matrice`, { cellules });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reseau"] });
      setMsg({ ok: true, text: "Matrice enregistrée." });
    },
    onError: (e) => setMsg({ ok: false, text: (e as Error).message }),
  });

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3">
        <div>
          <h2 className="flex flex-wrap items-center gap-2 font-semibold">
            Matrice tarifaire — zone de départ → zone d'arrivée
            {ligne.publication.produitsPublies > 0 ? (
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ligne.publication.modifieDepuis ? "bg-amber-50 text-amber-700" : "bg-green-50 text-green-700"}`}>
                {ligne.publication.modifieDepuis ? "Modifiée depuis la publication du " : "Prix publiés le "}
                {new Date(ligne.publication.publieLe!).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}
              </span>
            ) : (
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-500">Prix non publiés</span>
            )}
          </h2>
          <p className="text-xs text-neutral-500">Le prix enfant est le minimum, la haute saison le maximum. Une case vide = trajet non vendu.{ligne.supplementPremium ? ` Place premium : + ${ar(ligne.supplementPremium)}.` : ""}</p>
        </div>
        <div className="flex rounded-lg bg-neutral-100 p-1" role="group" aria-label="Catégorie de prix">
          {PRIX.map(([p, l, c]) => (
            <button key={p} aria-pressed={prix === p} onClick={() => setPrix(p)} className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${prix === p ? "bg-white shadow-sm" : "text-neutral-500"}`}>
              <span className={`h-2 w-2 rounded-full ${c}`} /> {l}
            </button>
          ))}
        </div>
      </div>
      {zonesModifiees && <p className="mx-5 mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Les zones ont été modifiées : enregistrez d'abord la ligne pour mettre la matrice à jour.</p>}
      {zones.length === 0 ? (
        <p className="p-5 text-sm text-neutral-500">Ajoutez des zones tarifaires pour construire la matrice.</p>
      ) : (
        <div className="overflow-x-auto p-5">
          <table className="border-separate border-spacing-1 text-sm">
            <thead>
              <tr>
                <th className="p-1 text-left text-xs font-semibold text-neutral-500">Départ ↓ / Arrivée →</th>
                {zones.map((z) => (
                  <th key={z.id} className="min-w-[110px] p-1 text-left text-xs font-semibold">
                    <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: z.couleur ?? "#999" }} />
                    {z.nom}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {zones.map((zd) => (
                <tr key={zd.id}>
                  <th className="whitespace-nowrap p-1 text-left text-xs font-semibold">
                    <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: zd.couleur ?? "#999" }} />
                    {zd.nom}
                  </th>
                  {zones.map((za) => {
                    const c = cell(zd.id, za.id);
                    const bad = invalide(c);
                    const sens = zd.ordre < za.ordre ? "aller" : zd.ordre > za.ordre ? "retour" : "même zone";
                    return (
                      <td key={za.id} className={`rounded-lg p-0.5 ${zd.id === za.id ? "bg-neutral-100" : zd.ordre < za.ordre ? "bg-blue-50/60" : "bg-orange-50/60"} ${bad ? "ring-2 ring-red-500" : ""}`} title={`${zd.nom} → ${za.nom} (${sens})${c ? ` · enfant ${c.prixEnfant || "?"} / standard ${c.prixStandard || "?"} / haute saison ${c.prixHauteSaison || "?"}` : ""}`}>
                        <input
                          type="number"
                          min={0}
                          step={500}
                          disabled={!canEdit || zonesModifiees}
                          aria-label={`${zd.nom} vers ${za.nom}, ${PRIX.find((x) => x[0] === prix)![1]}`}
                          className="w-full rounded-md border border-transparent bg-white/80 px-2 py-1 text-right font-mono text-xs focus:border-brand focus:outline-none"
                          value={c?.[prix] ?? ""}
                          onChange={(e) => setCell(zd.id, za.id, e.target.value)}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-neutral-500"><span className="mr-1 inline-block h-2.5 w-2.5 rounded bg-blue-100" /> sens aller · <span className="mx-1 inline-block h-2.5 w-2.5 rounded bg-orange-100" /> sens retour · <span className="mx-1 inline-block h-2.5 w-2.5 rounded bg-neutral-200" /> trajet dans la zone</p>
          {Object.values(grid).some((c) => invalide(c)) && <p className="mt-2 text-sm text-red-700">Cases encadrées en rouge : il faut enfant ≤ standard ≤ haute saison.</p>}
          {incompletes > 0 && <p className="mt-2 text-sm text-amber-700">{incompletes} case(s) incomplète(s) : renseignez les trois prix (enfant, standard, haute saison) ou videz-les.</p>}
          {canEdit && !zonesModifiees && (
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-neutral-100 pt-4">
              <div className="flex flex-wrap items-end gap-2 text-sm">
                <div><label className="label text-xs" htmlFor="r-e">Enfant (% du standard)</label><input id="r-e" type="number" className="input w-24 py-1" value={regle.enfant} onChange={(e) => setRegle({ ...regle, enfant: Number(e.target.value) })} /></div>
                <div><label className="label text-xs" htmlFor="r-h">Haute saison (%)</label><input id="r-h" type="number" className="input w-24 py-1" value={regle.haute} onChange={(e) => setRegle({ ...regle, haute: Number(e.target.value) })} /></div>
                <button className="btn-ghost" onClick={() => window.confirm("Remplacer la matrice par un calcul à partir des tarifs de zone ?") && preremplir()}><Wand2 className="h-4 w-4" /> Préremplir depuis les zones</button>
              </div>
              <div className="flex items-center gap-2">
                {msg && <span className={`text-sm font-semibold ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</span>}
                <button className="btn-primary" disabled={save.isPending} onClick={() => { setMsg(null); save.mutate(); }}>Enregistrer la matrice</button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Bouton d'activation de la vente en ligne et publication des tarifs dans CPP PAY. */
export function VenteEnLigneLigne({ ligne, canEdit }: { ligne: LigneReseau; canEdit: boolean }) {
  const qc = useQueryClient();
  const pre = useQuery({ queryKey: ["reseau", "vel", ligne.id, ligne.matrice.length], queryFn: () => api<{ venteEnLigne: boolean; prerequisManquants: string[] }>(`reseau/lignes/${ligne.id}/vente-en-ligne`) });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["reseau"] });
  const toggle = useMutation({
    mutationFn: (active: boolean) => post(`reseau/lignes/${ligne.id}/vente-en-ligne`, { active }),
    onSuccess: () => { setMsg(null); refresh(); },
    onError: (e) => setMsg({ ok: false, text: (e as Error).message }),
  });
  const publier = useMutation({
    mutationFn: () => post<{ publies: number; ignores: string[] }>(`reseau/lignes/${ligne.id}/publier`, {}),
    onSuccess: (r) => {
      setMsg({ ok: true, text: `${r.publies} produit(s) publié(s) dans CPP PAY.${r.ignores.length ? ` ${r.ignores.length} trajet(s) ignoré(s) : ${r.ignores.join(" ; ")}` : ""}` });
      refresh();
    },
    onError: (e) => setMsg({ ok: false, text: (e as Error).message }),
  });
  const manques = pre.data?.prerequisManquants ?? [];
  const pub = ligne.publication;

  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><Globe className="h-5 w-5 text-brand" /> Vente en ligne — CPP PAY</h2>
          <p className="text-sm text-neutral-500">
            {pub.produitsPublies ? `${pub.produitsPublies} produit(s) publié(s) le ${new Date(pub.publieLe!).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}.` : "Aucun produit publié."}
            {pub.modifieDepuis && <span className="ml-1 font-semibold text-amber-700">Tarifs modifiés depuis : republiez.</span>}
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <span>Vente en ligne</span>
              <button
                role="switch"
                aria-checked={ligne.venteEnLigne}
                disabled={toggle.isPending || (!ligne.venteEnLigne && manques.length > 0)}
                onClick={() => toggle.mutate(!ligne.venteEnLigne)}
                className={`relative h-6 w-11 rounded-full transition disabled:opacity-40 ${ligne.venteEnLigne ? "bg-green-600" : "bg-neutral-300"}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${ligne.venteEnLigne ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </label>
            <button className="btn-primary" disabled={!ligne.venteEnLigne || publier.isPending} onClick={() => { setMsg(null); publier.mutate(); }}>
              <Send className="h-4 w-4" /> Publier les tarifs dans CPP PAY
            </button>
            {pub.produitsPublies > 0 && <Link to="/cpp-pay/catalogue" className="text-sm font-semibold text-brand hover:underline">Voir le catalogue</Link>}
          </div>
        )}
      </div>
      {!ligne.venteEnLigne && manques.length > 0 && (
        <ul className="mt-3 list-inside list-disc rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">
          {manques.map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}
      {msg && <p role="alert" className={`mt-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-brand-soft text-brand-dark"}`}>{msg.text}</p>}
      {ligne.matrice.length > 0 && (
        <p className="mt-3 text-xs text-neutral-500">
          Fourchette publiée : de {ar(Math.min(...ligne.matrice.map((c) => c.prixEnfant)))} (enfant le moins cher) à {ar(Math.max(...ligne.matrice.map((c) => c.prixHauteSaison)))} (haute saison la plus chère).
        </p>
      )}
    </section>
  );
}
