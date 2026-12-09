// Moteur de questionnaires dynamiques : les questions s'adaptent à la clientèle et aux réponses précédentes.
import type { Clientele } from "@/config/universes";

export type AnswerValue = string | number | boolean | string[];
export type Answers = Record<string, AnswerValue | undefined>;

export interface ShowIf {
  question: string;
  equals?: AnswerValue;
  in?: string[];
}

export interface Question {
  id: string;
  label: string;
  kind: "text" | "longtext" | "number" | "single" | "multiple" | "boolean";
  options?: { value: string; label: string }[];
  required?: boolean;
  /** Question sensible : jamais exposée dans un questionnaire public. */
  sensitive?: boolean;
  showIf?: ShowIf;
}

export interface Questionnaire {
  key: string;
  title: string;
  audience?: Clientele;
  /** Public = ne collecte que ce qui est nécessaire à la qualification commerciale. */
  isPublic: boolean;
  questions: Question[];
}

const opt = (...pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

function matches(s: ShowIf, answers: Answers): boolean {
  const a = answers[s.question];
  if (a === undefined || a === "") return false;
  if (s.equals !== undefined) return Array.isArray(a) ? a.includes(String(s.equals)) : a === s.equals;
  if (s.in) return Array.isArray(a) ? a.some((v) => s.in!.includes(v)) : s.in.includes(String(a));
  return true;
}

/** Questions affichées compte tenu des réponses (évalué dans l'ordre : une dépendance doit précéder la question). */
export function visibleQuestions(q: Questionnaire, answers: Answers): Question[] {
  const visibleIds = new Set<string>();
  const out: Question[] = [];
  for (const question of q.questions) {
    const dep = question.showIf;
    if (!dep || (visibleIds.has(dep.question) && matches(dep, answers))) {
      visibleIds.add(question.id);
      out.push(question);
    }
  }
  return out;
}

/** Questionnaire exposable publiquement : refusé s'il n'est pas public, questions sensibles retirées. */
export function publicView(q: Questionnaire): Questionnaire | null {
  if (!q.isPublic) return null;
  const kept = q.questions.filter((x) => !x.sensitive);
  const ids = new Set(kept.map((x) => x.id));
  return { ...q, questions: kept.filter((x) => !x.showIf || ids.has(x.showIf.question)) };
}

export function validateAnswers(q: Questionnaire, answers: Answers): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const question of visibleQuestions(q, answers)) {
    const v = answers[question.id];
    const empty = v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
    if (empty) {
      if (question.required) errors[question.id] = "Réponse requise";
      continue;
    }
    if (question.kind === "number" && (typeof v !== "number" || Number.isNaN(v) || v < 0)) errors[question.id] = "Nombre positif attendu";
    if (question.kind === "boolean" && typeof v !== "boolean") errors[question.id] = "Oui ou non attendu";
    if (question.kind === "single" && (typeof v !== "string" || !question.options?.some((o) => o.value === v))) errors[question.id] = "Choix invalide";
    if (question.kind === "multiple" && (!Array.isArray(v) || v.some((x) => !question.options?.some((o) => o.value === x)))) errors[question.id] = "Choix invalide";
    if ((question.kind === "text" || question.kind === "longtext") && (typeof v !== "string" || v.length > 4000)) errors[question.id] = "Texte trop long";
  }
  return errors;
}

/** Ne conserve que les réponses aux questions visibles et connues (pas de champ arbitraire stocké). */
export function cleanAnswers(q: Questionnaire, answers: Answers): Answers {
  const out: Answers = {};
  for (const question of visibleQuestions(q, answers)) {
    const v = answers[question.id];
    if (v !== undefined && v !== "") out[question.id] = v;
  }
  return out;
}

