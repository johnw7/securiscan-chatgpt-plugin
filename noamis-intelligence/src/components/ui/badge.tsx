import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-medium", {
  variants: {
    tone: {
      neutral: "border-line-soft text-muted",
      gold: "border-line text-accent-text",
      solid: "border-accent bg-accent text-accent-fg",
      warn: "border-danger/50 text-danger",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({ className, tone, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
