import dotenv from 'dotenv';

dotenv.config();

// Explicit environment configuration works in containers and detached checkouts.
// Never infer database credentials from the current Git branch.
function required(name: string, value = process.env[name]): string {
  if (!value?.trim()) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const databaseUrl = required('DATABASE_URL');
const directUrl = process.env.DIRECT_URL || databaseUrl;
const supabaseUrl = required('SUPABASE_URL', process.env.SUPABASE_URL || process.env.VITE_PUBLIC_SUPABASE_URL);
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
const anonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_PUBLIC_SUPABASE_ANON_KEY || '';
if (!serviceRoleKey && !anonKey) {
  throw new Error('Set SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY');
}
const jwksUrl = process.env.SUPABASE_JWKS_URL || `${supabaseUrl.replace(/\/$/, '')}/auth/v1/.well-known/jwks.json`;

// Normalize aliases for integrations that read process.env directly.
process.env.SUPABASE_URL = supabaseUrl;
process.env.SUPABASE_SERVICE_ROLE_KEY = serviceRoleKey;
process.env.SUPABASE_ANON_KEY = anonKey;

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 4000,
  DATABASE_URL: databaseUrl,
  DIRECT_URL: directUrl,
  SUPABASE_URL: supabaseUrl,
  SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
  SUPABASE_ANON_KEY: anonKey,
  SUPABASE_JWKS_URL: jwksUrl,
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

