import { notFound } from "next/navigation";
import { ObservationForm } from "@/components/phase2/observation-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { auditChecklist, OBSERVATION_KINDS } from "@/config/audit-checklists";
import { canWrite } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { listObservations } from "@/server/services";
import { requireActor } from "@/server/session";

export default async function Page({ params }: { params: Promise<{ missionId: string }> }) {
  const actor = await requireActor();
  const { missionId } = await params;
  let data;
  try { data = await listObservations(actor, missionId); } catch { notFound(); }
  const { mission, observations } = data;
  const label = (k: string) => OBSERVATION_KINDS.find((o) => o.value === k)?.label ?? k;

  return (
    <>
      <PageHeader title={`Audit — ${mission.title}`} description={`${mission.reference} · Les points de la checklist sont des questions à poser ou à vérifier, jamais des constats.`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {auditChecklist(mission.clientele).map((s) => (
            <Card key={s.title}>
              <CardHeader><CardTitle>{s.title}</CardTitle></CardHeader>
              <CardContent><ul className="list-disc space-y-1.5 pl-5 text-sm">{s.points.map((p) => <li key={p}>{p}</li>)}</ul></CardContent>
            </Card>
          ))}
        </div>
        <div className="space-y-6">
          {canWrite(actor) && <Card><CardHeader><CardTitle>Nouvelle observation</CardTitle></CardHeader><CardContent><ObservationForm missionId={mission.id} /></CardContent></Card>}
          <Card data-testid="observations">
            <CardHeader><CardTitle>Observations ({observations.length})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {observations.length === 0 && <p className="text-sm text-muted">Aucune observation.</p>}
              {observations.map((o) => (
                <div key={o.id} className="border-b border-line-soft pb-3 text-sm last:border-0">
                  <div className="mb-1 flex gap-2"><Badge tone={o.kind === "observed_fact" ? "solid" : "neutral"}>{label(o.kind)}</Badge>{o.location && <span className="text-xs text-muted">{o.location}</span>}<span className="ml-auto text-xs text-muted">{formatDate(o.createdAt)}</span></div>
                  <p>{o.content}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
