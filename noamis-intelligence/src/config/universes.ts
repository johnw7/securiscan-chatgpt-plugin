export const CLIENTELES = ["business", "retail", "residential", "executive", "private"] as const;
export type Clientele = (typeof CLIENTELES)[number];

export interface Universe {
  slug: Clientele;
  name: string;
  label: string;
  audience: string;
  summary: string;
  features: string[];
  /** Missions de cette clientèle : habilitation + validation renforcée. */
  sensitive: boolean;
  safeguards: string[];
}

export const UNIVERSES: Record<Clientele, Universe> = {
  business: {
    slug: "business",
    name: "NOAMIS BUSINESS AI",
    label: "Business",
    audience: "Entreprises, bureaux, sites industriels, infrastructures et organisations",
    summary: "Sûreté des organisations : analyse des besoins, des accès et des dispositifs, jusqu’au cahier des charges.",
    features: [
      "Analyse des besoins de sûreté",
      "Protection des collaborateurs",
      "Protection des bâtiments",
      "Analyse des accès",
      "Évaluation des dispositifs existants",
      "Organisation de la sûreté",
      "Analyse des besoins en vidéosurveillance",
      "Analyse des besoins en prestations de sécurité",
      "Préparation des cahiers des charges",
      "Maîtrise des investissements",
      "Continuité d’activité",
    ],
    sensitive: false,
    safeguards: [],
  },
  retail: {
    slug: "retail",
    name: "NOAMIS RETAIL AI",
    label: "Retail",
    audience: "Commerces, boutiques, restaurants, établissements et réseaux commerciaux",
    summary: "Prévention des vols et protection des équipes et des espaces de vente.",
    features: [
      "Prévention des vols",
      "Protection des marchandises",
      "Protection des collaborateurs",
      "Sécurité des espaces commerciaux",
      "Analyse des équipements existants",
      "Prévention des agressions",
      "Organisation des procédures",
      "Comparaison des solutions",
      "Préparation des projets de protection",
    ],
    sensitive: false,
    safeguards: [],
  },
  residential: {
    slug: "residential",
    name: "NOAMIS RESIDENTIAL AI",
    label: "Residential",
    audience: "Particuliers, familles, propriétaires et résidents",
    summary: "Protection du domicile et de la famille : accès, alarmes, vidéosurveillance, éclairage.",
    features: [
      "Analyse des besoins résidentiels",
      "Protection du domicile",
      "Protection de la famille",
      "Prévention des intrusions",
      "Analyse des accès et équipements",
      "Conseil en alarmes",
      "Conseil en vidéosurveillance",
      "Conseil en éclairage",
      "Conseil en protection physique",
      "Simulation des aménagements",
      "Préparation des dossiers résidentiels",
    ],
    sensitive: false,
    safeguards: [],
  },
  executive: {
    slug: "executive",
    name: "NOAMIS EXECUTIVE AI",
    label: "Executive",
    audience: "Dirigeants, chefs d’entreprise, cadres et décideurs",
    summary: "Exposition professionnelle et personnelle des décideurs, confidentialité et orientation vers les prestataires spécialisés.",
    features: [
      "Analyse de l’exposition professionnelle et personnelle",
      "Protection de l’environnement professionnel",
      "Protection du domicile",
      "Protection familiale",
      "Confidentialité",
      "Prévention des risques liés à l’exposition",
      "Évaluation des besoins de protection",
      "Orientation vers les prestataires spécialisés",
    ],
    sensitive: true,
    safeguards: [
      "Accès réservé au personnel habilité (habilitation nominative)",
      "Validation humaine renforcée avant toute étape de validation",
      "Aucun plan opérationnel sensible produit automatiquement",
      "Aucune transmission externe sans autorisation explicite",
    ],
  },
  private: {
    slug: "private",
    name: "NOAMIS PRIVATE AI",
    label: "Private",
    audience: "VIP, personnalités publiques et personnes exposées",
    summary: "Qualification confidentielle et protection de la vie privée, orientation vers les professionnels habilités.",
    features: [
      "Qualification confidentielle",
      "Analyse individualisée des besoins",
      "Prévention des menaces",
      "Protection de la vie privée",
      "Évaluation des besoins de protection personnelle",
      "Protection de l’environnement familial",
      "Orientation vers les professionnels habilités",
      "Préparation des dossiers confidentiels",
    ],
    sensitive: true,
    safeguards: [
      "Accès réservé au personnel habilité (habilitation nominative)",
      "Validation humaine renforcée avant toute étape de validation",
      "Aucun plan de protection rapprochée ni information de contournement produits automatiquement",
      "Aucune transmission externe sans autorisation explicite",
    ],
  },
};

export const UNIVERSE_LIST = CLIENTELES.map((c) => UNIVERSES[c]);
export const isSensitiveClientele = (c: Clientele) => UNIVERSES[c].sensitive;
