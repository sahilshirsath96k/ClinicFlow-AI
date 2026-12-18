import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { AuthUser, UserRole } from '../../shared/types.js';
import type { ClinicRepository } from '../repositories/types.js';
import { AppError, ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { assertDateString, assertEmail, assertString } from '../utils/validation.js';

const runtimeFallbackSecret = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configuredSecret = process.env.SESSION_SECRET?.trim();
  if (configuredSecret) {
    if (configuredSecret.length < 32) {
      throw new Error('SESSION_SECRET must contain at least 32 characters.');
    }
    return configuredSecret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET must be configured in production.');
  }

  return runtimeFallbackSecret;
}

interface TokenPayload {
  sub: string;
  role: UserRole;
  exp: number;
  jti: string;
}

const revokedJtis = new Set<string>();

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function issueSessionToken(user: AuthUser): string {
  const payload: TokenPayload = {
    sub: user.id,
    role: user.role,
    exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
    jti: crypto.randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload {
  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new UnauthorizedError('Invalid session token');
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new UnauthorizedError('Invalid session signature');
  }

  let payload: TokenPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
  } catch {
    throw new UnauthorizedError('Malformed session payload');
  }

  if (!payload.sub || !payload.role || !payload.exp || !payload.jti) {
    throw new UnauthorizedError('Incomplete session token');
  }
  if (Date.now() > payload.exp) {
    throw new UnauthorizedError('Session has expired, please sign in again');
  }
  if (revokedJtis.has(payload.jti)) {
    throw new UnauthorizedError('Session has been logged out');
  }
  return payload;
}

export function revokeSessionToken(token: string): void {
  try {
    const payload = verifySessionToken(token);
    revokedJtis.add(payload.jti);
  } catch {
    // Ignore invalid tokens on logout
  }
}

export class AuthService {
  constructor(private repo: ClinicRepository) {}

  async registerPatient(input: {
    fullName: unknown;
    email: unknown;
    password: unknown;
    phone: unknown;
    dateOfBirth: unknown;
  }): Promise<{ user: AuthUser; token: string }> {
    const fullName = assertString(input.fullName, 'Full name', 2, 120);
    const email = assertEmail(input.email);
    const password = assertString(input.password, 'Password', 8, 128);
    const phone = assertString(input.phone, 'Phone number', 7, 25);
    const dateOfBirth = assertDateString(input.dateOfBirth, 'Date of birth');

    const passwordHash = await hashPassword(password);
    const user = await this.repo.createPatientUser({
      fullName,
      email,
      passwordHash,
      phone,
      dateOfBirth,
    });

    await this.repo.recordAuditLog(user.id, 'PATIENT_REGISTERED', 'user', user.id);
    const token = issueSessionToken(user);
    return { user, token };
  }

  async login(input: { email: unknown; password: unknown }): Promise<{ user: AuthUser; token: string }> {
    const email = assertEmail(input.email);
    const password = assertString(input.password, 'Password', 1, 128);

    const record = await this.repo.findUserByEmail(email);
    if (!record) {
      throw new UnauthorizedError('Invalid email or password');
    }
    if (!record.isActive) {
      throw new ForbiddenError('This account has been deactivated. Please contact clinic administration.');
    }

    const ok = await verifyPassword(password, record.passwordHash);
    if (!ok) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const user = await this.repo.findUserById(record.id);
    if (!user) {
      throw new AppError('Unable to load user profile', 500, 'INTERNAL_ERROR');
    }

    await this.repo.recordAuditLog(user.id, 'USER_LOGIN', 'user', user.id);
    const token = issueSessionToken(user);
    return { user, token };
  }
}
