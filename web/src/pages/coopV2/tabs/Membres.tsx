import { ROLE_LABEL } from "../../../auth";
import { Section } from "../../vehiculesV2/tabs/shared";
import type { ProfilV2 } from "../types";

export function OngletMembres({ p }: { p: ProfilV2 }) {
  return (
    <Section title={`Membres (${p.membres.length})`}>
      <div className="-mx-5 overflow-x-auto">
        <table className="table-base">
          <thead><tr><th>Identifiant</th><th>Nom</th><th>Rôle</th><th>Depuis</th></tr></thead>
          <tbody>
            {p.membres.map((m) => (
              <tr key={m.id}>
                <td className="font-medium">{m.username}</td>
                <td>{m.displayName ?? "—"}</td>
                <td>{ROLE_LABEL[m.role as keyof typeof ROLE_LABEL] ?? m.role}</td>
                <td>{new Date(m.createdAt).toLocaleDateString("fr-FR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
