import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
vi.mock("node:fs", () => ({ existsSync: vi.fn(), readFileSync: vi.fn() }));
import { existsSync, readFileSync } from "node:fs";
import { loadDevelopmentEnvironment } from "../../tests/development-env";
const keys = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_TEST_USER_A_EMAIL", "SUPABASE_TEST_USER_A_PASSWORD", "SUPABASE_TEST_USER_B_EMAIL", "SUPABASE_TEST_USER_B_PASSWORD"];
beforeEach(() => {
  vi.resetAllMocks(); for (const key of keys) vi.stubEnv(key, "original");
  vi.mocked(existsSync).mockReturnValue(true);
  vi.mocked(readFileSync).mockImplementation(path => path === ".env.local" ? "SUPABASE_URL=https://production.invalid\n" : keys.map(key => `${key}=${key === "SUPABASE_URL" ? "https://development.invalid" : "development-only-test-placeholder"}`).join("\n"));
});
afterEach(() => vi.unstubAllEnvs());
describe("development database isolation guard", () => {
  it("refuses missing development configuration without falling back to production", () => {
    vi.mocked(existsSync).mockImplementation(path => path !== ".env.development.local");
    expect(() => loadDevelopmentEnvironment()).toThrow(/separate development/);
    expect(process.env.SUPABASE_URL).toBe("original");
  });
  it("refuses a development file targeting the production origin", () => {
    vi.mocked(readFileSync).mockReturnValue("SUPABASE_URL=https://production.invalid/");
    expect(() => loadDevelopmentEnvironment()).toThrow(/different project URL/);
    expect(process.env.SUPABASE_URL).toBe("original");
  });
  it("requires all development credentials and never fills missing keys from production", () => {
    vi.mocked(readFileSync).mockImplementation(path => path === ".env.local" ? "SUPABASE_URL=https://production.invalid" : "SUPABASE_URL=https://development.invalid");
    expect(() => loadDevelopmentEnvironment()).toThrow(/Missing separate development/);
  });
  it("loads only explicit credentials for a distinct development project", () => {
    loadDevelopmentEnvironment(); expect(process.env.SUPABASE_URL).toBe("https://development.invalid");
    expect(process.env.SUPABASE_PUBLISHABLE_KEY).toBe("development-only-test-placeholder");
  });
});
