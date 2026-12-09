// Matrice de risques : outil d'AIDE À LA DÉCISION, pas une certification de sécurité.
// Score = probabilité × impact. Aucun score n'est attribué si l'information est insuffisante.

export type RiskLevel = "low" | "moderate" | "high" | "critical" | "unassessed";

/** Bornes hautes incluses des niveaux faible / modéré / élevé ; « critique » couvre le reste jusqu'à 25. */
export interface Thresholds {
  lowMax: number;
  moderateMax: number;
  highMax: number;
}
export const DEFAULT_THRESHOLDS: Thresholds = { lowMax: 4, moderateMax: 9, highMax: 16 };

export const LEVEL_LABELS: Record<RiskLevel, string> = {
  low: "Faible",
  moderate: "Modéré",
  high: "Élevé",
  critical: "Critique",
  unassessed: "Non évalué",
};

export function validateThresholds(t: Thresholds): string | null {
  const ints = [t.lowMax, t.moderateMax, t.highMax].every((n) => Number.isInteger(n));
  if (!ints) return "Les seuils doivent être des entiers.";
  if (!(t.lowMax >= 1 && t.lowMax < t.moderateMax && t.moderateMax < t.highMax && t.highMax <= 24)) {
    return "Les seuils doivent être croissants, compris entre 1 et 24.";
  }
  return null;
}

const inScale = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5;

/** `null` = non évalué : jamais de valeur par défaut ni d'extrapolation. */
export function riskScore(probability: number | null | undefined, impact: number | null | undefined): number | null {
  return inScale(probability) && inScale(impact) ? probability * impact : null;
}

export function riskLevel(score: number | null, t: Thresholds = DEFAULT_THRESHOLDS): RiskLevel {
  if (score === null) return "unassessed";
  if (score <= t.lowMax) return "low";
  if (score <= t.moderateMax) return "moderate";
  if (score <= t.highMax) return "high";
  return "critical";
}

export interface MatrixCell {
  probability: number;
  impact: number;
  score: number;
  level: RiskLevel;
}

/** Grille 5×5 (probabilité en ligne, de 5 à 1 ; impact en colonne, de 1 à 5). */
export function matrixCells(t: Thresholds = DEFAULT_THRESHOLDS): MatrixCell[][] {
  return [5, 4, 3, 2, 1].map((probability) =>
    [1, 2, 3, 4, 5].map((impact) => {
      const score = probability * impact;
      return { probability, impact, score, level: riskLevel(score, t) };
    }),
  );
}
