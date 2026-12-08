import { createContext, useContext, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, post, type Me } from "./api";

interface AuthCtx {
  user: Me | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await api<{ user: Me }>("auth/me")).user;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    retry: 1,
    staleTime: 5 * 60_000,
  });

  const value: AuthCtx = {
    user: me.data ?? null,
    loading: me.isLoading,
    async login(username, password) {
      const { user } = await post<{ user: Me }>("auth/login", { username, password });
      // On garde la requête « me » (observée par ce fournisseur) : la vider puis la recréer laisserait l'écran sans utilisateur.
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
      qc.setQueryData(["me"], user);
    },
    async logout() {
      try {
        await post("auth/logout", {});
      } finally {
        qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
        qc.setQueryData(["me"], null);
      }
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth hors AuthProvider");
  return c;
}

export const ROLE_LABEL: Record<Me["role"], string> = {
  ADMIN: "Administrateur",
  COOPERATIVE: "Coopérative",
  AGENT: "Agent de gare",
  PROPRIETAIRE: "Propriétaire",
  ORGANISATION: "Organisation",
  PARTENAIRE: "Partenaire de services",
};
