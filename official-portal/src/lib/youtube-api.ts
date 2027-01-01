import { getGoogleAccessToken } from './integration-oauth.ts';

type YouTubeRecord = Record<string, unknown>;

async function youtubeRequest<T extends YouTubeRecord>(
  userUid: string,
  endpoint: string,
  init: RequestInit = {},
): Promise<T> {
  const accessToken = await getGoogleAccessToken(userUid);
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  headers.set('Accept', 'application/json');
  if (typeof init.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`https://youtube.googleapis.com/youtube/v3/${endpoint}`, { ...init, headers });
  const data = await response.json().catch(() => ({})) as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(data.error?.message ? `YouTube API: ${data.error.message}` : `YouTube API request failed (${response.status}).`);
  return data;
}

export async function getYouTubeChannel(userUid: string) {
  const data = await youtubeRequest(userUid, 'channels?part=snippet,contentDetails,statistics,status&mine=true');
  return Array.isArray(data.items) ? data.items[0] ?? null : null;
}

export async function listYouTubeVideos(userUid: string, pageToken?: string) {
  const channel = await getYouTubeChannel(userUid) as YouTubeRecord | null;
  const contentDetails = (channel?.contentDetails ?? {}) as YouTubeRecord;
  const relatedPlaylists = (contentDetails.relatedPlaylists ?? {}) as YouTubeRecord;
  const uploadsPlaylistId = typeof relatedPlaylists.uploads === 'string' ? relatedPlaylists.uploads : '';
  if (!uploadsPlaylistId) throw new Error('Could not find the channel uploads playlist.');
  const params = new URLSearchParams({ part: 'snippet,contentDetails', playlistId: uploadsPlaylistId, maxResults: '25' });
  if (pageToken) params.set('pageToken', pageToken);
  const data = await youtubeRequest(userUid, `playlistItems?${params.toString()}`);
  const items = Array.isArray(data.items) ? data.items as YouTubeRecord[] : [];
  return {
    ...data,
    items: items.map((item) => {
      const snippet = (item.snippet ?? {}) as YouTubeRecord;
      const resourceId = (snippet.resourceId ?? {}) as YouTubeRecord;
      return { id: { videoId: resourceId.videoId }, snippet, contentDetails: item.contentDetails };
    }),
  };
}

export async function listYouTubePlaylists(userUid: string) {
  return youtubeRequest(userUid, 'playlists?part=snippet,status,contentDetails&mine=true&maxResults=50');
}

export async function listYouTubeComments(userUid: string, videoId: string, pageToken?: string) {
  const channel = await getYouTubeChannel(userUid) as YouTubeRecord | null;
  const ownerChannelId = typeof channel?.id === 'string' ? channel.id : '';
  if (!ownerChannelId) throw new Error('Could not verify the connected YouTube channel owner.');

  const videoData = await youtubeRequest(userUid, `videos?part=snippet&id=${encodeURIComponent(videoId)}`);
  const video = Array.isArray(videoData.items) ? videoData.items[0] as YouTubeRecord | undefined : undefined;
  const snippet = (video?.snippet ?? {}) as YouTubeRecord;
  if (!video || snippet.channelId !== ownerChannelId) {
    throw new Error('Comments can only be read for videos owned by your connected YouTube channel.');
  }

  const params = new URLSearchParams({ part: 'snippet', videoId, maxResults: '50', textFormat: 'plainText' });
  if (pageToken) params.set('pageToken', pageToken);
  return youtubeRequest(userUid, `commentThreads?${params.toString()}`);
}

