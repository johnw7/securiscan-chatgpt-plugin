import Link from "next/link";
import { Plus } from "lucide-react";
import { MissionMover } from "@/components/missions/mission-mover";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { MISSION_STATUSES, STATUS_LABELS } from "@/config/mission-statuses";
import { UNIVERSES } from "@/config/universes";
import { canWrite } from "@/lib/permissions";
import { cn, formatDate } from "@/lib/utils";
import { listMissions } from "@/server/services";
import { requireActor } from "@/server/session";

export const metadata = { title: "Missions" };

export default async function MissionsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const actor = await requireActor();
  const { view } = await searchParams;
  const table = view === "table";
  const missions = await listMissions(actor);
  const readOnly = actor.role === "client";

  return (
    <>
      <PageHeader
        title="Missions"
        description="Parcours de mission en 15 étapes. Les étapes de validation sont réservées aux validateurs et administrateurs."
        actions={canWrite(actor) ? <Link href="/missions/nouvelle" className={buttonVariants()}><Plus className="h-4 w-4" aria-hidden /> Nouvelle mission</Link> : undefined}
      />
      <nav aria-label="Vue" className="mb-6 flex gap-1 text-sm">
        <Link href="/missions" className={cn("rounded-sm border px-3 py-1.5", !table ? "border-accent text-accent-text" : "border-line-soft text-muted")}>Kanban</Link>
        <Link href="/missions?view=table" className={cn("rounded-sm border px-3 py-1.5", table ? "border-accent text-accent-text" : "border-line-soft text-muted")}>Tableau</Link>
      </nav>

      {table ? (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line-soft text-xs uppercase tracking-wider text-muted">
              <tr><th className="px-4 py-3 font-medium">Référence</th><th className="px-4 py-3 font-medium">Mission</th><th className="px-4 py-3 font-medium">Clientèle</th><th className="px-4 py-3 font-medium">Étape</th><th className="px-4 py-3 font-medium">Échéance</th></tr>
            </thead>
            <tbody>
              {missions.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted">Aucune mission.</td></tr>}
              {missions.map((m) => (
                <tr key={m.id} className="border-b border-line-soft last:border-0 hover:bg-surface-2">
                  <td className="px-4 py-3 text-muted">{m.reference}</td>
                  <td className="px-4 py-3"><Link href={`/missions/${m.id}`} className="font-medium hover:text-accent-text">{m.title}</Link></td>
                  <td className="px-4 py-3"><Badge tone={UNIVERSES[m.clientele].sensitive ? "gold" : "neutral"}>{UNIVERSES[m.clientele].label}</Badge></td>
                  <td className="w-64 px-4 py-3">{readOnly ? STATUS_LABELS[m.status] : <MissionMover missionId={m.id} status={m.status} />}</td>
                  <td className="px-4 py-3 text-muted">{formatDate(m.dueDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <div className="-mx-6 overflow-x-auto px-6 pb-4" data-testid="kanban">
          <div className="flex gap-4">
            {MISSION_STATUSES.map((s) => {
              const col = missions.filter((m) => m.status === s);
              return (
                <section key={s} aria-label={STATUS_LABELS[s]} className="w-64 shrink-0">
                  <h2 className="mb-3 flex items-center justify-between border-b border-line pb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    {STATUS_LABELS[s]} <span className="text-accent-text">{col.length}</span>
                  </h2>
                  <ul className="space-y-3">
                    {col.map((m) => (
                      <li key={m.id} className="rounded-sm border border-line bg-surface p-3">
                        <div className="mb-1 flex items-center justify-between text-[11px] text-muted"><span>{m.reference}</span><Badge tone={UNIVERSES[m.clientele].sensitive ? "gold" : "neutral"}>{UNIVERSES[m.clientele].label}</Badge></div>
                        <Link href={`/missions/${m.id}`} className="text-sm font-medium hover:text-accent-text">{m.title}</Link>
                        {m.dueDate && <div className="mt-1 text-xs text-muted">Échéance {formatDate(m.dueDate)}</div>}
                        {!readOnly && <div className="mt-3"><MissionMover missionId={m.id} status={m.status} /></div>}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
