import { notFound } from "next/navigation";
import { RiskForm, ThresholdsForm, ValidateRiskButton } from "@/components/phase2/risk-forms";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { isAdmin, canWrite } from "@/lib/permissions";
import { LEVEL_LABELS, matrixCells, riskLevel, type RiskLevel } from "@/lib/risk";
import { cn, formatDate } from "@/lib/utils";
import { getRiskBoard } from "@/server/services";
import { requireActor } from "@/server/session";

const LEVEL_CLASS: Record<RiskLevel, string> = {
  low: "bg-surface-2 text-muted", moderate: "bg-accent/15 text-accent-text", high: "bg-accent/35 text-fg", critical: "bg-danger/30 text-fg", unassessed: "text-muted",
};
const CONF = { low: "Faible", medium: "Moyen", high: "Élevé" } as const;

export default async function Page({ params }: { params: Promise<{ missionId: string }> }) {
  const actor = await requireActor();
  const { missionId } = await params;
  let board;
  try { board = await getRiskBoard(actor, missionId); } catch { notFound(); }
  const { mission, risks, thresholds } = board;
  const cells = matrixCells(thresholds);
  const counts = new Map<string, number>();
  for (const r of risks) if (r.score !== null) counts.set(`${r.probability}-${r.impact}`, (counts.get(`${r.probability}-${r.impact}`) ?? 0) + 1);

  return (
    <>
      <PageHeader title={`Risques — ${mission.title}`} description={`${mission.reference} · Score indicatif = probabilité × impact. Aide à la décision, non une certification.`} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="self-start">
          <CardHeader><CardTitle>Matrice 5 × 5</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full border-separate border-spacing-1 text-center text-xs" aria-label="Matrice des risques" data-testid="matrix">
              <tbody>
                {cells.map((row) => (
                  <tr key={row[0]!.probability}>
                    <th scope="row" className="w-6 text-muted">P{row[0]!.probability}</th>
                    {row.map((c) => {
                      const n = counts.get(`${c.probability}-${c.impact}`) ?? 0;
                      return <td key={c.impact} title={`${LEVEL_LABELS[c.level]} (${c.score})`} className={cn("h-10 rounded-sm border border-line-soft", LEVEL_CLASS[c.level])}>{n > 0 ? <strong>{n}</strong> : c.score}</td>;
                    })}
                  </tr>
                ))}
                <tr><td />{[1, 2, 3, 4, 5].map((i) => <th key={i} scope="col" className="text-muted">I{i}</th>)}</tr>
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">Seuils : faible ≤ {thresholds.lowMax} · modéré ≤ {thresholds.moderateMax} · élevé ≤ {thresholds.highMax} · critique au-delà. Les chiffres en gras = nombre de risques.</p>
            {isAdmin(actor) && <div className="mt-4 border-t border-line-soft pt-4"><ThresholdsForm {...thresholds} /></div>}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          {risks.length === 0 && <Card className="p-8 text-center text-sm text-muted">Aucun risque enregistré.</Card>}
          {risks.map((r) => {
            const level = riskLevel(r.score, thresholds);
            return (
              <Card key={r.id} data-testid="risk">
                <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>{r.description}</CardTitle>
                  <div className="flex gap-2">
                    <Badge tone={level === "critical" || level === "high" ? "warn" : "gold"}>{r.score === null ? "Non évalué" : `${LEVEL_LABELS[level]} · ${r.score}`}</Badge>
                    {r.confidence && <Badge>Confiance : {CONF[r.confidence]}</Badge>}
                    {r.validatedAt ? <Badge tone="solid">Validé par {r.validatedByName ?? "—"} le {formatDate(r.validatedAt)}</Badge> : <Badge>À valider</Badge>}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {r.justification && <p><span className="text-muted">Justification : </span>{r.justification}</p>}
                  {r.existingMeasures && <p><span className="text-muted">Mesures existantes : </span>{r.existingMeasures}</p>}
                  {r.proposedMeasures && <p><span className="text-muted">Mesures proposées : </span>{r.proposedMeasures}</p>}
                  {canWrite(actor) && (
                    <>
                      <details className="border-t border-line-soft pt-3">
                        <summary className="cursor-pointer text-accent-text">Modifier</summary>
                        <div className="pt-4"><RiskForm missionId={mission.id} risk={r} /></div>
                      </details>
                      {!r.validatedAt && <ValidateRiskButton missionId={mission.id} riskId={r.id} />}
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
          {canWrite(actor) && (
            <Card>
              <CardHeader><CardTitle>Ajouter un risque</CardTitle></CardHeader>
              <CardContent><RiskForm missionId={mission.id} /></CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
