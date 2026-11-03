# Code validation

Run these commands from the repository root. The root `bun.lock` pins the
workspace dependency tree; use Bun for this checkout.

```sh
bun install --frozen-lockfile
(cd server && bun run prisma:generate && bun run type-check && bun run build)
(cd client && bun run type-check && bun run lint)
(cd server && node --import tsx --test --experimental-test-isolation=none tests/unit/*.test.ts tests/unit/*.test.mjs)
node scripts/test-modules.mjs
```

The sanitizer HTTP test imports compiled server code, so build the server first.
It binds a temporary loopback port and requires an environment that permits local
network listeners. The test closes its listener when finished.

For a frontend compilation check without connecting to a Supabase project:

```sh
(cd client && VITE_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 VITE_PUBLIC_SUPABASE_ANON_KEY=build-validation-placeholder bun run build)
```

These placeholder values are for compilation only. Running the application
requires actual development configuration and a compatible database. These
checks do not verify database migrations, permission boundaries against live
data, object storage, Docker startup, or browser interactions.

Express runtime and type definitions both target version 5. Named path IDs and
tokens pass through `server/utils/route-param.ts`: missing, empty, and array
values return a validation error rather than reaching a service or database.
Existing record-specific UUID and numeric validation remains in place.
