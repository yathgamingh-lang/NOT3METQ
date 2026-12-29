import type { DecodedIdToken } from 'firebase-admin/auth';

function parseCsvAllowlist(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );
}

export function getAdminUidAllowlist(): Set<string> {
  return parseCsvAllowlist(process.env['ADMIN_UID_ALLOWLIST']);
}

export function getAdminEmailAllowlist(): Set<string> {
  const raw = process.env['ADMIN_EMAIL_ALLOWLIST'];
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function hasEnvAdminAllowlist(): boolean {
  return getAdminUidAllowlist().size > 0 || getAdminEmailAllowlist().size > 0;
}

export function isAllowlistedAdmin(decoded: Pick<DecodedIdToken, 'uid' | 'email' | 'email_verified'>): boolean {
  const uidSet = getAdminUidAllowlist();
  if (uidSet.has(decoded.uid)) return true;

  const email = decoded.email?.trim().toLowerCase();
  const emailSet = getAdminEmailAllowlist();
  if (email && decoded.email_verified !== false && emailSet.has(email)) {
    return true;
  }

  return false;
}
