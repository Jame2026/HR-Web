# New-installation baseline

For **new, empty** databases only. Existing databases keep using `prisma migrate deploy`.

```bash
INSTALL_DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/NEW_DB npm run install:new-database
# then set the app's DB_* values to that database and:
npm run create:first-admin
```

`schema.sql` is structure only (no data). To regenerate it from an up-to-date database:

```bash
pg_dump --schema-only --no-owner --no-publications --no-subscriptions \
  --schema=public --schema=auth --exclude-table=public._prisma_migrations -f schema.sql DB_NAME
```

Then update `BASELINE_MIGRATION` in `scripts/install-new-database.mjs` to the newest migration that database has applied.
Check that the dump contains no `COPY` or `INSERT` lines and no environment-specific emails or names.
