"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { NAV } from "@/config/nav";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

export type NavScope = { staff: boolean; admin: boolean };

export function Sidebar({ scope }: { scope: NavScope }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => {
    const base = href.split("?")[0]!;
    if (href.includes("?")) return false;
    return base === "/" ? pathname === "/" : pathname === base || pathname.startsWith(base + "/");
  };

  const groups = NAV.map((g) => ({
    ...g,
    items: g.items.filter((i) => (!i.staffOnly || scope.staff) && (!i.adminOnly || scope.admin)),
  })).filter((g) => g.items.length > 0);

  const content = (
    <nav aria-label="Navigation principale" className="flex h-full flex-col overflow-y-auto px-4 py-6">
      <div className="mb-8 px-2">
        <Logo />
      </div>
      <div className="space-y-6">
        {groups.map((g) => (
          <div key={g.title}>
            <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-muted">{g.title}</div>
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-sm border-l-2 px-2 py-2 text-sm transition-colors",
                        active ? "border-accent bg-surface-2 text-fg" : "border-transparent text-muted hover:bg-surface-2 hover:text-fg",
                      )}
                    >
                      <Icon className={cn("h-4 w-4 shrink-0", active && "text-accent-text")} aria-hidden />
                      <span className="flex-1">{item.label}</span>
                      {item.phase && (
                        <span className="rounded-sm border border-line-soft px-1.5 text-[10px] text-muted" title={`Disponible en phase ${item.phase}`}>
                          P{item.phase}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );

  return (
    <>
      <button
        type="button"
        aria-label="Ouvrir le menu"
        onClick={() => setOpen(true)}
        className="fixed left-3 top-3 z-30 rounded-sm border border-line bg-surface p-2 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 border-r border-line bg-surface lg:block">{content}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-line bg-surface">
            <button type="button" aria-label="Fermer le menu" onClick={() => setOpen(false)} className="absolute right-3 top-3 p-1">
              <X className="h-5 w-5" />
            </button>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
