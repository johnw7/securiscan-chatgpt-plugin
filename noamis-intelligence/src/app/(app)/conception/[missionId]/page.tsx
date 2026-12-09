import Link from "next/link";
import { notFound } from "next/navigation";
import { LEVEL_LABELS, ScenarioForm, ValidateScenarioButton } from "@/components/phase2/scenario-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { canWrite, isValidator } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { getScenarios } from "@/server/services";
import { requireActor } from "@/server/session";

const STATUS = { draft: "Brouillon", ai_generated: "Généré par IA", to_review: "À vérifier", validated: "Validé", rejected: "Rejeté" } as const;

export default async function Page({ params }: { params: Promise<{ missionId: string }> }) {
  const actor = await requireActor();
  const { missionId } = await params;
  let data;
  try { data = await getScenarios(actor, missionId); } catch { notFound(); }
  const { mission, scenarios, validatedRiskCount } = data;

  return (
    <>
      <PageHeader title={`Scénarios — ${mission.title}`} description={`${mission.reference} · Aucune performance technique ni caractéristique produit n’est affirmée ; le budget est indicatif.`} />
      {validatedRiskCount === 0 && (
        <p className="mb-6 rounded-sm border border-line px-4 py-3 text-sm">
          Aucun risque validé : la rédaction assistée par IA n’est pas proposée. <Link href={`/risques/${mission.id}`} className="text-accent-text underline">Valider l’analyse des risques</Link>
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-3">
        {(["essential", "reinforced", "complete"] as const).map((level) => {
          const sc = scenarios.find((s) => s.level === level);
          return (
            <Card key={level} data-testid={`scenario-${level}`}>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>{LEVEL_LABELS[level]}</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge tone={sc?.status === "validated" ? "solid" : "neutral"}>{sc ? STATUS[sc.status] : "Non rédigé"}</Badge>
                  {sc?.validatedAt && <span className="text-xs text-muted">{formatDate(sc.validatedAt)}</span>}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {canWrite(actor) ? <ScenarioForm missionId={mission.id} level={level} scenario={sc} /> : sc && <p className="text-sm">{sc.objectives}</p>}
                {sc && sc.status !== "validated" && isValidator(actor) && <ValidateScenarioButton missionId={mission.id} scenarioId={sc.id} />}
                {sc && sc.status !== "validated" && !isValidator(actor) && <p className="text-xs text-muted">Validation réservée à un validateur ou à un administrateur.</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
