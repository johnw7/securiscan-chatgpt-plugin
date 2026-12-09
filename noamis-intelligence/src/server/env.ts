export function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * Le mode démonstration (données FICTIVES uniquement) est :
 *  - activé explicitement par NOAMIS_DEMO_MODE=true ;
 *  - ou, hors production, tant que Supabase n'est pas configuré (sauf NOAMIS_DEMO_MODE=false).
 * Il n'est JAMAIS actif implicitement en production.
 */
export function demoEnabled(): boolean {
  const flag = process.env.NOAMIS_DEMO_MODE;
  if (flag === "true") return true;
  if (flag === "false") return false;
  return process.env.NODE_ENV !== "production" && !supabaseConfigured();
}
