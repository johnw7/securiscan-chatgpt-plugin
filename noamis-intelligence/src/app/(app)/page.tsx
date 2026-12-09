import Link from "next/link";
import { redirect } from "next/navigation";
import { ClienteleChart, StatusChart } from "@/components/dashboard/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/field";
import { UNIVERSES } from "@/config/universes";
import { MISSION_STATUSES, STATUS_LABELS } from "@/config/mission-statuses";
import { isStaff } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { getDashboard } from "@/server/services";
import { requireActor } from "@/server/session";

export const metadata = { title: "Tableau de bord" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requireActor();
  if (!isStaff(actor)) redirect("/missions");
  const sp = await searchParams;
  const parsed = {
    period: sp.period,
    clientele: sp.clientele || undefined,
    status: sp.status || undefined,
  };
  let result;
  try {
    result = await getDashboard(actor, parsed);
  } catch {
    result = await getDashboard(actor, {}); // filtres invalides : retour aux valeurs par défaut
  }
  const { data, filters } = result;

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description="Vue d’ensemble de l’activité du cabinet. Les indicateurs sont calculés à partir des données enregistrées ; un indicateur non encore disponible est signalé comme tel."
      />

      <form method="get" className="mb-8 flex flex-wrap items-end gap-3" aria-label="Filtres du tableau de bord">
        <div>
          <label htmlFor="f-period" className="mb-1 block text-xs uppercase tracking-wider text-muted">Période</label>
          <Select id="f-period" name="period" defaultValue={filters.period} className="w-44">
            <option value="all">Toute la période</option>
            <option value="30d">30 derniers jours</option>
            <option value="90d">90 derniers jours</option>
            <option value="365d">12 derniers mois</option>
          </Select>
        </div>
        <div>
          <label htmlFor="f-clientele" className="mb-1 block text-xs uppercase tracking-wider text-muted">Clientèle</label>
          <Select id="f-clientele" name="clientele" defaultValue={filters.clientele ?? ""} className="w-44">
            <option value="">Toutes</option>
            {Object.values(UNIVERSES).map((u) => <option key={u.slug} value={u.slug}>{u.label}</option>)}
          </Select>
        </div>
        <div>
          <label htmlFor="f-status" className="mb-1 block text-xs uppercase tracking-wider text-muted">Statut</label>
          <Select id="f-status" name="status" defaultValue={filters.status ?? ""} className="w-56">
            <option value="">Tous</option>
            {MISSION_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </Select>
        </div>
        <Button type="submit" variant="outline">Appliquer</Button>
        <Link href="/" className="pb-2 text-xs text-muted underline-offset-4 hover:underline">Réinitialiser</Link>
      </form>

      <section aria-label="Indicateurs" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.kpis.map((k) => (
          <Card key={k.key}>
            <CardContent className="p-4">
              <div className="text-xs uppercase tracking-wider text-muted">{k.label}</div>
              {k.value === null ? (
                <div className="mt-2 flex items-center gap-2">
                  <span className="font-display text-2xl text-muted">—</span>
                  <Badge>Disponible en {k.availableFrom}</Badge>
                </div>
              ) : (
                <div className="mt-2">
                  <div className="font-display text-3xl font-semibold tabular-nums text-fg" data-testid={`kpi-${k.key}`}>{k.value}</div>
                  {k.display && <div className="mt-1 text-xs text-muted">{k.display}</div>}
                  {k.hint && <div className="text-xs text-muted">{k.hint}</div>}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Missions par statut ({data.totalMissions})</CardTitle></CardHeader>
          <CardContent><StatusChart data={data.byStatus} /></CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Missions par clientèle</CardTitle></CardHeader>
            <CardContent>
              <ClienteleChart data={data.byClientele.map((d) => ({ label: UNIVERSES[d.clientele].label, count: d.count }))} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Prochaines échéances</CardTitle></CardHeader>
            <CardContent>
              {data.upcoming.length === 0 ? (
                <p className="text-sm text-muted">Aucune échéance dans les 30 jours.</p>
              ) : (
                <ul className="space-y-3">
                  {data.upcoming.map((m) => (
                    <li key={m.id} className="flex items-start justify-between gap-3 text-sm">
                      <Link href={`/missions/${m.id}`} className="hover:text-accent-text">
                        <span className="text-muted">{m.reference}</span> · {m.title}
                      </Link>
                      <span className="shrink-0 text-xs text-accent-text">{formatDate(m.dueDate)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
