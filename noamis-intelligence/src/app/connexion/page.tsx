import { redirect } from "next/navigation";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { DEMO_USERS } from "@/server/demo-data";
import { enterDemo, signIn } from "@/server/actions/auth";
import { demoEnabled, supabaseConfigured } from "@/server/env";
import { getActor } from "@/server/session";
import { ROLE_LABELS } from "@/lib/permissions";

export const metadata = { title: "Connexion" };

const ERRORS: Record<string, string> = {
  invalid: "Identifiants invalides.",
  rate_limited: "Trop de tentatives. Réessayez dans quelques minutes.",
  not_configured: "L’authentification n’est pas configurée sur cet environnement.",
  demo_disabled: "Le mode démonstration est désactivé sur cet environnement.",
};

export default async function ConnexionPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getActor()) redirect("/");
  const { error } = await searchParams;
  const demo = demoEnabled();
  const auth = supabaseConfigured();

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="mb-10 flex flex-col items-center text-center">
        <Logo />
        <p className="mt-8 font-serif text-xl italic text-accent-text">{BRAND.signature}</p>
        <p className="mt-1 text-xs uppercase tracking-[0.25em] text-muted">{BRAND.universes}</p>
      </div>

      {error && (
        <p role="alert" className="mb-6 rounded-sm border border-danger/50 px-3 py-2 text-sm text-danger">
          {ERRORS[error] ?? "Erreur de connexion."}
        </p>
      )}

      {auth && (
        <form action={signIn} className="space-y-4 rounded-sm border border-line bg-surface p-6">
          <h1 className="text-lg font-semibold">Connexion</h1>
          <Field label="Adresse e-mail" htmlFor="email">
            <Input id="email" name="email" type="email" autoComplete="username" required />
          </Field>
          <Field label="Mot de passe" htmlFor="password">
            <Input id="password" name="password" type="password" autoComplete="current-password" required />
          </Field>
          <Button type="submit" className="w-full">
            Se connecter
          </Button>
        </form>
      )}

      {demo && (
        <form action={enterDemo} className="mt-6 space-y-4 rounded-sm border border-dashed border-accent/60 bg-surface p-6">
          <div>
            <h2 className="text-sm font-semibold">Mode démonstration</h2>
            <p className="mt-1 text-xs text-muted">Données entièrement fictives. Aucune donnée réelle n’est lue ni enregistrée.</p>
          </div>
          <Field label="Entrer en tant que" htmlFor="role">
            <Select id="role" name="role" defaultValue="consultant">
              {Object.entries(DEMO_USERS).map(([key, u]) => (
                <option key={key} value={key}>
                  {ROLE_LABELS[u.role]} — {u.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="outline" className="w-full">
            Entrer en mode démonstration
          </Button>
        </form>
      )}

      {!auth && !demo && (
        <p className="rounded-sm border border-line px-4 py-3 text-sm text-muted">
          Aucune méthode d’authentification n’est configurée. Renseignez les variables Supabase (voir .env.example).
        </p>
      )}
    </main>
  );
}
