import { AssistantForm } from "@/components/phase2/assistant-form";
import { PageHeader } from "@/components/ui/page-header";
import { isStaff } from "@/lib/permissions";
import { aiIsAvailable, listMissions } from "@/server/services";
import { providerStatuses } from "@/server/ai/config";
import { requireActor } from "@/server/session";
import { notFound } from "next/navigation";

export const metadata = { title: "Assistant IA NOAMIS" };

export default async function Page() {
  const actor = await requireActor();
  if (!isStaff(actor)) notFound();
  const [missions, available] = await Promise.all([listMissions(actor), aiIsAvailable(actor)]);
  const usable = providerStatuses().find((p) => p.configured && p.approved);
  return (
    <>
      <PageHeader title="NOAMIS CORE" description="Assistant du consultant : propose, rédige des brouillons et demande validation. Il ne remplace ni votre expertise ni votre validation." />
      <div className="max-w-3xl">
        <AssistantForm missions={missions.map((m) => ({ id: m.id, label: `${m.reference} — ${m.title}` }))} available={available} providerLabel={usable?.label ?? null} />
      </div>
    </>
  );
}
