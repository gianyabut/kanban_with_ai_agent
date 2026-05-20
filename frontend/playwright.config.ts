import { defineConfig, devices } from "@playwright/test";

const runAgainstDocker = process.env.E2E_DOCKER === "1";
const baseURL = runAgainstDocker
  ? (process.env.BASE_URL ?? "http://127.0.0.1:8000")
  : "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./tests",
  globalSetup: runAgainstDocker ? undefined : "./e2e/global-setup.ts",
  workers: 1,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  webServer: runAgainstDocker
    ? undefined
    : {
        command: "npm run dev:stack",
        url: "http://127.0.0.1:3000",
        reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
        timeout: 120_000,
      },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
