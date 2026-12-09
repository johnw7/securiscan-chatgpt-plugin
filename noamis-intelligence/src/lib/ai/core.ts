// NOAMIS CORE — routage des demandes du consultant vers les agents ou fonctions disponibles.
import type { AgentId } from "./agents";

export type CoreTarget = AgentId | "recommendation";

export interface Intent {
  id: string;
  label: string;
  /** Agent ou fonction cible lorsqu'elle est disponible. */
  target?: CoreTarget;
  /** Phase de livraison si la cible n'existe pas encore. */
  phase?: number;
  needsMission: boolean;
  /** Opération sensible : le résultat est un brouillon soumis à validation avant tout usage externe. */
  sensitive: boolean;
}

const I = (id: string, label: string, o: Partial<Intent> & { needsMission?: boolean }): Intent => ({ id, label, needsMission: true, sensitive: false, ...o });

// Ordre significatif : les motifs les plus spécifiques d'abord.
const ROUTES: { re: RegExp; intent: Intent }[] = [
  { re: /(storyboard|vid[ée]o|script.*vid)/i, intent: I("storyboard", "Préparer le storyboard de la vidéo client", { phase: 5, sensitive: true }) },
  { re: /(simulation|visualis|rendu|avant.?apr[èe]s)/i, intent: I("simulation", "Créer une simulation visuelle du projet validé", { phase: 4, sensitive: true }) },
  { re: /(compar\w*).*(devis|offres?|prestataires?)|(devis).*(compar|analys)/i, intent: I("quotes", "Comparer des devis", { phase: 6 }) },
  { re: /(dossier de s[ûu]ret[ée])/i, intent: I("dossier", "Préparer un Dossier de Sûreté", { phase: 3, sensitive: true }) },
  { re: /(cahier des charges)/i, intent: I("specification", "Générer le cahier des charges", { phase: 3, sensitive: true }) },
  { re: /(budget)/i, intent: I("budget", "Préparer un budget prévisionnel", { phase: 3, sensitive: true }) },
  { re: /(sc[ée]nario|trois niveaux|essentiel.*renforc)/i, intent: I("scenarios", "Proposer trois scénarios de protection", { target: "architect", sensitive: true }) },
  { re: /(quel(le)?s?\s+(accompagnement|offre|formule)|recommand\w+\s+(commercial|d.accompagnement))/i, intent: I("recommendation", "Déterminer l'accompagnement à proposer", { target: "recommendation" }) },
  { re: /(question\w*.*qualification|qualification.*question|qualifi)/i, intent: I("qualification", "Préparer les questions de qualification", { target: "concierge" }) },
  { re: /(audit|checklist|visite|grille d.observation)/i, intent: I("audit", "Préparer un audit", { target: "auditor" }) },
  { re: /(analys\w+|synth[èe]se|r[ée]sum\w+|bilan).*(dossier|mission|client)|(dossier|mission|client).*(analys|synth[èe]se)/i, intent: I("analysis", "Analyser le dossier / synthèse de mission", { target: "analyst" }) },
];

export const UNKNOWN_INTENT: Intent = { id: "unknown", label: "Demande non reconnue", needsMission: false, sensitive: false };

export function routeIntent(message: string): Intent {
  return ROUTES.find((r) => r.re.test(message))?.intent ?? UNKNOWN_INTENT;
}
