# Frontend Task 16 - Notifications & Announcements

## Migration

Moved the 48 notification-center and announcement files into `client/src/features/notifications-announcements/notifications/` and `.../announcements/`. Also moved the unread-count hook and notification deep-link resolver into the notifications subfeature, the urgent announcement overlay and alert preferences into the announcements subfeature, and the notification preference cards into its preferences area.

Updated router imports while preserving `/notifications` and `/announcements` and their existing permission keys. The app shell and self-service screens now use the feature's public exports for unread counts and notification routing. The global urgent-announcement overlay is owned by the feature and mounted at the same AppLayout location. Settings retains its overall state and save flow while consuming the notification preference components through the feature interface.

Moved the generic emoji-stripping helper to `client/src/shared/lib/stripEmojis.ts`, since the global toast, notification dropdown, and leave request UI all use it. Telegram and FCM delivery helpers remain in their shared integration locations; the migration did not add client-side Telegram credentials or change notification APIs.

## Verification

- Client TypeScript check: passed.
- Client lint: passed.
- Client production build: passed (existing PostCSS `from` warning remains).
- `npm run test:e2e:frontend -- --project=chromium --workers=1 tests/frontend/task16-notifications-announcements-migration.spec.ts`: passed. It verifies notification-center rendering, opening an announcement deep link, and the announcements page with mocked Express responses; no browser errors.
- Live local browser check with superadmin: notification center and announcements rendered with real local API data; no HTTP/page failures or Supabase requests.
- Stale path scan for the old notification/announcement module and integration imports: no matches in `client/src` or `tests`.

## Remaining workflow coverage

Preference editing/saving, notification deletion and mark-read variants, Telegram delivery, non-superadmin permission differences, mobile layouts, and observing the polling interval/reconnect behavior were not exhaustively exercised. Existing API behavior and delivery helpers were not changed.
