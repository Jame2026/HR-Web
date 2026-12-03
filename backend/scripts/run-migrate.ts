import { execSync } from 'child_process';
import { env } from '../config/env.js';

process.env.DIRECT_URL = env.DIRECT_URL;
console.log('Running Prisma migrate deploy...');
execSync('npx prisma migrate deploy', { stdio: 'inherit' });
console.log('Migrations applied.');
