import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { demoEnabled, supabaseConfigured } from "@/server/env";

const PUBLIC = ["/connexion", "/api/health"];
const DEMO_ROLES = ["admin", "consultant", "collaborator", "validator", "client"];

/** Premier filet : redirige les visiteurs non connectés. L'autorisation réelle est revérifiée
 *  côté serveur (services.ts) et en base (RLS) — le middleware ne suffit jamais à lui seul. */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  let response = NextResponse.next({ request });

  let authenticated = false;
  if (demoEnabled()) {
    const role = request.cookies.get("noamis_demo")?.value;
    authenticated = !!role && DEMO_ROLES.includes(role);
  }

  if (!authenticated && supabaseConfigured()) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    authenticated = !!data.user;
  }

  if (!authenticated && !PUBLIC.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)"] };
