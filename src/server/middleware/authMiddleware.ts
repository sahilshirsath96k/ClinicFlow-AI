import type { NextFunction, Request, Response } from 'express';
import type { AuthUser, UserRole } from '../../shared/types.js';
import { getRepositorySync } from '../repositories/index.js';
import { verifySessionToken } from '../services/authService.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
  authToken?: string;
}

function getSessionCookie(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  const cookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('clinicflow_session='));

  if (!cookie) return null;

  try {
    return decodeURIComponent(cookie.slice('clinicflow_session='.length));
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization;
    const bearerToken =
      header?.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : null;

    const token = bearerToken || getSessionCookie(req);

    if (!token) {
      throw new UnauthorizedError('Missing or invalid session');
    }

    const payload = verifySessionToken(token);
    const repo = getRepositorySync();
    const user = await repo.findUserById(payload.sub);

    if (!user) {
      throw new UnauthorizedError('User account no longer exists');
    }

    if (!user.isActive) {
      throw new ForbiddenError('Your account is inactive');
    }

    req.authUser = user;
    req.authToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(new UnauthorizedError());
      return;
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      next(new ForbiddenError(`Access restricted to ${allowedRoles.join(' or ')} accounts`));
      return;
    }

    next();
  };
}
