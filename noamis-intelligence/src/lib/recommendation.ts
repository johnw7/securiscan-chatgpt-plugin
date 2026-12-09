// Moteur de recommandation commerciale NOAMIS.
// Règles explicites et lisibles ; le consultant peut toujours modifier le résultat.
// Le niveau de risque n'est PAS une entrée : on ne transforme jamais un risque en prix.
import { isSensitiveClientele, type Clientele } from "@/config/universes";
import type { Answers } from "./questionnaires";

export const OFFERS = ["DIAGNOSTIC", "CONSEIL", "DOSSIER", "SELECTION", "PILOTAGE", "ASSISTANCE", "SECURITY_VISION"] as const;
export type Offer = (typeof OFFERS)[number];
export const FORMULAS = ["ESSENTIEL", "PROJET", "SIGNATURE", "NOAMIS_360"] as const;
export type Formula = (typeof FORMULAS)[number];

export const OFFER_LABELS: Record<Offer, string> = {
  DIAGNOSTIC: "NOAMIS DIAGNOSTIC", CONSEIL: "NOAMIS CONSEIL", DOSSIER: "NOAMIS DOSSIER", SELECTION: "NOAMIS SÉLECTION",
  PILOTAGE: "NOAMIS PILOTAGE", ASSISTANCE: "NOAMIS ASSISTANCE", SECURITY_VISION: "NOAMIS SECURITY VISION",
};
export const FORMULA_LABELS: Record<Formula, string> = { ESSENTIEL: "ESSENTIEL", PROJET: "PROJET", SIGNATURE: "SIGNATURE", NOAMIS_360: "NOAMIS 360" };

export interface QualificationInput {
  clientele: Clientele;
  needs: string[]; // premier = besoin principal
  hasQuotes: boolean | null;
  complexity: "simple" | "moderate" | "complex" | null;
  budget: "unknown" | "lt5k" | "5to20k" | "gt20k" | null;
  followUp: boolean | null;
  docs: string[];
}

export interface Recommendation {
  /** null = informations insuffisantes pour recommander. */
  offer: Offer | null;
  formula: Formula | null;
  reasons: string[];
  included: string[];
  deliverables: string[];
  options: string[];
  missing: string[];
  nextSteps: string[];
  confidence: "low" | "medium" | "high" | null;
}

const NEED_TO_OFFER: Record<string, Offer> = {
  comprendre: "DIAGNOSTIC", cadrer: "CONSEIL", formaliser: "DOSSIER", comparer: "SELECTION",
  suivre: "PILOTAGE", ponctuel: "ASSISTANCE", visualiser: "SECURITY_VISION",
};

const CONTENT: Record<Offer, { included: string[]; deliverables: string[] }> = {
  DIAGNOSTIC: {
    included: ["Qualification du besoin", "Visite ou collecte documentaire", "Analyse des risques (aide à la décision)"],
    deliverables: ["Rapport de diagnostic", "Analyse des risques", "Priorités d'action"],
  },
  CONSEIL: {
    included: ["Analyse des besoins validés", "Stratégie de protection", "Scénarios Essentiel / Renforcé / Complet"],
    deliverables: ["Stratégie de protection", "Scénarios chiffrés à titre indicatif", "Plan d'action"],
  },
  DOSSIER: {
    included: ["Dossier de Sûreté", "Cahier des charges", "Budget prévisionnel"],
    deliverables: ["Dossier de Sûreté", "Cahier des charges", "Budget prévisionnel"],
  },
  SELECTION: {
    included: ["Analyse des devis et propositions", "Comparaison objective des offres", "Aide à la décision"],
    deliverables: ["Tableau comparatif", "Synthèse d'aide à la décision"],
  },
  PILOTAGE: {
    included: ["Suivi de la réalisation", "Suivi budgétaire et des prestataires", "Contrôle à la réception"],
    deliverables: ["Rapports de suivi", "Rapport de réception", "Bilan de mission"],
  },
  ASSISTANCE: {
    included: ["Avis ponctuel du consultant", "Réponse à une question ciblée"],
    deliverables: ["Note de conseil"],
  },
  SECURITY_VISION: {
    included: ["Simulation visuelle conceptuelle des aménagements validés", "Comparaison avant/après", "Vidéo de présentation (option)"],
    deliverables: ["Simulations conceptuelles non contractuelles", "Vidéo de présentation (option)"],
  },
};

const NEED_LABELS: Record<string, string> = {
  comprendre: "comprendre la situation et les risques", cadrer: "définir une stratégie de protection",
  formaliser: "formaliser le projet", comparer: "comparer des devis", suivre: "piloter la réalisation",
  ponctuel: "obtenir un avis ponctuel", visualiser: "visualiser les aménagements",
};

