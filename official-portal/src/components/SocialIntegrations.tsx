import { useEffect, useState } from 'react';
import { Link2, Loader2, ShieldCheck } from 'lucide-react';
import { addYouTubeVideoToPlaylistApi, connectIntegrationApi, createYouTubePlaylistApi, deleteYouTubeCommentApi, deleteYouTubePlaylistApi, deleteYouTubePlaylistItemApi, deleteYouTubeVideoApi, setYouTubeThumbnailApi, disconnectIntegrationApi, fetchIntegrationStatusApi, fetchYouTubeAnalyticsApi, fetchYouTubeCommentsApi, fetchYouTubePlaylistItemsApi, fetchYouTubePlaylistsApi, fetchYouTubeVideosApi, moderateYouTubeCommentApi, refreshIntegrationApi, replyYouTubeCommentApi, updateYouTubePlaylistApi, updateYouTubePlaylistItemPositionApi, updateYouTubeVideoApi, uploadYouTubeVideoApi, type YouTubeCommentThread, type YouTubePlaylistItem, type YouTubeVideoItem } from '../lib/api.ts';

interface ProviderStatus {
  provider: string;
  configured: boolean;
  missing: string[];
  status: string;
}
interface IntegrationStatus {
  sharedSecurityReady: boolean;
  providers: ProviderStatus[];
  note: string;
  connections?: Array<{ provider: string; accountLabel: string | null; scopes?: string | null; expiresAt: string | null; updatedAt: string }>;
}

const YOUTUBE_MANAGE_SCOPE = 'https://www.googleapis.com/auth/youtube';
const YOUTUBE_EDIT_SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl';
const LABELS: Record<string, string> = {
  meta: 'Instagram + Facebook (Meta)',
  x: 'X',
  google: 'Google',
  github: 'GitHub',
};

