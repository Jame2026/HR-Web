# Email Invitation Setup Guide (Web & Mobile App Options)

This guide documents how to configure and deploy the invitation email template featuring two setup options: **On a computer** (Web) and **On a phone** (Mobile App).

---

## 1. Overview & Architecture

When an administrator invites an employee by email, Supabase generates a password-recovery link containing a one-time token (`token_hash`). 

The email template presents the recipient with two options:
1. **`On a computer` (Web):**
   - **URL:** `https://hrsystem.opssolution.tech/reset-password?token_hash=<TOKEN>&type=recovery`
   - **Behavior:** Opens the browser directly on the web app's password setup page.

2. **`On a phone` (Mobile App / Expo Go):**
   - **URL:** `http://192.168.20.48:8080/open-app?token_hash=<TOKEN>&type=recovery` (or configured bridge host)
   - **Behavior:** Opens the phone's browser, which automatically triggers a redirect to Expo Go (`exp://`) or standalone app (`hrsystem://`). If the browser blocks automated redirects, large touch-friendly buttons ("🚀 Open in Expo Go" and "📱 Open in HR System App") allow the user to open the app with one tap.

---

## 2. Visual Email Preview

```text
┌────────────────────────────────────────────────────────────────────────┐
│  [✓] HR System                                                         │
│                                                                        │
│  You're invited to join HR System                                      │
│                                                                        │
│  Hello {Name},                                                         │
│                                                                        │
│  You have been invited to join HR System. Accept the invitation to set │
│  your password and get started.                                        │
│                                                                        │
│  ┌────────────────────────┐                                            │
│  │   Accept invitation    │                                            │
│  └────────────────────────┘                                            │
│  This link expires in 24 hours.                                        │
│                                                                        │
│  ┌────────────────────────────┐    ┌────────────────────────────────┐  │
│  │ 🖥                         │     │ 📱                             │  │
│  │ On a computer              │    │ On a phone                     │  │
│  │ Opens the web system       │    │ Opens the app                  │  │
│  └────────────────────────────┘    └────────────────────────────────┘  │
│                                                                        │
│  Button not working? Copy this link into your browser:                 │
│  https://hrsystem.opssolution.tech/reset-password?token_hash=...       │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Implementation Code

### A. The Email Template Function (`buildInviteEmail`)

```typescript
function buildInviteEmail(
  name: string,
  webLink: string,
  mobileBridgeUrl: string
): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're invited to join HR System</title>
  <style type="text/css">
    @media only screen and (max-width: 520px) {
      .email-container {
        padding: 24px 18px !important;
      }
      .card-table, .card-tbody, .card-tr {
        display: block !important;
        width: 100% !important;
      }
      .card-col {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
      }
      .card-spacer {
        display: block !important;
        width: 100% !important;
        height: 12px !important;
        line-height: 12px !important;
        font-size: 1px !important;
      }
      .card-link {
        box-sizing: border-box !important;
      }
    }
  </style>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; color: #1e293b; background-color: #f8fafc; margin: 0; padding: 32px 16px;">
  <div class="email-container" style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 36px 32px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.04);">
    <!-- Logo with real brand image -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 24px;">
      <tr>
        <td style="vertical-align: middle; line-height: 1;">
          <img src="https://hrsystem.opssolution.tech/logo-mark.png" alt="HR System" width="38" height="38" style="display: block; width: 38px; height: 38px; object-fit: contain; border: 0;" />
        </td>
        <td style="padding-left: 12px; font-weight: 700; font-size: 18px; color: #0f172a; vertical-align: middle;">
          HR System
        </td>
      </tr>
    </table>

    <!-- Heading -->
    <h1 style="color: #0f172a; font-size: 24px; font-weight: 700; margin: 0 0 14px 0; letter-spacing: -0.4px;">
      You're invited to join HR System
    </h1>

    <!-- Subtitle / Welcome Text -->
    <p style="font-size: 15px; color: #475569; line-height: 1.6; margin: 0 0 24px 0;">
      Hello <strong>${name}</strong>,<br><br>
      You have been invited to join <strong>HR System</strong>. Accept the invitation to set your password and get started.
    </p>

    <!-- Accept Invitation Button -->
    <div style="margin-bottom: 12px;">
      <a href="${webLink}" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 13px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px;">
        Accept invitation
      </a>
    </div>

    <!-- Expiration notice -->
    <p style="font-size: 13px; color: #64748b; margin: 0 0 24px 0;">
      This link expires in 24 hours.
    </p>

    <!-- Two Options: On a computer / On a phone (2 columns on desktop, 2 rows on mobile) -->
    <table class="card-table" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 0 0 28px 0;">
      <tbody class="card-tbody">
        <tr class="card-tr">
          <!-- Row 1 on mobile / Col 1 on desktop: On a computer card -->
          <td class="card-col" width="48%" style="vertical-align: top;">
            <a class="card-link" href="${webLink}" style="display: block; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 16px; text-decoration: none; color: inherit;">
              <div style="font-size: 24px; line-height: 1; margin-bottom: 8px;">🖥️</div>
              <div style="font-weight: 700; font-size: 14px; color: #0f172a; margin-bottom: 3px;">On a computer</div>
              <div style="font-size: 13px; color: #64748b; line-height: 1.4;">Opens the web system</div>
            </a>
          </td>

          <!-- Spacer between cards: horizontal space on desktop, vertical gap on mobile -->
          <td class="card-spacer" width="4%" style="font-size: 1px; line-height: 12px;">&nbsp;</td>

          <!-- Row 2 on mobile / Col 2 on desktop: On a phone card -->
          <td class="card-col" width="48%" style="vertical-align: top;">
            <a class="card-link" href="${mobileBridgeUrl}" style="display: block; background-color: #eff6ff; border: 1.5px solid #3b82f6; border-radius: 12px; padding: 18px 16px; text-decoration: none; color: inherit;">
              <div style="font-size: 24px; line-height: 1; margin-bottom: 8px;">📱</div>
              <div style="font-weight: 700; font-size: 14px; color: #1e40af; margin-bottom: 3px;">On a phone</div>
              <div style="font-size: 13px; color: #3b82f6; line-height: 1.4;">Opens the mobile app</div>
            </a>
          </td>
        </tr>
      </tbody>
    </table>

    <!-- Fallback link -->
    <div style="padding-top: 20px; border-top: 1px solid #f1f5f9; font-size: 12px; color: #64748b;">
      <p style="margin: 0 0 6px 0;">Button not working? Copy this link into your browser:</p>
      <a href="${webLink}" style="color: #2563eb; word-break: break-all; text-decoration: underline; font-size: 12px;">${webLink}</a>
    </div>
  </div>
