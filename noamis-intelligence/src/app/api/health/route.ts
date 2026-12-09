import { NextResponse } from "next/server";
import { demoEnabled, supabaseConfigured } from "@/server/env";

// Ne révèle aucune valeur de configuration : uniquement des booléens d'état.
export function GET() {
  return NextResponse.json({ status: "ok", supabase: supabaseConfigured(), demo: demoEnabled() });
}
