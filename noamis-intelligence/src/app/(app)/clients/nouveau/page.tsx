import { ClientForm } from "@/components/clients/client-form";
import { PageHeader } from "@/components/ui/page-header";
import { CLIENTELES, UNIVERSES } from "@/config/universes";
import { canWrite, canSeeClientele } from "@/lib/permissions";
import { requireActor } from "@/server/session";

export const metadata = { title: "Nouvelle fiche client" };

export default async function NewClientPage() {
  const actor = await requireActor();
  if (!canWrite(actor)) return <p className="text-sm text-muted">Votre rôle ne permet pas de créer une fiche.</p>;
  const allowed = CLIENTELES.filter((c) => canSeeClientele(actor, c));
  return (
    <>
      <PageHeader title="Nouvelle fiche" description="Informations de qualification commerciale uniquement. Les informations sensibles se saisissent ensuite dans l’espace privé de la mission." />
      <ClientForm allowedClienteles={allowed} />
      {allowed.length < Object.keys(UNIVERSES).length && (
        <p className="mt-6 text-xs text-muted">Les clientèles EXECUTIVE et PRIVATE exigent une habilitation nominative, que votre profil ne possède pas.</p>
      )}
    </>
  );
}
