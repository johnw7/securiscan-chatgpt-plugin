import { expect, test, type Page } from "@playwright/test";

async function enter(page: Page, role: string) {
  await page.goto("/connexion");
  await page.selectOption("#role", role);
  await page.getByRole("button", { name: "Entrer en mode démonstration" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"));
}

test("un visiteur non connecté est redirigé vers la connexion", async ({ page }) => {
  await page.goto("/clients");
  await expect(page).toHaveURL(/\/connexion$/);
  await expect(page.getByText("La sécurité se conçoit avant de s’acheter.")).toBeVisible();
});

test("le mode démonstration est clairement identifié", async ({ page }) => {
  await enter(page, "consultant");
  await expect(page.getByRole("status")).toContainText("MODE DÉMONSTRATION");
  await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();
});

test("le tableau de bord affiche des indicateurs et marque les modules non disponibles", async ({ page }) => {
  await enter(page, "consultant");
  await expect(page.getByTestId("kpi-active")).toBeVisible();
  await expect(page.getByText("Disponible en Phase 5")).toBeVisible();
  await page.selectOption("#f-clientele", "retail");
  await page.getByRole("button", { name: "Appliquer" }).click();
  await expect(page).toHaveURL(/clientele=retail/);
});

test("création d'un client puis d'une mission, parcours Kanban", async ({ page }) => {
  await enter(page, "consultant");
  await page.goto("/clients/nouveau");
  await page.getByRole("button", { name: "Créer la fiche" }).click();
  await expect(page.getByText("Nom requis").first()).toBeVisible(); // validation côté formulaire
  await page.fill("#displayName", "Cabinet Test E2E");
  await page.fill("#companyName", "Cabinet Test E2E SAS");
  await page.getByRole("button", { name: "Créer la fiche" }).click();
  await expect(page.getByRole("heading", { name: "Cabinet Test E2E" })).toBeVisible();

  await page.getByRole("link", { name: /Nouvelle mission/ }).click();
  await page.fill("#title", "Mission E2E");
  await page.getByRole("button", { name: "Créer la mission" }).click();
  await expect(page.getByRole("heading", { name: "Mission E2E" })).toBeVisible();
  await expect(page.getByTestId("journey").locator("li[aria-current=step]")).toContainText("Nouveau prospect");

  await page.selectOption("main select", "audit");
  await expect(page.getByTestId("journey").locator("li[aria-current=step]")).toContainText("Audit");
});

test("kanban et vue tableau affichent les 15 étapes / les missions", async ({ page }) => {
  await enter(page, "consultant");
  await page.goto("/missions");
  await expect(page.getByTestId("kanban").locator("section")).toHaveCount(15);
  await page.getByRole("link", { name: "Tableau", exact: true }).click();
  await expect(page.getByRole("table")).toBeVisible();
});

test("un consultant ne peut pas passer une mission en validation finale (refus serveur)", async ({ page }) => {
  await enter(page, "consultant");
  await page.goto("/missions?view=table");
  const select = page.locator("tbody tr", { hasText: "NOA-2026-001" }).locator("select");
  await select.selectOption("validation_finale");
  await expect(page.locator("p[role=alert]")).toContainText("réservée à un validateur");
});

test("un validateur peut valider", async ({ page }) => {
  await enter(page, "validator");
  await page.goto("/missions?view=table");
  const row = page.locator("tbody tr", { hasText: "NOA-2026-003" });
  await row.locator("select").selectOption("validation_finale");
  await expect(row.locator("select")).toHaveValue("validation_finale");
});

test("un collaborateur sans habilitation ne voit pas les missions EXECUTIVE / PRIVATE", async ({ page }) => {
  await enter(page, "collaborator");
  await page.goto("/missions?view=table");
  await expect(page.getByText("Exposition professionnelle et personnelle")).toHaveCount(0);
  await expect(page.getByText("Qualification confidentielle")).toHaveCount(0);
  await expect(page.getByText("Diagnostic de sûreté du site industriel")).toBeVisible();
  // accès direct par URL : 404, sans révéler l'existence
  await page.goto("/missions/00000000-0000-4000-8000-0000000000d5");
  await expect(page.getByText("Page introuvable")).toBeVisible();
});

test("un client voit uniquement ses missions et n'accède pas au tableau de bord", async ({ page }) => {
  await enter(page, "client");
  await expect(page).toHaveURL(/\/missions/);
  await page.goto("/missions?view=table");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await expect(page.getByText("Prévention des vols")).toHaveCount(0); // mission d'un autre client
  await page.goto("/clients");
  await expect(page.getByText("Accès réservé au personnel NOAMIS")).toBeVisible();
  await page.goto("/journal");
  await expect(page.getByText("Page introuvable")).toBeVisible();
});

test("les données d'une autre organisation sont inaccessibles par URL", async ({ page }) => {
  await enter(page, "admin");
  await page.goto("/missions/00000000-0000-4000-8000-0000000000df");
  await expect(page.getByText("Page introuvable")).toBeVisible();
  await page.goto("/clients/00000000-0000-4000-8000-0000000000c9");
  await expect(page.getByText("Page introuvable")).toBeVisible();
});

test("le journal d'activité est réservé aux administrateurs et trace les actions", async ({ page }) => {
  await enter(page, "admin");
  await page.goto("/journal");
  await expect(page.getByRole("heading", { name: "Journal d’activité" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "login" }).first()).toBeVisible();
});

test("un module non encore développé le déclare honnêtement", async ({ page }) => {
  await enter(page, "consultant");
  await page.goto("/studio-video");
  await expect(page.getByText(/Non disponible — prévu en phase 5/)).toBeVisible();
  await page.goto("/module-inexistant");
  await expect(page.getByText("Page introuvable")).toBeVisible();
});

test("les cinq univers sont présentés, avec garde-fous pour EXECUTIVE et PRIVATE", async ({ page }) => {
  await enter(page, "consultant");
  await page.goto("/univers");
  for (const n of ["BUSINESS", "RETAIL", "RESIDENTIAL", "EXECUTIVE", "PRIVATE"]) await expect(page.getByRole("heading", { name: `NOAMIS ${n} AI` })).toBeVisible();
  await page.goto("/univers/private");
  await expect(page.getByText("Validation humaine renforcée").first()).toBeVisible();
});

test("bascule du thème clair / sombre", async ({ page }) => {
  await enter(page, "consultant");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: /thème clair/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("en-têtes de sécurité et santé sans fuite de configuration", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  const body = await res.json();
  expect(Object.keys(body).sort()).toEqual(["demo", "status", "supabase"]);
});

test.describe("phase 2 — intelligence métier", () => {
  test("qualification : questions conditionnelles, enregistrement et recommandation", async ({ page }) => {
    await enter(page, "consultant");
    await page.goto("/qualification");
    await page.getByTestId("mission-picker").getByRole("link").first().click();
    await expect(page.getByTestId("recommendation")).toBeVisible();
    await page.getByRole("button", { name: "Enregistrer la qualification" }).click();
    await expect(page.getByRole("alert").first()).toBeVisible(); // champs obligatoires signalés par le serveur
  });

  test("risques : un risque non évalué est affiché « Non évalué » et ne se valide pas", async ({ page }) => {
    await enter(page, "consultant");
    await page.goto("/risques");
    await page.getByTestId("mission-picker").getByRole("link").first().click();
    await expect(page.getByTestId("matrix")).toBeVisible();
    await page.fill("#d-n", "Risque d’intrusion nocturne à documenter");
    await page.getByRole("button", { name: "Ajouter le risque" }).click();
    const risk = page.getByTestId("risk").filter({ hasText: "intrusion nocturne" });
    await expect(risk).toBeVisible();
    await expect(risk.locator("span", { hasText: /^Non évalué$/ })).toBeVisible();
    await risk.getByRole("button", { name: "Valider (consultant)" }).click();
    await expect(risk.getByRole("alert")).toContainText("non évalué");
  });

  test("conception : un consultant ne peut pas valider un scénario", async ({ page }) => {
    await enter(page, "consultant");
    await page.goto("/conception");
    await page.getByTestId("mission-picker").getByRole("link").first().click();
    const essential = page.getByTestId("scenario-essential");
    await essential.getByLabel("Objectifs").fill("Maîtriser les accès au site");
    await essential.getByRole("button", { name: /Enregistrer/ }).click();
    await expect(essential.getByText("Validation réservée")).toBeVisible();
  });

  test("assistant : indisponibilité de l'IA clairement indiquée, recommandation sans IA", async ({ page }) => {
    await enter(page, "consultant");
    await page.goto("/assistant");
    await expect(page.getByText("Aucun fournisseur d’IA configuré et approuvé")).toBeVisible();
    await page.fill("#message", "Prépare un Dossier de Sûreté");
    await page.getByRole("button", { name: "Envoyer à NOAMIS CORE" }).click();
    await expect(page.getByTestId("core-reply")).toContainText("phase 3");
  });

  test("paramètres IA : réservés aux administrateurs", async ({ page }) => {
    await enter(page, "consultant");
    const res = await page.goto("/parametres-ia");
    expect(res?.status()).toBe(404);
    await page.goto("/connexion");
  });

  test("un client n'accède à aucun module d'étude", async ({ page }) => {
    await enter(page, "client");
    for (const path of ["/qualification", "/risques", "/audits", "/conception", "/assistant"]) {
      const res = await page.goto(path);
      expect([404, 403]).toContain(res?.status());
    }
  });
});
