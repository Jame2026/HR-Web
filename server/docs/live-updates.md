# Step 5: live updates

Notification updates now use authenticated Express polling instead of browser Supabase Realtime channels.

- `GET /api/v1/notifications?unread=true&limit=100` powers the shared unread badge.
- `GET /api/v1/notifications?limit=40` powers the top-bar dropdown.
- `PATCH /api/v1/notifications/:id/read` marks a visible notification read.
- The client polls every 20 seconds while visible and refreshes when the tab becomes visible again.
- The server filters broadcast and personal notifications by recipient and branch before returning them.

Polling is sufficient for notifications because a short delay does not change the underlying HR transaction. It also reconnects naturally after sleep, network changes, or a browser tab being backgrounded. WebSockets can be added later for workflows that need immediate coordination, such as live biometric device status, without bringing back direct database subscriptions in the browser.

Verification requires a working authenticated API session. Sign in, create or receive a notification, confirm the badge updates within 20 seconds, mark it read, and confirm it disappears from the unread count. A user must not receive another user's personal notification or a notification scoped to another branch.
