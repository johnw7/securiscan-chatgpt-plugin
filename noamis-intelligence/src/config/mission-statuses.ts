export const MISSION_STATUSES = [
  "nouveau_prospect",
  "qualification",
  "proposition_accompagnement",
  "mission_acceptee",
  "collecte_documentaire",
  "audit",
  "analyse",
  "conception",
  "validation_preconisations",
  "simulation_visuelle",
  "preparation_documentaire",
  "validation_finale",
  "livraison",
  "suivi",
  "cloture",
] as const;
export type MissionStatus = (typeof MISSION_STATUSES)[number];

export const STATUS_LABELS: Record<MissionStatus, string> = {
  nouveau_prospect: "Nouveau prospect",
  qualification: "Qualification",
  proposition_accompagnement: "Proposition d’accompagnement",
  mission_acceptee: "Mission acceptée",
  collecte_documentaire: "Collecte documentaire",
  audit: "Audit",
  analyse: "Analyse",
  conception: "Conception",
  validation_preconisations: "Validation des préconisations",
  simulation_visuelle: "Simulation visuelle",
  preparation_documentaire: "Préparation documentaire",
  validation_finale: "Validation finale",
  livraison: "Livraison",
  suivi: "Suivi",
  cloture: "Clôture",
};

/** Étapes de validation humaine. `validation_finale` et `livraison` : validateur/admin ;
 *  `validation_preconisations` l'est aussi pour les missions EXECUTIVE / PRIVATE. */
export const VALIDATOR_GATED: readonly MissionStatus[] = ["validation_finale", "livraison"];
export const SENSITIVE_EXTRA_GATED: readonly MissionStatus[] = ["validation_preconisations"];
