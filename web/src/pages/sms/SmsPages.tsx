import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Plus, Send, Wallet } from "lucide-react";
import { api, post } from "../../api";
import { Badge, PageHeader, QueryState } from "../../components/ui";

type CooperativeSms = { id: string; name: string; idAdelya?: string | null; solde: number; campagnes: number };
type Campagne = { id: string; nom: string; message: string; cooperative: string; nombreDestinataires: number; creditsUtilises: number; statut: string; createdAt: string; coreResponses?: { to: string; response: string }[] };
const nb = (n: number) => n.toLocaleString("fr-FR");

export function SmsCreditsPage() {
  const qc = useQueryClient();
  const [cooperativeId, setCooperativeId] = useState("");
  const [credits, setCredits] = useState(100);
  const [idAdelya, setIdAdelya] = useState("");
  const [success, setSuccess] = useState("");
  const q = useQuery({ queryKey: ["sms", "cooperatives"], queryFn: () => api<CooperativeSms[]>("admin/sms/cooperatives") });
  const add = useMutation({ mutationFn: () => post("admin/sms/credits", { cooperativeId, credits, idAdelya: idAdelya.trim() || null }), onSuccess: () => { setSuccess("Crédit ajouté avec succès dans Adelya et Parse."); setCredits(100); setIdAdelya(""); setCooperativeId(""); qc.invalidateQueries({ queryKey: ["sms"] }); } });
  function selectCooperative(id: string) {
    setCooperativeId(id);
    const cooperative = q.data?.find((c) => c.id === id);
    setIdAdelya(cooperative?.idAdelya ?? "");
  }
  const cooperativeSelectionnee = q.data?.find((c) => c.id === cooperativeId);
  const cooperativeNonAdherente = Boolean(cooperativeSelectionnee && !cooperativeSelectionnee.idAdelya);
  function submit(e: FormEvent) { e.preventDefault(); setSuccess(""); if (cooperativeId && credits > 0) add.mutate(); }
  return <>
    <PageHeader title="Crédits SMS" subtitle="Ajouter des crédits SMS aux coopératives" />
    <section className="card mb-4 p-5">
      <h2 className="mb-3 font-semibold">Ajouter un crédit</h2>
      <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
        <label className="min-w-[240px] flex-1"><span className="label">Coopérative</span><select className="input" value={cooperativeId} onChange={(e) => selectCooperative(e.target.value)}><option value="">Sélectionner…</option>{q.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label><span className="label">ID Adelya</span><input className="input" value={idAdelya} onChange={(e) => setIdAdelya(e.target.value)} placeholder="Identifiant Adelya" /></label>
        <label><span className="label">Nombre de SMS</span><input className="input w-40" type="number" min="1" value={credits} onChange={(e) => setCredits(Number(e.target.value))} /></label>
        <button className="btn-primary" disabled={!cooperativeId || cooperativeNonAdherente || add.isPending}><Plus className="h-4 w-4" /> Ajouter</button>
      </form>
      {cooperativeNonAdherente && <p className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-800">Veuillez adhérer à ce service avant d’ajouter un crédit.</p>}
      {success && <p className="mt-3 rounded bg-green-50 p-3 text-sm text-green-700">{success}</p>}
      {add.error && <p className="mt-3 text-sm text-red-700">{(add.error as Error).message}</p>}
    </section>
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucune coopérative.">
      <section className="card overflow-x-auto"><table className="table-base"><thead><tr><th>Coopérative</th><th className="text-right">Solde SMS</th><th className="text-right">Campagnes lancées</th></tr></thead><tbody>{q.data?.map((c) => <tr key={c.id}><td className="font-semibold">{c.name}</td><td className="text-right"><Badge className={c.solde ? "bg-green-50 text-green-700 ring-green-600/20" : "bg-neutral-100 text-neutral-600 ring-neutral-300"}><Wallet className="mr-1 inline h-3.5 w-3.5" />{nb(c.solde)}</Badge></td><td className="text-right">{nb(c.campagnes)}</td></tr>)}</tbody></table></section>
    </QueryState>
  </>;
}

export function SmsCampagnesPage() {
  const qc = useQueryClient();
  const [cooperativeId, setCooperativeId] = useState("");
  const [nom, setNom] = useState("");
  const [message, setMessage] = useState("");
  const [destinataires, setDestinataires] = useState("");
  const coops = useQuery({ queryKey: ["sms", "cooperatives"], queryFn: () => api<CooperativeSms[]>("admin/sms/cooperatives") });
  const campagnes = useQuery({ queryKey: ["sms", "campagnes"], queryFn: () => api<Campagne[]>("admin/sms/campagnes") });
  const launch = useMutation({ mutationFn: () => post("admin/sms/campagnes", { cooperativeId, nom, message, destinataires: destinataires.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean) }), onSuccess: () => { setNom(""); setMessage(""); setDestinataires(""); qc.invalidateQueries({ queryKey: ["sms"] }); } });
  function submit(e: FormEvent) { e.preventDefault(); if (cooperativeId && nom && message && destinataires.trim()) launch.mutate(); }
  return <>
    <PageHeader title="Campagnes SMS" subtitle="Lancer une campagne SMS pour une coopérative" />
    <section className="card mb-4 p-5">
      <h2 className="mb-3 font-semibold">Nouvelle campagne</h2>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
        <label><span className="label">Coopérative</span><select className="input" value={cooperativeId} onChange={(e) => setCooperativeId(e.target.value)}><option value="">Sélectionner…</option>{coops.data?.map((c) => <option key={c.id} value={c.id}>{c.name} — {nb(c.solde)} crédits</option>)}</select></label>
        <label><span className="label">Nom de la campagne</span><input className="input" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. Information départs" /></label>
        <label className="md:col-span-2"><span className="label">Message SMS ({message.length}/320)</span><textarea className="input min-h-24" maxLength={320} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Votre message…" /></label>
        <label className="md:col-span-2"><span className="label">Destinataires</span><textarea className="input min-h-28" value={destinataires} onChange={(e) => setDestinataires(e.target.value)} placeholder="Un numéro par ligne, ou séparés par virgule" /><span className="mt-1 block text-xs text-neutral-500">Un crédit est consommé par destinataire unique.</span></label>
        <div className="md:col-span-2"><button className="btn-primary" disabled={launch.isPending}><Send className="h-4 w-4" /> Lancer la campagne</button>{launch.error && <p className="mt-2 text-sm text-red-700">{(launch.error as Error).message}</p>}</div>
      </form>
    </section>
    <QueryState isLoading={campagnes.isLoading} error={campagnes.error} onRetry={() => campagnes.refetch()} empty={campagnes.data?.length === 0} emptyText="Aucune campagne lancée.">
      <section className="card overflow-x-auto"><table className="table-base"><thead><tr><th>Campagne</th><th>Coopérative</th><th className="text-right">Destinataires</th><th className="text-right">Crédits</th><th>Statut</th><th>Retour Core SMS</th><th>Date</th></tr></thead><tbody>{campagnes.data?.map((c) => <tr key={c.id}><td><Megaphone className="mr-2 inline h-4 w-4 text-brand" />{c.nom}<span className="block max-w-xs truncate text-xs text-neutral-500">{c.message}</span></td><td>{c.cooperative}</td><td className="text-right">{nb(c.nombreDestinataires)}</td><td className="text-right">{nb(c.creditsUtilises)}</td><td><Badge className="bg-green-50 text-green-700 ring-green-600/20">{c.statut}</Badge></td><td className="max-w-sm text-xs">{c.coreResponses?.map((x) => <div key={x.to}><span className="font-medium">{x.to}</span> : <span className="text-neutral-600">{x.response}</span></div>) ?? "—"}</td><td className="text-sm text-neutral-500">{new Date(c.createdAt).toLocaleString("fr-FR")}</td></tr>)}</tbody></table></section>
    </QueryState>
  </>;
}
