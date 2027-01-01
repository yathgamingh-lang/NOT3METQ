import { createHash, randomBytes } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { developerApiKeys } from '../db/schema.ts';

export const API_SCOPES = ['google.profile.read', 'youtube.channel.read', 'youtube.videos.read', 'youtube.videos.write'] as const;
export type ApiScope = typeof API_SCOPES[number];

export function hashDeveloperKey(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export async function createDeveloperApiKey(userUid: string, name: string, scopes: ApiScope[]) {
  if (!name.trim() || name.trim().length > 60) throw new Error('Key name must be 1–60 characters.');
  const uniqueScopes = [...new Set(scopes)].filter((scope): scope is ApiScope => API_SCOPES.includes(scope as ApiScope));
  if (!uniqueScopes.length) throw new Error('Select at least one permission.');
  const secret = `ntq_live_${randomBytes(32).toString('base64url')}`;
  const keyPrefix = secret.slice(0, 16);
  const [row] = await db.insert(developerApiKeys).values({
    userUid, name: name.trim(), keyPrefix, keyHash: hashDeveloperKey(secret), scopes: JSON.stringify(uniqueScopes),
  }).returning({ id: developerApiKeys.id, name: developerApiKeys.name, keyPrefix: developerApiKeys.keyPrefix, scopes: developerApiKeys.scopes, createdAt: developerApiKeys.createdAt });
  return { ...row, scopes: JSON.parse(row.scopes) as ApiScope[], secret };
}

export async function listDeveloperApiKeys(userUid: string) {
  const rows = await db.select({ id: developerApiKeys.id, name: developerApiKeys.name, keyPrefix: developerApiKeys.keyPrefix, scopes: developerApiKeys.scopes, status: developerApiKeys.status, lastUsedAt: developerApiKeys.lastUsedAt, createdAt: developerApiKeys.createdAt, revokedAt: developerApiKeys.revokedAt })
    .from(developerApiKeys).where(eq(developerApiKeys.userUid, userUid)).orderBy(developerApiKeys.createdAt);
  return rows.map((row) => ({ ...row, scopes: JSON.parse(row.scopes) as ApiScope[] }));
}

export async function revokeDeveloperApiKey(userUid: string, id: number) {
  const [row] = await db.update(developerApiKeys).set({ status: 'revoked', revokedAt: new Date() })
    .where(and(eq(developerApiKeys.userUid, userUid), eq(developerApiKeys.id, id), eq(developerApiKeys.status, 'active')))
    .returning({ id: developerApiKeys.id });
  return Boolean(row);
}

export async function authenticateDeveloperApiKey(raw: string) {
  if (!/^ntq_live_[A-Za-z0-9_-]{30,}$/.test(raw) || raw.length > 128) return null;
  const [row] = await db.select({ id: developerApiKeys.id, userUid: developerApiKeys.userUid, scopes: developerApiKeys.scopes })
    .from(developerApiKeys).where(and(eq(developerApiKeys.keyHash, hashDeveloperKey(raw)), eq(developerApiKeys.status, 'active'), isNull(developerApiKeys.revokedAt))).limit(1);
  if (!row) return null;
  await db.update(developerApiKeys).set({ lastUsedAt: new Date() }).where(eq(developerApiKeys.id, row.id));
  let scopes: ApiScope[] = [];
  try { scopes = JSON.parse(row.scopes) as ApiScope[]; } catch { return null; }
  return { id: row.id, userUid: row.userUid, scopes };
}
