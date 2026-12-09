import Link from "next/link";
import { notFound } from "next/navigation";
import { isStaff } from "@/lib/permissions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { UNIVERSES } from "@/config/universes";
import { listMissions } from "@/server/services";
import { requireActor } from "@/server/session";

/** Liste des missions accessibles à l'acteur (le filtrage est fait par le service / la RLS). */
export async function MissionPicker({ basePath }: { basePath: string }) {
  const actor = await requireActor();
  if (!isStaff(actor)) notFound(); // module réservé au personnel (contrôle serveur, pas seulement la navigation)
  const missions = await listMissions(actor);
  if (missions.length === 0) return <Card className="p-8 text-center text-sm text-muted">Aucune mission accessible. Créez d’abord un client et une mission.</Card>;
  return (
    <Card className="divide-y divide-line-soft" data-testid="mission-picker">
      {missions.map((m) => (
        <Link key={m.id} href={`${basePath}/${m.id}`} className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-surface-2">
          <span><span className="text-muted">{m.reference}</span> · <span className="font-medium">{m.title}</span></span>
          <Badge tone={UNIVERSES[m.clientele].sensitive ? "gold" : "neutral"}>{UNIVERSES[m.clientele].label}</Badge>
        </Link>
      ))}
    </Card>
  );
}
