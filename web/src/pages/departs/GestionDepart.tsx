import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CarFront, ClipboardCheck, FileText, MessageCircle, Rocket, Wallet, X } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, QueryState } from "../../components/ui";
import { LegendeSieges, SeatPicker } from "../../components/SeatPicker";
import { NouvelleReservation } from "../reservations/NouvelleReservation";
import { ar, fmtJour, lienPublic, lienWhatsapp, QUITUS_STATUT, type GestionDepart as G } from "./types";

const ONGLETS = [["trajet", "Trajet"], ["stats", "Statistiques"], ["schema", "Schéma"], ["passagers", "Passagers"], ["arrets", "Arrêts"]] as const;
type Onglet = (typeof ONGLETS)[number][0];
const STATUT: Record<G["statut"], [string, string]> = {
  PREVU: ["À affecter", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  AFFECTE: ["Affecté", "bg-green-50 text-green-700 ring-green-600/20"],
  PARTI: ["Parti", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  ANNULE: ["Annulé", "bg-neutral-100 text-neutral-500 ring-neutral-400/20"],
};
const CANAL: Record<string, string> = { GUICHET: "Guichet", EN_LIGNE: "En ligne", RESEAU_CPP: "Réseau CPP", API: "API partenaire" };

/** Fenêtre « Gérer » d'un départ : trajet et cycle (manifeste, versement, clôture, quitus), stats, schéma, passagers, arrêts. */
export function GestionDepartModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { user } = useAuth();
  const gestionnaire = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const qc = useQueryClient();
  const [onglet, setOnglet] = useState<Onglet>("trajet");
  const [reserver, setReserver] = useState<number | null>(null);
  const [motif, setMotif] = useState("");
  const [ref, setRef] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const q = useQuery({ queryKey: ["depart", id], queryFn: () => api<G>(`departs/${id}`) });
  const d = q.data;
  const refresh = (text: string) => {
    setMsg({ ok: true, text });
    qc.invalidateQueries({ queryKey: ["depart", id] });
    qc.invalidateQueries({ queryKey: ["planning"] });
    qc.invalidateQueries({ queryKey: ["departs"] });
    qc.invalidateQueries({ queryKey: ["planning-destinations"] });
  };
  const err = (e: Error) => setMsg({ ok: false, text: e.message });
  const annuler = useMutation({ mutationFn: () => post<{ reservationsAnnulees: number }>(`departs/${id}/annuler`, { motif }), onSuccess: (r) => refresh(`Départ annulé : ${r.reservationsAnnulees} réservation(s) annulée(s), places libérées.`), onError: err });
  const manifeste = useMutation({ mutationFn: () => post<{ manifeste: { numero: string }; versement: { numero: string } }>(`departs/${id}/manifeste`, {}), onSuccess: (r) => refresh(`Manifeste ${r.manifeste.numero} émis ; demande de versement ${r.versement.numero} créée.`), onError: err });
  const verser = useMutation({ mutationFn: () => put(`versements/${d!.versement!.id}/verser`, { reference: ref }), onSuccess: () => refresh("Versement enregistré : le véhicule peut être clôturé."), onError: err });
  const cloturer = useMutation({ mutationFn: () => post<{ quitus: { numero: string }; demande: { numero: string } }>(`departs/${id}/cloturer`, {}), onSuccess: (r) => refresh(`Véhicule clôturé : demande de quitus ${r.quitus.numero} envoyée à l'ATT (${r.demande.numero}).`), onError: err });

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Gestion du départ" className="card my-4 w-full max-w-5xl p-0" onClick={(e) => e.stopPropagation()}>
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
          {d && (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-neutral-100 px-6 py-4">
                <div>
                  <p className="flex items-center gap-2 text-lg font-semibold"><span className="h-3 w-3 rounded-full" style={{ background: d.ligne.color ?? "#999" }} />{d.ligne.origine} → {d.ligne.destination} <Badge className={STATUT[d.statut][1]}>{STATUT[d.statut][0]}</Badge></p>
                  <p className="text-sm capitalize text-neutral-500">{fmtJour(d.date)} · {d.heure ?? "heure à fixer"} · {d.vehicule ? <><CarFront className="inline h-4 w-4 text-green-600" /> {d.vehicule.numero}</> : `véhicule à affecter (${d.modele ?? "modèle non prévu"})`} · {d.chauffeur ? `${d.chauffeur.prenom ?? ""} ${d.chauffeur.nom}` : "chauffeur à affecter"}</p>
                </div>
                <button className="text-neutral-400 hover:text-neutral-700" onClick={onClose} aria-label="Fermer"><X className="h-5 w-5" /></button>
              </div>
              <nav className="overflow-x-auto border-b border-neutral-100 px-6" aria-label="Onglets">
                <div className="flex min-w-max gap-1" role="tablist">
                  {ONGLETS.map(([k, l]) => <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>)}
                </div>
              </nav>
              <div className="p-6">
                {msg && <p role="alert" className={`mb-4 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-brand-soft text-brand-dark"}`}>{msg.text}</p>}

                {onglet === "trajet" && (
                  <div className="grid gap-4 lg:grid-cols-2">
                    <Remplissage d={d} />
                    <ol className="space-y-3">
                      <Etape n={1} titre="Départ imminent : manifeste" fait={!!d.manifeste} icone={Rocket}>
                        {d.manifeste ? (
                          <Partage type="manifeste" numero={d.manifeste.numero} jeton={d.manifeste.jeton} telephone={d.chauffeur?.telephone} lienInterne={`/departs/manifestes/${d.manifeste.id}`} />
                        ) : d.statut === "ANNULE" ? <p className="text-sm text-neutral-500">Départ annulé.</p> : (
                          <>
                            <p className="text-sm text-neutral-600">Génère le manifeste (ordre de mission : passagers, destinations, arrêts intermédiaires) et la demande de versement selon les règles du véhicule. Le départ passe « parti ».</p>
                            <button className="btn-primary mt-2" disabled={!d.vehicule || !d.chauffeur || manifeste.isPending} onClick={() => window.confirm(`Émettre le manifeste de ${d.vehicule?.numero} (${d.stats.reserves} passager(s)) ?`) && manifeste.mutate()}><Rocket className="h-4 w-4" /> Lancer le départ</button>
                            {(!d.vehicule || !d.chauffeur) && <p className="mt-1 text-xs text-amber-700">Affectez un véhicule et un chauffeur dans la liste du jour.</p>}
                          </>
                        )}
                      </Etape>
                      <Etape n={2} titre="Versement" fait={d.versement?.statut === "VERSE"} icone={Wallet}>
                        {!d.versement ? <p className="text-sm text-neutral-500">Créé avec le manifeste.</p> : d.versement.statut === "VERSE" ? (
                          <p className="text-sm text-green-700">{d.versement.numero} versé le {new Date(d.versement.verseLe!).toLocaleDateString("fr-FR")} — {ar(d.versement.recette)} de recette. <Link className="font-semibold underline" to="/departs/versements">Voir</Link></p>
                        ) : gestionnaire ? (
                          <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); verser.mutate(); }}>
                            <input className="input flex-1 py-1" placeholder="Référence du versement" aria-label="Référence du versement" value={ref} onChange={(e) => setRef(e.target.value)} required />
                            <button className="btn-primary py-1" disabled={verser.isPending}>Marquer versé</button>
                          </form>
                        ) : <p className="text-sm text-amber-700">{d.versement.numero} à verser.</p>}
                      </Etape>
                      <Etape n={3} titre="Clôture du véhicule et quitus ATT" fait={d.quitus?.statut === "VALIDE"} icone={ClipboardCheck}>
                        {d.quitus ? (
                          <div className="space-y-1 text-sm">
                            <p>Quitus <span className="font-mono">{d.quitus.numero}</span> <Badge className={QUITUS_STATUT[d.quitus.statut][1]}>{QUITUS_STATUT[d.quitus.statut][0]}</Badge></p>
                            {d.quitus.statut === "VALIDE" && d.quitus.jeton ? <Partage type="quitus" numero={d.quitus.numero} jeton={d.quitus.jeton} telephone={d.chauffeur?.telephone} lienInterne={`/departs/quitus/${d.quitus.id}`} /> : <Link className="font-semibold text-brand hover:underline" to={`/departs/quitus/${d.quitus.id}`}>Suivre le contrôle</Link>}
                          </div>
                        ) : (
                          <>
                            <p className="text-sm text-neutral-600">Après le versement : demande de quitus à l'ATT (papiers contrôlés automatiquement, contrôles visuels à faire : état général, hauteur des bagages, carburant ≥ 75 %, pneus, alcoolémie).</p>
                            {gestionnaire && <button className="btn-primary mt-2" disabled={d.versement?.statut !== "VERSE" || cloturer.isPending} onClick={() => cloturer.mutate()}><ClipboardCheck className="h-4 w-4" /> Clôturer et demander le quitus</button>}
                          </>
                        )}
                      </Etape>
                      {gestionnaire && !d.manifeste && d.statut !== "ANNULE" && (
                        <li className="rounded-xl bg-neutral-50 p-3">
                          <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold"><Ban className="h-4 w-4 text-brand" /> Annuler le départ</p>
                          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (window.confirm(`Annuler ce départ ? ${d.stats.reservations} réservation(s) seront annulées.`)) annuler.mutate(); }}>
                            <input className="input flex-1 py-1" placeholder="Raison (panne, météo, route coupée…)" aria-label="Raison de l'annulation" value={motif} onChange={(e) => setMotif(e.target.value)} required />
                            <button className="btn-ghost py-1 text-brand" disabled={annuler.isPending}>Annuler</button>
                          </form>
                        </li>
                      )}
                      {d.statut === "ANNULE" && <li className="rounded-xl bg-neutral-50 p-3 text-sm">Départ annulé : {d.annuleMotif}</li>}
                    </ol>
                  </div>
                )}

                {onglet === "stats" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                      {([["Remplissage", `${d.stats.reserves} / ${d.stats.capacite} (${d.stats.taux} %)`], ["Places libres", String(d.stats.libres)], ["Réservations", String(d.stats.reservations)], ["Recette billets", ar(d.stats.recette)], ["Encaissé", ar(d.stats.encaisse)], ["À encaisser", ar(d.stats.aEncaisser)]] as const).map(([l, v]) => <div key={l} className="rounded-xl bg-neutral-50 p-3"><p className="text-lg font-bold">{v}</p><p className="text-xs text-neutral-500">{l}</p></div>)}
                    </div>
                    <div className="rounded-xl bg-neutral-50 p-3 text-sm"><p className="mb-1 font-semibold">Passagers par canal</p>{d.stats.parCanal.length ? d.stats.parCanal.map((c) => <p key={c.canal} className="flex justify-between"><span>{CANAL[c.canal] ?? c.canal}</span><strong>{c.passagers}</strong></p>) : <p className="text-neutral-500">Aucune réservation.</p>}</div>
                  </div>
                )}

                {onglet === "schema" && (
                  d.schema ? (
                    <div className="flex flex-wrap items-start gap-6">
                      <SeatPicker rangees={d.schema.rangees} avant={d.schema.avant} premium={d.schema.premium} occupes={d.occupes} onToggle={d.statut === "AFFECTE" || d.statut === "PREVU" ? (s) => setReserver(s) : undefined} label="Schéma des réservations" />
                      <div className="min-w-[220px] flex-1 space-y-3 text-sm">
                        <LegendeSieges premium={d.schema.premium.length > 0} />
                        <p className="text-neutral-600">{d.statut === "AFFECTE" || d.statut === "PREVU" ? "Cliquez sur une place libre pour lancer une réservation sur ce siège." : "Départ fermé à la réservation."}</p>
                        <ul className="max-h-64 space-y-1 overflow-y-auto">{d.passagers.map((p) => <li key={p.siege} className="flex justify-between gap-2 rounded bg-neutral-50 px-2 py-1"><span><strong>{p.siege}</strong> {p.nom}</span><span className="text-xs text-neutral-500">{p.reservation.numero}</span></li>)}</ul>
                      </div>
                    </div>
                  ) : <p className="text-sm text-neutral-500">Aucun véhicule ni modèle de véhicule prévu : schéma indisponible.</p>
                )}

                {onglet === "passagers" && (
                  <div className="overflow-x-auto">
                    {d.telephonesMasques && <p className="mb-2 text-xs text-neutral-500">Numéros masqués (5 premiers et 2 derniers caractères).</p>}
                    <table className="table-base">
                      <thead><tr><th>Siège</th><th>Passager</th><th>Téléphone</th><th>CIN</th><th>Montée</th><th>Descente</th><th>Réservation</th><th className="text-right">Prix</th></tr></thead>
                      <tbody>
                        {d.passagers.map((p) => (
                          <tr key={p.siege}>
                            <td className="font-semibold">{p.siege}{p.premium ? " ★" : ""}</td>
                            <td>{p.nom}{p.tarif === "ENFANT" && <span className="ml-1 text-xs text-neutral-500">enfant</span>}</td>
                            <td className="font-mono text-xs">{p.telephone ?? "—"}</td>
                            <td className="font-mono text-xs">{p.cin ?? "—"}</td>
                            <td className="text-sm">{p.montee ?? d.ligne.origine}</td>
                            <td className="text-sm">{p.descente ?? d.ligne.destination}</td>
                            <td className="text-xs"><span className="font-mono">{p.reservation.numero}</span> · {CANAL[p.reservation.canal]} · {p.reservation.paye ? <span className="text-green-700">payée</span> : <span className="text-amber-700">à payer</span>}</td>
                            <td className="text-right">{ar(p.prix)}</td>
                          </tr>
                        ))}
                        {d.passagers.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-sm text-neutral-500">Aucun passager.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                )}

                {onglet === "arrets" && (
                  d.arrets.length ? (
                    <ol className="relative space-y-3 border-l-2 border-neutral-200 pl-5">
                      {d.arrets.map((a) => (
                        <li key={a.arretId} className="relative">
                          <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-2 ring-white" style={{ background: d.ligne.color ?? "#d61f26" }} />
                          <p className="font-semibold">{a.nom} <span className="text-sm font-normal text-neutral-500">— {a.ville}{a.distanceKm != null ? ` · km ${a.distanceKm}` : ""}{a.tempsMinutes != null ? ` · +${Math.floor(a.tempsMinutes / 60)} h ${String(a.tempsMinutes % 60).padStart(2, "0")}` : ""}</span></p>
                          <p className="text-sm text-neutral-600">↑ {a.montees} montée(s) · ↓ {a.descentes} descente(s)</p>
                          {d.passagers.filter((p) => p.montee === a.nom).length > 0 && <p className="text-xs text-neutral-500">Montent ici : {d.passagers.filter((p) => p.montee === a.nom).map((p) => `${p.siege} ${p.nom}`).join(", ")}</p>}
                        </li>
                      ))}
                    </ol>
                  ) : <p className="text-sm text-neutral-500">Aucun arrêt intermédiaire défini pour ce trajet (ligne du réseau).</p>
                )}
              </div>
            </>
          )}
        </QueryState>
      </div>
      {reserver != null && d && <NouvelleReservation prefill={{ departureId: d.id, siege: reserver }} onClose={() => { setReserver(null); qc.invalidateQueries({ queryKey: ["depart", id] }); qc.invalidateQueries({ queryKey: ["planning"] }); }} />}
    </div>
  );
}

