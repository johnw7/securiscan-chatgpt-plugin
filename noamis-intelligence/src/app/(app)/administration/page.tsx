import { notFound } from "next/navigation";
import { Check, Minus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ROLES, ROLE_LABELS, isAdmin, type Role } from "@/lib/permissions";
import { requireActor } from "@/server/session";

export const metadata = { title: "Administration" };

const MATRIX: { label: string; roles: Role[] }[] = [
  { label: "Consulter les clients et missions de son organisation", roles: ["super_admin", "admin", "consultant", "collaborator", "validator"] },
  { label: "Créer / modifier clients et missions", roles: ["super_admin", "admin", "consultant", "collaborator"] },
  { label: "Passer une mission en validation finale ou livraison", roles: ["super_admin", "admin", "validator"] },
  { label: "Valider les préconisations des missions EXECUTIVE / PRIVATE", roles: ["super_admin", "admin", "validator"] },
  { label: "Consulter le journal d’activité", roles: ["super_admin", "admin"] },
  { label: "Gérer les membres et habilitations", roles: ["super_admin", "admin"] },
  { label: "Accéder uniquement à ses propres missions (portail)", roles: ["client"] },
];

export default async function AdministrationPage() {
  const actor = await requireActor();
  if (!isAdmin(actor)) notFound();
  return (
    <>
      <PageHeader title="Administration" description="Matrice des droits appliquée côté serveur et par la base de données (RLS). Les missions EXECUTIVE et PRIVATE exigent en outre une habilitation nominative, y compris pour les administrateurs." />
      <Card className="overflow-x-auto">
        <CardHeader><CardTitle>Rôles et autorisations</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-muted">
              <tr><th className="py-2 pr-4 font-medium">Action</th>{ROLES.map((r) => <th key={r} className="px-2 py-2 text-center font-medium">{ROLE_LABELS[r]}</th>)}</tr>
            </thead>
            <tbody>
              {MATRIX.map((row) => (
                <tr key={row.label} className="border-t border-line-soft">
                  <td className="py-2.5 pr-4">{row.label}</td>
                  {ROLES.map((r) => (
                    <td key={r} className="px-2 text-center">
                      {row.roles.includes(r) ? <Check className="mx-auto h-4 w-4 text-accent-text" aria-label="Autorisé" /> : <Minus className="mx-auto h-4 w-4 text-muted/50" aria-label="Non autorisé" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <p className="mt-6 text-xs text-muted">La gestion des membres (invitations, rôles, habilitations, authentification multifacteur) est prévue en phase 7. En attendant, elle s’effectue directement dans Supabase.</p>
    </>
  );
}
