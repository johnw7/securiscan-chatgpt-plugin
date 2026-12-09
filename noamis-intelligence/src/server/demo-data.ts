// DONNÉES ENTIÈREMENT FICTIVES — mode démonstration uniquement.
// Numéros dans les plages réservées à la fiction (01 99 00 xx xx), e-mails en `.example`.
import type { Actor, Role } from "@/lib/permissions";
import type { Client, Mission, Risk } from "./repo/types";

export const DEMO_ORG_ID = "00000000-0000-4000-8000-0000000000a1";
export const OTHER_ORG_ID = "00000000-0000-4000-8000-0000000000a2";

const id = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
export const CLIENT_IDS = { c1: id(0xc1), c2: id(0xc2), c3: id(0xc3), c4: id(0xc4), c5: id(0xc5), c6: id(0xc6), c7: id(0xc7), other: id(0xc9) };

export const DEMO_USERS: Record<Exclude<Role, "super_admin">, Actor> = {
  admin: { userId: id(0x11), orgId: DEMO_ORG_ID, role: "admin", name: "Alex Admin (démo)", sensitiveClearance: true, clientId: null, demo: true },
  consultant: { userId: id(0x12), orgId: DEMO_ORG_ID, role: "consultant", name: "Camille Consultante (démo)", sensitiveClearance: true, clientId: null, demo: true },
  collaborator: { userId: id(0x13), orgId: DEMO_ORG_ID, role: "collaborator", name: "Charlie Collaborateur (démo)", sensitiveClearance: false, clientId: null, demo: true },
  validator: { userId: id(0x14), orgId: DEMO_ORG_ID, role: "validator", name: "Valérie Validatrice (démo)", sensitiveClearance: true, clientId: null, demo: true },
  client: { userId: id(0x15), orgId: DEMO_ORG_ID, role: "client", name: "Représentant Client (démo)", sensitiveClearance: false, clientId: CLIENT_IDS.c1, demo: true },
};

const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

const c = (p: Partial<Client> & Pick<Client, "id" | "reference" | "displayName" | "clientele" | "kind">, days: number): Client => ({
  orgId: DEMO_ORG_ID,
  lifecycle: "client",
  createdAt: iso(days),
  updatedAt: iso(days),
  ...p,
});

export function seedClients(): Client[] {
  return [
    c({ id: CLIENT_IDS.c1, reference: "CLI-2026-001", kind: "company", displayName: "Direction Générale — Société Exemple Industrie", companyName: "Société Exemple Industrie (fictive)", email: "contact@exemple-industrie.example", phone: "01 99 00 10 01", city: "Lyon", clientele: "business" }, 120),
    c({ id: CLIENT_IDS.c2, reference: "CLI-2026-002", kind: "company", displayName: "Boutique Exemple Mode", companyName: "Boutique Exemple Mode (fictive)", email: "gerant@boutique-exemple.example", phone: "01 99 00 10 02", city: "Bordeaux", clientele: "retail" }, 90),
    c({ id: CLIENT_IDS.c3, reference: "CLI-2026-003", kind: "individual", displayName: "Famille Exemple-Martin (fictive)", email: "famille@exemple-martin.example", phone: "01 99 00 10 03", city: "Nantes", clientele: "residential" }, 60),
    c({ id: CLIENT_IDS.c4, reference: "CLI-2026-004", kind: "individual", displayName: "Dirigeant Exemple A. (fictif)", email: "dirigeant@exemple.example", phone: "01 99 00 10 04", city: "Paris", clientele: "executive" }, 45),
    c({ id: CLIENT_IDS.c5, reference: "CLI-2026-005", kind: "individual", displayName: "Personnalité Exemple B. (fictive)", email: "contact-prive@exemple.example", phone: "01 99 00 10 05", city: "Neuilly-sur-Seine", clientele: "private" }, 30),
    c({ id: CLIENT_IDS.c6, reference: "CLI-2026-006", kind: "company", displayName: "Restaurant Exemple Gourmand", companyName: "Restaurant Exemple Gourmand (fictif)", email: "contact@resto-exemple.example", phone: "01 99 00 10 06", city: "Lille", clientele: "retail", lifecycle: "prospect" }, 10),
    c({ id: CLIENT_IDS.c7, reference: "CLI-2026-007", kind: "company", displayName: "Logistique Exemple SAS", companyName: "Logistique Exemple SAS (fictive)", email: "direction@logistique-exemple.example", phone: "01 99 00 10 07", city: "Marseille", clientele: "business", lifecycle: "prospect" }, 5),
    // Autre organisation : sert à démontrer l'isolation entre cabinets.
    { id: CLIENT_IDS.other, orgId: OTHER_ORG_ID, reference: "CLI-2026-001", kind: "company", displayName: "Client d'un autre cabinet (fictif)", clientele: "business", lifecycle: "client", createdAt: iso(20), updatedAt: iso(20) },
  ];
}