export function SocialIntegrations() {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const [youtubeBusy, setYoutubeBusy] = useState(false);
  const [youtubeVideos, setYoutubeVideos] = useState<YouTubeVideoItem[]>([]);
  const [youtubePlaylists, setYoutubePlaylists] = useState<Array<{ id?: string; snippet?: { title?: string; description?: string } }>>([]);
  const [youtubeLoaded, setYoutubeLoaded] = useState(false);
  const [youtubeComments, setYoutubeComments] = useState<YouTubeCommentThread[]>([]);
  const [commentsVideoId, setCommentsVideoId] = useState<string | null>(null);
  const [youtubeAnalytics, setYoutubeAnalytics] = useState<{ columnHeaders?: Array<{ name?: string }>; rows?: Array<Array<string | number>> } | null>(null);
  const [youtubeUploadFile, setYoutubeUploadFile] = useState<File | null>(null);
  const [youtubePlaylistItems, setYoutubePlaylistItems] = useState<YouTubePlaylistItem[]>([]);
  const [itemsPlaylistId, setItemsPlaylistId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchIntegrationStatusApi()
      .then((value) => { if (active) setStatus(value); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load integration setup.');
      });
    return () => { active = false; };
  }, []);

  async function connect(provider: string) {
    setBusyProvider(provider);
    setError(null);
    try {
      const result = await connectIntegrationApi(provider);
      const destination = new URL(result.authorizationUrl);
      const allowedHosts = provider === 'google' ? ['accounts.google.com'] : provider === 'github' ? ['github.com'] : [];
      if (destination.protocol !== 'https:' || !allowedHosts.includes(destination.hostname)) {
        throw new Error('Provider returned an unexpected authorization destination.');
      }
      window.location.assign(destination.toString());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to start provider authorization.');
      setBusyProvider(null);
    }
  }

  async function loadYouTubeContent() {
    setYoutubeBusy(true);
    setError(null);
    try {
      const [videos, playlists] = await Promise.all([fetchYouTubeVideosApi(), fetchYouTubePlaylistsApi()]);
      setYoutubeVideos(videos.items ?? []);
      setYoutubePlaylists(playlists.items ?? []);
      setYoutubeLoaded(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load YouTube channel content.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function editYouTubeVideo(video: YouTubeVideoItem) {
    const videoId = video.id?.videoId;
    if (!videoId) return;
    const title = window.prompt('Update video title:', video.snippet?.title ?? '');
    if (title === null) return;
    const description = window.prompt('Update video description:', video.snippet?.description ?? '');
    if (description === null) return;
    const tagsInput = window.prompt('Video tags (comma separated; leave blank to keep current tags):', '');
    if (tagsInput === null) return;
    const categoryInput = window.prompt('Category ID: keep or enter a numeric category ID', 'keep');
    if (categoryInput === null) return;
    const categoryId = categoryInput.trim().toLowerCase();
    if (categoryId !== 'keep' && !/^\d{1,3}$/.test(categoryId)) { setError('Category ID must be keep or a numeric ID.'); return; }
    const privacyInput = window.prompt('Privacy: keep, private, unlisted, or public', 'keep');
    if (privacyInput === null) return;
    const privacyStatus = privacyInput.trim().toLowerCase();
    if (!['keep', 'private', 'unlisted', 'public'].includes(privacyStatus)) { setError('Privacy must be keep, private, unlisted, or public.'); return; }
    setYoutubeBusy(true);
    setError(null);
    try {
      await updateYouTubeVideoApi(videoId, { title: title.trim(), description, ...(tagsInput.trim() ? { tags: tagsInput.split(',').map((tag) => tag.trim()).filter(Boolean) } : {}), ...(categoryId !== 'keep' ? { categoryId } : {}), ...(privacyStatus !== 'keep' ? { privacyStatus: privacyStatus as 'private' | 'unlisted' | 'public' } : {}) });
      await loadYouTubeContent();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update YouTube video.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function removeYouTubeVideo(video: YouTubeVideoItem) {
    const videoId = video.id?.videoId;
    if (!videoId || !window.confirm(`Permanently delete YouTube video "${video.snippet?.title ?? videoId}"? This cannot be undone.`)) return;
    setYoutubeBusy(true);
    setError(null);
    try {
      await deleteYouTubeVideoApi(videoId);
      await loadYouTubeContent();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to delete YouTube video.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function uploadYouTubeThumbnail(videoId: string, file: File) {
    setYoutubeBusy(true);
    setError(null);
    try {
      await setYouTubeThumbnailApi(videoId, file);
      await loadYouTubeContent();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update YouTube thumbnail.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function uploadSelectedYouTubeVideo() {
    if (!youtubeUploadFile) { setError('Choose a video file first.'); return; }
    const title = window.prompt('YouTube video title:', youtubeUploadFile.name.replace(/\.[^.]+$/, ''));
    if (title === null || !title.trim()) return;
    const description = window.prompt('YouTube video description:', '');
    if (description === null) return;
    const categoryId = window.prompt('YouTube category ID (22 is People & Blogs):', '22');
    if (categoryId === null || !/^\d{1,3}$/.test(categoryId.trim())) { setError('Enter a valid numeric YouTube category ID.'); return; }
    const privacyInput = window.prompt('Upload privacy: private, unlisted, or public', 'private');
    if (privacyInput === null) return;
    const privacyStatus = privacyInput.trim().toLowerCase();
    if (!['private', 'unlisted', 'public'].includes(privacyStatus)) { setError('Privacy must be private, unlisted, or public.'); return; }
    if (!window.confirm(`Start uploading "${title.trim()}" (${(youtubeUploadFile.size / (1024 * 1024)).toFixed(1)} MB) to your YouTube channel?`)) return;
    setYoutubeBusy(true);
    setError(null);
    try {
      await uploadYouTubeVideoApi(youtubeUploadFile, {
        title: title.trim(),
        description,
        categoryId: categoryId.trim(),
        privacyStatus: privacyStatus as 'private' | 'unlisted' | 'public',
      });
      setYoutubeUploadFile(null);
      await loadYouTubeContent();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to upload YouTube video.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function loadYouTubeAnalytics() {
    setYoutubeBusy(true);
    setError(null);
    try {
      const end = new Date();
      end.setDate(end.getDate() - 1);
      const start = new Date(end);
      start.setDate(start.getDate() - 27);
      const format = (date: Date) => date.toISOString().slice(0, 10);
      setYoutubeAnalytics(await fetchYouTubeAnalyticsApi(format(start), format(end)));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load YouTube analytics.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function showYouTubeComments(videoId: string) {
    setYoutubeBusy(true);
    setError(null);
    try {
      const result = await fetchYouTubeCommentsApi(videoId);
      setYoutubeComments(result.items ?? []);
      setCommentsVideoId(videoId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load YouTube comments.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function removeYouTubeComment(commentId: string) {
    if (!window.confirm('Permanently delete this comment from your channel?')) return;
    setYoutubeBusy(true);
    setError(null);
    try {
      await deleteYouTubeCommentApi(commentId);
      if (commentsVideoId) await showYouTubeComments(commentsVideoId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to delete comment.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function setCommentModeration(commentId: string, moderationStatus: 'heldForReview' | 'published' | 'rejected') {
    setYoutubeBusy(true);
    setError(null);
    try {
      await moderateYouTubeCommentApi(commentId, moderationStatus);
      if (commentsVideoId) await showYouTubeComments(commentsVideoId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update comment status.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function removeYouTubePlaylist(playlist: { id?: string; snippet?: { title?: string } }) {
    if (!playlist.id || !window.confirm(`Permanently delete playlist "${playlist.snippet?.title ?? playlist.id}"?`)) return;
    setYoutubeBusy(true);
    setError(null);
    try {
      await deleteYouTubePlaylistApi(playlist.id);
      await loadYouTubeContent();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to delete playlist.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function createYouTubePlaylist() {
    const title = window.prompt('New YouTube playlist title:');
    if (title === null || !title.trim()) return;
    const description = window.prompt('Playlist description:', '');
    if (description === null) return;
    const privacyInput = window.prompt('Playlist privacy: private, unlisted, or public', 'private');
    if (privacyInput === null) return;
    const privacyStatus = privacyInput.trim().toLowerCase();
    if (!['private', 'unlisted', 'public'].includes(privacyStatus)) { setError('Privacy must be private, unlisted, or public.'); return; }
    if (!window.confirm(`Create playlist "${title.trim()}"?`)) return;
    setYoutubeBusy(true);
    setError(null);
    try {
      await createYouTubePlaylistApi({ title: title.trim(), description, privacyStatus: privacyStatus as 'private' | 'unlisted' | 'public' });
      await loadYouTubeContent();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create playlist.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function replyToYouTubeComment(commentId: string) {
    const textOriginal = window.prompt('Write a reply to this YouTube comment:');
    if (textOriginal === null || !textOriginal.trim()) return;
    setYoutubeBusy(true);
    setError(null);
    try {
      await replyYouTubeCommentApi(commentId, textOriginal.trim());
      if (commentsVideoId) await showYouTubeComments(commentsVideoId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to reply to comment.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function loadYouTubePlaylistItems(playlistId: string) {
    setYoutubeBusy(true);
    setError(null);
    try {
      const result = await fetchYouTubePlaylistItemsApi(playlistId);
      setYoutubePlaylistItems(result.items ?? []);
      setItemsPlaylistId(playlistId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load playlist items.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function addVideoToYouTubePlaylist(playlistId: string) {
    const videoId = window.prompt('YouTube video ID to add to this playlist:');
    if (!videoId) return;
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(videoId.trim())) { setError('Enter a valid YouTube video ID.'); return; }
    if (!window.confirm('Add this video to the selected playlist?')) return;
    setYoutubeBusy(true);
    setError(null);
    try {
      await addYouTubeVideoToPlaylistApi(playlistId, videoId.trim());
      await loadYouTubePlaylistItems(playlistId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to add video to playlist.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function moveYouTubePlaylistItem(playlistId: string, item: YouTubePlaylistItem, delta: number) {
    if (!item.id) return;
    const currentPosition = item.snippet?.position ?? 0;
    const targetPosition = Math.max(0, Math.min(youtubePlaylistItems.length - 1, currentPosition + delta));
    if (targetPosition === currentPosition) return;
    setYoutubeBusy(true);
    setError(null);
    try {
      await updateYouTubePlaylistItemPositionApi(playlistId, item.id, targetPosition);
      await loadYouTubePlaylistItems(playlistId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to reorder playlist item.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function removeYouTubePlaylistItem(playlistId: string, item: YouTubePlaylistItem) {
    if (!item.id || !window.confirm(`Remove "${item.snippet?.title ?? 'this video'}" from the playlist?`)) return;
    setYoutubeBusy(true);
    setError(null);
    try {
      await deleteYouTubePlaylistItemApi(playlistId, item.id);
      await loadYouTubePlaylistItems(playlistId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to remove playlist item.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function editYouTubePlaylist(playlist: { id?: string; snippet?: { title?: string; description?: string } }) {
    if (!playlist.id) return;
    const title = window.prompt('Update playlist title:', playlist.snippet?.title ?? '');
    if (title === null) return;
    const description = window.prompt('Update playlist description:', playlist.snippet?.description ?? '');
    if (description === null) return;
    const privacyInput = window.prompt('Playlist privacy: keep, private, unlisted, or public', 'keep');
    if (privacyInput === null) return;
    const privacyStatus = privacyInput.trim().toLowerCase();
    if (!['keep', 'private', 'unlisted', 'public'].includes(privacyStatus)) { setError('Privacy must be keep, private, unlisted, or public.'); return; }
    setYoutubeBusy(true);
    setError(null);
    try {
      await updateYouTubePlaylistApi(playlist.id, { title: title.trim(), description, ...(privacyStatus !== 'keep' ? { privacyStatus: privacyStatus as 'private' | 'unlisted' | 'public' } : {}) });
      await loadYouTubeContent();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update playlist.');
    } finally {
      setYoutubeBusy(false);
    }
  }

  async function refresh(provider: string) {
    setBusyProvider(provider);
    setError(null);
    try {
      await refreshIntegrationApi(provider);
      setStatus(await fetchIntegrationStatusApi());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to refresh provider authorization.');
    } finally {
      setBusyProvider(null);
    }
  }

  async function disconnect(provider: string) {
    if (!window.confirm(`Disconnect ${LABELS[provider] ?? provider} from NOT3METQ?`)) return;
    setBusyProvider(provider);
    setError(null);
    try {
      await disconnectIntegrationApi(provider);
      setStatus(await fetchIntegrationStatusApi());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to disconnect account.');
    } finally {
      setBusyProvider(null);
    }
  }

  return (
    <section className="glass-surface rounded-2xl p-6 sm:p-8">
      <div className="flex items-center gap-2.5">
        <Link2 className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">Account Integrations</h3>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">
        Configure provider OAuth credentials in hosting Environment Variables. This panel never displays secrets.
      </p>
      {error && <p className="mt-4 text-xs text-[#fca5a5]">{error}</p>}
      {!status && !error && <p className="mt-4 flex items-center gap-2 text-xs text-[#a1a1aa]"><Loader2 className="h-3.5 w-3.5 animate-spin" />Checking server configuration…</p>}
      {status && (
        <div className="mt-5 space-y-4">
          {status.providers.filter((provider) => provider.provider === 'google' || provider.provider === 'github').map((provider) => {
            const connection = status.connections?.find((item) => item.provider === provider.provider);
            const googleScopes = connection?.scopes?.split(/[\s,]+/) ?? [];
            const youtubePermissionGranted = googleScopes.includes(YOUTUBE_MANAGE_SCOPE) || googleScopes.includes(YOUTUBE_EDIT_SCOPE);
            const youtubeChannelVerified = Boolean(connection?.accountLabel?.startsWith('YouTube: '));
            const googleAccountLabel = connection?.accountLabel?.includes(' · Google: ')
              ? connection.accountLabel.split(' · Google: ')[1]
              : connection?.accountLabel;
            const youtubeChannelLabel = youtubeChannelVerified
              ? connection?.accountLabel?.split(' · Google: ')[0]
              : null;
            return (
              <div key={provider.provider} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#f5f5f7]">{LABELS[provider.provider] ?? provider.provider}</p>
                  <span className={connection ? 'text-xs text-emerald-300' : 'text-xs text-[#f5c542]'}>
                    {connection ? 'Account connected' : provider.configured ? 'Ready to connect' : 'Setup required'}
                  </span>
                </div>
                {provider.missing.length > 0 && (
                  <p className="mt-2 break-words text-[11px] leading-relaxed text-[#a1a1aa]">
                    Add: {provider.missing.join(', ')}
                  </p>
                )}
                {provider.provider === 'google' && (
                  <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.03] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#d4d4d8]">Google account</span>
                      <span className={connection ? 'text-emerald-300' : 'text-[#f5c542]'}>{connection ? 'Connected' : 'Not connected'}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#d4d4d8]">YouTube channel access</span>
                      <span className={youtubeChannelVerified ? 'text-emerald-300' : 'text-[#f5c542]'}>
                        {youtubeChannelVerified ? 'Verified · channel found' : youtubePermissionGranted ? 'Management permission granted · channel not verified' : 'Management permission not confirmed'}
                      </span>
                    </div>
                    {connection && <p className="mt-2 text-[11px] text-[#a1a1aa]">Google account: {googleAccountLabel || 'Authorized account'}</p>}
                    {youtubeChannelVerified && <p className="mt-1 text-[11px] text-[#a1a1aa]">{youtubeChannelLabel}</p>}
                    {youtubePermissionGranted && (
                      <div className="mt-3 border-t border-white/10 pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-medium text-[#f5d77a]">YouTube channel manager</p>
                          <button type="button" onClick={() => void loadYouTubeContent()} disabled={youtubeBusy}
                            className="rounded-lg border border-[#d4af37]/35 px-3 py-1.5 text-[11px] text-[#f5d77a] disabled:opacity-50">
                            {youtubeBusy ? 'Loading…' : youtubeLoaded ? 'Refresh channel content' : 'Load channel content'}
                          </button>
                        </div>
                        <div className="mt-3 rounded-lg border border-white/10 bg-black/20 p-3">
                          <p className="text-xs font-medium text-[#f5d77a]">Upload a video</p>
                          <p className="mt-1 text-[10px] text-[#a1a1aa]">Uploads default to private. Public or unlisted uploads require a separate confirmation.</p>
                          <input key={youtubeUploadFile ? "video-selected" : "video-empty"} type="file" accept="video/*" onChange={(event) => setYoutubeUploadFile(event.target.files?.[0] ?? null)}
                            className="mt-2 block w-full text-[11px] text-[#d4d4d8] file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-[11px] file:text-[#f5f5f7]" />
                          {youtubeUploadFile && <p className="mt-1 text-[10px] text-[#a1a1aa]">{youtubeUploadFile.name}</p>}
                          <button type="button" onClick={() => void uploadSelectedYouTubeVideo()} disabled={youtubeBusy || !youtubeUploadFile}
                            className="mt-2 rounded-lg border border-[#d4af37]/35 px-3 py-1.5 text-[11px] text-[#f5d77a] disabled:opacity-50">
                            {youtubeBusy ? 'Working…' : 'Upload video'}
                          </button>
                        </div>
                        <div className="mt-3">
                          <button type="button" onClick={() => void loadYouTubeAnalytics()} disabled={youtubeBusy}
                            className="rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#d4d4d8] disabled:opacity-50">
                            {youtubeBusy ? 'Loading…' : 'Load last 28 days analytics'}
                          </button>
                          {youtubeAnalytics && (
                            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                              {(youtubeAnalytics.columnHeaders ?? []).map((header, index) => (
                                <div key={header.name ?? index} className="rounded-lg border border-white/10 bg-black/20 p-2">
                                  <p className="text-[10px] text-[#a1a1aa]">{header.name ?? 'Metric'}</p>
                                  <p className="mt-1 text-sm font-semibold text-[#f5d77a]">{youtubeAnalytics.rows?.[0]?.[index] ?? '—'}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                        {youtubeLoaded && (
                          <div className="mt-3 space-y-3">
                            <p className="text-[11px] text-[#a1a1aa]">{youtubeVideos.length} recent videos · {youtubePlaylists.length} playlists</p>
                            {youtubeVideos.map((video) => {
                              const videoId = video.id?.videoId;
                              return (
                                <div key={videoId ?? video.snippet?.title} className="rounded-lg border border-white/10 bg-black/20 p-3">
                                  <p className="text-xs font-medium text-[#f5f5f7]">{video.snippet?.title ?? 'Untitled video'}</p>
                                  <p className="mt-1 line-clamp-2 text-[10px] text-[#a1a1aa]">{video.snippet?.description ?? 'No description'}</p>
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    <label className="cursor-pointer rounded-md border border-white/15 px-2 py-1 text-[10px] text-[#d4d4d8]">
                                      Change thumbnail
                                      <input type="file" accept="image/jpeg,image/png" className="sr-only" disabled={youtubeBusy || !videoId}
                                        onChange={(event) => {
                                          const file = event.target.files?.[0];
                                          event.target.value = '';
                                          if (file && videoId) void uploadYouTubeThumbnail(videoId, file);
                                        }} />
                                    </label>
                                    <button type="button" disabled={youtubeBusy || !videoId} onClick={() => void editYouTubeVideo(video)}
                                      className="rounded-md border border-[#d4af37]/30 px-2 py-1 text-[10px] text-[#f5d77a] disabled:opacity-50">Edit metadata + privacy</button>
                                    <button type="button" disabled={youtubeBusy || !videoId} onClick={() => void removeYouTubeVideo(video)}
                                      className="rounded-md border border-red-400/30 px-2 py-1 text-[10px] text-red-300 disabled:opacity-50">Delete video</button>
                                    <button type="button" disabled={youtubeBusy || !videoId} onClick={() => videoId && void showYouTubeComments(videoId)}
                                      className="rounded-md border border-white/15 px-2 py-1 text-[10px] text-[#d4d4d8] disabled:opacity-50">View comments</button>

                                  </div>
                                </div>
                              );
                            })}
                            {youtubeLoaded && (
                              <div>
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <p className="text-[11px] font-medium text-[#d4d4d8]">Playlists</p>
                                  <button type="button" disabled={youtubeBusy} onClick={() => void createYouTubePlaylist()} className="text-[10px] text-[#f5d77a] disabled:opacity-50">Create playlist</button>
                                </div>
                                {youtubePlaylists.map((playlist) => (
                                  <div key={playlist.id} className="border-t border-white/10 py-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <p className="text-[11px] text-[#a1a1aa]">{playlist.snippet?.title ?? 'Untitled playlist'}</p>
                                      <div className="flex flex-wrap gap-2">
                                        <button type="button" disabled={youtubeBusy || !playlist.id} onClick={() => void editYouTubePlaylist(playlist)}
                                          className="rounded-md border border-[#d4af37]/30 px-2 py-1 text-[10px] text-[#f5d77a] disabled:opacity-50">Edit</button>
                                        <button type="button" disabled={youtubeBusy || !playlist.id} onClick={() => playlist.id && void loadYouTubePlaylistItems(playlist.id)}
                                          className="rounded-md border border-white/15 px-2 py-1 text-[10px] text-[#d4d4d8] disabled:opacity-50">Manage items</button>
                                        <button type="button" disabled={youtubeBusy || !playlist.id} onClick={() => void removeYouTubePlaylist(playlist)}
                                          className="rounded-md border border-red-400/30 px-2 py-1 text-[10px] text-red-300 disabled:opacity-50">Delete</button>
                                      </div>
                                    </div>
                                    {itemsPlaylistId === playlist.id && (
                                      <div className="mt-2 rounded-lg border border-white/10 bg-black/20 p-2">
                                        <div className="mb-2 flex items-center justify-between gap-2">
                                          <p className="text-[10px] font-medium text-[#d4d4d8]">Playlist items ({youtubePlaylistItems.length})</p>
                                          <button type="button" disabled={youtubeBusy || !playlist.id} onClick={() => playlist.id && void addVideoToYouTubePlaylist(playlist.id)} className="text-[10px] text-[#f5d77a] disabled:opacity-50">Add video</button>
                                        </div>
                                        {youtubePlaylistItems.map((item) => (
                                          <div key={item.id} className="flex items-center justify-between gap-2 border-t border-white/10 py-2">
                                            <p className="min-w-0 flex-1 truncate text-[10px] text-[#a1a1aa]">{item.snippet?.title ?? item.snippet?.resourceId?.videoId ?? 'Playlist item'}</p>
                                            <div className="flex gap-1">
                                              <button type="button" disabled={youtubeBusy} onClick={() => playlist.id && void moveYouTubePlaylistItem(playlist.id, item, -1)} className="text-[10px] text-[#d4d4d8] disabled:opacity-50">↑</button>
                                              <button type="button" disabled={youtubeBusy} onClick={() => playlist.id && void moveYouTubePlaylistItem(playlist.id, item, 1)} className="text-[10px] text-[#d4d4d8] disabled:opacity-50">↓</button>
                                              <button type="button" disabled={youtubeBusy || !playlist.id} onClick={() => playlist.id && void removeYouTubePlaylistItem(playlist.id, item)} className="text-[10px] text-red-300 disabled:opacity-50">Remove</button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                            {commentsVideoId && (
                              <div className="rounded-lg border border-white/10 bg-black/20 p-3">
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <p className="text-[11px] font-medium text-[#d4d4d8]">Comments ({youtubeComments.length})</p>
                                  <button type="button" onClick={() => { setCommentsVideoId(null); setYoutubeComments([]); }} className="text-[10px] text-[#a1a1aa]">Close</button>
                                </div>
                                {youtubeComments.map((thread) => {
                                  const comment = thread.snippet?.topLevelComment;
                                  const commentId = comment?.id;
                                  return (
                                    <div key={commentId ?? thread.id} className="border-t border-white/10 py-2">
                                      <p className="text-[10px] text-[#d4d4d8]">{comment?.snippet?.authorDisplayName ?? 'Viewer'}</p>
                                      <p className="mt-1 text-[11px] text-[#a1a1aa]">{comment?.snippet?.textDisplay ?? ''}</p>
                                      {commentId && (
                                        <div className="mt-1 flex flex-wrap gap-2">
                                          <button type="button" disabled={youtubeBusy} onClick={() => void setCommentModeration(commentId, 'published')} className="text-[10px] text-emerald-300 disabled:opacity-50">Publish</button>
                                          <button type="button" disabled={youtubeBusy} onClick={() => void setCommentModeration(commentId, 'heldForReview')} className="text-[10px] text-amber-300 disabled:opacity-50">Hold for review</button>
                                          <button type="button" disabled={youtubeBusy} onClick={() => void replyToYouTubeComment(commentId)} className="text-[10px] text-[#d4d4d8] disabled:opacity-50">Reply</button>
                                          <button type="button" disabled={youtubeBusy} onClick={() => void removeYouTubeComment(commentId)} className="text-[10px] text-red-300 disabled:opacity-50">Delete</button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                          </div>
                        )}
                      </div>
                    )}

                  </div>
                )}
                {provider.provider === 'github' && connection && (
                  <p className="mt-2 text-[11px] text-[#a1a1aa]">Connected as {connection.accountLabel || 'Authorized account'}</p>
                )}
                {connection && (
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    {provider.provider === 'google' && (
                      <button
                        type="button"
                        onClick={() => void refresh(provider.provider)}
                        disabled={busyProvider === provider.provider}
                        className="rounded-lg border border-[#d4af37]/30 px-3 py-1.5 text-[11px] text-[#f5d77a] transition hover:bg-[#d4af37]/10 disabled:opacity-50"
                      >
                        {busyProvider === provider.provider ? 'Working…' : 'Refresh access'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void disconnect(provider.provider)}
                      disabled={busyProvider === provider.provider}
                      className="rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#d4d4d8] transition hover:bg-white/10 disabled:opacity-50"
                    >
                      {busyProvider === provider.provider ? 'Working…' : 'Disconnect'}
                    </button>
                  </div>
                )}
                {provider.configured && (!connection || provider.provider === 'google') && (
                  <button
                    type="button"
                    onClick={() => void connect(provider.provider)}
                    disabled={busyProvider === provider.provider}
                    className="mt-3 inline-flex items-center rounded-lg border border-[#d4af37]/40 bg-[#d4af37]/10 px-3 py-2 text-xs font-medium text-[#f5d77a] transition hover:bg-[#d4af37]/20 focus:outline-none focus:ring-2 focus:ring-[#d4af37] disabled:opacity-50"
                  >
                    {busyProvider === provider.provider ? 'Starting…' : connection && provider.provider === 'google' ? 'Reconnect · update YouTube permissions' : 'Connect account'}
                  </button>
                )}
              </div>
            );
          })}
          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-[#a1a1aa]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d4af37]" />
            {status.note} YouTube channel verification means the authorized Google token successfully found a channel. Channel manager supports listing recent videos/playlists, editing video titles/descriptions, and deleting videos with confirmation. Other YouTube Studio features are not included.
          </p>
        </div>
      )}
    </section>
  );
}
