import { MissionForm } from "@/components/missions/mission-form";
import { PageHeader } from "@/components/ui/page-header";
import { canWrite, isStaff } from "@/lib/permissions";
import { listClients } from "@/server/services";
import { requireActor } from "@/server/session";

export const metadata = { title: "Nouvelle mission" };

export default async function NewMissionPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const actor = await requireActor();
  if (!isStaff(actor) || !canWrite(actor)) return <p className="text-sm text-muted">Votre rôle ne permet pas de créer une mission.</p>;
  const { client } = await searchParams;
  const clients = (await listClients(actor)).map((c) => ({ id: c.id, label: `${c.reference} — ${c.displayName}` }));
  return (
    <>
      <PageHeader title="Nouvelle mission" description="La mission démarre à l’étape « Nouveau prospect »." />
      {clients.length === 0 ? <p className="text-sm text-muted">Créez d’abord une fiche client.</p> : <MissionForm clients={clients} defaultClientId={client} />}
    </>
  );
}