export async function updateYouTubeVideo(userUid: string, videoId: string, input: {
  title?: string; description?: string; tags?: string[]; categoryId?: string;
  privacyStatus?: 'private' | 'unlisted' | 'public';
}) {
  const current = await youtubeRequest(userUid, `videos?part=snippet,status&id=${encodeURIComponent(videoId)}`);
  const item = Array.isArray(current.items) ? current.items[0] as YouTubeRecord | undefined : undefined;
  if (!item) throw new Error('Video not found or inaccessible.');
  const snippet = (item.snippet ?? {}) as YouTubeRecord;
  const status = (item.status ?? {}) as YouTubeRecord;
  return youtubeRequest(userUid, 'videos?part=snippet,status', {
    method: 'PUT',
    body: JSON.stringify({
      id: videoId,
      snippet: {
        title: input.title ?? snippet.title,
        description: input.description ?? snippet.description ?? '',
        tags: input.tags ?? snippet.tags,
        categoryId: input.categoryId ?? snippet.categoryId,
      },
      status: {
        privacyStatus: input.privacyStatus ?? status.privacyStatus,
        selfDeclaredMadeForKids: status.selfDeclaredMadeForKids,
      },
    }),
  });
}

export async function setYouTubeThumbnail(userUid: string, videoId: string, image: Buffer, mimeType: 'image/jpeg' | 'image/png') {
  const accessToken = await getGoogleAccessToken(userUid);
  const endpoint = new URL('https://www.googleapis.com/upload/youtube/v3/thumbnails/set');
  endpoint.searchParams.set('videoId', videoId);
  endpoint.searchParams.set('uploadType', 'media');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': mimeType },
    body: new Uint8Array(image),
  });
  const data = await response.json().catch(() => ({})) as YouTubeRecord & { error?: { message?: string } };
  if (!response.ok) throw new Error(data.error?.message ? `YouTube thumbnail: ${data.error.message}` : `YouTube thumbnail upload failed (${response.status}).`);
  return data;
}

export async function deleteYouTubeVideo(userUid: string, videoId: string) {
  return youtubeRequest(userUid, `videos?id=${encodeURIComponent(videoId)}`, { method: 'DELETE' });
}

export async function updateYouTubePlaylist(userUid: string, playlistId: string, input: {
  title?: string; description?: string; privacyStatus?: 'private' | 'unlisted' | 'public';
}) {
  const current = await youtubeRequest(userUid, `playlists?part=snippet,status&id=${encodeURIComponent(playlistId)}`);
  const item = Array.isArray(current.items) ? current.items[0] as YouTubeRecord | undefined : undefined;
  if (!item) throw new Error('Playlist not found or inaccessible.');
  const snippet = (item.snippet ?? {}) as YouTubeRecord;
  const status = (item.status ?? {}) as YouTubeRecord;
  return youtubeRequest(userUid, 'playlists?part=snippet,status', {
    method: 'PUT',
    body: JSON.stringify({
      id: playlistId,
      snippet: { title: input.title ?? snippet.title, description: input.description ?? snippet.description ?? '' },
      status: { privacyStatus: input.privacyStatus ?? status.privacyStatus },
    }),
  });
}

export async function deleteYouTubeComment(userUid: string, commentId: string) {
  return youtubeRequest(userUid, `comments?id=${encodeURIComponent(commentId)}`, { method: 'DELETE' });
}


export async function moderateYouTubeComment(userUid: string, commentId: string, moderationStatus: 'heldForReview' | 'published' | 'rejected') {
  const params = new URLSearchParams({ id: commentId, moderationStatus });
  return youtubeRequest(userUid, `comments/setModerationStatus?${params.toString()}`, { method: 'POST', body: '' });
}

export async function deleteYouTubePlaylist(userUid: string, playlistId: string) {
  return youtubeRequest(userUid, `playlists?id=${encodeURIComponent(playlistId)}`, { method: 'DELETE' });
}


export async function getYouTubeAnalytics(userUid: string, startDate: string, endDate: string) {
  const accessToken = await getGoogleAccessToken(userUid);
  const params = new URLSearchParams({
    ids: 'channel==MINE',
    startDate,
    endDate,
    metrics: 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost',
  });
  const response = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
  });
  const data = await response.json().catch(() => ({})) as YouTubeRecord & { error?: { message?: string } };
  if (!response.ok) throw new Error(data.error?.message ? `YouTube Analytics: ${data.error.message}` : `YouTube Analytics request failed (${response.status}).`);
  return data;
}


