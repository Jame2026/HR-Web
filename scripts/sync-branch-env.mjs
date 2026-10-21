#!/usr/bin/env node
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function getCurrentGitBranch() {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

const currentBranch = getCurrentGitBranch();
const isLocalTesting = currentBranch === 'local-testing';

console.log(`[Branch Env] Detected branch: "${currentBranch || 'unknown'}"`);

if (isLocalTesting) {
  console.log('[Branch Env] Switching to team test DB (mltkqbcjavgfclitgvin.supabase.co)...');
  const testRootEnv = path.join(rootDir, '.env.local-testing');
  const testServerEnv = path.join(rootDir, 'server', '.env.local-testing');

  if (fs.existsSync(testRootEnv)) {
    fs.copyFileSync(testRootEnv, path.join(rootDir, '.env.local'));
  }
  if (fs.existsSync(testServerEnv)) {
    fs.copyFileSync(testServerEnv, path.join(rootDir, 'server', '.env.local'));
  }
  console.log('[Branch Env] ✅ Configured for team testing (mltkqbcjavgfclitgvin)');
} else {
  console.log('[Branch Env] Ensuring project DB (jnrozihprpjvnofjlbtd.supabase.co)...');
  // Copy or write main env to .env.local
  const rootEnvLocal = path.join(rootDir, '.env.local');
  const serverEnvLocal = path.join(rootDir, 'server', '.env.local');

  const rootContent = `# ============================================================
#  LOCAL DEV OVERRIDE  —  .env.local
# ============================================================
#  Default Project: jnrozihprpjvnofjlbtd
# ============================================================

DATABASE_URL="postgresql://postgres.jnrozihprpjvnofjlbtd:aUBj7JySbMn1b4sH@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.jnrozihprpjvnofjlbtd:aUBj7JySbMn1b4sH@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres"

VITE_PUBLIC_SUPABASE_URL=https://jnrozihprpjvnofjlbtd.supabase.co
VITE_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_qWofxyEqn3G-sIzIlRJNJg_PCXZUuuz

SUPABASE_URL=https://jnrozihprpjvnofjlbtd.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_qWofxyEqn3G-sIzIlRJNJg_PCXZUuuz
SUPABASE_ANON_KEY=sb_publishable_qWofxyEqn3G-sIzIlRJNJg_PCXZUuuz
SUPABASE_SERVICE_ROLE_KEY=sb_secret_y7CgZdpSBJJi1N84UpNsgA_-_EdRkpl
SUPABASE_SECRET_KEY=sb_secret_y7CgZdpSBJJi1N84UpNsgA_-_EdRkpl
SUPABASE_JWKS_URL=https://jnrozihprpjvnofjlbtd.supabase.co/auth/v1/.well-known/jwks.json

VITE_APP_URL=http://localhost:3000/
VITE_BOOTSTRAP_ADMIN_EMAILS=admin@hrmops.com,hrmsystem.ops@gmail.com,honsreyka6@gmail.com
REDIS_URL=""
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=hrmstaging@gmail.com
SMTP_PASS=jnyxlpzyrjetwxzy
EMAIL_FROM=HRSystem <hrmstaging@gmail.com>
QUOTE_EMAIL_TO=hrmsystem.ops@gmail.com
GOOGLE_MAPS_API_KEY=AIzaSyCdW-1NCYRZ4iBzvqJ6fZi3iFO9wCDk_6w
VITE_GOOGLE_MAPS_API_KEY=AIzaSyCdW-1NCYRZ4iBzvqJ6fZi3iFO9wCDk_6w
`;

  const serverContent = `# ============================================================
#  LOCAL DEV OVERRIDE  —  server/.env.local
# ============================================================
#  Default Project: jnrozihprpjvnofjlbtd
# ============================================================

DATABASE_URL="postgresql://postgres.jnrozihprpjvnofjlbtd:aUBj7JySbMn1b4sH@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.jnrozihprpjvnofjlbtd:aUBj7JySbMn1b4sH@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres"

PORT=4000
NODE_ENV=development

SUPABASE_URL=https://jnrozihprpjvnofjlbtd.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_y7CgZdpSBJJi1N84UpNsgA_-_EdRkpl
SUPABASE_PUBLISHABLE_KEY=sb_publishable_qWofxyEqn3G-sIzIlRJNJg_PCXZUuuz
SUPABASE_ANON_KEY=sb_publishable_qWofxyEqn3G-sIzIlRJNJg_PCXZUuuz
SUPABASE_JWKS_URL=https://jnrozihprpjvnofjlbtd.supabase.co/auth/v1/.well-known/jwks.json

REDIS_URL=""
REDIS_TLS=false

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=hrmstaging@gmail.com
SMTP_PASS=jnyxlpzyrjetwxzy
EMAIL_FROM="HRSystem <hrmstaging@gmail.com>"
QUOTE_EMAIL_TO=hrmsystem.ops@gmail.com

AWS_S3_BUCKET=hrsystem-ops
AWS_S3_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIAQA22XOVQKUM6YD5U
AWS_SECRET_ACCESS_KEY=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
CLOUDFLARE_ACCOUNT_ID=d6e8a97845474ea161f3db22378d9a73
R2_ACCESS_KEY_ID=f1b941b2a07f8057aa2fd6e1c1242527
R2_SECRET_ACCESS_KEY=bff941ca3942e68d9fc29bbc6f171607eb90c9881bb6334454d9e918b242961c
R2_BUCKET_NAME=hr-documents
`;

  fs.writeFileSync(rootEnvLocal, rootContent, 'utf8');
  fs.writeFileSync(serverEnvLocal, serverContent, 'utf8');
  console.log('[Branch Env] ✅ Configured for project DB (jnrozihprpjvnofjlbtd)');
}
