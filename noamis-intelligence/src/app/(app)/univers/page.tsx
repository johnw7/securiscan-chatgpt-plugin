import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { UNIVERSE_LIST } from "@/config/universes";
import { BRAND } from "@/config/brand";

export const metadata = { title: "Univers métiers" };

export default function UniversPage() {
  return (
    <>
      <PageHeader title="Univers métiers" description={`Cinq univers partageant un même socle. ${BRAND.universes}`} />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {UNIVERSE_LIST.map((u) => (
          <Link key={u.slug} href={`/univers/${u.slug}`} className="group">
            <Card className="h-full transition-colors group-hover:border-accent">
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold tracking-[0.15em] text-accent-text">{u.name}</h2>
                  {u.sensitive && <Badge tone="gold"><ShieldCheck className="mr-1 h-3 w-3" aria-hidden />Habilitation</Badge>}
                </div>
                <p className="text-xs uppercase tracking-wider text-muted">{u.audience}</p>
                <p className="text-sm text-muted">{u.summary}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
