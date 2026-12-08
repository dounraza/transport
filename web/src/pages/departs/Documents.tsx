import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import { CheckCircle2, MessageCircle, Printer, XCircle } from "lucide-react";
import { api } from "../../api";
import { QueryState } from "../../components/ui";
import { ar, fmtJour, lienPublic, lienWhatsapp, type Manifeste, type Quitus } from "./types";

/** QR code (SVG) encodant une URL. */
export function QR({ texte, taille = 132 }: { texte: string; taille?: number }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    QRCode.toString(texte, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then(setSvg, () => setSvg(""));
  }, [texte]);
  return <div role="img" aria-label="QR code de vérification" style={{ width: taille, height: taille }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Actions({ telephone, texte }: { telephone?: string | null; texte: string }) {
  return (
    <div className="mb-4 flex flex-wrap justify-end gap-2 print:hidden">
      <a className="btn-ghost" href={lienWhatsapp(telephone, texte)} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /> Partager sur WhatsApp</a>
      <button className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</button>
    </div>
  );
}

/** Manifeste et ordre de mission du trajet (document imprimable). */
export function ManifesteDoc({ m, jeton }: { m: Manifeste; jeton?: string | null }) {
  const lien = jeton ? lienPublic("manifeste", jeton) : null;
  return (
    <article className="mx-auto max-w-4xl bg-white p-6 text-sm text-neutral-900 print:p-0">
      <header className="flex items-start justify-between gap-4 border-b-2 border-neutral-900 pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand">{m.cooperative.nom}{m.cooperative.sigle ? ` (${m.cooperative.sigle})` : ""}</p>
          <h1 className="text-xl font-bold">MANIFESTE ET ORDRE DE MISSION</h1>
          <p className="font-mono">{m.numero}</p>
        </div>
        {lien && <div className="text-center"><QR texte={lien} taille={96} /><p className="text-[10px] text-neutral-500">Vérification</p></div>}
      </header>
      <section className="grid grid-cols-2 gap-x-6 gap-y-1 border-b border-neutral-200 py-3 sm:grid-cols-4">
        <p><span className="block text-[11px] uppercase text-neutral-500">Trajet</span><strong>{m.trajet.origine} → {m.trajet.destination}</strong></p>
        <p><span className="block text-[11px] uppercase text-neutral-500">Départ</span><strong className="capitalize">{fmtJour(m.depart.date)}</strong> {m.depart.heure ?? ""}</p>
        <p><span className="block text-[11px] uppercase text-neutral-500">Véhicule</span><strong>{m.vehicule.numero}</strong> · {m.vehicule.modele ?? ""} · {m.vehicule.places} pl.</p>
        <p><span className="block text-[11px] uppercase text-neutral-500">Chauffeur</span><strong>{m.chauffeur.nom}</strong>{m.chauffeur.permis ? ` · permis ${m.chauffeur.permis}${m.chauffeur.categorie ? ` (${m.chauffeur.categorie})` : ""}` : ""}</p>
      </section>
      <p className="py-2 text-xs">
        Ordre est donné au chauffeur ci-dessus d'effectuer le trajet <strong>{m.trajet.origine} → {m.trajet.destination}</strong> avec le véhicule <strong>{m.vehicule.numero}</strong> et les {m.totaux.passagers} passager(s) listés, en respectant les arrêts prévus.
      </p>
      {m.trajet.arrets.length > 0 && (
        <section className="py-2">
          <h2 className="mb-1 font-semibold">Itinéraire et arrêts</h2>
          <ol className="flex flex-wrap gap-1.5 text-xs">
            {m.trajet.arrets.map((a) => (
              <li key={a.ordre} className="rounded border border-neutral-300 px-2 py-1">
                <strong>{a.ordre}. {a.nom}</strong> <span className="text-neutral-500">({a.ville}{a.distanceKm != null ? `, km ${a.distanceKm}` : ""})</span>
                {(a.montees > 0 || a.descentes > 0) && <span className="block">↑ {a.montees} montée(s) · ↓ {a.descentes} descente(s)</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="py-2">
        <h2 className="mb-1 font-semibold">Passagers ({m.totaux.passagers} / {m.totaux.places})</h2>
        <table className="w-full border-collapse text-xs">
          <thead><tr className="border-b border-neutral-900 text-left"><th className="py-1">Siège</th><th>Passager</th><th>CIN</th><th>Téléphone</th><th>Montée</th><th>Descente</th><th>Tarif</th><th className="text-right">Payé</th></tr></thead>
          <tbody>
            {m.passagers.map((p) => (
              <tr key={p.siege} className="border-b border-neutral-200">
                <td className="py-1 font-semibold">{p.siege}</td>
                <td>{p.nomAffiche}</td>
                <td className="font-mono">{p.cin ?? "—"}</td>
                <td className="font-mono">{p.telephone ?? "—"}</td>
                <td>{p.montee}</td>
                <td>{p.descente}</td>
                <td>{p.tarif === "ENFANT" ? "Enfant" : p.tarif === "HAUTE_SAISON" ? "Haute saison" : "Adulte"}</td>
                <td className="text-right">{p.paye ? "Oui" : "Non"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="grid grid-cols-3 gap-4 border-t border-neutral-200 pt-3 text-xs">
        <p>Recette billets : <strong>{ar(m.totaux.recette)}</strong><br />Encaissé : {ar(m.totaux.encaisse)}</p>
        <p>Émis le {new Date(m.depart.emisLe).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}{m.emisPar ? ` par ${m.emisPar}` : ""}</p>
        <div className="grid grid-cols-2 gap-2 text-center"><p className="border-t border-neutral-400 pt-6">Chauffeur</p><p className="border-t border-neutral-400 pt-6">Contrôle gare</p></div>
      </section>
    </article>
  );
}

/** Quitus de départ (document imprimable, QR de vérification). */
export function QuitusDoc({ q }: { q: Quitus }) {
  const lien = q.jeton ? lienPublic("quitus", q.jeton) : null;
  const ligne = (c: Quitus["papiers"][number]) => (
    <li key={c.code} className="flex items-center gap-2 border-b border-neutral-100 py-1">
      {c.statut === "OK" ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : c.statut === "KO" ? <XCircle className="h-4 w-4 text-red-600" /> : <span className="h-4 w-4 rounded-full border-2 border-neutral-300" />}
      <span className="flex-1">{c.libelle}</span>
      <span className="text-xs text-neutral-500">{c.detail ?? c.observation ?? (c.statut === "A_FAIRE" ? "à faire" : "")}</span>
    </li>
  );
  return (
    <article className="mx-auto max-w-2xl bg-white p-6 text-sm text-neutral-900 print:p-0">
      <header className="flex items-start justify-between gap-4 border-b-2 border-neutral-900 pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand">ATT — Agence de Transport Terrestre</p>
          <h1 className="text-xl font-bold">QUITUS DE DÉPART</h1>
          <p className="font-mono">{q.numero}</p>
          <p className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-bold ${q.statut === "VALIDE" ? "bg-green-600 text-white" : q.statut === "REFUSE" ? "bg-red-600 text-white" : "bg-amber-400"}`}>{q.statut === "VALIDE" ? "VALIDÉ" : q.statut === "REFUSE" ? "REFUSÉ" : "À CONTRÔLER"}</p>
        </div>
        {lien && <div className="text-center"><QR texte={lien} /><p className="text-[10px] text-neutral-500">Scanner pour vérifier</p></div>}
      </header>
      <section className="grid grid-cols-2 gap-2 border-b border-neutral-200 py-3">
        <p><span className="block text-[11px] uppercase text-neutral-500">Coopérative</span><strong>{q.depart.cooperative}</strong></p>
        <p><span className="block text-[11px] uppercase text-neutral-500">Véhicule</span><strong>{q.depart.vehicule}</strong></p>
        <p><span className="block text-[11px] uppercase text-neutral-500">Trajet</span><strong>{q.depart.trajet.origine} → {q.depart.trajet.destination}</strong></p>
        <p><span className="block text-[11px] uppercase text-neutral-500">Départ</span><strong className="capitalize">{fmtJour(q.depart.date)}</strong> {q.depart.heure ?? ""}</p>
        <p><span className="block text-[11px] uppercase text-neutral-500">Chauffeur</span><strong>{q.depart.chauffeur}</strong></p>
        <p><span className="block text-[11px] uppercase text-neutral-500">Manifeste</span><span className="font-mono">{q.manifeste.numero}</span> · {q.depart.passagers} passager(s)</p>
      </section>
      <div className="grid gap-4 py-3 sm:grid-cols-2">
        <section><h2 className="mb-1 font-semibold">Papiers (contrôle automatique)</h2><ul>{q.papiers.map(ligne)}</ul></section>
        <section><h2 className="mb-1 font-semibold">Contrôles visuels</h2><ul>{q.controles.map(ligne)}</ul></section>
      </div>
      <footer className="border-t border-neutral-200 pt-3 text-xs">
        {q.statut === "VALIDE" && <p>Validé le {new Date(q.valideLe!).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}{q.validePar ? ` par ${q.validePar}` : ""} — le véhicule est autorisé à reprendre la route.</p>}
        {q.statut === "REFUSE" && <p>Refusé : {q.motifRefus}</p>}
        {q.statut === "A_CONTROLER" && <p>Contrôle en cours par l'ATT.</p>}
      </footer>
    </article>
  );
}

/** Pages publiques (lien WhatsApp, QR) : sans connexion, téléphones masqués. */
export function ManifestePublic() {
  const { jeton = "" } = useParams();
  const q = useQuery({ queryKey: ["partage", "manifeste", jeton], queryFn: () => api<Manifeste>(`partage/manifeste/${jeton}`) });
  return (
    <div className="min-h-screen bg-neutral-100 p-4 print:bg-white print:p-0">
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {q.data && (<><div className="mx-auto max-w-4xl"><Actions telephone={null} texte={`Manifeste ${q.data.numero} : ${window.location.href}`} /></div><ManifesteDoc m={q.data} jeton={jeton} /></>)}
      </QueryState>
    </div>
  );
}

export function QuitusPublic() {
  const { jeton = "" } = useParams();
  const q = useQuery({ queryKey: ["partage", "quitus", jeton], queryFn: () => api<Quitus>(`partage/quitus/${jeton}`) });
  return (
    <div className="min-h-screen bg-neutral-100 p-4 print:bg-white print:p-0">
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {q.data && (<><div className="mx-auto max-w-2xl"><Actions telephone={null} texte={`Quitus ${q.data.numero} : ${window.location.href}`} /></div><QuitusDoc q={q.data} /></>)}
      </QueryState>
    </div>
  );
}
