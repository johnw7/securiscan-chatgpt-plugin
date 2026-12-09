import { notFound } from "next/navigation";
import { OfferOverride } from "@/components/phase2/offer-override";
import { QuestionnaireForm } from "@/components/phase2/questionnaire-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { UNIVERSES } from "@/config/universes";
import { canWrite } from "@/lib/permissions";
import { qualificationQuestionnaire } from "@/lib/questionnaires";
import { FORMULA_LABELS, OFFER_LABELS } from "@/lib/recommendation";
import { getQualification } from "@/server/services";
import { requireActor } from "@/server/session";

const List = ({ title, items }: { title: string; items: string[] }) =>
  items.length ? (
    <div>
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  ) : null;

export default async function Page({ params }: { params: Promise<{ missionId: string }> }) {
  const actor = await requireActor();
  const { missionId } = await params;
  let data;
  try { data = await getQualification(actor, missionId); } catch { notFound(); }
  const { mission, answers, recommendation: rec } = data;
  const q = qualificationQuestionnaire(mission.clientele);
  const u = UNIVERSES[mission.clientele];

  return (
    <>
      <PageHeader title={`Qualification — ${mission.title}`} description={`${mission.reference} · ${u.name}`} />
      {u.sensitive && <p className="mb-6 rounded-sm border border-line px-4 py-3 text-sm text-accent-text">Mission {u.label} : seules les informations nécessaires sont collectées ; les réponses sensibles restent dans l’espace privé et ne sont jamais transmises à une IA.</p>}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>{q.title}</CardTitle></CardHeader>
          <CardContent><QuestionnaireForm questionnaire={q} initial={answers ?? {}} missionId={mission.id} canEdit={canWrite(actor)} /></CardContent>
        </Card>
        <Card className="lg:col-span-2 self-start" data-testid="recommendation">
          <CardHeader><CardTitle>Accompagnement recommandé</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {!rec && <p className="text-sm text-muted">Enregistrez la qualification pour obtenir une recommandation.</p>}
            {rec && !rec.offer && <p className="text-sm text-muted">Informations insuffisantes pour recommander une offre.</p>}
            {rec?.offer && rec.formula && (
              <div className="flex flex-wrap gap-2">
                <Badge tone="solid">{OFFER_LABELS[rec.offer]}</Badge><Badge tone="gold">{FORMULA_LABELS[rec.formula]}</Badge>
                {rec.confidence && <Badge>Confiance : {{ low: "faible", medium: "moyenne", high: "élevée" }[rec.confidence]}</Badge>}
              </div>
            )}
            {rec && (
              <>
                <List title="Raisons" items={rec.reasons} />
                <List title="Prestations incluses" items={rec.included} />
                <List title="Livrables" items={rec.deliverables} />
                <List title="Options complémentaires" items={rec.options} />
                <List title="Informations manquantes" items={rec.missing} />
                <List title="Prochaines étapes" items={rec.nextSteps} />
                <p className="text-xs text-muted">Recommandation indicative fondée sur des règles ; le niveau de risque n’est jamais converti en prix. Le consultant garde la décision.</p>
              </>
            )}
            {mission.recommendedOffer && <p className="text-sm">Offre retenue : <strong>{OFFER_LABELS[mission.recommendedOffer]}</strong>{mission.offerFormula && ` · ${FORMULA_LABELS[mission.offerFormula]}`}</p>}
            {canWrite(actor) && (
              <div className="border-t border-line-soft pt-4">
                <h3 className="mb-3 text-sm font-medium">Modifier la recommandation</h3>
                <OfferOverride missionId={mission.id} offer={mission.recommendedOffer} formula={mission.offerFormula} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
