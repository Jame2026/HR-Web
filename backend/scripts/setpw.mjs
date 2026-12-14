import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
const url = 'postgresql://postgres:HRM%402026%23%24@159.223.56.237:5434/postgres?sslmode=disable';
const pc = new PrismaClient({ datasources: { db: { url } } });
const email = 'hrmsystem.ops@gmail.com';
const user = await pc.users.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
await pc.users.update({ where: { id: user.id }, data: { encrypted_password: bcrypt.hashSync('Test123!', 10), deleted_at: null } });
console.log('set', user.id);
await pc.$disconnect();