const m = (p: Partial<Mission> & Pick<Mission, "id" | "reference" | "clientId" | "title" | "clientele" | "status">, days: number): Mission => ({
  orgId: DEMO_ORG_ID,
  confidentiality: p.clientele === "executive" || p.clientele === "private" ? "strict" : "standard",
  createdAt: iso(days),
  updatedAt: iso(Math.max(0, days - 3)),
  ...p,
});

export function seedMissions(): Mission[] {
  const owner = { ownerId: DEMO_USERS.consultant.userId, ownerName: DEMO_USERS.consultant.name };
  return [
    m({ id: id(0xd1), reference: "NOA-2026-001", clientId: CLIENT_IDS.c1, clientele: "business", title: "Diagnostic de sûreté du site industriel", status: "audit", indicativeBudgetCents: 650_000, dueDate: inDays(12), ...owner }, 80),
    m({ id: id(0xd2), reference: "NOA-2026-002", clientId: CLIENT_IDS.c1, clientele: "business", title: "Cahier des charges — contrôle d'accès", status: "conception", dueDate: inDays(25), ...owner }, 50),
    m({ id: id(0xd3), reference: "NOA-2026-003", clientId: CLIENT_IDS.c2, clientele: "retail", title: "Prévention des vols — boutique centre-ville", status: "analyse", indicativeBudgetCents: 180_000, dueDate: inDays(6), ...owner }, 40),
    m({ id: id(0xd4), reference: "NOA-2026-004", clientId: CLIENT_IDS.c3, clientele: "residential", title: "Protection du domicile familial", status: "simulation_visuelle", dueDate: inDays(18), ...owner }, 35),
    m({ id: id(0xd5), reference: "NOA-2026-005", clientId: CLIENT_IDS.c4, clientele: "executive", title: "Exposition professionnelle et personnelle", status: "validation_preconisations", dueDate: inDays(9), ...owner }, 28),
    m({ id: id(0xd6), reference: "NOA-2026-006", clientId: CLIENT_IDS.c5, clientele: "private", title: "Qualification confidentielle", status: "qualification", ...owner }, 14),
    m({ id: id(0xd7), reference: "NOA-2026-007", clientId: CLIENT_IDS.c6, clientele: "retail", title: "Sécurité d'un restaurant", status: "nouveau_prospect" }, 8),
    m({ id: id(0xd8), reference: "NOA-2026-008", clientId: CLIENT_IDS.c7, clientele: "business", title: "Sûreté d'un entrepôt logistique", status: "proposition_accompagnement", indicativeBudgetCents: 920_000, dueDate: inDays(30), ...owner }, 4),
    m({ id: id(0xd9), reference: "NOA-2026-009", clientId: CLIENT_IDS.c2, clientele: "retail", title: "Procédures de fermeture de boutique", status: "livraison", dueDate: inDays(3), ...owner }, 100),
    m({ id: id(0xda), reference: "NOA-2026-010", clientId: CLIENT_IDS.c1, clientele: "business", title: "Suivi annuel des dispositifs", status: "suivi", ...owner }, 160),
    m({ id: id(0xdb), reference: "NOA-2025-011", clientId: CLIENT_IDS.c3, clientele: "residential", title: "Conseil en éclairage extérieur", status: "cloture" }, 200),
    {
      id: id(0xdf), orgId: OTHER_ORG_ID, reference: "NOA-2026-001", clientId: CLIENT_IDS.other, clientele: "business",
      title: "Mission d'un autre cabinet (fictive)", status: "audit", confidentiality: "standard", createdAt: iso(10), updatedAt: iso(9),
    },
  ];
}

/** Exemples FICTIFS de risques, dont un volontairement « non évalué » (information insuffisante). */
export function seedRisks(): Risk[] {
  const base = { orgId: DEMO_ORG_ID, missionId: id(0xd1), createdAt: iso(20) };
  return [
    { ...base, id: id(0xe1), description: "Accès non maîtrisé au quai de chargement en horaires décalés", source: "Visite du site (exemple fictif)", justification: "Exemple fictif : portail ouvert pendant les rotations déclarées par le client.", probability: 3, impact: 4, confidence: "medium", existingMeasures: "Surveillance visuelle par le personnel (déclaré)", proposedMeasures: "À étudier : contrôle des accès du quai" },
    { ...base, id: id(0xe2), description: "Protection des locaux techniques", source: "Entretien (exemple fictif)", probability: undefined, impact: undefined },
  ];
}
