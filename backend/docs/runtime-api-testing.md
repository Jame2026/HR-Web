# Testing the Node.js APIs

Start the backend with `npm run dev:server` from the repository root. With the
default backend port, open <http://localhost:4000/api-docs>. The OpenAPI JSON is
available at <http://localhost:4000/api-docs.json>. When accessing the application
through the frontend proxy, use `/api/v1/docs` and `/api/v1/docs.json`.

1. Expand `POST /auth/login`, select an example, and click **Try it out**.
   Replace the sample account and password with a test account.
2. Copy `data.accessToken` from the response. Click **Authorize** and paste the
   token. Swagger adds the Bearer header to protected requests.
3. Select a request example and replace sample IDs with IDs returned by the
   corresponding list API. Administrative operations require appropriate access.
4. Use the delivered OTP, fresh reset token, or refresh token where requested.
   Example values are synthetic; they are not seeded accounts or working tokens.

`runtime-api-test-examples.json` contains 41 individual request examples, including
headers, JSON bodies, and no-body operations. It is a reference collection, not a
Postman import format. Paths are relative to its `baseUrl`; replace `{id}`,
`{requestId}`, and `{token}` before sending a request.

## Coverage of the 19 existing Edge Functions

These are existing Node.js equivalents. This documentation change does not
complete the runtime migration or redirect existing Edge Function callers.

| Edge Function | Node.js endpoint or remaining work |
| --- | --- |
| approve-password-reset | `POST /auth/admin/password-reset-requests` |
| create-phone-user | `POST /auth/admin/phone-user` |
| get-my-role | `GET /auth/admin/my-role` |
| invite-user | `POST /auth/admin/invite` |
| list-auth-users | `GET /auth/admin/users` |
| manage-user-role | `POST /auth/admin/roles` |
| notify-leave-status | No standalone equivalent documented here; leave workflow notification parity still needs migration verification. |
| request-password-reset | `POST /auth/password-reset/request`, `GET /auth/password-reset/status/{requestId}` |
| s3-delete | `POST /storage/delete` |
| s3-upload | `POST /storage/upload-url` (returns a URL for a separate binary PUT) |
| send-email | No standalone Node.js send-email endpoint; SMTP exists as an internal service. |
| send-invite-email | No standalone Node.js send-invite-email endpoint; test invitations through the account invite workflow. |
| send-otp | `POST /auth/otp/send` |
| send-push-notification | Still called as an Edge Function by `client/src/lib/pushNotify.ts`; no equivalent Node.js send endpoint documented here. |
| send-telegram-notification | `POST /notifications/telegram/send` |
| telegram-bot | `POST /notifications/telegram/webhook` (webhook reception; other legacy actions require parity review) |
| verify-otp | `POST /auth/otp/verify` |
| webauthn-authenticate | `POST /auth/webauthn/authenticate` |
| webauthn-register | `POST /auth/webauthn/register` |

## Multi-step tests

- **Storage:** request an upload URL, then PUT the file bytes to `data.uploadUrl`
  using the chosen `Content-Type` and `If-None-Match: *`. Uploading file bytes is
  not a JSON operation. Request a download URL, then delete the disposable object.
  Non-image uploads must use `documents/`; authorization and storage configuration
  still apply. Use a fresh object key when repeating an upload.
- **Passkeys:** call `step: "options"` first. Complete the actual WebAuthn browser
  ceremony and send its credential as `response` with `step: "verify"`. Match
  `rpID` and `origin` to the frontend origin. Static JSON cannot replace a signed
  authenticator response.
- **Telegram webhook:** set `TELEGRAM_WEBHOOK_SECRET` on the server and pass it in
  `X-Telegram-Bot-Api-Secret-Token`. The sample update intentionally has no message,
  so it checks authentication without sending a reply. Telegram send tests need
  a configured bot and destination.

Regenerate the JSON collection after editing Swagger examples:

```sh
npx tsx server/scripts/export-runtime-api-examples.ts
npx tsx --test server/tests/unit/runtime-api-examples.test.ts
```

The checks validate examples against the real authentication/storage validators,
check route coverage, and verify the JSON export matches Swagger. They do not
send messages, change accounts, or exercise a live database.
