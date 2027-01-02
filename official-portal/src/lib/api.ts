import { authFetch } from './firebase.ts';
import type {
  AdminOverviewPayload,
  GitHubReleaseInfo,
  MePayload,
  PortalDisplaySettings,
  PortalUser,
  PremiumState,
} from '../types/portal.ts';

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const raw = await response.text();
  let data: ({ error?: string } & T) | null = null;
  try { data = raw ? JSON.parse(raw) as { error?: string } & T : null; } catch { /* handled with status below */ }
  if (!response.ok) {
    const detail = data?.error || (raw && raw.length < 240 ? raw.replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim() : '');
    const endpoint = new URL(response.url).pathname;
    throw new Error(detail ? `Request failed (${response.status}) at ${endpoint}: ${detail}` : `Request failed (${response.status}) at ${endpoint}.`);
  }
  if (!data) throw new Error(`Invalid server response (${response.status}) at ${new URL(response.url).pathname}.`);
  return data;
}

export async function fetchLatestRelease(refresh = false): Promise<{
  release: GitHubReleaseInfo;
  displaySettings: PortalDisplaySettings;
}> {
  const query = refresh ? '?refresh=1' : '';
  const res = await fetch(`/api/release/latest${query}`);
  return parseJsonOrThrow(res);
}

export async function fetchMe(): Promise<MePayload> {
  const res = await authFetch('/api/me');
  return parseJsonOrThrow<MePayload>(res);
}

export async function updateDisplayNameApi(displayName: string): Promise<{ user: PortalUser }> {
  const res = await authFetch('/api/me', {
    method: 'PATCH',
    body: JSON.stringify({ displayName }),
  });
  return parseJsonOrThrow<{ user: PortalUser }>(res);
}

export async function markAllNotificationsReadApi(): Promise<void> {
  const res = await authFetch('/api/notifications/read-all', { method: 'POST' });
  await parseJsonOrThrow(res);
}

export async function claimInitialAdminApi(): Promise<{ claimed: boolean; role: string }> {
  const res = await authFetch('/api/admin/claim-initial-owner', { method: 'POST' });
  return parseJsonOrThrow(res);
}

export async function fetchPremiumStatusApi(): Promise<PremiumState> {
  const res = await authFetch('/api/premium/status');
  return parseJsonOrThrow<PremiumState>(res);
}

export async function submitProofImageApi(file: File): Promise<{ message: string }> {
  const formData = new FormData();
  formData.append('subscribedConfirmed', 'true');
  formData.append('proofImage', file);
  const res = await authFetch('/api/premium/submissions', {
    method: 'POST',
    body: formData,
  });
  return parseJsonOrThrow(res);
}

