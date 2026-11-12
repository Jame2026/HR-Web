import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { prisma } from '../../../config/database.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';

const RP_NAME = 'HR Nexus';

function resolveEmployeeId(userId: string, email?: string): Promise<{ id: string; first_name: string; last_name: string; email: string | null } | null> {
  return prisma.employees.findFirst({
    where: {
      deleted_at: null,
      OR: [
        ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
        { id: userId },
      ],
    },
    select: { id: true, first_name: true, last_name: true, email: true },
  });
}

type Employee = NonNullable<Awaited<ReturnType<typeof resolveEmployeeId>>>;
type Credential = NonNullable<Awaited<ReturnType<typeof prisma.public_webauthn_credentials.findFirst>>>;
type ChallengeRow = NonNullable<Awaited<ReturnType<typeof prisma.public_webauthn_challenges.findFirst>>>;
type AuthenticateBody = { step?: string; rpID?: string; origin?: string; response?: any };

async function registrationOptions(employee: Employee, email: string, rpID: string) {
  const existing = await prisma.public_webauthn_credentials.findMany({ where: { employee_id: employee.id }, select: { credential_id: true } });
  const options = await generateRegistrationOptions({
    rpName: RP_NAME, rpID, userID: new TextEncoder().encode(employee.id), userName: email,
    userDisplayName: `${employee.first_name} ${employee.last_name}`, attestationType: 'none',
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
    excludeCredentials: existing.map((credential) => ({ id: credential.credential_id })),
  });
  await prisma.public_webauthn_challenges.deleteMany({ where: { employee_id: employee.id, purpose: 'register' } });
  await prisma.public_webauthn_challenges.create({ data: { employee_id: employee.id, challenge: options.challenge, purpose: 'register' } });
  return { options };
}

async function authenticationOptions(employee: Employee, rpID: string) {
  const creds = await prisma.public_webauthn_credentials.findMany({ where: { employee_id: employee.id }, select: { credential_id: true } });
  if (creds.length === 0) throw new AppError('No fingerprint registered for this device yet.', 404);
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'required', allowCredentials: creds.map((credential) => ({ id: credential.credential_id })) });
  await prisma.public_webauthn_challenges.deleteMany({ where: { employee_id: employee.id, purpose: 'authenticate' } });
  await prisma.public_webauthn_challenges.create({ data: { employee_id: employee.id, challenge: options.challenge, purpose: 'authenticate' } });
  return { options };
}

// ---------- authenticate: verify step ----------

function findLiveChallenge(employeeId: string, purpose: 'register' | 'authenticate') {
  return prisma.public_webauthn_challenges.findFirst({
    where: { employee_id: employeeId, purpose, expires_at: { gt: new Date() } },
    orderBy: { created_at: 'desc' },
  });
}

async function runAuthenticationVerification(body: AuthenticateBody, rpID: string, challengeRow: ChallengeRow, cred: Credential) {
  try {
    return await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: challengeRow.challenge,
      expectedOrigin: body.origin || '',
      expectedRPID: rpID,
      credential: {
        id: cred.credential_id,
        publicKey: new Uint8Array(Buffer.from(cred.public_key, 'base64')),
        counter: Number(cred.counter),
      },
      requireUserVerification: true,
    });
  } catch (err: any) {
    logger.warn('[WebAuthn] Authentication verification failed:', err?.message || err);
    throw new AppError('Verification failed.', 400);
  }
}

async function authenticationVerify(employee: Employee, rpID: string, body: AuthenticateBody) {
  const challengeRow = await findLiveChallenge(employee.id, 'authenticate');
  if (!challengeRow) throw new AppError('Verification expired — please try again.', 400);

  const credId = body.response?.id as string | undefined;
  if (!credId) throw new AppError('Malformed request.', 400);

  const cred = await prisma.public_webauthn_credentials.findFirst({
    where: { credential_id: credId, employee_id: employee.id },
  });
  if (!cred) throw new AppError('Unknown device.', 400);

  const verification = await runAuthenticationVerification(body, rpID, challengeRow, cred);
  if (!verification.verified) throw new AppError('Verification failed.', 400);

  await prisma.public_webauthn_credentials.update({
    where: { id: cred.id },
    data: { counter: verification.authenticationInfo.newCounter, last_used_at: new Date() },
  });
  await prisma.public_webauthn_challenges.delete({ where: { id: challengeRow.id } });

  return { verified: true };
}

export class WebAuthnService {
  /**
   * Passkey/device-fingerprint registration (ported from the webauthn-register
   * edge function). step=options generates attestation options and stores a
   * challenge; step=verify validates the attestation and stores the credential.
   */
  async register(userId: string, email: string | undefined, body: { step?: string; rpID?: string; origin?: string; response?: any; deviceLabel?: string }) {
    if (!email) throw new AppError('Not authenticated', 401);
    const employee = await resolveEmployeeId(userId, email);
    if (!employee) throw new AppError('No employee record linked to this account.', 404);

    const rpID = body.rpID;
    if (!rpID) throw new AppError('Missing rpID', 400);

    if (body.step === 'options') return registrationOptions(employee, email, rpID);

    if (body.step === 'verify') {
      const challengeRow = await findLiveChallenge(employee.id, 'register');
      if (!challengeRow) throw new AppError('Registration expired — please try again.', 400);

      let verification;
      try {
        verification = await verifyRegistrationResponse({
          response: body.response,
          expectedChallenge: challengeRow.challenge,
          expectedOrigin: body.origin || '',
          expectedRPID: rpID,
        });
      } catch (err: any) {
        logger.warn('[WebAuthn] Registration verification failed:', err?.message || err);
        throw new AppError('Verification failed.', 400);
      }

      if (!verification.verified || !verification.registrationInfo) {
        throw new AppError('Verification failed.', 400);
      }

      const { credential } = verification.registrationInfo;
      await prisma.public_webauthn_credentials.create({
        data: {
          employee_id: employee.id,
          credential_id: credential.id,
          public_key: Buffer.from(credential.publicKey).toString('base64'),
          counter: credential.counter,
          device_label: body.deviceLabel || 'This device',
        },
      });
      await prisma.public_webauthn_challenges.delete({ where: { id: challengeRow.id } });

      return { verified: true };
    }

    throw new AppError('Unknown step', 400);
  }

  /**
   * Passkey authentication (ported from the webauthn-authenticate edge
   * function). Used for device-fingerprint step-up verification.
   */
  async authenticate(userId: string, email: string | undefined, body: AuthenticateBody) {
    if (!email) throw new AppError('Not authenticated', 401);
    const employee = await resolveEmployeeId(userId, email);
    if (!employee) throw new AppError('No employee record linked to this account.', 404);

    const rpID = body.rpID;
    if (!rpID) throw new AppError('Missing rpID', 400);

    if (body.step === 'options') return authenticationOptions(employee, rpID);
    if (body.step === 'verify') return authenticationVerify(employee, rpID, body);

    throw new AppError('Unknown step', 400);
  }
}

export const webAuthnService = new WebAuthnService();