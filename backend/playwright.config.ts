import { defineConfig, devices } from "@playwright/test";
import { fileURLToPath } from "node:url";

const frontendDirectory = fileURLToPath(
  new URL("../frontend", import.meta.url),
);

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",

  fullyParallel: false,
  workers: 1,
  retries: 0,

  timeout: 90_000,

  expect: {
    timeout: 15_000,
  },

  reporter: [
    ["list"],
    ["html", {
      open: "never",
      outputFolder: "playwright-report",
    }],
  ],

  outputDir: "test-results",

  use: {
    baseURL: "http://127.0.0.1:5517",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],

  webServer: [
    {
      command: "node --import tsx tests/e2e/start-api.ts",
      url: "http://127.0.0.1:5501/api/v1/health",
      timeout: 60_000,
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --config vite.e2e.config.ts",
      cwd: frontendDirectory,
      url: "http://127.0.0.1:5517",
      timeout: 60_000,
      reuseExistingServer: false,
    },
  ],
});
