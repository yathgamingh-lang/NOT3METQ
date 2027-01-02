import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { isAllowlistedAdmin } from '../lib/admin-auth.ts';
import { getOrCreateUser } from '../db/queries.ts';
import type { DbUser } from '../db/queries.ts';

export interface AuthRequest extends Request {
  decodedUser?: DecodedIdToken;
  dbUser?: DbUser;
  isAdmin?: boolean;
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing bearer token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Empty token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.decodedUser = decoded;

    const allowlisted = isAllowlistedAdmin(decoded);
    const dbUser = await getOrCreateUser({
      uid: decoded.uid,
      email: decoded.email ?? '',
      displayName:
        decoded.name?.trim() ||
        (decoded.email ? decoded.email.split('@')[0] : 'NOT3METQ Member'),
      avatarUrl: decoded.picture ?? null,
      promoteToAdmin: allowlisted,
    });

    req.dbUser = dbUser;
    req.isAdmin = allowlisted || dbUser.role === 'admin';
    // Vercel's catch-all adapter can expose the same profile route as `/me`
    // when the API is mounted under `/api`. Keep the exemption exact so no
    // other endpoint can bypass MFA enforcement.
    const authPath = req.path.replace(/\/+$/, '') || '/';
    const setupAllowed =
      authPath === '/api/me' ||
      authPath === '/me' ||
      authPath.startsWith('/api/security/') ||
      authPath.startsWith('/security/');
    if (!setupAllowed) {
      const { isMfaComplete, isMfaEnforcementActive, verifyMfaSession } = await import('../lib/account-mfa.ts');
      const cookie = req.headers.cookie ?? '';
      const sessionToken = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith('not3metq_mfa='))?.slice('not3metq_mfa='.length);
      const mfaComplete = await isMfaComplete(dbUser.uid);
      if ((!mfaComplete && isMfaEnforcementActive()) || (mfaComplete && !verifyMfaSession(dbUser.uid, sessionToken))) {
        res.status(403).json({ error: 'Complete mandatory NOT3METQ two-step verification to continue.', code: 'MFA_REQUIRED' });
        return;
      }
    }
    next();
  } catch (error) {
    console.error('Authentication check failed:', error);
    const message =
      error instanceof Error && error.message.includes('Database')
        ? error.message
        : 'Invalid or expired authentication token.';
    const status = message.includes('Database') ? 500 : 401;
    res.status(status).json({ error: message });
  }
}

export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.dbUser || !req.isAdmin) {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}
