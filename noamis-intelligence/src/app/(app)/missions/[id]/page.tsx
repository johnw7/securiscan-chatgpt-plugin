import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { MissionMover } from "@/components/missions/mission-mover";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { MISSION_STATUSES, STATUS_LABELS } from "@/config/mission-statuses";
import { UNIVERSES } from "@/config/universes";
import { isGatedStatus, isStaff } from "@/lib/permissions";
import { cn, formatDate, formatEuros } from "@/lib/utils";
import { getClient, getMission } from "@/server/services";
import { requireActor } from "@/server/session";

export default async function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor();
  const { id } = await params;
  const mission = await getMission(actor, id);
  if (!mission) notFound();
  const client = isStaff(actor) ? await getClient(actor, mission.clientId) : null;
  const u = UNIVERSES[mission.clientele];
  const idx = MISSION_STATUSES.indexOf(mission.status);

  return (
    <>
      <PageHeader title={mission.title} description={`${mission.reference} · ${u.name}`} />
      {u.sensitive && (
        <div className="mb-6 rounded-sm border border-line px-4 py-3 text-sm">
          <p className="font-medium text-accent-text">Mission {u.label} — validation humaine renforcée</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{u.safeguards.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Parcours de mission</CardTitle></CardHeader>
          <CardContent>
            <ol className="grid gap-x-6 gap-y-2 sm:grid-cols-2" data-testid="journey">
              {MISSION_STATUSES.map((s, i) => (
                <li key={s} aria-current={i === idx ? "step" : undefined} className={cn("flex items-center gap-3 text-sm", i === idx ? "font-medium text-fg" : i < idx ? "text-muted" : "text-muted/60")}>
                  <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center border text-[11px]", i === idx ? "border-accent bg-accent text-accent-fg" : i < idx ? "border-accent/60 text-accent-text" : "border-line-soft")}>
                    {i < idx ? <Check className="h-3 w-3" aria-hidden /> : i + 1}
                  </span>
                  {STATUS_LABELS[s]}
                  {isGatedStatus(s, mission.clientele) && <Badge tone="gold" title="Réservé à un validateur ou administrateur">Validation</Badge>}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Informations</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-sm">
                <dt className="text-muted">Étape</dt><dd><Badge tone="solid">{STATUS_LABELS[mission.status]}</Badge></dd>
                <dt className="text-muted">Client</dt><dd>{client ? <Link href={`/clients/${client.id}`} className="hover:text-accent-text">{client.displayName}</Link> : "—"}</dd>
                <dt className="text-muted">Responsable</dt><dd>{mission.ownerName ?? "—"}</dd>
                <dt className="text-muted">Budget indicatif</dt><dd>{formatEuros(mission.indicativeBudgetCents)}</dd>
                <dt className="text-muted">Échéance</dt><dd>{formatDate(mission.dueDate)}</dd>
                <dt className="text-muted">Confidentialité</dt><dd>{mission.confidentiality === "strict" ? "Stricte" : mission.confidentiality === "confidential" ? "Confidentielle" : "Standard"}</dd>
              </dl>
              {actor.role !== "client" && (
                <div className="mt-5">
                  <div className="mb-1 text-xs uppercase tracking-wider text-muted">Changer d’étape</div>
                  <MissionMover missionId={mission.id} status={mission.status} />
                </div>
              )}
            </CardContent>
          </Card>
          {mission.description && (
            <Card><CardHeader><CardTitle>Contexte et besoin</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm text-muted">{mission.description}</p></CardContent></Card>
          )}
        </div>
      </div>
    </>
  );
}
