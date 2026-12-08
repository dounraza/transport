import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Bus, CheckCircle2, Crown, Minus, Plus, Search, Snowflake, Sparkles, X } from "lucide-react";
import { api, post } from "../../api";
import { useAuth } from "../../auth";
import { Badge, QueryState } from "../../components/ui";
import { LegendeSieges, SeatPicker } from "../../components/SeatPicker";
import { isoDay } from "../planning/types";
import { ar, CLASSE, fmtJour, MODE, type Dispo, type ModeReglement, type Plan, type Reservation } from "./types";

type Etape = "recherche" | "places" | "passagers" | "paiement" | "fait";
const ETAPES: [Etape, string][] = [["recherche", "Recherche"], ["places", "Places et options"], ["passagers", "Passagers"], ["paiement", "Paiement"], ["fait", "Confirmation"]];

/** Parcours de réservation : recherche → sièges et options voyage → passagers et tarifs → paiement → confirmation. */
type Pass = { nom: string; prenom: string; cin: string; telephone: string; tarif: "STANDARD" | "ENFANT" };

export function NouvelleReservation({ onClose, prefill }: { onClose: () => void; prefill?: { depart?: string; arrivee?: string; departureId?: string; siege?: number } }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [etape, setEtape] = useState<Etape>(prefill?.departureId ? "places" : "recherche");
  const [crit, setCrit] = useState({ depart: prefill?.depart ?? "", arrivee: prefill?.arrivee ?? "", date: isoDay(new Date(Date.now() + 86400000)), places: "1", clim: false, classe: "", confortPlus: false });
  const [lance, setLance] = useState<typeof crit | null>(null);
  const [dispo, setDispo] = useState<Dispo | null>(prefill?.departureId ? ({ departureId: prefill.departureId } as Dispo) : null);
  const [sieges, setSieges] = useState<number[]>(prefill?.siege ? [prefill.siege] : []);
  const [montee, setMontee] = useState("");
  const [descente, setDescente] = useState("");
  const [opts, setOpts] = useState<Record<string, number>>({});
  const [pass, setPass] = useState<Record<number, Pass>>({});
  const vide: Pass = { nom: "", prenom: "", cin: "", telephone: "", tarif: "STANDARD" };
  const setP = (s: number, patch: Partial<Pass>) => setPass({ ...pass, [s]: { ...vide, ...pass[s], ...patch } });
  const [client, setClient] = useState({ nom: "", telephone: "", email: "" });
  const [mode, setMode] = useState<ModeReglement | null>(null);
  const [reference, setReference] = useState("");
  const [res, setRes] = useState<Reservation | null>(null);

  const villes = useQuery({ queryKey: ["reservations", "villes"], queryFn: () => api<{ id: string; name: string; code: string }[]>("reservations/villes") });
  const qs = lance ? `depart=${lance.depart}&arrivee=${lance.arrivee}&date=${lance.date}&places=${lance.places}${lance.clim ? "&clim=1" : ""}${lance.classe ? `&classe=${lance.classe}` : ""}${lance.confortPlus ? "&confortPlus=1" : ""}` : "";
  const recherche = useQuery({ queryKey: ["reservations", "recherche", qs], queryFn: () => api<{ departs: Dispo[]; hauteSaison: string | null }>(`reservations/recherche?${qs}`), enabled: !!lance });
  const plan = useQuery({ queryKey: ["reservations", "plan", dispo?.departureId], queryFn: () => api<Plan>(`reservations/departs/${dispo!.departureId}/plan`), enabled: !!dispo });
  const p = plan.data;

  const prix = (s: number) => {
    if (!p) return 0;
    const t = pass[s]?.tarif === "ENFANT" ? p.tarif.enfant : p.hauteSaison ? p.tarif.hauteSaison : p.tarif.standard;
    return t + (p.schema.premium.includes(s) ? p.tarif.supplementPremium : 0);
  };
  const totalBillets = sieges.reduce((t, s) => t + prix(s), 0);
  // Assurance voyageur : une par passager (cochée ou non) ; autres options : quantité libre
  const quantiteOption = (id: string, q: number) => (p?.options.find((o) => o.id === id)?.type === "ASSURANCE" ? (q > 0 ? sieges.length : 0) : q);
  const totalOptions = p ? Object.entries(opts).reduce((t, [id, q]) => t + (p.options.find((o) => o.id === id)?.prix ?? 0) * quantiteOption(id, q), 0) : 0;

  const creer = useMutation({
    mutationFn: () =>
      post<Reservation>("reservations", {
        departureId: dispo!.departureId,
        canal: "GUICHET",
        client: { nom: client.nom, telephone: client.telephone, email: client.email || null },
        passagers: sieges.map((s) => ({ siege: s, nom: pass[s]?.nom ?? "", prenom: pass[s]?.prenom || null, cin: pass[s]?.cin || null, telephone: pass[s]?.telephone || null, tarif: pass[s]?.tarif ?? "STANDARD" })),
        arretMonteeId: montee || null,
        arretDescenteId: descente || null,
        options: Object.entries(opts).filter(([id, q]) => quantiteOption(id, q) > 0).map(([optionId, q]) => ({ optionId, quantite: quantiteOption(optionId, q) })),
        modeReglement: mode,
        reference: reference || null,
      }),
    onSuccess: (r) => {
      setRes(r);
      setEtape("fait");
      qc.invalidateQueries({ queryKey: ["reservations"] });
      qc.invalidateQueries({ queryKey: ["planning-destinations"] });
    },
  });

  const toggleSiege = (s: number) => {
    setSieges(sieges.includes(s) ? sieges.filter((x) => x !== s) : [...sieges, s].sort((a, b) => a - b));
    if (!pass[s]) setPass({ ...pass, [s]: { ...vide, nom: sieges.length === 0 ? client.nom : "" } });
  };
  const passagersOk = sieges.length > 0 && sieges.every((s) => (pass[s]?.nom ?? "").trim().length >= 2) && client.nom.trim().length >= 2 && /^\+?[0-9 ]{8,20}$/.test(client.telephone.trim());
  const referenceRequise = mode === "BON_ACHAT";
  const idx = ETAPES.findIndex(([k]) => k === etape);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Nouvelle réservation" className="card my-4 w-full max-w-5xl p-0" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4">
          <h2 className="text-lg font-semibold">Nouvelle réservation</h2>
          <button className="text-neutral-400 hover:text-neutral-700" onClick={onClose} aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>
        <ol className="flex flex-wrap gap-1 border-b border-neutral-100 px-6 py-3 text-xs font-semibold">
          {ETAPES.map(([k, l], i) => (
            <li key={k} className={`flex items-center gap-1.5 rounded-full px-3 py-1 ${i === idx ? "bg-ink text-white" : i < idx ? "bg-green-50 text-green-700" : "bg-neutral-100 text-neutral-400"}`}>
              <span>{i + 1}</span> {l}
            </li>
          ))}
        </ol>
        <div className="p-6">
          {etape === "recherche" && (
            <div className="space-y-4">
              <form
                className="grid gap-3 rounded-xl bg-neutral-50 p-4 sm:grid-cols-2 lg:grid-cols-6"
                onSubmit={(e) => { e.preventDefault(); setLance({ ...crit }); }}
              >
                <label className="text-sm lg:col-span-2">Départ<select className="input" required value={crit.depart} onChange={(e) => setCrit({ ...crit, depart: e.target.value })}><option value="">— Ville —</option>{villes.data?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
                <label className="text-sm lg:col-span-2">Arrivée<select className="input" required value={crit.arrivee} onChange={(e) => setCrit({ ...crit, arrivee: e.target.value })}><option value="">— Ville —</option>{villes.data?.filter((v) => v.id !== crit.depart).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
                <label className="text-sm">Date<input type="date" className="input" min={isoDay(new Date())} required value={crit.date} onChange={(e) => setCrit({ ...crit, date: e.target.value })} /></label>
                <label className="text-sm">Places<input type="number" min={1} max={30} className="input" value={crit.places} onChange={(e) => setCrit({ ...crit, places: e.target.value })} /></label>
                <div className="flex flex-wrap items-center gap-4 text-sm sm:col-span-2 lg:col-span-5">
                  <span className="font-semibold">Options du véhicule :</span>
                  <label className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={crit.clim} onChange={(e) => setCrit({ ...crit, clim: e.target.checked })} /> Climatisé</label>
                  <label className="flex items-center gap-1.5">Classe<select className="input w-auto py-1" value={crit.classe} onChange={(e) => setCrit({ ...crit, classe: e.target.value })}><option value="">Toutes</option>{Object.entries(CLASSE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={crit.confortPlus} onChange={(e) => setCrit({ ...crit, confortPlus: e.target.checked })} /> Confort plus</label>
                </div>
                <button className="btn-primary"><Search className="h-4 w-4" /> Rechercher</button>
              </form>
              <p className="text-xs text-neutral-500">{user?.role === "ADMIN" ? "Super admin : départs de toutes les coopératives." : "Départs des lignes de votre coopérative."} Les options de confort ne retiennent que les départs dont le véhicule est déjà affecté.</p>
              {lance && (
                <QueryState isLoading={recherche.isLoading} error={recherche.error} onRetry={() => recherche.refetch()} empty={recherche.data?.departs.length === 0} emptyText="Aucun départ disponible pour ces critères.">
                  {recherche.data?.hauteSaison && <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Haute saison : {recherche.data.hauteSaison} — tarif haute saison appliqué aux adultes.</p>}
                  <ul className="space-y-2">
                    {recherche.data?.departs.map((d) => (
                      <li key={d.departureId} className="flex flex-wrap items-center gap-4 rounded-xl p-4 ring-1 ring-neutral-200">
                        <div className="w-20 text-center"><p className="text-2xl font-bold">{d.heure ?? "—"}</p><p className="text-xs text-neutral-500">{fmtJour(d.date)}</p></div>
                        <div className="min-w-[200px] flex-1">
                          <p className="flex items-center gap-1 font-semibold">{d.trajet.origine.name} <ArrowRight className="h-3.5 w-3.5" /> {d.trajet.destination.name}</p>
                          <p className="text-sm text-neutral-500">{d.cooperative.name} · <Bus className="inline h-3.5 w-3.5" /> {d.vehicule ? `${d.vehicule.numero} · ` : "véhicule à affecter · "}{d.modele ?? ""}</p>
                          {d.vehicule && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              <Badge className="bg-neutral-100 text-neutral-700 ring-neutral-300">{CLASSE[d.vehicule.classe]}</Badge>
                              {d.vehicule.clim && <Badge className="bg-sky-50 text-sky-700 ring-sky-600/20"><Snowflake className="mr-1 h-3 w-3" /> Clim</Badge>}
                              {d.vehicule.confortPlus && <Badge className="bg-violet-50 text-violet-700 ring-violet-600/20"><Sparkles className="mr-1 h-3 w-3" /> Confort plus</Badge>}
                            </div>
                          )}
                        </div>
                        <div className="text-right text-sm">
                          <p><strong className={d.places.libres <= 3 ? "text-brand" : ""}>{d.places.libres}</strong> / {d.places.total} places libres</p>
                          <p className="text-lg font-bold">{ar(d.prixAdulte)}</p>
                          <p className="text-xs text-neutral-500">enfant {ar(d.tarif.enfant)}{d.tarif.supplementPremium ? ` · premium + ${ar(d.tarif.supplementPremium)}` : ""}</p>
                        </div>
                        <button className="btn-primary" disabled={d.places.libres === 0} onClick={() => { setDispo(d); setSieges([]); setOpts({}); setEtape("places"); }}>Choisir</button>
                      </li>
                    ))}
                  </ul>
                </QueryState>
              )}
            </div>
          )}

          {etape === "places" && dispo && (
            <QueryState isLoading={plan.isLoading} error={plan.error} onRetry={() => plan.refetch()}>
              {p && (
                <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
                  <div className="space-y-3">
                    <Resume p={p} />
                    <SeatPicker rangees={p.schema.rangees} avant={p.schema.avant} premium={p.schema.premium} occupes={p.occupes} selection={sieges} onToggle={toggleSiege} label="Choix des sièges" />
                    <LegendeSieges premium={p.schema.premium.length > 0} />
                  </div>
                  <div className="space-y-4">
                    <div>
                      <h3 className="mb-2 font-semibold">Sièges choisis</h3>
                      {sieges.length === 0 ? <p className="text-sm text-neutral-500">Cliquez sur les sièges libres du schéma.</p> : (
                        <ul className="flex flex-wrap gap-2 text-sm">{sieges.map((s) => <li key={s} className="rounded-lg bg-neutral-100 px-2 py-1">Siège {s}{p.schema.premium.includes(s) && <Crown className="ml-1 inline h-3.5 w-3.5 text-amber-600" />}</li>)}</ul>
                      )}
                    </div>
                    <div>
                      <h3 className="mb-2 font-semibold">Options voyage</h3>
                      {p.options.length === 0 ? <p className="text-sm text-neutral-500">La coopérative ne propose pas d'option voyage.</p> : (
                        <ul className="divide-y divide-neutral-100 rounded-xl ring-1 ring-neutral-200">
                          {p.options.map((o) => {
                            const q = opts[o.id] ?? 0;
                            if (o.type === "ASSURANCE")
                              return (
                                <li key={o.id} className="flex items-center gap-3 bg-teal-50/50 px-3 py-2 text-sm">
                                  <label className="flex flex-1 items-start gap-2">
                                    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={q > 0} onChange={(e) => setOpts({ ...opts, [o.id]: e.target.checked ? 1 : 0 })} />
                                    <span>{o.libelle} — {ar(o.prix)} par passager{sieges.length > 0 && q > 0 ? ` × ${sieges.length} = ${ar(o.prix * sieges.length)}` : ""}<span className="block text-xs text-neutral-500">{o.description}</span></span>
                                  </label>
                                </li>
                              );
                            return (
                              <li key={o.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                                <span className="flex-1">{o.libelle}<span className="block text-xs text-neutral-500">{ar(o.prix)}{o.description ? ` · ${o.description}` : ""}</span></span>
                                <button type="button" className="btn-ghost px-2 py-1" aria-label={`Retirer ${o.libelle}`} disabled={q === 0} onClick={() => setOpts({ ...opts, [o.id]: q - 1 })}><Minus className="h-3.5 w-3.5" /></button>
                                <span className="w-6 text-center font-semibold">{q}</span>
                                <button type="button" className="btn-ghost px-2 py-1" aria-label={`Ajouter ${o.libelle}`} onClick={() => setOpts({ ...opts, [o.id]: q + 1 })}><Plus className="h-3.5 w-3.5" /></button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                    <Totaux billets={totalBillets} options={totalOptions} />
                    <Nav onBack={() => setEtape("recherche")} onNext={() => setEtape("passagers")} nextDisabled={sieges.length === 0} />
                  </div>
                </div>
              )}
            </QueryState>
          )}

          {etape === "passagers" && p && (
            <div className="space-y-4">
              <Resume p={p} />
              <fieldset className="grid gap-3 rounded-xl bg-neutral-50 p-4 sm:grid-cols-3">
                <legend className="px-1 text-sm font-semibold">Client (contact de la réservation)</legend>
                <label className="text-sm">Nom *<input className="input" value={client.nom} onChange={(e) => setClient({ ...client, nom: e.target.value })} /></label>
                <label className="text-sm">Téléphone *<input className="input" type="tel" placeholder="+261 34 …" value={client.telephone} onChange={(e) => setClient({ ...client, telephone: e.target.value })} /></label>
                <label className="text-sm">Email<input className="input" type="email" value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} /></label>
              </fieldset>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Siège</th><th>Nom</th><th>Prénom</th><th>CIN</th><th>Téléphone</th><th>Tarif</th><th className="text-right">Prix</th></tr></thead>
                  <tbody>
                    {sieges.map((s, i) => (
                      <tr key={s}>
                        <td className="font-semibold">{s}{p.schema.premium.includes(s) && <span className="ml-1 text-xs text-amber-700">premium</span>}</td>
                        <td><input className="input py-1" aria-label={`Nom du passager du siège ${s}`} placeholder={i === 0 ? client.nom || "NOM" : "NOM"} value={pass[s]?.nom ?? ""} onChange={(e) => setP(s, { nom: e.target.value })} /></td>
                        <td><input className="input py-1" aria-label={`Prénom du passager du siège ${s}`} value={pass[s]?.prenom ?? ""} onChange={(e) => setP(s, { prenom: e.target.value })} /></td>
                        <td><input className="input w-32 py-1 font-mono" aria-label={`CIN du passager du siège ${s}`} value={pass[s]?.cin ?? ""} onChange={(e) => setP(s, { cin: e.target.value })} /></td>
                        <td><input className="input w-36 py-1" type="tel" aria-label={`Téléphone du passager du siège ${s}`} placeholder="facultatif" value={pass[s]?.telephone ?? ""} onChange={(e) => setP(s, { telephone: e.target.value })} /></td>
                        <td>
                          <select className="input w-auto py-1" aria-label={`Tarif du siège ${s}`} value={pass[s]?.tarif ?? "STANDARD"} onChange={(e) => setP(s, { tarif: e.target.value as "STANDARD" | "ENFANT" })}>
                            <option value="STANDARD">{p.hauteSaison ? "Adulte — haute saison" : "Adulte"}</option>
                            <option value="ENFANT">Enfant</option>
                          </select>
                        </td>
                        <td className="text-right font-semibold">{ar(prix(s))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {sieges.length > 0 && !pass[sieges[0]]?.nom && client.nom && (
                <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => setP(sieges[0], { nom: client.nom })}>Le client voyage (siège {sieges[0]})</button>
              )}
              {p.arrets.length > 2 && (
                <fieldset className="grid gap-3 rounded-xl bg-neutral-50 p-4 sm:grid-cols-2">
                  <legend className="px-1 text-sm font-semibold">Arrêts (montée à un arrêt intermédiaire possible)</legend>
                  <label className="text-sm">Montée<select className="input" value={montee} onChange={(e) => setMontee(e.target.value)}><option value="">{p.trajet.origine.name} (départ)</option>{p.arrets.slice(1, -1).map((a) => <option key={a.arretId} value={a.arretId}>{a.ordre}. {a.nom} — {a.ville}</option>)}</select></label>
                  <label className="text-sm">Descente<select className="input" value={descente} onChange={(e) => setDescente(e.target.value)}><option value="">{p.trajet.destination.name} (terminus)</option>{p.arrets.slice(1, -1).map((a) => <option key={a.arretId} value={a.arretId}>{a.ordre}. {a.nom} — {a.ville}</option>)}</select></label>
                </fieldset>
              )}
              <Totaux billets={totalBillets} options={totalOptions} />
              <Nav onBack={() => setEtape("places")} onNext={() => { setMode(p.modesPaiement[0] ?? null); setEtape("paiement"); }} nextDisabled={!passagersOk} hint={!passagersOk ? "Renseignez le client (nom, téléphone) et le nom de chaque passager." : undefined} />
            </div>
          )}

          {etape === "paiement" && p && (
            <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
              <div className="space-y-4">
                <h3 className="font-semibold">Mode de paiement</h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {p.modesPaiement.map((m) => (
                    <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`rounded-xl px-4 py-3 text-left text-sm ring-1 ${mode === m ? "bg-ink text-white ring-ink" : "ring-neutral-200 hover:ring-neutral-400"}`}>
                      <span className="font-semibold">{MODE[m]}</span>
                      <span className={`block text-xs ${mode === m ? "text-white/70" : "text-neutral-500"}`}>
                        {m === "ESPECES" ? "Encaissé maintenant au guichet." : m === "PAIEMENT_DIFFERE" ? `À régler sous ${p.delaiPaiementHeures} h, sinon relance.` : m === "BON_ACHAT" ? "Numéro du bon obligatoire." : `Payée si la référence est saisie, sinon à régler sous ${p.delaiPaiementHeures} h.`}
                      </span>
                    </button>
                  ))}
                </div>
                {mode && mode !== "ESPECES" && mode !== "PAIEMENT_DIFFERE" && (
                  <label className="block text-sm">{mode === "BON_ACHAT" ? "N° du bon d'achat *" : "Référence de la transaction (facultatif)"}<input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder={mode === "MOBILE_MONEY" ? "Ex. MP261120.1234.A56789" : mode === "VIREMENT" ? "Ex. VIR-2026-0042" : "Ex. BON-1042"} /></label>
                )}
                {creer.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(creer.error as Error).message}</p>}
                <Nav onBack={() => setEtape("passagers")} onNext={() => creer.mutate()} nextLabel="Confirmer la réservation" nextDisabled={!mode || creer.isPending || (referenceRequise && !reference.trim())} />
              </div>
              <div className="space-y-3 rounded-xl bg-neutral-50 p-4 text-sm">
                <Resume p={p} />
                <ul className="space-y-1">
                  {sieges.map((s) => <li key={s} className="flex justify-between"><span>Siège {s} · {pass[s]?.nom} {pass[s]?.tarif === "ENFANT" ? "(enfant)" : ""}</span><span>{ar(prix(s))}</span></li>)}
                  {p.options.filter((o) => opts[o.id]).map((o) => <li key={o.id} className="flex justify-between text-neutral-600"><span>{o.libelle} × {opts[o.id]}</span><span>{ar(o.prix * opts[o.id])}</span></li>)}
                </ul>
                <Totaux billets={totalBillets} options={totalOptions} />
              </div>
            </div>
          )}

          {etape === "fait" && res && (
            <div className="space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
              <p className="text-lg font-semibold">Réservation {res.numero} confirmée</p>
              <p className="text-sm text-neutral-600">
                {res.villeDepart.name} → {res.villeArrivee.name} · {fmtJour(res.date)} {res.heure ?? ""} · {res.passagers?.length} passager(s) · <strong>{ar(res.montantTotal)}</strong>
              </p>
              <p className="text-sm">
                {res.reglementStatut === "PAYE"
                  ? <span className="text-green-700">Payée ({MODE[res.modeReglement]}{res.reference ? `, réf. ${res.reference}` : ""}).</span>
                  : <span className="text-amber-700">Paiement en attente ({MODE[res.modeReglement]}) — à régler avant le {res.echeance ? new Date(res.echeance).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "départ"}.</span>}
              </p>
              <div className="flex justify-center gap-2">
                <button className="btn-ghost" onClick={() => { setEtape("recherche"); setDispo(null); setSieges([]); setPass({}); setOpts({}); setReference(""); setRes(null); creer.reset(); }}>Nouvelle réservation</button>
                <button className="btn-primary" onClick={onClose}>Terminer</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Resume({ p }: { p: Plan }) {
  return (
    <div className="text-sm">
      <p className="font-semibold">{p.trajet.origine.name} → {p.trajet.destination.name}</p>
      <p className="text-neutral-500">{fmtJour(p.date)} · {p.heure ?? "heure à confirmer"} · {p.cooperative.name}</p>
      <p className="text-neutral-500">{p.vehicule ? `${p.vehicule.numero} · ${CLASSE[p.vehicule.classe]}${p.vehicule.clim ? " · clim" : ""}${p.vehicule.confortPlus ? " · confort plus" : ""}` : `Véhicule à affecter (${p.modele ?? "modèle prévu"})`}</p>
      {p.hauteSaison && <p className="text-xs font-semibold text-red-700">Haute saison : {p.hauteSaison}</p>}
    </div>
  );
}

function Totaux({ billets, options }: { billets: number; options: number }) {
  return (
    <div className="rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-neutral-200">
      <p className="flex justify-between"><span>Billets</span><span>{ar(billets)}</span></p>
      {options > 0 && <p className="flex justify-between"><span>Options voyage</span><span>{ar(options)}</span></p>}
      <p className="mt-1 flex justify-between border-t border-neutral-100 pt-1 text-base font-bold"><span>Total</span><span>{ar(billets + options)}</span></p>
    </div>
  );
}

function Nav({ onBack, onNext, nextDisabled, nextLabel = "Continuer", hint }: { onBack: () => void; onNext: () => void; nextDisabled?: boolean; nextLabel?: string; hint?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" className="btn-ghost" onClick={onBack}>Retour</button>
      {hint && <span className="text-xs text-neutral-500">{hint}</span>}
      <button type="button" className="btn-primary" disabled={nextDisabled} onClick={onNext}>{nextLabel}</button>
    </div>
  );
}
