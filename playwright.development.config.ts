import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";
import { loadDevelopmentEnvironment } from "./tests/development-env";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
loadDevelopmentEnvironment();
// These are only test-process settings; no production variables are changed.
process.env.APP_ORIGIN = "http://127.0.0.1:3000";
process.env.ADAPTIVE_DEV_SCENARIOS = "true";
export default defineConfig({
  testDir: "./tests/live-browser", workers: 1, fullyParallel: false, retries: 0,
  timeout: 120_000, expect: { timeout: 20_000 }, reporter: "list",
  use: { channel: process.env.PLAYWRIGHT_CHANNEL || "chromium", baseURL: "http://127.0.0.1:3000", trace: "off", screenshot: "off", video: "off" },
  projects: [{ name: "desktop-development", use: { ...devices["Desktop Chrome"] } }, { name: "mobile-development", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } }],
  webServer: { command: "npm run start -- --hostname 127.0.0.1", url: "http://127.0.0.1:3000", reuseExistingServer: false, timeout: 60_000 },
});