export function recommend(input: QualificationInput): Recommendation {
  const missing: string[] = [];
  const primary = input.needs[0];
  const empty: Recommendation = { offer: null, formula: null, reasons: [], included: [], deliverables: [], options: [], missing, nextSteps: [], confidence: null };

  if (!primary || !NEED_TO_OFFER[primary]) {
    return { ...empty, missing: ["Besoin principal"], nextSteps: ["Poursuivre la qualification : identifier le besoin principal du client."] };
  }

  const offer = NEED_TO_OFFER[primary]!;
  const reasons = [`Besoin principal exprimé : ${NEED_LABELS[primary]} → ${OFFER_LABELS[offer]}.`];
  const options: string[] = [];

  // Informations manquantes (jamais comblées par une valeur par défaut).
  if (input.complexity === null) missing.push("Complexité du projet");
  if (input.budget === null || input.budget === "unknown") missing.push("Budget indicatif");
  if (input.followUp === null) missing.push("Besoin de suivi");
  if (input.hasQuotes === null) missing.push("Existence de devis");
  if (offer === "SELECTION" && input.hasQuotes !== true) {
    missing.push("Devis à comparer (aucun devis déclaré)");
    reasons.push("La comparaison suppose de disposer d'au moins deux devis : à confirmer avant de proposer cette offre.");
  }
  if (offer === "SECURITY_VISION" && !input.docs.includes("photos") && !input.docs.includes("plans")) {
    missing.push("Photographies ou plans autorisés pour la simulation");
  }

  // Formule : fonction de l'étendue du projet (complexité, suivi, besoins multiples), jamais du niveau de risque.
  let formula: Formula = "ESSENTIEL";
  if (input.complexity === "moderate" || input.followUp === true) {
    formula = "PROJET";
    reasons.push(input.followUp === true ? "Un suivi pendant la réalisation est souhaité → formule PROJET." : "Projet de complexité intermédiaire → formule PROJET.");
  }
  if (input.complexity === "complex") {
    formula = "SIGNATURE";
    reasons.push("Projet complexe (plusieurs sites, parties prenantes ou enjeux) → formule SIGNATURE.");
  }
  if (isSensitiveClientele(input.clientele) && formula === "ESSENTIEL") {
    formula = "PROJET";
    reasons.push("Clientèle sensible : exigences de confidentialité et validation humaine renforcée → au minimum la formule PROJET.");
  }
  if (input.complexity === "complex" && input.followUp === true && input.needs.length >= 3) {
    formula = "NOAMIS_360";
    reasons.push("Projet complexe, suivi souhaité et au moins trois besoins exprimés → accompagnement global NOAMIS 360.");
  }
  if (formula === "ESSENTIEL") reasons.push("Projet simple, sans suivi demandé → formule ESSENTIEL.");

  for (const extra of input.needs.slice(1)) {
    const o = NEED_TO_OFFER[extra];
    if (o && o !== offer) options.push(`Option complémentaire : ${OFFER_LABELS[o]} (${NEED_LABELS[extra]}).`);
  }
  if (input.hasQuotes === true && offer !== "SELECTION") options.push(`Option complémentaire : ${OFFER_LABELS.SELECTION} (des devis existent déjà).`);
  if (offer !== "SECURITY_VISION" && (input.docs.includes("photos") || input.docs.includes("plans"))) {
    options.push(`Option complémentaire : ${OFFER_LABELS.SECURITY_VISION} (photographies ou plans disponibles).`);
  }

  const unknownCount = missing.length;
  const confidence: Recommendation["confidence"] = unknownCount === 0 ? "high" : unknownCount <= 2 ? "medium" : "low";

  const nextSteps = [
    ...(missing.length ? [`Compléter les informations manquantes : ${missing.join(", ")}.`] : []),
    "Valider la recommandation avec le consultant (modifiable).",
    "Présenter la proposition d'accompagnement au client.",
  ];
  if (isSensitiveClientele(input.clientele)) nextSteps.push("Vérifier l'habilitation du personnel affecté et prévoir la validation renforcée.");

  return {
    offer, formula, reasons, options, missing, nextSteps, confidence,
    included: CONTENT[offer].included, deliverables: CONTENT[offer].deliverables,
  };
}

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

/** Convertit les réponses du questionnaire de qualification en entrée du moteur. Aucune valeur par défaut inventée. */
export function toQualificationInput(clientele: Clientele, a: Answers): QualificationInput {
  const complexity = str(a.complexity);
  const budget = str(a.budget);
  const primary = str(a.need);
  return {
    clientele,
    needs: primary ? [primary, ...(Array.isArray(a.otherNeeds) ? a.otherNeeds.filter((n) => n !== primary) : [])] : [],
    hasQuotes: typeof a.hasQuotes === "boolean" ? a.hasQuotes : null,
    complexity: complexity === "simple" || complexity === "moderate" || complexity === "complex" ? complexity : null,
    budget: budget === "unknown" || budget === "lt5k" || budget === "5to20k" || budget === "gt20k" ? budget : null,
    followUp: typeof a.followUp === "boolean" ? a.followUp : null,
    docs: Array.isArray(a.docs) ? a.docs : [],
  };
}
