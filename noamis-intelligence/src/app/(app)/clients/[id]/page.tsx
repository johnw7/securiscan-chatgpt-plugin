import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { STATUS_LABELS } from "@/config/mission-statuses";
import { UNIVERSES } from "@/config/universes";
import { canWrite, isStaff } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { getClient, listMissions } from "@/server/services";
import { requireActor } from "@/server/session";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor();
  if (!isStaff(actor)) notFound();
  const { id } = await params;
  const client = await getClient(actor, id);
  if (!client) notFound(); // 404 identique qu'elle n'existe pas ou qu'elle soit interdite : pas de fuite d'existence.
  const missions = (await listMissions(actor)).filter((m) => m.clientId === client.id);
  const u = UNIVERSES[client.clientele];
  const rows: [string, string | undefined][] = [
    ["Référence", client.reference], ["Nature", client.kind === "company" ? "Organisation" : "Personne / famille"],
    ["Raison sociale", client.companyName], ["E-mail", client.email], ["Téléphone", client.phone],
    ["Adresse", [client.address, client.postalCode, client.city].filter(Boolean).join(", ") || undefined],
    ["Origine", client.source], ["Créé le", formatDate(client.createdAt)],
  ];
  return (
    <>
      <PageHeader
        title={client.displayName}
        description={`${u.name} · ${client.lifecycle === "prospect" ? "Prospect" : "Client"}`}
        actions={canWrite(actor) ? <Link href={`/missions/nouvelle?client=${client.id}`} className={buttonVariants()}><Plus className="h-4 w-4" aria-hidden /> Nouvelle mission</Link> : undefined}
      />
      {u.sensitive && <p className="mb-6 rounded-sm border border-line px-4 py-3 text-sm text-accent-text">Fiche {u.label} : accès restreint au personnel habilité, validation humaine renforcée.</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Identité et coordonnées</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[9rem_1fr] gap-y-2 text-sm">
              {rows.map(([k, v]) => (<div key={k} className="contents"><dt className="text-muted">{k}</dt><dd>{v ?? "—"}</dd></div>))}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Missions ({missions.length})</CardTitle></CardHeader>
          <CardContent>
            {missions.length === 0 ? <p className="text-sm text-muted">Aucune mission.</p> : (
              <ul className="space-y-3">
                {missions.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
                    <Link href={`/missions/${m.id}`} className="hover:text-accent-text"><span className="text-muted">{m.reference}</span> · {m.title}</Link>
                    <Badge tone="gold">{STATUS_LABELS[m.status]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
      <p className="mt-6 text-xs text-muted">Documents, photographies, devis, budgets, simulations, vidéos, notes confidentielles et consentements : modules livrés dans les phases suivantes (voir ROADMAP.md).</p>
    </>
  );
}
