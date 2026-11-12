-- Local authentication: refresh-token sessions for the Express-owned auth stack.
-- Accounts continue to live in auth.users (GoTrue-compatible shape) so existing
-- foreign keys from public tables (email_otps, user_role_assignments,
-- password_reset_requests, ...) keep working during the Supabase migration.

CREATE TABLE IF NOT EXISTS "public"."user_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "refresh_token_hash" VARCHAR(128) NOT NULL,
    "user_agent" TEXT,
    "ip" TEXT,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "rotated_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_sessions_refresh_token_hash_key" UNIQUE ("refresh_token_hash"),
    CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);

CREATE INDEX IF NOT EXISTS "idx_user_sessions_user_id" ON "public"."user_sessions"("user_id");
CREATE INDEX IF NOT EXISTS "idx_user_sessions_expires_at" ON "public"."user_sessions"("expires_at");

-- One-time reset tokens issued when an admin approves a password reset request.
ALTER TABLE "public"."password_reset_requests"
    ADD COLUMN IF NOT EXISTS "reset_token_hash" VARCHAR(128),
    ADD COLUMN IF NOT EXISTS "reset_token_expires_at" TIMESTAMPTZ(6);

CREATE UNIQUE INDEX IF NOT EXISTS "idx_password_reset_requests_token_hash"
    ON "public"."password_reset_requests"("reset_token_hash")
    WHERE "reset_token_hash" IS NOT NULL;

-- One-time tokens for account invites (and future recovery flows issued outside
-- the password_reset_requests approval pipeline).
CREATE TABLE IF NOT EXISTS "public"."auth_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "purpose" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "auth_tokens_token_hash_key" UNIQUE ("token_hash"),
    CONSTRAINT "auth_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);

CREATE INDEX IF NOT EXISTS "idx_auth_tokens_user_id" ON "public"."auth_tokens"("user_id");
