// @ts-nocheck — Deno Edge Runtime
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getTransporter() {
  return nodemailer.createTransport({
    host: Deno.env.get("SMTP_HOST") || "smtp.gmail.com",
    port: parseInt(Deno.env.get("SMTP_PORT") || "587"),
    secure: Deno.env.get("SMTP_SECURE") === "true",
    auth: {
      user: Deno.env.get("SMTP_USER"),
      pass: Deno.env.get("SMTP_PASS"),
    },
  });
}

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { email, display_name, role_id, redirect_to } = await req.json();

    if (!email) {
      return json({ error: "Email is required" }, 400);
    }

    const { data: existing } = await supabaseAdmin
      .from("user_role_assignments")
      .select("id, user_id, email")
      .eq("email", email)
      .maybeSingle();

    // If a user_id is already linked, check whether they have actually confirmed
    // their account (i.e. set a password). If they have, block the invite.
    // If they haven't (invite expired / never clicked the link), allow a resend.
    if (existing?.user_id) {
      const { data: authUserData, error: authLookupError } =
        await supabaseAdmin.auth.admin.getUserById(existing.user_id);

      if (authLookupError) {
        console.error("Auth user lookup error:", authLookupError);
        return json({ error: "Could not verify account status" }, 500);
      }

      const isConfirmed =
        !!authUserData?.user?.email_confirmed_at ||
        !!authUserData?.user?.confirmed_at;

      if (isConfirmed) {
        return json({ error: "User already has an active account" }, 400);
      }

      // Unconfirmed — this is a resend for an expired invite. Update metadata
      // if supplied but keep the existing row and user_id intact.
      if (display_name || role_id) {
        await supabaseAdmin
          .from("user_role_assignments")
          .update({ display_name, role_id: role_id ? parseInt(role_id) : null })
          .eq("id", existing.id);
      }

      // Skip auth user creation; jump straight to generating a fresh link.
      const userId = existing.user_id;

      const defaultRedirectUrl = "https://hrsystem.opssolution.tech/reset-password";
      const resolvedRedirectTo = (!redirect_to || redirect_to.includes("localhost") || redirect_to.includes("127.0.0.1") || redirect_to.includes("supabase.co"))
        ? defaultRedirectUrl
        : redirect_to;

      const { data: linkData, error: generateLinkError } =
        await supabaseAdmin.auth.admin.generateLink({
          type: "recovery",
          email,
          options: {
            redirectTo: resolvedRedirectTo,
          },
        });

      if (generateLinkError || !linkData?.properties?.action_link) {
        console.error("Generate link error:", generateLinkError);
        return json({ error: "Failed to generate invite link" }, 500);
      }

      const inviteLink = linkData.properties.action_link;
      const cleanBase = resolvedRedirectTo.split("?")[0].replace(/\/$/, "");

      const token = linkData?.properties?.hashed_token ||
        (() => {
          try {
            const u = new URL(linkData.properties.action_link);
            return u.searchParams.get("token_hash") || u.searchParams.get("token");
          } catch {
            return null;
          }
        })();

      const webLink = token
        ? `${cleanBase}?token_hash=${token}&type=recovery`
        : inviteLink;

      const bridgeHost = Deno.env.get("MOBILE_BRIDGE_HOST") || "192.168.20.48:8080";

      const mobileBridgeUrl = token
        ? `http://${bridgeHost}/open-app?token_hash=${token}&type=recovery`
        : `http://${bridgeHost}/open-app`;

      const resolvedName = display_name || authUserData?.user?.user_metadata?.display_name || email.split("@")[0];
      const emailHtml = buildInviteEmail(resolvedName, webLink, mobileBridgeUrl);

      let emailSent = false;
      let emailError: string | null = null;
      try {
        const transporter = getTransporter();
        await transporter.sendMail({
          from: Deno.env.get("EMAIL_FROM") || "HRSystem <hrmsystem.ops@gmail.com>",
          to: email,
          subject: "Your HR System invitation — new setup link",
          html: emailHtml,
        });
        emailSent = true;
      } catch (mailErr: any) {
        console.error("SMTP send failed:", mailErr);
        emailError = mailErr.message || String(mailErr);
      }

      if (!emailSent) {
        return json({
          success: false,
          error: "Invite link regenerated but the email failed to send",
          email_error: emailError,
          user_id: userId,
        }, 500);
      }

      return json({
        success: true,
        message: "Invitation resent successfully",
        user: { id: userId, email },
      });
    }

    if (existing) {
      // Row exists but no user_id yet — update metadata if supplied.
      const { error: updateError } = await supabaseAdmin
        .from("user_role_assignments")
        .update({ display_name, role_id: role_id ? parseInt(role_id) : null })
        .eq("id", existing.id);
      if (updateError) throw updateError;
    } else {
      const { error: insertError } = await supabaseAdmin
        .from("user_role_assignments")
        .insert({
          email,
          display_name: display_name || null,
          role_id: role_id ? parseInt(role_id) : null,
        });
      if (insertError) throw insertError;
    }

    let userData = null;
    let createUserError = null;

    try {
      const result = await supabaseAdmin.auth.admin.createUser({
        email,
        email_confirm: false,
        user_metadata: {
          display_name: display_name || email.split("@")[0],
        },
      });
      userData = result.data;
      createUserError = result.error;
    } catch (e: any) {
      createUserError = e;
    }

    let userId: string | null = null;

    if (createUserError) {
      const errMsg = createUserError.message || String(createUserError);
      if (errMsg.includes("already been registered") || errMsg.includes("already exists")) {
        const listResult = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
        if (listResult.error) {
          console.error("List users error:", listResult.error);
          return json({ error: listResult.error.message }, 500);
        }
        const users = listResult.data?.users || [];
        const existingAuthUser = users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
        if (existingAuthUser) {
          userId = existingAuthUser.id;
        } else {
          return json({ error: "User is already registered but could not be retrieved from auth records." }, 500);
        }
      } else {
        console.error("Create user error:", createUserError);
        return json({ error: errMsg }, 500);
      }
    } else if (userData?.user) {
      userId = userData.user.id;
    }

    if (!userId) {
      return json({ error: "Failed to determine user ID" }, 500);
    }

    const { error: linkError } = await supabaseAdmin
      .from("user_role_assignments")
      .update({ user_id: userId })
      .eq("email", email);

    if (linkError) {
      console.error("Failed to link user_id in user_role_assignments:", linkError);
    }

    const defaultRedirectUrl = "https://hrsystem.opssolution.tech/reset-password";
    const resolvedRedirectTo = (!redirect_to || redirect_to.includes("localhost") || redirect_to.includes("127.0.0.1") || redirect_to.includes("supabase.co"))
      ? defaultRedirectUrl
      : redirect_to;

    const { data: linkData, error: generateLinkError } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: {
        redirectTo: resolvedRedirectTo,
      },
    });

    if (generateLinkError || !linkData?.properties?.action_link) {
      console.error("Generate link error:", generateLinkError);
      return json({ error: "Failed to generate invite link" }, 500);
    }

    const inviteLink = linkData.properties.action_link;
    const cleanBase = resolvedRedirectTo.split("?")[0].replace(/\/$/, "");

    const token = linkData?.properties?.hashed_token ||
      (() => {
        try {
          const u = new URL(linkData.properties.action_link);
          return u.searchParams.get("token_hash") || u.searchParams.get("token");
        } catch {
          return null;
        }
      })();

    const webLink = token
      ? `${cleanBase}?token_hash=${token}&type=recovery`
      : inviteLink;

    const bridgeHost = Deno.env.get("MOBILE_BRIDGE_HOST") || "192.168.20.48:8080";

    const mobileBridgeUrl = token
      ? `http://${bridgeHost}/open-app?token_hash=${token}&type=recovery`
      : `http://${bridgeHost}/open-app`;

    const emailHtml = buildInviteEmail(display_name || email.split("@")[0], webLink, mobileBridgeUrl);

    let emailSent = false;
    let emailError: string | null = null;

    try {
      const transporter = getTransporter();
      await transporter.sendMail({
        from: Deno.env.get("EMAIL_FROM") || "HRSystem <hrmsystem.ops@gmail.com>",
        to: email,
        subject: "You're invited to HR System — Set up your account (link valid 24 hrs)",
        html: emailHtml,
      });
      emailSent = true;
    } catch (mailErr: any) {
      console.error("SMTP send failed:", mailErr);
      emailError = mailErr.message || String(mailErr);
    }

    if (!emailSent) {
      return json({
        success: false,
        error: "User was created but the invitation email failed to send",
        email_error: emailError,
        user_id: userId,
      }, 500);
    }

    return json({
      success: true,
      message: "Invitation sent successfully",
      user: userData?.user ?? { id: userId, email },
    });
  } catch (err: any) {
    console.error("Function error:", err);
    return json({ error: err.message || "Internal server error" }, 500);
  }
});