export async function createYouTubeUploadSession(userUid: string, input: {
  title: string;
  description: string;
  categoryId: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
  mimeType: string;
  fileSizeBytes: number;
}) {
  const accessToken = await getGoogleAccessToken(userUid);
  const endpoint = new URL('https://www.googleapis.com/upload/youtube/v3/videos');
  endpoint.searchParams.set('uploadType', 'resumable');
  endpoint.searchParams.set('part', 'snippet,status');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': input.mimeType,
      'X-Upload-Content-Length': String(input.fileSizeBytes),
    },
    body: JSON.stringify({
      snippet: {
        title: input.title,
        description: input.description,
        categoryId: input.categoryId,
      },
      status: { privacyStatus: input.privacyStatus },
    }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(data.error?.message ? `YouTube upload: ${data.error.message}` : `Could not create YouTube upload session (${response.status}).`);
  }
  const uploadUrl = response.headers.get('location');
  if (!uploadUrl || !uploadUrl.startsWith('https://www.googleapis.com/upload/youtube/')) {
    throw new Error('YouTube did not return a valid resumable upload URL.');
  }
  return { uploadUrl };
}


export async function listYouTubePlaylistItems(userUid: string, playlistId: string) {
  return youtubeRequest(userUid, `playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(playlistId)}&maxResults=50`);
}

export async function addYouTubeVideoToPlaylist(userUid: string, playlistId: string, videoId: string) {
  return youtubeRequest(userUid, 'playlistItems?part=snippet', {
    method: 'POST',
    body: JSON.stringify({
      snippet: {
        playlistId,
        resourceId: { kind: 'youtube#video', videoId },
      },
    }),
  });
}

export async function updateYouTubePlaylistItemPosition(userUid: string, playlistId: string, itemId: string, position: number) {
  const current = await youtubeRequest(userUid, `playlistItems?part=id,snippet&id=${encodeURIComponent(itemId)}`);
  const item = Array.isArray(current.items) ? current.items[0] as YouTubeRecord | undefined : undefined;
  if (!item) throw new Error('Playlist item not found.');
  const snippet = (item.snippet ?? {}) as YouTubeRecord;
  const resourceId = (snippet.resourceId ?? {}) as YouTubeRecord;
  const videoId = typeof resourceId.videoId === 'string' ? resourceId.videoId : '';
  if (snippet.playlistId !== playlistId || !videoId) throw new Error('Playlist item does not belong to this playlist.');
  return youtubeRequest(userUid, 'playlistItems?part=snippet', {
    method: 'PUT',
    body: JSON.stringify({
      id: itemId,
      snippet: {
        playlistId,
        resourceId: { kind: 'youtube#video', videoId },
        position,
      },
    }),
  });
}

export async function deleteYouTubePlaylistItem(userUid: string, playlistId: string, itemId: string) {
  const current = await youtubeRequest(userUid, `playlistItems?part=id,snippet&id=${encodeURIComponent(itemId)}`);
  const item = Array.isArray(current.items) ? current.items[0] as YouTubeRecord | undefined : undefined;
  const snippet = (item?.snippet ?? {}) as YouTubeRecord;
  if (!item || snippet.playlistId !== playlistId) throw new Error('Playlist item not found in this playlist.');
  return youtubeRequest(userUid, `playlistItems?id=${encodeURIComponent(itemId)}`, { method: 'DELETE' });
}


export async function createYouTubePlaylist(userUid: string, input: {
  title: string;
  description: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
}) {
  return youtubeRequest(userUid, 'playlists?part=snippet,status', {
    method: 'POST',
    body: JSON.stringify({
      snippet: { title: input.title, description: input.description },
      status: { privacyStatus: input.privacyStatus },
    }),
  });
}

export async function replyToYouTubeComment(userUid: string, parentId: string, textOriginal: string) {
  return youtubeRequest(userUid, 'comments?part=snippet', {
    method: 'POST',
    body: JSON.stringify({
      snippet: { parentId, textOriginal },
    }),
  });
}
