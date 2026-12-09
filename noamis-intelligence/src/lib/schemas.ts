import { z } from "zod";
import { CLIENTELES } from "@/config/universes";
import { MISSION_STATUSES } from "@/config/mission-statuses";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const clientInputSchema = z
  .object({
    kind: z.enum(["company", "individual"]),
    displayName: z.string().trim().min(2, "Nom requis (2 caractères minimum)").max(120),
    companyName: optionalText(160),
    email: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(z.string().email("E-mail invalide").optional()),
    phone: optionalText(40),
    address: optionalText(200),
    postalCode: optionalText(12),
    city: optionalText(80),
    clientele: z.enum(CLIENTELES),
    lifecycle: z.enum(["prospect", "client"]).default("prospect"),
    source: optionalText(120),
  })
  .refine((v) => v.kind !== "company" || !!v.companyName, {
    path: ["companyName"],
    message: "Raison sociale requise pour une entreprise",
  });
export type ClientInput = z.infer<typeof clientInputSchema>;

export const missionInputSchema = z.object({
  clientId: z.string().uuid("Client invalide"),
  title: z.string().trim().min(3, "Titre requis (3 caractères minimum)").max(160),
  description: optionalText(4000),
  indicativeBudgetEuros: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : Number(v)))
    .pipe(z.number().min(0).max(100_000_000).optional()),
  dueDate: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide").optional()),
});
export type MissionInput = z.infer<typeof missionInputSchema>;

export const missionStatusSchema = z.enum(MISSION_STATUSES);

export const dashboardFiltersSchema = z.object({
  period: z.enum(["all", "30d", "90d", "365d"]).default("all"),
  clientele: z.enum(CLIENTELES).optional(),
  status: z.enum(MISSION_STATUSES).optional(),
});
export type DashboardFilters = z.infer<typeof dashboardFiltersSchema>;
