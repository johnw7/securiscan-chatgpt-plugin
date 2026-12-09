import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { isAdmin } from "@/lib/permissions";
import { getAiStatus } from "@/server/services";
import { requireActor } from "@/server/session";

export const metadata = { title: "Paramètres IA" };

const fmt = (n: number | null, unit = "") => (n === null ? "Non configuré" : `${n.toLocaleString("fr-FR")}${unit}`);

export default async function Page() {
  const actor = await requireActor();
  if (!isAdmin(actor)) notFound();
  const s = await getAiStatus(actor);
  return (
    <>
      <PageHeader title="Paramètres IA" description="Fournisseurs, limites et consommation du mois. Les clés se configurent dans l’environnement serveur, jamais dans le navigateur." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Fournisseurs</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {s.providers.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft pb-3 last:border-0">
                <div><p className="font-medium">{p.label}</p><p className="text-xs text-muted">Modèle : {p.model ?? "non défini"}</p>{p.note && <p className="text-xs text-danger">{p.note}</p>}</div>
                <div className="flex gap-2"><Badge tone={p.configured ? "solid" : "neutral"}>{p.configured ? "Configuré" : "Non configuré"}</Badge><Badge tone={p.approved ? "gold" : "neutral"}>{p.approved ? "Approuvé" : "Non approuvé"}</Badge></div>
              </div>
            ))}
            <p className="text-xs text-muted">{s.available ? "L’IA est disponible." : "IA indisponible : aucun fournisseur à la fois configuré et approuvé."}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Consommation du mois</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>Requêtes : <strong>{s.usage.runs}</strong></p>
            <p>Tokens : <strong>{(s.usage.inputTokens + s.usage.outputTokens).toLocaleString("fr-FR")}</strong></p>
            <p>Coût estimé : <strong>{s.usage.costCents === null ? "Non évalué (tarif non configuré)" : `${(s.usage.costCents / 100).toFixed(2)} €`}</strong></p>
            <p className="pt-2 text-muted">Budget mensuel : {s.limits.monthlyBudgetCents === null ? "Non configuré" : `${(s.limits.monthlyBudgetCents / 100).toFixed(2)} €`}</p>
            <p className="text-muted">Limite de tokens : {fmt(s.limits.monthlyTokenLimit)}</p>
            <p className="text-muted">Confirmation au-delà de {s.limits.confirmAboveTokens.toLocaleString("fr-FR")} tokens estimés.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Par agent</CardTitle></CardHeader>
          <CardContent><ul className="space-y-1 text-sm">{s.byAgent.map((a) => <li key={a.agent} className="flex justify-between"><span>{a.agent}</span><span className="text-muted">{a.runs}</span></li>)}</ul></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Par mission</CardTitle></CardHeader>
          <CardContent>{s.byMission.length === 0 ? <p className="text-sm text-muted">Aucune requête ce mois-ci.</p> : <ul className="space-y-1 text-sm">{s.byMission.map((m) => <li key={m.ref} className="flex justify-between"><span>{m.ref} · {m.title}</span><span className="text-muted">{m.runs}</span></li>)}</ul>}</CardContent>
        </Card>
      </div>
    </>
  );
}
