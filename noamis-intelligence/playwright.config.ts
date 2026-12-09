import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: "http://localhost:3100",
    trace: "off",
    // Navigateur préinstallé dans l'environnement de développement (sinon : navigateur Playwright par défaut).
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  webServer: {
    command: "npm run build && npx next start -p 3100",
    url: "http://localhost:3100/connexion",
    reuseExistingServer: true,
    timeout: 240_000,
    env: { NOAMIS_DEMO_MODE: "true" },
  },
});
