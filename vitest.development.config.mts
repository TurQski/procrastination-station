import { defineConfig } from "vitest/config";
import { loadDevelopmentEnvironment } from "./tests/development-env";
loadDevelopmentEnvironment();
export default defineConfig({ test: { environment: "node", include: ["tests/integration/persistence.test.ts", "tests/development-database/**/*.test.ts"], testTimeout: 30_000, hookTimeout: 60_000, fileParallelism: false } });
