import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "nodemailer";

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

async function getDynamicTransporter(supabaseAdmin: any) {
  const { data } = await supabaseAdmin
    .from("system_settings")
    .select("key, value")
    .in("key", ["smtp_host", "smtp_port", "smtp_secure", "smtp_user", "smtp_pass", "smtp_from_name", "smtp_from_email"]);

  const map: Record<string, string> = {};
  (data || []).forEach((d: { key: string; value: string }) => { map[d.key] = d.value || ""; });

  const host = map.smtp_host || Deno.env.get("SMTP_HOST") || "smtp.gmail.com";
  const port = parseInt(map.smtp_port || Deno.env.get("SMTP_PORT") || "587");
  const secure = port === 465 ? true : (port === 587 || port === 25 ? false : (map.smtp_secure === "true" || Deno.env.get("SMTP_SECURE") === "true"));
  const user = map.smtp_user || map.smtp_from_email || Deno.env.get("SMTP_USER");
  const pass = map.smtp_pass || Deno.env.get("SMTP_PASS");
  const fromName = map.smtp_from_name || "HRSystem";
  const fromEmail = map.smtp_from_email || user || "hrmsystem.ops@gmail.com";

  return {
    transporter: nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      tls: { rejectUnauthorized: false },
    }),
    from: `${fromName} <${fromEmail}>`,
  };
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

    if (existing) {
      if (existing.user_id) {
        return json({ error: "User already has an account" }, 400);
      }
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

    let userData: any = null;
    let createUserError: any = null;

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

    const defaultAppUrl = (Deno.env.get("APP_URL") || Deno.env.get("VITE_APP_URL") || "https://hrsystem.opssolution.tech").replace(/\/$/, "");
    const defaultRedirectUrl = `${defaultAppUrl}/reset-password`;
    const resolvedRedirectTo = (!redirect_to || redirect_to.includes("localhost") || redirect_to.includes("127.0.0.1") || redirect_to.includes("supabase.co"))
      ? defaultRedirectUrl
      : redirect_to;

    const { data: linkData, error: linkGenError } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: {
        redirectTo: resolvedRedirectTo,
      },
    });

    if (linkGenError || !linkData?.properties?.action_link) {
      console.error("Generate link error:", linkGenError);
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

    const appLink = token
      ? `${cleanBase}?token_hash=${token}&type=recovery&target=app`
      : `${cleanBase}?target=app`;

    const name = display_name || email.split("@")[0];

    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're invited to join HR System</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; color: #1e293b; background-color: #f8fafc; margin: 0; padding: 32px 16px;">
  <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 36px 32px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.04);">
    <!-- Logo -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 24px;">
      <tr>
        <td style="width: 36px; height: 36px; background-color: #2563eb; border-radius: 10px; text-align: center; vertical-align: middle;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display: inline-block; vertical-align: middle;">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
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

    <!-- Two Options: On a computer / On a phone -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 0 0 28px 0;">
      <tr>
        <!-- On a computer card -->
        <td width="48%" style="vertical-align: top;">
          <a href="${webLink}" style="display: block; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 16px; text-decoration: none; color: inherit;">
            <div style="color: #2563eb; margin-bottom: 8px;">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display: block;">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
            </div>
            <div style="font-weight: 700; font-size: 14px; color: #0f172a; margin-bottom: 3px;">On a computer</div>
            <div style="font-size: 13px; color: #64748b; line-height: 1.4;">Opens the web system</div>
          </a>
        </td>

        <td width="4%"></td>

        <!-- On a phone card -->
        <td width="48%" style="vertical-align: top;">
          <a href="${appLink}" style="display: block; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 16px; text-decoration: none; color: inherit;">
            <div style="color: #2563eb; margin-bottom: 8px;">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display: block;">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
                <line x1="12" y1="18" x2="12.01" y2="18"></line>
              </svg>
            </div>
            <div style="font-weight: 700; font-size: 14px; color: #0f172a; margin-bottom: 3px;">On a phone</div>
            <div style="font-size: 13px; color: #64748b; line-height: 1.4;">Opens the app</div>
          </a>
        </td>
      </tr>
    </table>

    <!-- Fallback link -->
    <div style="padding-top: 20px; border-top: 1px solid #f1f5f9; font-size: 12px; color: #64748b;">
      <p style="margin: 0 0 6px 0;">Button not working? Copy this link into your browser:</p>
      <a href="${webLink}" style="color: #2563eb; word-break: break-all; text-decoration: underline; font-size: 12px;">${webLink}</a>
    </div>
  </div>
</body>
</html>
    `.trim();

    const { transporter, from } = await getDynamicTransporter(supabaseAdmin);
    await transporter.sendMail({
      from,
      to: email,
      subject: "You're invited to HR System — Set up your account",
      html: emailHtml,
    });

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
