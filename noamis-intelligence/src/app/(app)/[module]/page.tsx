import Link from "next/link";
import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PHASE_NAMES, PLACEHOLDERS } from "@/config/nav";
import { isAdmin, isStaff } from "@/lib/permissions";
import { requireActor } from "@/server/session";

/** Module planifié mais NON implémenté : affiche honnêtement son état (aucune maquette trompeuse). */
export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const actor = await requireActor();
  const { module } = await params;
  const item = PLACEHOLDERS.find((i) => i.href === `/${module}`);
  if (!item) notFound();
  if ((item.staffOnly && !isStaff(actor)) || (item.adminOnly && !isAdmin(actor))) notFound();
  const Icon = item.icon;
  return (
    <>
      <PageHeader title={item.label} />
      <Card className="max-w-2xl">
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Icon className="h-5 w-5 text-accent-text" aria-hidden />
            <Badge tone="gold"><Construction className="mr-1 h-3 w-3" aria-hidden />Non disponible — prévu en phase {item.phase} ({PHASE_NAMES[item.phase!]})</Badge>
          </div>
          <p className="text-sm text-muted">{item.summary}</p>
          <p className="text-xs text-muted">Ce module n’est pas encore développé. Aucune donnée n’est simulée ici. Voir <code>ROADMAP.md</code> pour l’état réel des fonctionnalités.</p>
          <Link href="/" className="text-sm text-accent-text underline-offset-4 hover:underline">Retour au tableau de bord</Link>
        </CardContent>
      </Card>
    </>
  );
}
