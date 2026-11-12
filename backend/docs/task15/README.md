# Task 15: Notifications & Announcements

Moved notification APIs, announcement APIs, and Telegram delivery into `server/modules/notifications/`, organized as distinct subdomains. The Telegram webhook remains registered before the authenticated Telegram routes; the main router preserves the existing mount order and prefixes. Legacy routes, controllers, and service paths remain as re-export shims for compatibility. Attendance notification delivery now imports the notification service through the module entrypoint; attendance reminder scheduling remains owned by attendance.

## Validation

- TypeScript: passed after migration/import updates.
- Focused HTTP and reminder tests: passed, 42 tests across `/api` and `/api/v1`, Telegram send fallback, and attendance reminder idempotency. Coverage includes authenticated route mounting, branch/personal notification visibility, announcement branch scoping, and Telegram webhook configuration response.
- Full E2E: passed, 71/71 checks, including announcement persistence, visibility/list, acknowledgement, pin, view count, and deletion.
- Live Telegram network delivery and full schedule-driven retry processing remain unverified. Telegram send fallback is covered with a mocked API response, and attendance reminder deduplication is covered by a service test.

No schema or migration changes were made. Query, permissions, route methods/order, webhook secret validation, and response handlers were relocated without intentional behavior changes. Rollback: revert the module router import and restore the prior route/controller/service files; legacy re-exports allow direct consumers to transition independently.
