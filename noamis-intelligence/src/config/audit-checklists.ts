import type { Clientele } from "./universes";

/** Points de contrôle (QUESTIONS à poser / à vérifier sur place) — jamais des constats. */
export interface ChecklistSection {
  title: string;
  points: string[];
}

const COMMON: ChecklistSection[] = [
  { title: "Contexte et organisation", points: [
    "Qui est responsable de la sûreté, et de quoi exactement ?",
    "Quels sont les objectifs de protection déclarés (personnes, biens, informations, continuité) ?",
    "Quelles contraintes (réglementaires, assurantielles, budgétaires, de calendrier) ont été exprimées ?",
  ] },
  { title: "Périmètre et accès", points: [
    "Quels sont les points d'accès, et qui les utilise (personnel, public, prestataires) ?",
    "Comment les clés, badges ou codes sont-ils attribués et retirés ?",
    "Le périmètre à protéger est-il clairement délimité ?",
  ] },
  { title: "Dispositifs existants", points: [
    "Quels dispositifs sont installés (accès, vidéosurveillance, alarme, éclairage) ? À vérifier : fonctionnement réel, maintenance, documentation.",
    "Qui reçoit et traite les alertes ?",
    "Les dispositifs répondent-ils aux besoins exprimés ? (à qualifier après visite)",
  ] },
  { title: "Procédures et personnel", points: [
    "Existe-t-il des consignes écrites (ouverture, fermeture, incident) ? Sont-elles connues et appliquées ?",
    "Le personnel est-il informé et formé ?",
  ] },
  { title: "Historique d'incidents", points: [
    "Quels incidents ont eu lieu (nature, fréquence, dates) ? Sources : déclaration, registre, plainte.",
    "Quelles mesures ont été prises après chaque incident ?",
  ] },
  { title: "Documents à collecter", points: ["Plans", "Photographies autorisées", "Liste des équipements", "Contrats de maintenance et de télésurveillance", "Procédures internes"] },
];

const SPECIFIC: Record<Clientele, ChecklistSection> = {
  business: { title: "Spécificités entreprise / site", points: ["Flux de livraison et de visiteurs", "Zones à accès restreint", "Plan de continuité d'activité existant ?", "Sites multiples : cohérence entre sites"] },
  retail: { title: "Spécificités commerce", points: ["Zones de vente à faible visibilité", "Procédures d'encaissement et de fermeture", "Gestion des démarques inconnues (déclaré, à documenter)", "Formation du personnel à la gestion des situations conflictuelles"] },
  residential: { title: "Spécificités domicile", points: ["Accès extérieurs et ouvrants", "Occupation habituelle et périodes d'absence (information sensible : recueillir avec prudence)", "Éclairage extérieur et visibilité depuis le voisinage", "Organisation familiale (enfants, personnes fragiles)"] },
  executive: { title: "Spécificités dirigeant (confidentiel)", points: ["Niveau d'exposition publique déclaré", "Séparation des environnements professionnel et personnel", "Confidentialité des informations personnelles et des déplacements (principes seulement)", "Orientation vers prestataires spécialisés si le besoin dépasse le conseil"] },
  private: { title: "Spécificités personne exposée (confidentiel)", points: ["Besoins exprimés par la personne, dans ses propres termes", "Protection de la vie privée et des données personnelles", "Environnement familial", "Orientation vers professionnels habilités ; aucune organisation opérationnelle produite par NOAMIS"] },
};

export function auditChecklist(clientele: Clientele): ChecklistSection[] {
  return [...COMMON.slice(0, 3), SPECIFIC[clientele], ...COMMON.slice(3)];
}

export const OBSERVATION_KINDS = [
  { value: "observed_fact", label: "Fait observé" },
  { value: "declared", label: "Information déclarée" },
  { value: "hypothesis", label: "Hypothèse" },
  { value: "missing", label: "Information manquante" },
  { value: "to_verify", label: "Point à vérifier" },
] as const;
