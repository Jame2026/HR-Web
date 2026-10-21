import dotenv from 'dotenv';
import { execSync } from 'node:child_process';

dotenv.config();

function getCurrentGitBranch(): string {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

const currentBranch = getCurrentGitBranch();
const isLocalTesting = currentBranch === 'local-testing';

// Default project (for all branches except local-testing): jnrozihprpjvnofjlbtd
// Team test project (for local-testing branch): mltkqbcjavgfclitgvin
const branchSupabaseUrl = isLocalTesting
  ? 'https://mltkqbcjavgfclitgvin.supabase.co'
  : 'https://jnrozihprpjvnofjlbtd.supabase.co';

const branchDatabaseUrl = isLocalTesting
  ? 'postgresql://postgres.mltkqbcjavgfclitgvin:y4TKXWuPJh586jwN@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true'
  : 'postgresql://postgres.jnrozihprpjvnofjlbtd:aUBj7JySbMn1b4sH@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres?pgbouncer=true';

const branchDirectUrl = isLocalTesting
  ? 'postgresql://postgres.mltkqbcjavgfclitgvin:y4TKXWuPJh586jwN@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres'
  : 'postgresql://postgres.jnrozihprpjvnofjlbtd:aUBj7JySbMn1b4sH@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres';

const branchServiceRoleKey = isLocalTesting
  ? 'sb_secret_l-UtHRfvhGJAGud5usQtRA_TLiVC2WG'
  : 'sb_secret_y7CgZdpSBJJi1N84UpNsgA_-_EdRkpl';

const branchAnonKey = isLocalTesting
  ? 'sb_publishable_P3DhfxCNXcp8pyrFFoGreg_UkGN96ao'
  : 'sb_publishable_qWofxyEqn3G-sIzIlRJNJg_PCXZUuuz';

const branchJwksUrl = isLocalTesting
  ? 'https://mltkqbcjavgfclitgvin.supabase.co/auth/v1/.well-known/jwks.json'
  : 'https://jnrozihprpjvnofjlbtd.supabase.co/auth/v1/.well-known/jwks.json';

// Sync process.env so that external modules (Prisma, Supabase SDK) always reflect the active branch DB
process.env.DATABASE_URL = branchDatabaseUrl;
process.env.DIRECT_URL = branchDirectUrl;
process.env.SUPABASE_URL = branchSupabaseUrl;
process.env.SUPABASE_SERVICE_ROLE_KEY = branchServiceRoleKey;
process.env.SUPABASE_SECRET_KEY = branchServiceRoleKey;
process.env.SUPABASE_PUBLISHABLE_KEY = branchAnonKey;
process.env.SUPABASE_ANON_KEY = branchAnonKey;
process.env.SUPABASE_JWKS_URL = branchJwksUrl;

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 4000,
  DATABASE_URL: branchDatabaseUrl,
  DIRECT_URL: branchDirectUrl,
  SUPABASE_URL: branchSupabaseUrl,
  SUPABASE_SERVICE_ROLE_KEY: branchServiceRoleKey,
  SUPABASE_ANON_KEY: branchAnonKey,
  SUPABASE_JWKS_URL: branchJwksUrl,
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '',
  TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID || '',
  FRONTEND_URL: process.env.FRONTEND_URL || process.env.VITE_APP_URL || process.env.CLIENT_URL || process.env.APP_URL || '',
  CORS_ORIGIN: process.env.CORS_ORIGIN || '',
  REDIS_URL: process.env.REDIS_URL || '',
  REDIS_HOST: process.env.REDIS_HOST || '127.0.0.1',
  REDIS_PORT: Number(process.env.REDIS_PORT) || 6379,
  REDIS_PASSWORD: process.env.REDIS_PASSWORD || '',
  REDIS_TLS: process.env.REDIS_TLS === 'true',
};

