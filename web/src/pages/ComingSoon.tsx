import { Construction } from "lucide-react";
import { PageHeader } from "../components/ui";

export function ComingSoon({ title, step }: { title: string; step: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card flex flex-col items-center gap-3 p-12 text-center">
        <Construction className="h-8 w-8 text-brand" />
        <p className="font-semibold">Écran en cours de construction</p>
        <p className="max-w-md text-sm text-neutral-500">{step}</p>
      </div>
    </>
  );
}