</body>
</html>`.trim();
}
```

---

### B. Link Generation & Token Parsing Logic

```typescript
const inviteLink = linkData.properties.action_link;
const cleanBase = resolvedRedirectTo.split("?")[0].replace(/\/$/, "");

// Extract hashed_token or token query parameter
const token = linkData?.properties?.hashed_token ||
  (() => {
    try {
      const u = new URL(linkData.properties.action_link);
      return u.searchParams.get("token_hash") || u.searchParams.get("token");
    } catch {
      return null;
    }
  })();

const bridgeHost = Deno.env.get("MOBILE_BRIDGE_HOST") || "192.168.20.48:8080";

// 1. Web link (browser)
const webLink = token
  ? `${cleanBase}?token_hash=${token}&type=recovery`
  : inviteLink;

// 2. Mobile smart bridge (auto-redirects to app/Expo Go)
const mobileBridgeUrl = token
  ? `http://${bridgeHost}/open-app?token_hash=${token}&type=recovery`
  : `http://${bridgeHost}/open-app`;

// Build email HTML
const emailHtml = buildInviteEmail(
  display_name || email.split("@")[0],
  webLink,
  mobileBridgeUrl
);
```

---

## 4. Running the Mobile Bridge Locally

To test deep-linking during development:

```bash
# Start the bridge server daemon (port 8080)
node /var/www/html/hrsystem-mobile/mobile-bridge-server.js
```

---

## 5. Files Updated

1. [`hrsystem-mobile/mobile-bridge-server.js`](file:///var/www/html/hrsystem-mobile/mobile-bridge-server.js) — Local bridge service running on port 8080.
2. [`hrsystem-mobile/supabase/functions/invite-user/index.ts`](file:///var/www/html/hrsystem-mobile/supabase/functions/invite-user/index.ts) — Edge function with dual-target mobile and web links.
3. [`hrmsystem/supabase/functions/invite-user/index.ts`](file:///var/www/html/hrmsystem/supabase/functions/invite-user/index.ts) — Synced with identical template.
4. [`preview_invite_email.html`](file:///var/www/html/hrsystem-mobile/preview_invite_email.html) — Live HTML preview of the email.
