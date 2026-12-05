import { defineConfig } from "vitest/config";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)), "server-only": fileURLToPath(new URL("./tests/fixtures/server-only.ts", import.meta.url)) } },
  test: { environment: "node", include: ["tests/ai-live/**/*.test.ts"], testTimeout: 65_000, fileParallelism: false, maxWorkers: 1 },
});
