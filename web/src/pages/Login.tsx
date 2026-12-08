import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../auth";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(username, password);
      navigate("/dashboard");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ink-2 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="h-1.5 bg-brand" />
        <div className="p-8">
          <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-sm font-bold text-white">CPP</div>
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-brand">CPP-Transport · Espace réseau</p>
          <h1 className="mt-1 text-center text-2xl font-bold">Mobilité Madagascar</h1>
          <p className="mt-2 text-center text-sm text-neutral-500">Connectez-vous pour accéder à votre espace de gestion.</p>

          <div className="mt-6 space-y-4">
            <div>
              <label className="label" htmlFor="username">Identifiant</label>
              <input id="username" className="input" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="password">Mot de passe</label>
              <input id="password" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{error}</p>}
            <button className="btn-primary w-full py-2.5" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Se connecter
            </button>
          </div>
          <p className="mt-6 border-t border-neutral-100 pt-4 text-center text-xs text-neutral-400">
            Powered by <span className="font-semibold text-brand">Cpp-system Madagascar</span>
          </p>
        </div>
      </form>
      <p className="mt-6 text-xs text-neutral-500">Version 0.1.0 · Powered by Cpp-system</p>
    </div>
  );
}
