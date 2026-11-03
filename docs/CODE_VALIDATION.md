# Code validation

Run these commands from the repository root. The root `pnpm-lock.yaml` pins the
workspace dependency tree; package-manager settings live in `pnpm-workspace.yaml`.

```sh
pnpm install --frozen-lockfile
pnpm --dir server run prisma:generate
pnpm --dir server run type-check
pnpm --dir server run build
pnpm --dir client run type-check
pnpm --dir client run lint
(cd server && node --import tsx --test --experimental-test-isolation=none tests/unit/*.test.ts tests/unit/*.test.mjs)
node scripts/test-modules.mjs
```

The sanitizer HTTP test imports compiled server code, so build the server first.
It binds a temporary loopback port and requires an environment that permits local
network listeners. The test closes its listener when finished.

For a frontend compilation check without connecting to a Supabase project:

```sh
(cd client && VITE_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 VITE_PUBLIC_SUPABASE_ANON_KEY=build-validation-placeholder pnpm run build)
```

These placeholder values are for compilation only. Running the application
requires actual development configuration and a compatible database. These
checks do not verify database migrations, permission boundaries against live
data, object storage, Docker startup, or browser interactions.

Express runtime and type definitions both target version 5. Named path IDs and
tokens pass through `server/utils/route-param.ts`: missing, empty, and array
values return a validation error rather than reaching a service or database.
Existing record-specific UUID and numeric validation remains in place.