// ───────────── Socle commun de qualification (Agent CONCIERGE) ─────────────
const CORE: Question[] = [
  { id: "need", label: "Quel est le besoin principal ?", kind: "single", required: true, options: opt(
    ["comprendre", "Comprendre la situation et les risques (diagnostic)"],
    ["cadrer", "Être conseillé et définir une stratégie de protection"],
    ["formaliser", "Formaliser le projet (dossier, cahier des charges)"],
    ["comparer", "Comparer des devis ou des prestataires"],
    ["suivre", "Piloter la réalisation d'un projet déjà décidé"],
    ["ponctuel", "Obtenir un avis ou un appui ponctuel"],
    ["visualiser", "Visualiser des aménagements avant de décider"],
  ) },
  { id: "otherNeeds", label: "Autres besoins éventuels", kind: "multiple", options: opt(
    ["comprendre", "Diagnostic"], ["cadrer", "Conseil / stratégie"], ["formaliser", "Dossier / cahier des charges"],
    ["comparer", "Comparaison de devis"], ["suivre", "Pilotage de la réalisation"], ["visualiser", "Visualisation des aménagements"],
  ) },
  { id: "context", label: "Contexte et situation actuelle", kind: "longtext" },
  { id: "objectives", label: "Objectifs poursuivis", kind: "longtext" },
  { id: "constraints", label: "Contraintes (techniques, juridiques, organisationnelles, de calendrier)", kind: "longtext" },
  { id: "hasQuotes", label: "Disposez-vous déjà de devis ou de propositions de fournisseurs ?", kind: "boolean" },
  { id: "quotesCount", label: "Combien de devis ?", kind: "number", showIf: { question: "hasQuotes", equals: true } },
  { id: "complexity", label: "Complexité estimée du projet", kind: "single", options: opt(["simple", "Simple (un site, un besoin)"], ["moderate", "Intermédiaire"], ["complex", "Complexe (plusieurs sites, parties prenantes ou enjeux)"]) },
  { id: "budget", label: "Budget indicatif du projet de protection", kind: "single", options: opt(["unknown", "Je ne sais pas"], ["lt5k", "Moins de 5 000 €"], ["5to20k", "5 000 à 20 000 €"], ["gt20k", "Plus de 20 000 €"]) },
  { id: "followUp", label: "Souhaitez-vous un suivi pendant la réalisation ?", kind: "boolean" },
  { id: "docs", label: "Documents disponibles", kind: "multiple", options: opt(["plans", "Plans"], ["photos", "Photographies"], ["equipment", "Liste des équipements existants"], ["incidents", "Historique d'incidents"]) },
];

const SPECIFIC: Record<Clientele, Question[]> = {
  business: [
    { id: "siteType", label: "Type de site", kind: "single", options: opt(["office", "Bureaux"], ["industrial", "Site industriel"], ["logistics", "Logistique / entrepôt"], ["other", "Autre"]) },
    { id: "headcount", label: "Effectif présent sur site", kind: "number" },
    { id: "multiSite", label: "Plusieurs sites concernés ?", kind: "boolean" },
    { id: "siteCount", label: "Nombre de sites", kind: "number", showIf: { question: "multiSite", equals: true } },
    { id: "existingSystems", label: "Dispositifs existants (contrôle d'accès, vidéosurveillance, alarme…)", kind: "longtext", sensitive: true },
  ],
  retail: [
    { id: "shopType", label: "Type d'établissement", kind: "single", options: opt(["shop", "Boutique"], ["restaurant", "Restaurant"], ["network", "Réseau de points de vente"]) },
    { id: "theft", label: "Êtes-vous confronté à des vols ?", kind: "boolean" },
    { id: "theftDetails", label: "Fréquence et nature des vols constatés", kind: "longtext", showIf: { question: "theft", equals: true } },
    { id: "aggression", label: "Des agressions ou menaces envers le personnel ont-elles eu lieu ?", kind: "boolean", sensitive: true },
    { id: "existingSystems", label: "Équipements existants", kind: "longtext", sensitive: true },
  ],
  residential: [
    { id: "homeType", label: "Type de logement", kind: "single", options: opt(["house", "Maison"], ["apartment", "Appartement"], ["secondary", "Résidence secondaire"]) },
    { id: "occupants", label: "Nombre d'occupants", kind: "number" },
    { id: "incident", label: "Un cambriolage ou une tentative a-t-il eu lieu ?", kind: "boolean" },
    { id: "extWork", label: "Travaux d'aménagement extérieur envisagés ?", kind: "boolean" },
    { id: "existingSystems", label: "Alarme, caméras, éclairage existants", kind: "longtext", sensitive: true },
  ],
  executive: [
    { id: "role", label: "Fonction", kind: "text" },
    { id: "exposure", label: "Niveau d'exposition publique", kind: "single", sensitive: true, options: opt(["low", "Faible"], ["medium", "Modéré"], ["high", "Élevé"]) },
    { id: "scope", label: "Périmètre souhaité", kind: "multiple", options: opt(["office", "Environnement professionnel"], ["home", "Domicile"], ["family", "Famille"], ["privacy", "Confidentialité"]) },
    { id: "specialistsOk", label: "Accord pour une orientation vers des prestataires spécialisés ?", kind: "boolean" },
  ],
  private: [
    { id: "profile", label: "Contexte de la demande (en vos propres termes)", kind: "longtext", sensitive: true },
    { id: "scope", label: "Périmètre souhaité", kind: "multiple", options: opt(["privacy", "Vie privée"], ["home", "Domicile"], ["family", "Environnement familial"]) },
    { id: "specialistsOk", label: "Accord pour une orientation vers des professionnels habilités ?", kind: "boolean" },
  ],
};

