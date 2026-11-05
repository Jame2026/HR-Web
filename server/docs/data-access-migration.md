# Step 3: browser data access migration

Interactive API documentation is available at `/api-docs` and the OpenAPI JSON document is available at `/api-docs.json`.

The application still has direct Supabase table and RPC calls across HR modules. Move each workflow as a complete vertical slice: validate input in Express, enforce the authenticated user's role and branch in the server, query PostgreSQL with Prisma, then replace the browser call. The API connects with a privileged database account, so browser-side filters and the old Supabase RLS policies are not server authorization.

## Migrated in this slice

- Holiday calendar reads, create, edit, sync, year copy, and soft delete: `GET/POST/PUT/DELETE /api/v1/holidays/*`.
- Holiday type settings: `GET/POST/PUT/DELETE /api/v1/holidays/types/*`.
- Holiday page employee count: `GET /api/v1/holidays/employee-count`.
- Work schedule settings used by attendance and geofence logic: `GET /api/v1/reference/work-schedule-settings`. This endpoint returns only schedule and auto-checkout keys, never all `system_settings` rows, which may contain secrets.
- Telegram action notifications and their enablement flag: `POST /api/v1/notifications/telegram/send` and `GET /api/v1/notifications/telegram/enabled`. The bot token stays server-side in `TELEGRAM_BOT_TOKEN`; action messages cannot target the OTP chat.
- Telegram employee linking and attendance reminders: employee username/chat ID are stored on `employees` through the employee API; Telegram `/start` updates the chat ID through the signed Express webhook at `/api/v1/notifications/telegram/webhook`; the Express reminder worker reads shifts, attendance, leave, branch/location schedule settings, and the enablement flag through Prisma.
- Current user's employee profile: `GET /api/v1/employees/me`. The employee ID comes from the verified session, never from the caller's email query parameter.

For local Telegram testing, set `TELEGRAM_BOT_TOKEN` in `server/.env` and configure `telegram_notifications_chat_id` in `system_settings`. The API reads its local environment from `server/.env`; without a bot token, the send endpoint returns 501.

For employee reminders, set `TELEGRAM_BOT_TOKEN`, a random `TELEGRAM_WEBHOOK_SECRET`, and `APP_URL` for the deployed frontend. Configure the bot webhook to `https://<api-host>/api/v1/notifications/telegram/webhook` with Telegram's `secret_token` set to the same webhook secret. Apply the new Prisma migration, then enable `telegram_notify_enabled` in system settings. Employees need a saved Telegram username and must start the bot once; the webhook links their Telegram chat ID. An HR admin can also enter a chat ID directly. Reminders follow assigned shifts (including their late grace) or the configured location/branch schedule, repeat every five minutes while check-in/out remains missing, skip approved leave, and include an attendance action link built from `APP_URL`.

Holiday writes require an assigned role with `leave-calendar` access or a global administrator role. Branch-scoped roles can change only holidays in their branch. Year deletion sets `deleted_at` so it can be reversed with a database restore or by clearing that timestamp for the affected rows. Holiday sync updates the supplied dates and keeps other custom dates.

## Still to migrate

- Employee directory, profile editing, onboarding, role, and movement queries and mutations.
- Attendance records, schedules, time logs, and geofence mutations.
- Leave requests, approvals, balances, and settings beyond holidays.
- Other HR modules and remaining Edge Function calls. Auth and storage migration are owned by Step 2 work in this branch.

Before switching another workflow, confirm the Express auth client sends the Step 2 access token and reproduce the relevant Supabase RLS visibility rules in server authorization. Do not expose a generic table proxy from Express.

## Verify

```sh
docker compose --env-file .env.local -f compose.local.yaml up --build --detach
curl --fail http://localhost:3002/api/v1/health/ready
curl -i http://localhost:3002/api/v1/holidays?year=2026
```

The unauthenticated holiday request should return 401. Sign in as a global admin and a branch-scoped user, then verify calendar reads, type edits, sync, copy, and deletion. Confirm a branch user receives 403 when editing a global or another branch's holiday. The frontend TypeScript check is `node node_modules/typescript/bin/tsc --noEmit --project client/tsconfig.app.json`; the server equivalent uses `server/tsconfig.json`.

Rollback for this slice: revert the holiday and work-schedule client calls to their previous Supabase implementations, then remove the new routes. This slice adds no schema migration.
