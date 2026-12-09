import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { UNIVERSES } from "@/config/universes";
import { canWrite, isStaff } from "@/lib/permissions";
import { cn, formatDate } from "@/lib/utils";
import { listClients } from "@/server/services";
import { requireActor } from "@/server/session";

export const metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ lifecycle?: string; q?: string }> }) {
  const actor = await requireActor();
  const { lifecycle, q } = await searchParams;
  if (!isStaff(actor)) return <p className="text-sm text-muted">Accès réservé au personnel NOAMIS.</p>;

  const all = await listClients(actor);
  const needle = q?.trim().toLowerCase();
  const rows = all
    .filter((c) => (lifecycle === "prospect" ? c.lifecycle === "prospect" : lifecycle === "client" ? c.lifecycle === "client" : true))
    .filter((c) => !needle || [c.displayName, c.companyName, c.reference, c.city].some((v) => v?.toLowerCase().includes(needle)));
  const title = lifecycle === "prospect" ? "Prospects" : "Clients";

  return (
    <>
      <PageHeader
        title={title}
        description={lifecycle === "prospect" ? "Fiches en cours de qualification." : "Fiches clients et prospects. Les fiches EXECUTIVE et PRIVATE ne sont visibles qu’avec l’habilitation."}
        actions={canWrite(actor) ? <Link href="/clients/nouveau" className={buttonVariants()}><Plus className="h-4 w-4" aria-hidden /> Nouvelle fiche</Link> : undefined}
      />
      <form method="get" className="mb-6 flex gap-3">
        {lifecycle && <input type="hidden" name="lifecycle" value={lifecycle} />}
        <input name="q" defaultValue={q} placeholder="Rechercher (nom, référence, ville)…" aria-label="Rechercher" className="h-10 w-full max-w-sm rounded-sm border border-line-soft bg-bg px-3 text-sm focus:border-accent focus:outline-none" />
        <button className={buttonVariants({ variant: "outline" })}>Rechercher</button>
        <nav aria-label="Filtre" className="ml-auto flex gap-2 text-sm">
          <Link className={cn("px-2 py-2", !lifecycle ? "text-accent-text" : "text-muted")} href="/clients">Tous</Link>
          <Link className={cn("px-2 py-2", lifecycle === "client" ? "text-accent-text" : "text-muted")} href="/clients?lifecycle=client">Clients</Link>
          <Link className={cn("px-2 py-2", lifecycle === "prospect" ? "text-accent-text" : "text-muted")} href="/clients?lifecycle=prospect">Prospects</Link>
        </nav>
      </form>
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line-soft text-xs uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3 font-medium">Référence</th><th className="px-4 py-3 font-medium">Nom</th><th className="px-4 py-3 font-medium">Clientèle</th><th className="px-4 py-3 font-medium">Ville</th><th className="px-4 py-3 font-medium">Statut</th><th className="px-4 py-3 font-medium">Créé le</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-muted">Aucune fiche.</td></tr>}
            {rows.map((c) => (
              <tr key={c.id} className="border-b border-line-soft last:border-0 hover:bg-surface-2">
                <td className="px-4 py-3 text-muted">{c.reference}</td>
                <td className="px-4 py-3"><Link href={`/clients/${c.id}`} className="font-medium hover:text-accent-text">{c.displayName}</Link></td>
                <td className="px-4 py-3"><Badge tone={UNIVERSES[c.clientele].sensitive ? "gold" : "neutral"}>{UNIVERSES[c.clientele].label}</Badge></td>
                <td className="px-4 py-3 text-muted">{c.city ?? "—"}</td>
                <td className="px-4 py-3"><Badge>{c.lifecycle === "prospect" ? "Prospect" : c.lifecycle === "client" ? "Client" : "Archivé"}</Badge></td>
                <td className="px-4 py-3 text-muted">{formatDate(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
