import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { post } from "../api";
import { useAuth } from "../auth";

/** Première connexion avec un mot de passe temporaire : changement obligatoire avant d'utiliser l'application. */
export function ForcePassword() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => post("auth/password", { currentPassword: f.currentPassword, newPassword: f.newPassword }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me"] }),
    onError: (e) => setErr((e as Error).message),
  });
  if (!user?.mustChangePassword) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Changer le mot de passe temporaire"
        className="card w-full max-w-sm space-y-3 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          setErr("");
          if (f.newPassword.length < 8) return setErr("8 caractères minimum.");
          if (f.newPassword !== f.confirm) return setErr("Les deux mots de passe ne correspondent pas.");
          m.mutate();
        }}
      >
        <p className="flex items-center gap-2 text-lg font-semibold"><KeyRound className="h-5 w-5 text-brand" /> Choisissez votre mot de passe</p>
        <p className="text-sm text-neutral-500">Vous vous êtes connecté avec un mot de passe temporaire. Choisissez-en un nouveau pour continuer.</p>
        {(
          [
            ["currentPassword", "Mot de passe temporaire", "current-password"],
            ["newPassword", "Nouveau mot de passe", "new-password"],
            ["confirm", "Confirmation", "new-password"],
          ] as const
        ).map(([k, label, ac]) => (
          <div key={k}>
            <label className="label" htmlFor={`fp-${k}`}>{label}</label>
            <input id={`fp-${k}`} type="password" autoComplete={ac} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} required />
          </div>
        ))}
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <button className="btn-primary w-full" disabled={m.isPending}>Enregistrer et continuer</button>
      </form>
    </div>
  );
}
