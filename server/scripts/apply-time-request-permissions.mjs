import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

async function main() {
  const connection = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connection) throw new Error("Set DIRECT_URL or DATABASE_URL before applying Time Request permissions.");

  const rootEnv = await readFile(new URL("../../.env", import.meta.url), "utf8")
    .then((contents) => dotenv.parse(contents)).catch((error) => {
      if (error.code === "ENOENT") return {};
      throw error;
    });
  const webUrl = process.env.VITE_PUBLIC_SUPABASE_URL || rootEnv.VITE_PUBLIC_SUPABASE_URL;
  if (webUrl && new URL(webUrl).hostname.endsWith(".supabase.co")) {
    const database = new URL(connection);
    const project = decodeURIComponent(database.username).split(".").slice(1).join(".") ||
      (database.hostname.startsWith("db.") ? database.hostname.split(".")[1] : null);
    if (project !== new URL(webUrl).hostname.split(".")[0]) {
      throw new Error("Database and frontend Supabase project do not match; permissions were not changed.");
    }
  }

  const migration = await readFile(new URL("../prisma/migrations/20261030110000_restrict_time_request_creation/migration.sql", import.meta.url), "utf8");
  // This migration has one dollar-quoted function followed by permission/policy statements.
  // Split only at those top-level commands, preserving the function body's semicolons.
  const statements = migration.trim().split(/;\s*(?=(?:REVOKE|GRANT|DROP POLICY|CREATE POLICY|NOTIFY)\b)/);
  if (!statements[0].includes("CREATE OR REPLACE FUNCTION public.can_create_time_requests()") ||
      !statements[0].trimEnd().endsWith("$$")) {
    throw new Error("Unexpected permission migration structure; permissions were not changed.");
  }

  const prisma = new PrismaClient({ datasourceUrl: connection });
  try {
    await prisma.$transaction(async (transaction) => {
      const [table] = await transaction.$queryRawUnsafe("SELECT to_regclass('public.time_requests')::text AS name");
      if (!table?.name) throw new Error("Create the time_requests table before applying its permissions.");
      for (const statement of statements) await transaction.$executeRawUnsafe(statement);

      const [check] = await transaction.$queryRawUnsafe(`
        SELECT
          to_regprocedure('public.can_create_time_requests()') IS NOT NULL AS function_exists,
          has_function_privilege('authenticated', 'public.can_create_time_requests()', 'EXECUTE') AS authenticated_can_execute,
          EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public' AND tablename = 'time_requests'
              AND policyname = 'time_requests_insert' AND cmd = 'INSERT'
              AND with_check LIKE '%can_create_time_requests()%'
          ) AS insert_policy_checks_permission
      `);
      if (!check?.function_exists || !check.authenticated_can_execute || !check.insert_policy_checks_permission) {
        throw new Error("Permission verification failed; database changes were rolled back.");
      }
    }, { maxWait: 10000, timeout: 30000 });
    console.log("Time Request permission function and insert policy installed. Supabase schema cache reload requested.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error.code ? `Time Request permission migration failed (${error.code}).` : error.message);
  process.exitCode = 1;
});
