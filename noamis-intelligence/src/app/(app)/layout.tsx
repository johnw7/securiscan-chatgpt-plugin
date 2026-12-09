import { LogOut } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, isAdmin, isStaff } from "@/lib/permissions";
import { signOut } from "@/server/actions/auth";
import { requireActor } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  return (
    <div className="min-h-screen">
      <Sidebar scope={{ staff: isStaff(actor), admin: isAdmin(actor) }} />
      <div className="lg:pl-72">
        {actor.demo && (
          <div role="status" className="border-b border-accent/50 bg-accent/10 px-6 py-2 text-center text-xs text-accent-text">
            MODE DÉMONSTRATION — données entièrement fictives, non conservées après redémarrage
          </div>
        )}
        <header className="flex items-center justify-end gap-3 border-b border-line-soft px-6 py-3 pl-16 lg:pl-6">
          <div className="mr-auto hidden font-serif text-base italic text-muted md:block">L’intelligence au service de votre protection.</div>
          <div className="text-right text-xs leading-tight">
            <div className="text-fg">{actor.name}</div>
            <div className="text-muted">
              {ROLE_LABELS[actor.role]}
              {actor.sensitiveClearance && <Badge tone="gold" className="ml-2">Habilité</Badge>}
            </div>
          </div>
          <ThemeToggle />
          <form action={signOut}>
            <Button variant="outline" size="sm" type="submit">
              <LogOut className="h-4 w-4" aria-hidden /> Quitter
            </Button>
          </form>
        </header>
        <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
      </div>
    </div>
  );
}