export async function fetchPrivateProofBlobUrl(submissionId: number): Promise<string> {
  const res = await authFetch(`/api/proofs/${submissionId}/file`);
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Could not load proof screenshot.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function deleteProofFileApi(submissionId: number): Promise<void> {
  const res = await authFetch(`/api/proofs/${submissionId}/file`, {
    method: 'DELETE',
  });
  await parseJsonOrThrow(res);
}

export async function fetchAdminOverviewApi(): Promise<AdminOverviewPayload> {
  const res = await authFetch('/api/admin/overview');
  return parseJsonOrThrow<AdminOverviewPayload>(res);
}

export async function reviewSubmissionApi(
  submissionId: number,
  decision: 'approve' | 'reject',
  reviewNote: string,
): Promise<{ status: string }> {
  const res = await authFetch(`/api/admin/submissions/${submissionId}/review`, {
    method: 'POST',
    body: JSON.stringify({ decision, reviewNote }),
  });
  return parseJsonOrThrow(res);
}

export async function revokeCodeApi(codeId: number, reason: string): Promise<void> {
  const res = await authFetch(`/api/admin/codes/${codeId}/revoke`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  await parseJsonOrThrow(res);
}

export async function createAnnouncementApi(payload: {
  title: string;
  body: string;
  tone: 'info' | 'gold' | 'alert';
  isActive: boolean;
}): Promise<void> {
  const res = await authFetch('/api/admin/announcements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  await parseJsonOrThrow(res);
}

export async function toggleAnnouncementApi(id: number, isActive: boolean): Promise<void> {
  const res = await authFetch(`/api/admin/announcements/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
  await parseJsonOrThrow(res);
}

export async function deleteAnnouncementApi(id: number): Promise<void> {
  const res = await authFetch(`/api/admin/announcements/${id}`, {
    method: 'DELETE',
  });
  await parseJsonOrThrow(res);
}

export async function savePortalSettingsApi(
  settings: PortalDisplaySettings,
): Promise<{ portalSettings: PortalDisplaySettings }> {
  const res = await authFetch('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  return parseJsonOrThrow(res);
}

export function formatDate(raw: string | null | undefined): string {
  if (!raw) return '—';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function fetchConnectedDevicesApi(): Promise<{ devices: import('../types/portal.ts').ConnectedDevice[] }> {
  const res = await authFetch('/api/devices');
  return parseJsonOrThrow(res);
}

export async function revokeConnectedDeviceApi(id: number): Promise<void> {
  const res = await authFetch('/api/devices/' + id, { method: 'DELETE' });
  await parseJsonOrThrow(res);
}


export async function fetchIntegrationStatusApi(): Promise<{
  sharedSecurityReady: boolean;
  providers: Array<{ provider: string; configured: boolean; missing: string[]; status: string }>;
  connections: Array<{ provider: string; accountLabel: string | null; scopes: string; expiresAt: string | null; updatedAt: string }>;
  note: string;
}> {
  const res = await authFetch('/api/integrations/status');
  return parseJsonOrThrow(res);
}

export async function connectIntegrationApi(provider: string): Promise<{ authorizationUrl: string }> {
  const res = await authFetch(`/api/integrations/${encodeURIComponent(provider)}/connect`);
  return parseJsonOrThrow(res);
}

export async function disconnectIntegrationApi(provider: string): Promise<void> {
  const res = await authFetch(`/api/integrations/${encodeURIComponent(provider)}`, { method: 'DELETE' });
  await parseJsonOrThrow(res);
}


export async function refreshIntegrationApi(provider: string): Promise<void> {
  const res = await authFetch(`/api/integrations/${encodeURIComponent(provider)}/refresh`, { method: 'POST' });
  await parseJsonOrThrow(res);
}



export interface YouTubeVideoItem {
  id?: { videoId?: string };
  snippet?: { title?: string; description?: string; thumbnails?: Record<string, { url?: string }> };
}

export async function fetchYouTubeVideosApi(): Promise<{ items?: YouTubeVideoItem[]; nextPageToken?: string }> {
  const res = await authFetch('/api/youtube/videos');
  return parseJsonOrThrow(res);
}

export async function updateYouTubeVideoApi(videoId: string, payload: { title?: string; description?: string; tags?: string[]; categoryId?: string; privacyStatus?: 'private' | 'unlisted' | 'public' }): Promise<void> {
  const confirmPublish = payload.privacyStatus && payload.privacyStatus !== 'private'
    ? window.confirm(`Confirm changing this video's visibility to ${payload.privacyStatus}? It may become visible to others.`)
    : false;
  if (payload.privacyStatus && payload.privacyStatus !== 'private' && !confirmPublish) throw new Error('Visibility change cancelled.');
  const res = await authFetch(`/api/youtube/videos/${encodeURIComponent(videoId)}`, { method: 'PATCH', body: JSON.stringify({ ...payload, confirmPublish }) });
  await parseJsonOrThrow(res);
}

export async function setYouTubeThumbnailApi(videoId: string, file: File): Promise<void> {
  if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024) {
    throw new Error('Choose a JPEG or PNG thumbnail under 2 MB.');
  }
  if (!window.confirm('Replace this video’s YouTube thumbnail with the selected image?')) throw new Error('Thumbnail update cancelled.');
  const form = new FormData();
  form.append('thumbnail', file);
  form.append('confirm', 'true');
  const res = await authFetch(`/api/youtube/videos/${encodeURIComponent(videoId)}/thumbnail`, {
    method: 'POST',
    body: form,
  });
  await parseJsonOrThrow(res);
}

export async function deleteYouTubeVideoApi(videoId: string): Promise<void> {
  const res = await authFetch(`/api/youtube/videos/${encodeURIComponent(videoId)}`, { method: 'DELETE', body: JSON.stringify({ confirm: true }) });
  await parseJsonOrThrow(res);
}

export async function fetchYouTubePlaylistsApi(): Promise<{ items?: Array<{ id?: string; snippet?: { title?: string; description?: string } }> }> {
  const res = await authFetch('/api/youtube/playlists');
  return parseJsonOrThrow(res);
}


export interface YouTubeCommentThread {
  id?: string;
  snippet?: {
    topLevelComment?: {
      id?: string;
      snippet?: { textDisplay?: string; authorDisplayName?: string };
    };
  };
}

export async function fetchYouTubeCommentsApi(videoId: string): Promise<{ items?: YouTubeCommentThread[] }> {
  const res = await authFetch(`/api/youtube/videos/${encodeURIComponent(videoId)}/comments`);
  return parseJsonOrThrow(res);
}

export async function deleteYouTubeCommentApi(commentId: string): Promise<void> {
  const res = await authFetch(`/api/youtube/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE', body: JSON.stringify({ confirm: true }) });
  await parseJsonOrThrow(res);
}

export async function updateYouTubePlaylistApi(playlistId: string, payload: { title?: string; description?: string; privacyStatus?: 'private' | 'unlisted' | 'public' }): Promise<void> {
  const confirmPublish = payload.privacyStatus && payload.privacyStatus !== 'private'
    ? window.confirm(`Confirm changing this playlist visibility to ${payload.privacyStatus}? It may become visible to others.`)
    : false;
  if (payload.privacyStatus && payload.privacyStatus !== 'private' && !confirmPublish) throw new Error('Visibility change cancelled.');
  const res = await authFetch(`/api/youtube/playlists/${encodeURIComponent(playlistId)}`, { method: 'PATCH', body: JSON.stringify({ ...payload, confirmPublish }) });
  await parseJsonOrThrow(res);
}


export async function moderateYouTubeCommentApi(commentId: string, moderationStatus: 'heldForReview' | 'published' | 'rejected'): Promise<void> {
  if (!window.confirm(`Confirm changing this comment's moderation status to ${moderationStatus}?`)) {
    throw new Error('Comment moderation cancelled.');
  }
  const res = await authFetch(`/api/youtube/comments/${encodeURIComponent(commentId)}/moderation`, {
    method: 'POST',
    body: JSON.stringify({ moderationStatus, confirm: true }),
  });
  await parseJsonOrThrow(res);
}

export async function deleteYouTubePlaylistApi(playlistId: string): Promise<void> {
  const res = await authFetch(`/api/youtube/playlists/${encodeURIComponent(playlistId)}`, { method: 'DELETE', body: JSON.stringify({ confirm: true }) });
  await parseJsonOrThrow(res);
}


export async function fetchYouTubeAnalyticsApi(startDate: string, endDate: string): Promise<{ columnHeaders?: Array<{ name?: string }>; rows?: Array<Array<string | number>> }> {
  const query = new URLSearchParams({ startDate, endDate });
  const res = await authFetch(`/api/youtube/analytics?${query.toString()}`);
  return parseJsonOrThrow(res);
}


export async function uploadYouTubeVideoApi(file: File, metadata: {
  title: string;
  description: string;
  categoryId: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
}): Promise<{ id?: string; snippet?: { title?: string }; status?: { privacyStatus?: string } }> {
  const confirmPublish = metadata.privacyStatus !== 'private'
    ? window.confirm(`Confirm uploading this video as ${metadata.privacyStatus}. It may become visible to others.`)
    : false;
  if (metadata.privacyStatus !== 'private' && !confirmPublish) throw new Error('Upload cancelled.');
  const sessionResponse = await authFetch('/api/youtube/uploads/session', {
    method: 'POST',
    body: JSON.stringify({
      ...metadata,
      mimeType: file.type,
      fileSizeBytes: file.size,
      confirmUpload: true,
      confirmPublish,
    }),
  });
  const session = await parseJsonOrThrow<{ uploadUrl: string }>(sessionResponse);
  const uploadResponse = await fetch(session.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  const data = await uploadResponse.json().catch(() => ({})) as { error?: { message?: string }; id?: string; snippet?: { title?: string }; status?: { privacyStatus?: string } };
  if (!uploadResponse.ok) throw new Error(data.error?.message || `YouTube video upload failed (${uploadResponse.status}).`);
  return data;
}


export interface YouTubePlaylistItem {
  id?: string;
  snippet?: { title?: string; position?: number; playlistId?: string; resourceId?: { videoId?: string } };
}

export async function fetchYouTubePlaylistItemsApi(playlistId: string): Promise<{ items?: YouTubePlaylistItem[] }> {
  const res = await authFetch(`/api/youtube/playlists/${encodeURIComponent(playlistId)}/items`);
  return parseJsonOrThrow(res);
}

export async function addYouTubeVideoToPlaylistApi(playlistId: string, videoId: string): Promise<void> {
  const res = await authFetch(`/api/youtube/playlists/${encodeURIComponent(playlistId)}/items`, {
    method: 'POST',
    body: JSON.stringify({ videoId, confirmAdd: true }),
  });
  await parseJsonOrThrow(res);
}

export async function updateYouTubePlaylistItemPositionApi(playlistId: string, itemId: string, position: number): Promise<void> {
  const res = await authFetch(`/api/youtube/playlists/${encodeURIComponent(playlistId)}/items/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ position }),
  });
  await parseJsonOrThrow(res);
}

export async function deleteYouTubePlaylistItemApi(playlistId: string, itemId: string): Promise<void> {
  const res = await authFetch(`/api/youtube/playlists/${encodeURIComponent(playlistId)}/items/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    body: JSON.stringify({ confirm: true }),
  });
  await parseJsonOrThrow(res);
}


export async function createYouTubePlaylistApi(payload: { title: string; description: string; privacyStatus: 'private' | 'unlisted' | 'public' }): Promise<void> {
  const confirmPublish = payload.privacyStatus !== 'private'
    ? window.confirm(`Confirm creating this playlist as ${payload.privacyStatus}. It may be visible to others.`)
    : false;
  if (payload.privacyStatus !== 'private' && !confirmPublish) throw new Error('Playlist creation cancelled.');
  const res = await authFetch('/api/youtube/playlists', {
    method: 'POST',
    body: JSON.stringify({ ...payload, confirmCreate: true, confirmPublish }),
  });
  await parseJsonOrThrow(res);
}

export async function replyYouTubeCommentApi(parentId: string, textOriginal: string): Promise<void> {
  if (!window.confirm('Post this reply to the YouTube comment?')) throw new Error('Reply cancelled.');
  const res = await authFetch(`/api/youtube/comments/${encodeURIComponent(parentId)}/replies`, {
    method: 'POST',
    body: JSON.stringify({ textOriginal, confirmReply: true }),
  });
  await parseJsonOrThrow(res);
}

export async function fetchMfaStatusApi(): Promise<import('../types/portal.ts').MfaStatus> {
  return parseJsonOrThrow(await authFetch('/api/security/mfa/status'));
}
export async function remindMfaLaterApi(): Promise<{ remindAt: string }> {
  return parseJsonOrThrow(await authFetch('/api/security/mfa/remind', { method: 'POST' }));
}
export async function sendMfaEmailCodeApi(): Promise<void> {
  await parseJsonOrThrow(await authFetch('/api/security/mfa/email-code', { method: 'POST' }));
}
export async function verifyMfaEmailCodeApi(code: string): Promise<void> {
  await parseJsonOrThrow(await authFetch('/api/security/mfa/verify-email', { method: 'POST', body: JSON.stringify({ code }) }));
}
export async function startMfaAuthenticatorApi(): Promise<{ secret: string; otpauthUrl: string }> {
  return parseJsonOrThrow(await authFetch('/api/security/mfa/authenticator/start', { method: 'POST' }));
}
export async function confirmMfaAuthenticatorApi(code: string): Promise<{ enabled: boolean; recoveryCodes: string[] }> {
  return parseJsonOrThrow(await authFetch('/api/security/mfa/authenticator/confirm', { method: 'POST', body: JSON.stringify({ code }) }));
}
export async function acknowledgeMfaRecoveryCodesApi(): Promise<void> {
  await parseJsonOrThrow(await authFetch('/api/security/mfa/recovery/acknowledge', { method: 'POST' }));
}

export async function regenerateMfaRecoveryCodesApi(code: string): Promise<{ recoveryCodes: string[] }> {
  return parseJsonOrThrow(await authFetch('/api/security/mfa/recovery/regenerate', { method: 'POST', body: JSON.stringify({ code }) }));
}

export async function verifyMfaLoginApi(code: string): Promise<void> {
  await parseJsonOrThrow(await authFetch('/api/security/mfa/login/verify', { method: 'POST', body: JSON.stringify({ code }) }));
}

export async function clearMfaSessionApi(): Promise<void> {
  await authFetch('/api/security/mfa/logout', { method: 'POST' });
}
