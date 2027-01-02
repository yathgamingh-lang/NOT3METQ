import type { ApiScope } from './developer-api-keys.ts';

const VALID_SCOPES = new Set<ApiScope>([
  'not3metq.profile.read',
  'not3metq.integrations.read',
  'google.profile.read',
  'github.profile.read',
  'youtube.channel.read',
  'youtube.videos.read',
  'youtube.videos.write',
  'youtube.analytics.read',
  'youtube.playlists.read',
  'youtube.comments.read',
]);

export function normalizeDeveloperApiKeyInput(name: unknown, scopes: unknown): { name: string; scopes: ApiScope[] } {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 60) {
    throw new Error('Key name must be 1–60 characters.');
  }
  if (!Array.isArray(scopes) || scopes.length === 0 || scopes.length > VALID_SCOPES.size ||
      scopes.some((scope) => typeof scope !== 'string' || !VALID_SCOPES.has(scope as ApiScope))) {
    throw new Error('Select one or more supported API permissions.');
  }
  return { name: name.trim(), scopes: [...new Set(scopes as ApiScope[])] };
}
