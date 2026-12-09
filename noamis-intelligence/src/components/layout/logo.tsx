import { BRAND } from "@/config/brand";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div aria-hidden className="flex h-9 w-9 items-center justify-center border border-accent font-display text-sm font-semibold tracking-widest text-accent-text">
        N
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="font-display text-sm font-semibold tracking-[0.22em] text-fg">NOAMIS</div>
          <div className="text-[10px] uppercase tracking-[0.3em] text-accent-text">{BRAND.name.split(" ")[1]}</div>
        </div>
      )}
    </div>
  );
}
