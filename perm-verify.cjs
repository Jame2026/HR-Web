/* Temporary verification for the role-permission matrix RPC. Rolls back. */
const dotenv = require("dotenv");
dotenv.config({ path: ".env", quiet: true });
const e = process.env;
const url = `postgresql://${encodeURIComponent(e.DB_USER || "postgres")}:${encodeURIComponent(e.DB_PASSWORD || "")}@${e.DB_HOST}:${e.DB_PORT || 5432}/${encodeURIComponent(e.DB_NAME || "postgres")}${e.DB_SSL_MODE ? `?sslmode=${encodeURIComponent(e.DB_SSL_MODE)}` : ""}`;
process.env.DATABASE_URL = url;

const { PrismaClient } = require("./backend/node_modules/@prisma/client");
const prisma = new PrismaClient();

const results = [];
function check(name, actual, expected) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  results.push(`${a === b ? "PASS" : "FAIL"} ${name}${a === b ? "" : ` (got ${a}, want ${b})`}`);
}

function rpc(tx, roleId, grants, revokes, actor) {
  return tx.$queryRaw`
    SELECT allowed_modules, permissions
    FROM public.update_role_permissions(
      ${BigInt(roleId)},
      ${JSON.stringify(grants)}::jsonb,
      ${JSON.stringify(revokes)}::jsonb,
      ${actor.userId ?? null},
      ${actor.email ?? null}
    )`;
}

(async () => {
  const admin = await prisma.$queryRaw`
    SELECT ura.user_id, ura.email
    FROM public.user_role_assignments ura
    JOIN public.app_roles ar ON ar.id = ura.role_id
    WHERE ura.deleted_at IS NULL
      AND ar.branch_id IS NULL
      AND (ar.is_admin OR '*' = ANY(ar.allowed_modules))
    LIMIT 1`;
  const superRole = await prisma.app_roles.findFirst({
    where: { is_admin: true, branch_id: null },
    select: { id: true },
  });
  const actor = { userId: admin[0].user_id, email: admin[0].email };
  console.log("actor found:", Boolean(actor.userId || actor.email), "super role found:", Boolean(superRole));

  // 1-3: mixed grant + revoke, then a follow-up revoke, then verify DB columns.
  let rollback = false;
  try {
    await prisma.$transaction(async (tx) => {
      const role = await tx.app_roles.create({
        data: { name: "__perm_matrix_test__", is_admin: false, allowed_modules: ["payroll"] },
      });

      const first = await rpc(tx, role.id, ["payroll:View Payroll", "payroll:Export Payroll"], ["payroll"], actor);
      check("mixed grant+revoke returns permissions", first[0].permissions, [
        "payroll:Export Payroll",
        "payroll:View Payroll",
      ]);
      check("mixed grant+revoke keeps module access", first[0].allowed_modules, ["payroll"]);

      const second = await rpc(tx, role.id, [], ["payroll:Export Payroll"], actor);
      check("second revoke persists", second[0].permissions, ["payroll:View Payroll"]);
      check("module access survives partial revoke", second[0].allowed_modules, ["payroll"]);

      const stored = await tx.$queryRaw`
        SELECT permission FROM public.role_permissions WHERE role_id = ${role.id} ORDER BY permission`;
      check("rows in role_permissions", stored.map((r) => r.permission), ["payroll:View Payroll"]);

      const mods = await tx.app_roles.findUnique({ where: { id: role.id }, select: { allowed_modules: true } });
      check("app_roles.allowed_modules rewritten", mods.allowed_modules, ["payroll"]);

      // 4: revoking a permission that is not stored must fail, not report success.
      try {
        await tx.$executeRaw`SAVEPOINT perm_missing`;
        await rpc(tx, role.id, [], ["payroll:Manage Payroll"], actor);
        check("missing revoke raises", "no error", "error");
      } catch (error) {
        check("missing revoke raises", /only 0 were stored|Revoked 1/.test(String(error.meta?.message || error.message)), true);
      } finally {
        await tx.$executeRaw`ROLLBACK TO SAVEPOINT perm_missing`;
      }

      // 5: grant replaces the revoke silently (ON CONFLICT DO NOTHING).
      const third = await rpc(tx, role.id, ["payroll:View Payroll"], [], actor);
      check("re-granting an existing row is a no-op", third[0].permissions, ["payroll:View Payroll"]);

      rollback = true;
      throw new Error("__rollback__");
    });
  } catch (error) {
    if (String(error.message) !== "__rollback__") {
      console.error("transaction failed:", String(error.message).slice(0, 400));
      process.exitCode = 1;
    }
  }
  check("work ran to the end", rollback, true);

  // 6: a caller without a global admin role is rejected before any write.
  try {
    await prisma.$transaction((tx) => rpc(tx, 1, ["payroll"], [], { userId: "00000000-0000-0000-0000-000000000000", email: "nobody@example.com" }));
    check("non-admin rejected", "no error", "error");
  } catch (error) {
    check("non-admin rejected", /global administrator/.test(String(error.meta?.message || error.message)), true);
  }

  // 7: the Super Admin role cannot be edited.
  if (superRole) {
    try {
      await prisma.$transaction((tx) => rpc(tx, Number(superRole.id), [], ["payroll"], actor));
      check("super admin role locked", "no error", "error");
    } catch (error) {
      check("super admin role locked", /locked/.test(String(error.meta?.message || error.message)), true);
    }
  }

  console.log(results.join("\n"));
  const failed = results.filter((r) => r.startsWith("FAIL")).length;
  console.log(failed === 0 ? "ALL CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
  await prisma.$disconnect();
  process.exit(failed === 0 ? 0 : 1);
})();
