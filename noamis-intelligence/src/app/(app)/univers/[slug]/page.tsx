import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { CLIENTELES, UNIVERSES, type Clientele } from "@/config/universes";
import { canSeeClientele, isStaff } from "@/lib/permissions";
import { requireActor } from "@/server/session";
import { listMissions } from "@/server/services";

export default async function UniversePage({ params }: { params: Promise<{ slug: string }> }) {
  const actor = await requireActor();
  if (!isStaff(actor)) notFound();
  const { slug } = await params;
  if (!CLIENTELES.includes(slug as Clientele)) notFound();
  const u = UNIVERSES[slug as Clientele];
  const accessible = canSeeClientele(actor, u.slug);
  const count = accessible ? (await listMissions(actor)).filter((m) => m.clientele === u.slug).length : null;

  return (
    <>
      <PageHeader title={u.name} description={u.audience} />
      <div className="mb-6 flex items-center gap-3 text-sm">
        <Badge tone="gold">{count === null ? "Missions masquées — habilitation requise" : `${count} mission${count > 1 ? "s" : ""}`}</Badge>
        {u.sensitive && <Badge tone="warn">Validation humaine renforcée</Badge>}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Fonctionnalités prévues</CardTitle></CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted">{u.summary}</p>
            <ul className="list-disc space-y-1 pl-5 text-sm">{u.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <p className="mt-4 text-xs text-muted">Les agents IA et modules spécialisés de cet univers sont livrés à partir de la phase 2 ; le socle (fiches, missions, parcours) est opérationnel.</p>
          </CardContent>
        </Card>
        {u.sensitive && (
          <Card>
            <CardHeader><CardTitle>Garde-fous</CardTitle></CardHeader>
            <CardContent><ul className="list-disc space-y-1 pl-5 text-sm">{u.safeguards.map((s) => <li key={s}>{s}</li>)}</ul></CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
