import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { isAdmin } from "@/lib/permissions";
import { listAudit } from "@/server/services";
import { requireActor } from "@/server/session";

export const metadata = { title: "Journal d’activité" };

export default async function JournalPage() {
  const actor = await requireActor();
  if (!isAdmin(actor)) notFound();
  const entries = await listAudit(actor, 200);
  return (
    <>
      <PageHeader title="Journal d’activité" description="Connexions et modifications de données. Journal en ajout seul : aucune entrée ne peut être modifiée ni supprimée." />
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line-soft text-xs uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Acteur</th><th className="px-4 py-3 font-medium">Action</th><th className="px-4 py-3 font-medium">Objet</th><th className="px-4 py-3 font-medium">Détail</th></tr>
          </thead>
          <tbody>
            {entries.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted">Aucune entrée.</td></tr>}
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-line-soft last:border-0">
                <td className="whitespace-nowrap px-4 py-3 text-muted">{new Date(e.createdAt).toLocaleString("fr-FR")}</td>
                <td className="px-4 py-3">{e.actorName ?? e.actorId?.slice(0, 8) ?? "système"}</td>
                <td className="px-4 py-3">{e.action}</td>
                <td className="px-4 py-3 text-muted">{e.entityType}</td>
                <td className="px-4 py-3 text-xs text-muted">{e.metadata.status_from ? `${String(e.metadata.status_from)} → ${String(e.metadata.status_to)}` : Array.isArray(e.metadata.changed) ? (e.metadata.changed as string[]).join(", ") : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
