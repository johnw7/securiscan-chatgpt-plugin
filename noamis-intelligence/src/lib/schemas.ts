import { z } from "zod";
import { CLIENTELES } from "@/config/universes";
import { MISSION_STATUSES } from "@/config/mission-statuses";
import { TECH_FAMILIES } from "@/config/families";
import { FORMULAS, OFFERS } from "./recommendation";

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

const optInt = (min: number, max: number) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : Number(v)))
    .pipe(z.number().int().min(min).max(max).optional());

export const riskInputSchema = z
  .object({
    description: z.string().trim().min(5, "Description requise").max(2000),
    source: optionalText(300),
    justification: optionalText(2000),
    probability: optInt(1, 5),
    impact: optInt(1, 5),
    confidence: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["low", "medium", "high"]).optional()),
    existingMeasures: optionalText(2000),
    proposedMeasures: optionalText(2000),
    residualRisk: optInt(1, 25),
  })
  .refine((v) => (v.probability === undefined) === (v.impact === undefined), {
    path: ["impact"],
    message: "Renseignez probabilité ET impact, ou aucun des deux (risque non évalué).",
  })
  .refine((v) => v.probability === undefined || (!!v.justification && !!v.confidence), {
    path: ["justification"],
    message: "Une évaluation chiffrée exige une justification et un niveau de confiance.",
  });
export type RiskInput = z.infer<typeof riskInputSchema>;

export const observationInputSchema = z.object({
  kind: z.enum(["observed_fact", "declared", "hypothesis", "missing", "to_verify"]),
  content: z.string().trim().min(3, "Contenu requis").max(2000),
  location: optionalText(200),
});
export type ObservationInput = z.infer<typeof observationInputSchema>;

export const scenarioInputSchema = z.object({
  level: z.enum(["essential", "reinforced", "complete"]),
  objectives: optionalText(3000),
  principles: optionalText(3000),
  organizationalMeasures: optionalText(3000),
  technicalFamilies: z.array(z.enum(TECH_FAMILIES)).default([]),
  constraints: optionalText(3000),
  indicativeBudgetEuros: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : Number(v)))
    .pipe(z.number().min(0).max(100_000_000).optional()),
  advantages: optionalText(3000),
  limits: optionalText(3000),
  verifications: optionalText(3000),
});
export type ScenarioInput = z.infer<typeof scenarioInputSchema>;

export const offerOverrideSchema = z.object({
  offer: z.enum(OFFERS),
  formula: z.enum(FORMULAS),
  reason: z.string().trim().min(10, "Justifiez la modification (10 caractères minimum)").max(1000),
});

export const thresholdsSchema = z.object({
  lowMax: z.coerce.number().int(),
  moderateMax: z.coerce.number().int(),
  highMax: z.coerce.number().int(),
});
