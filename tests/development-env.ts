import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
export function loadDevelopmentEnvironment() {
  const production = existsSync(".env.local") ? parseEnv(readFileSync(".env.local", "utf8")).SUPABASE_URL : undefined;
  if (!existsSync(".env.development.local")) throw new Error("Create a separate development Supabase project and .env.development.local first. Production settings are never used by this suite.");
  const development = parseEnv(readFileSync(".env.development.local", "utf8"));
  if (!production || !development.SUPABASE_URL || new URL(development.SUPABASE_URL).origin === new URL(production).origin) throw new Error("Development tests require a different project URL from production .env.local.");
  for (const key of ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_TEST_USER_A_EMAIL", "SUPABASE_TEST_USER_A_PASSWORD", "SUPABASE_TEST_USER_B_EMAIL", "SUPABASE_TEST_USER_B_PASSWORD"]) {
    if (!development[key]) throw new Error("Missing separate development configuration. See docs/ADAPTIVE-PLANNING.md.");
    process.env[key] = development[key];
  }
  return development;
}