function Remplissage({ d }: { d: G }) {
  const t = d.stats.taux;
  return (
    <div className="space-y-3 rounded-xl bg-neutral-50 p-4">
      <p className="text-sm font-semibold">Remplissage</p>
      <p className="text-3xl font-bold">{d.stats.reserves}<span className="text-lg text-neutral-400"> / {d.stats.capacite} places</span></p>
      <div className="h-3 overflow-hidden rounded-full bg-neutral-200" role="progressbar" aria-valuenow={t} aria-valuemin={0} aria-valuemax={100}><div className={`h-full ${t >= 90 ? "bg-red-500" : t >= 50 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${Math.min(100, t)}%` }} /></div>
      <p className="text-sm text-neutral-600">{t} % · {d.stats.libres} place(s) libre(s) · recette {ar(d.stats.recette)}</p>
      <p className="text-sm">{d.vehicule ? <span className="flex items-center gap-1.5 text-green-700"><CarFront className="h-4 w-4" /> {d.vehicule.numero} affecté ({d.vehicule.modele ?? `${d.vehicule.placeMax} pl.`})</span> : <span className="text-amber-700">Véhicule à affecter</span>}</p>
    </div>
  );
}

function Etape({ n, titre, fait, icone: Icone, children }: { n: number; titre: string; fait?: boolean; icone: typeof Rocket; children: React.ReactNode }) {
  return (
    <li className={`rounded-xl p-3 ring-1 ${fait ? "bg-green-50/60 ring-green-600/20" : "ring-neutral-200"}`}>
      <p className="mb-1 flex items-center gap-2 text-sm font-semibold"><span className={`grid h-6 w-6 place-items-center rounded-full text-xs text-white ${fait ? "bg-green-600" : "bg-neutral-400"}`}>{n}</span><Icone className="h-4 w-4" /> {titre}</p>
      {children}
    </li>
  );
}

function Partage({ type, numero, jeton, telephone, lienInterne }: { type: "manifeste" | "quitus"; numero: string; jeton: string | null; telephone?: string | null; lienInterne: string }) {
  const url = jeton ? lienPublic(type, jeton) : null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-mono">{numero}</span>
      <Link className="btn-ghost px-2 py-1 text-xs" to={lienInterne}><FileText className="h-3.5 w-3.5" /> Voir / imprimer</Link>
      {url && <a className="btn-ghost px-2 py-1 text-xs" href={lienWhatsapp(telephone, `${type === "manifeste" ? "Manifeste" : "Quitus"} ${numero} : ${url}`)} target="_blank" rel="noreferrer"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp chauffeur</a>}
    </div>
  );
}
