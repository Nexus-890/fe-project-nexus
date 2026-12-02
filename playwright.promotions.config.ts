import { defineConfig } from "@playwright/test";
import backoffice from "./playwright.backoffice.config";
process.env.NEXUS_PROMOTIONS_TEST = "true";
const server = Array.isArray(backoffice.webServer) ? backoffice.webServer : [backoffice.webServer!];
export default defineConfig({ ...backoffice, webServer: server.map((entry) => entry.env?.NEXUS_TEST_DIST_DIR ? { ...entry, env: { ...entry.env, NEXT_PUBLIC_ACCOUNT_EXTENSIONS_ENABLED: "false" } } : entry), use: { ...backoffice.use, trace: "retain-on-failure" }, testMatch: /promotions\.spec\.ts/, outputDir: "test-results/promotions", timeout: 90_000 });