const TITLES: Record<Clientele, string> = {
  business: "Questionnaire entreprise", retail: "Questionnaire commerce", residential: "Questionnaire particulier",
  executive: "Questionnaire dirigeant", private: "Questionnaire VIP",
};

export function qualificationQuestionnaire(clientele: Clientele): Questionnaire {
  return {
    key: `qualification-${clientele}`,
    title: TITLES[clientele],
    audience: clientele,
    // Les clientèles EXECUTIVE/PRIVATE n'ont jamais de questionnaire public.
    isPublic: clientele !== "executive" && clientele !== "private",
    questions: [...CORE, ...SPECIFIC[clientele]],
  };
}

// ───────────── Autres questionnaires intégrés ─────────────
export const OTHER_QUESTIONNAIRES: Questionnaire[] = [
  {
    key: "analyse-devis", title: "Questionnaire d'analyse de devis", isPublic: false,
    questions: [
      { id: "supplier", label: "Fournisseur", kind: "text", required: true },
      { id: "scopeClear", label: "Le périmètre des prestations est-il clairement décrit ?", kind: "boolean" },
      { id: "warranty", label: "Durée de garantie indiquée (mois)", kind: "number" },
      { id: "subscription", label: "Abonnement ou engagement récurrent ?", kind: "boolean" },
      { id: "subscriptionDetails", label: "Durée et conditions de l'engagement", kind: "longtext", showIf: { question: "subscription", equals: true } },
      { id: "maintenance", label: "Maintenance incluse ?", kind: "boolean" },
      { id: "missing", label: "Informations manquantes", kind: "longtext" },
    ],
  },
  {
    key: "suivi", title: "Questionnaire de suivi", isPublic: false,
    questions: [
      { id: "progress", label: "Avancement de la réalisation", kind: "single", required: true, options: opt(["notStarted", "Non démarrée"], ["inProgress", "En cours"], ["done", "Terminée"]) },
      { id: "issues", label: "Difficultés rencontrées ?", kind: "boolean" },
      { id: "issuesDetails", label: "Détail des difficultés", kind: "longtext", showIf: { question: "issues", equals: true } },
      { id: "satisfaction", label: "Le résultat correspond-il aux préconisations validées ?", kind: "single", options: opt(["yes", "Oui"], ["partly", "Partiellement"], ["no", "Non"]) },
    ],
  },
  {
    key: "apres-incident", title: "Questionnaire après incident", isPublic: false,
    questions: [
      { id: "date", label: "Date de l'incident", kind: "text", required: true },
      { id: "nature", label: "Nature de l'incident", kind: "longtext", required: true, sensitive: true },
      { id: "authorities", label: "Les autorités ont-elles été informées ?", kind: "boolean" },
      { id: "injuries", label: "Des personnes ont-elles été blessées ?", kind: "boolean", sensitive: true },
      { id: "evidence", label: "Éléments disponibles (images, témoignages)", kind: "multiple", options: opt(["video", "Enregistrements vidéo"], ["witness", "Témoignages"], ["report", "Dépôt de plainte"]) },
    ],
  },
];

export function allQuestionnaires(): Questionnaire[] {
  return [...(["business", "retail", "residential", "executive", "private"] as const).map(qualificationQuestionnaire), ...OTHER_QUESTIONNAIRES];
}
