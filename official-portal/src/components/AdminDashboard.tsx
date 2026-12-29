import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, Loader2, RefreshCw, Trash2, X } from 'lucide-react';
import {
  createAnnouncementApi,
  deleteAnnouncementApi,
  fetchAdminOverviewApi,
  fetchPrivateProofBlobUrl,
  formatBytes,
  formatDate,
  reviewSubmissionApi,
  revokeCodeApi,
  savePortalSettingsApi,
  toggleAnnouncementApi,
} from '../lib/api.ts';
import type { AdminOverviewPayload, PortalDisplaySettings } from '../types/portal.ts';

type AdminTab = 'submissions' | 'users' | 'codes' | 'announcements' | 'settings' | 'activity';

interface AdminDashboardProps {
  onPortalDataChanged: () => Promise<void>;
}

export function AdminDashboard({ onPortalDataChanged }: AdminDashboardProps) {
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>('submissions');

  // Review state
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [busySubId, setBusySubId] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Revoke state
  const [revokeTargetId, setRevokeTargetId] = useState<number | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);

  // Announcement form state
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annTone, setAnnTone] = useState<'info' | 'gold' | 'alert'>('gold');
  const [creatingAnn, setCreatingAnn] = useState(false);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<PortalDisplaySettings>({
    customBannerNote: '',
    showAssets: true,
    showNotesPreview: true,
    onekeyLaunchLabel: '',
    terminalLaunchLabel: '',
    ownerBio: '',
    ownerContactEmail: '',
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const overview = await fetchAdminOverviewApi();
      setData(overview);
      setSettingsForm(overview.portalSettings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleViewProof = async (submissionId: number) => {
    setError(null);
    try {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = await fetchPrivateProofBlobUrl(submissionId);
      setPreviewUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open proof screenshot.');
    }
  };

  const handleReview = async (submissionId: number, decision: 'approve' | 'reject') => {
    setError(null);
    setFeedback(null);
    setBusySubId(submissionId);
    try {
      const note = reviewNotes[submissionId] ?? '';
      await reviewSubmissionApi(submissionId, decision, note);
      setFeedback(
        decision === 'approve'
          ? 'Submission approved and unique activation code issued securely.'
          : 'Submission marked as rejected with notification sent to the user.',
      );
      await loadOverview();
      await onPortalDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review action failed.');
    } finally {
      setBusySubId(null);
    }
  };

  const handleConfirmRevoke = async (e: FormEvent) => {
    e.preventDefault();
    if (!revokeTargetId) return;
    setError(null);
    setFeedback(null);
    setRevoking(true);
    try {
      await revokeCodeApi(revokeTargetId, revokeReason.trim());
      setFeedback('Activation code revoked and audit entry recorded.');
      setRevokeTargetId(null);
      setRevokeReason('');
      await loadOverview();
      await onPortalDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke activation code.');
    } finally {
      setRevoking(false);
    }
  };

  const handleCreateAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setCreatingAnn(true);
    try {
      await createAnnouncementApi({
        title: annTitle.trim(),
        body: annBody.trim(),
        tone: annTone,
        isActive: true,
      });
      setAnnTitle('');
      setAnnBody('');
      setFeedback('Announcement published.');
      await loadOverview();
      await onPortalDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish announcement.');
    } finally {
      setCreatingAnn(false);
    }
  };

  const handleToggleAnnouncement = async (id: number, currentActive: boolean) => {
    setError(null);
    try {
      await toggleAnnouncementApi(id, !currentActive);
      await loadOverview();
      await onPortalDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update announcement.');
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    setError(null);
    try {
      await deleteAnnouncementApi(id);
      await loadOverview();
      await onPortalDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete announcement.');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSavingSettings(true);
    try {
      await savePortalSettingsApi(settingsForm);
      setFeedback('Release and portal settings saved.');
      await loadOverview();
      await onPortalDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save portal settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-[0.14em] text-[#d4af37]">
            Protected Administration
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#f5f5f7]">
            Admin Console
          </h2>
        </div>

        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#d4d4d8] whitespace-nowrap hover:border-[#d4af37]/50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-[#d4af37]' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {data &&
        (!data.configWarnings.envAllowlistConfigured ||
          !data.configWarnings.activationSecretConfigured) && (
          <div className="rounded-2xl border border-[#d4af37]/30 bg-[#d4af37]/[0.07] px-5 py-3.5 text-xs leading-relaxed text-[#fef3c7]">
            Deployment reminder: set{' '}
            {!data.configWarnings.envAllowlistConfigured && (
              <code className="font-mono">ADMIN_UID_ALLOWLIST</code>
            )}
            {!data.configWarnings.envAllowlistConfigured &&
              !data.configWarnings.activationSecretConfigured &&
              ' and '}
            {!data.configWarnings.activationSecretConfigured && (
              <code className="font-mono">ACTIVATION_CODE_SECRET</code>
            )}{' '}
            in your production environment variables before deploying on Render.
          </div>
        )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/10 px-4 py-3 text-xs text-[#fecaca]"
        >
          {error}
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-[#d4af37]/35 bg-[#d4af37]/10 px-4 py-3 text-xs text-[#fef3c7]"
        >
          {feedback}
        </div>
      )}

      {/* KPI Strip */}
      {data && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Registered Users', value: data.stats.totalUsers },
            { label: 'Pending Proofs', value: data.stats.pendingSubmissions },
            { label: 'Active Codes', value: data.stats.activeCodes },
            { label: 'Premium Members', value: data.stats.premiumMembers },
          ].map((stat) => (
            <div key={stat.label} className="glass-surface rounded-2xl p-5">
              <p className="text-xs text-[#a1a1aa]">{stat.label}</p>
              <p className="mt-2 font-mono text-3xl font-semibold text-[#f5f5f7] tabular-nums">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex gap-1.5 overflow-x-auto rounded-xl border border-white/[0.08] bg-black/40 p-1.5"
      >
        {[
          { id: 'submissions' as const, label: 'Proof Queue' },
          { id: 'users' as const, label: 'Users' },
          { id: 'codes' as const, label: 'Activation Codes' },
          { id: 'announcements' as const, label: 'Announcements' },
          { id: 'settings' as const, label: 'Portal Settings' },
          { id: 'activity' as const, label: 'Activity Log' },
        ].map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-[38px] whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
              tab === item.id
                ? 'bg-[#d4af37]/18 text-[#fef3c7]'
                : 'text-[#a1a1aa] hover:bg-white/[0.05] hover:text-[#f5f5f7]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="glass-surface rounded-2xl p-6">
        {loading && !data ? (
          <div className="flex items-center justify-center py-16 text-sm text-[#a1a1aa]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#d4af37]" />
            Loading administrator records...
          </div>
        ) : !data ? (
          <p className="py-12 text-center text-sm text-[#a1a1aa]">
            Unable to load overview data.
          </p>
        ) : tab === 'submissions' ? (
          data.submissions.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#a1a1aa]">
              No Premium verification submissions yet.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {data.submissions.map((sub) => (
                <div key={sub.id} className="py-5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#f5f5f7]">
                        {sub.userDisplayName}
                        <span className="ml-2 font-normal text-[#a1a1aa]">{sub.userEmail}</span>
                      </p>
                      <p className="mt-1 font-mono text-xs text-[#a1a1aa] tabular-nums">
                        Submission #{sub.id} · {formatDate(sub.createdAt)} ·{' '}
                        {sub.hasFile
                          ? `${sub.originalFilename} (${formatBytes(sub.fileSizeBytes)})`
                          : 'Proof image deleted'}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold capitalize ${
                        sub.status === 'approved'
                          ? 'text-[#f5c542]'
                          : sub.status === 'rejected'
                            ? 'text-[#fca5a5]'
                            : 'text-[#d4d4d8]'
                      }`}
                    >
                      {sub.status}
                    </span>
                  </div>

                  {sub.reviewNote && (
                    <p className="mt-2 text-xs text-[#d4d4d8]">Saved note: {sub.reviewNote}</p>
                  )}

                  <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
                    {sub.hasFile && (
                      <button
                        type="button"
                        onClick={() => handleViewProof(sub.id)}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-medium text-[#f5f5f7] whitespace-nowrap hover:border-[#d4af37]/50"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#d4af37]" />
                        <span>Inspect Proof</span>
                      </button>
                    )}

                    {sub.status === 'pending' && (
                      <>
                        <input
                          type="text"
                          value={reviewNotes[sub.id] ?? ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          placeholder="Optional review note..."
                          className="min-h-[38px] flex-1 rounded-xl border border-white/12 bg-black/50 px-3 py-1.5 text-xs text-[#f5f5f7] placeholder-[#71717a] outline-none focus:border-[#d4af37]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busySubId === sub.id}
                            onClick={() => handleReview(sub.id, 'approve')}
                            className="btn-gold-glow min-h-[38px] rounded-xl px-4 py-1.5 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                          >
                            Approve & Issue Code
                          </button>
                          <button
                            type="button"
                            disabled={busySubId === sub.id}
                            onClick={() => handleReview(sub.id, 'reject')}
                            className="min-h-[38px] rounded-xl border border-[#dc2626]/45 bg-[#dc2626]/15 px-4 py-1.5 text-xs font-medium text-[#fecaca] whitespace-nowrap hover:bg-[#dc2626]/25 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === 'users' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#a1a1aa]">
                  <th className="pb-3 pr-4">User</th>
                  <th className="pb-3 pr-4">Email</th>
                  <th className="pb-3 pr-4">Role</th>
                  <th className="pb-3 pr-4">Membership</th>
                  <th className="pb-3 pr-4">Premium</th>
                  <th className="pb-3 text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-medium text-[#f5f5f7]">{u.displayName}</td>
                    <td className="py-3 pr-4 text-[#d4d4d8]">{u.email}</td>
                    <td className="py-3 pr-4 capitalize text-[#d4d4d8]">{u.role}</td>
                    <td className="py-3 pr-4 capitalize text-[#f5c542]">{u.membershipStatus}</td>
                    <td className="py-3 pr-4 capitalize text-[#a1a1aa]">{u.premiumStatus}</td>
                    <td className="py-3 text-right font-mono text-[#a1a1aa] tabular-nums">
                      {formatDate(u.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'codes' ? (
          data.codes.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#a1a1aa]">
              No activation codes have been issued yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#a1a1aa]">
                    <th className="pb-3 pr-4">Code (Masked)</th>
                    <th className="pb-3 pr-4">Member</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 pr-4">Issued</th>
                    <th className="pb-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.codes.map((c) => (
                    <tr key={c.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-mono text-[#fef3c7]">{c.codeMasked}</td>
                      <td className="py-3 pr-4 text-[#d4d4d8]">{c.userEmail}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={
                            c.status === 'active'
                              ? 'font-medium text-[#f5c542]'
                              : 'font-medium text-[#fca5a5]'
                          }
                        >
                          {c.status}
                        </span>
                        {c.revokedReason && (
                          <p className="mt-0.5 text-[11px] text-[#a1a1aa]">{c.revokedReason}</p>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-mono text-[#a1a1aa] tabular-nums">
                        {formatDate(c.createdAt)}
                      </td>
                      <td className="py-3 text-right">
                        {c.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRevokeTargetId(c.id);
                              setRevokeReason('');
                            }}
                            className="text-[#fca5a5] hover:underline"
                          >
                            Revoke
                          </button>
                        ) : (
                          <span className="text-[#71717a]">Revoked</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'announcements' ? (
          <div className="space-y-6">
            <form onSubmit={handleCreateAnnouncement} className="space-y-4 border-b border-white/[0.08] pb-6">
              <h3 className="font-display text-base font-semibold text-[#f5f5f7]">
                Publish Portal Announcement
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Headline"
                  className="min-h-[42px] rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-[#f5f5f7] outline-none focus:border-[#d4af37] sm:col-span-2"
                />
                <select
                  value={annTone}
                  onChange={(e) => setAnnTone(e.target.value as 'info' | 'gold' | 'alert')}
                  aria-label="Announcement tone"
                  className="min-h-[42px] rounded-xl border border-white/12 bg-[#0b0b0f] px-3.5 text-sm text-[#f5f5f7] outline-none focus:border-[#d4af37]"
                >
                  <option value="gold">Highlight (Gold)</option>
                  <option value="info">Standard (Neutral)</option>
                  <option value="alert">Notice (Crimson)</option>
                </select>
              </div>
              <textarea
                required
                rows={3}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Write a clear message displayed to signed-in portal members..."
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-[#f5f5f7] outline-none focus:border-[#d4af37]"
              />
              <button
                type="submit"
                disabled={creatingAnn}
                className="btn-gold-glow inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
              >
                {creatingAnn && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Publish Announcement</span>
              </button>
            </form>

            {data.announcements.length === 0 ? (
              <p className="text-sm text-[#a1a1aa]">No announcements created yet.</p>
            ) : (
              <ul className="divide-y divide-white/[0.08]">
                {data.announcements.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                    <div className="max-w-2xl">
                      <p className="text-sm font-semibold text-[#f5f5f7]">{a.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">{a.body}</p>
                      <p className="mt-1.5 font-mono text-[11px] text-[#71717a] tabular-nums">
                        {a.isActive ? 'Active' : 'Hidden'} · {formatDate(a.updatedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => handleToggleAnnouncement(a.id, Boolean(a.isActive))}
                        className="text-[#f5c542] hover:underline"
                      >
                        {a.isActive ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete announcement ${a.title}`}
                        onClick={() => handleDeleteAnnouncement(a.id)}
                        className="text-[#fca5a5] hover:text-[#fecaca]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : tab === 'settings' ? (
          <form onSubmit={handleSaveSettings} className="space-y-5">
            <div>
              <label htmlFor="set-banner" className="block text-xs font-medium text-[#d4d4d8]">
                Release Card Banner Note (optional)
              </label>
              <input
                id="set-banner"
                type="text"
                value={settingsForm.customBannerNote}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, customBannerNote: e.target.value }))
                }
                placeholder="Displayed above official release metadata"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-[#f5f5f7] outline-none focus:border-[#d4af37]"
              />
            </div>

            <div className="flex flex-wrap gap-6 text-sm text-[#d4d4d8]">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.showAssets}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, showAssets: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#d4af37]"
                />
                <span>Show downloadable asset list</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.showNotesPreview}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, showNotesPreview: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#d4af37]"
                />
                <span>Show GitHub release notes preview</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="set-onekey" className="block text-xs font-medium text-[#d4d4d8]">
                  ONEKEY Launch Note (leave blank for none)
                </label>
                <input
                  id="set-onekey"
                  type="text"
                  value={settingsForm.onekeyLaunchLabel}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, onekeyLaunchLabel: e.target.value }))
                  }
                  placeholder="Optional owner-configured note"
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-[#f5f5f7] outline-none focus:border-[#d4af37]"
                />
              </div>
              <div>
                <label htmlFor="set-terminal" className="block text-xs font-medium text-[#d4d4d8]">
                  Terminal Launch Note (leave blank for none)
                </label>
                <input
                  id="set-terminal"
                  type="text"
                  value={settingsForm.terminalLaunchLabel}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, terminalLaunchLabel: e.target.value }))
                  }
                  placeholder="Optional owner-configured note"
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-[#f5f5f7] outline-none focus:border-[#d4af37]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-bio" className="block text-xs font-medium text-[#d4d4d8]">
                Developer Profile Bio (optional)
              </label>
              <textarea
                id="set-bio"
                rows={3}
                value={settingsForm.ownerBio}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, ownerBio: e.target.value }))
                }
                placeholder="Optional statement shown in the Owner & Organization section"
                className="mt-1.5 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-[#f5f5f7] outline-none focus:border-[#d4af37]"
              />
            </div>

            <div>
              <label htmlFor="set-email" className="block text-xs font-medium text-[#d4d4d8]">
                Public Contact Email (optional)
              </label>
              <input
                id="set-email"
                type="email"
                value={settingsForm.ownerContactEmail}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, ownerContactEmail: e.target.value }))
                }
                placeholder="Optional official contact email"
                className="mt-1.5 min-h-[42px] w-full max-w-md rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-[#f5f5f7] outline-none focus:border-[#d4af37]"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="btn-gold-glow inline-flex min-h-[42px] items-center gap-2 rounded-xl px-6 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            >
              {savingSettings && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Portal Settings</span>
            </button>
          </form>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#a1a1aa]">
                  <th className="pb-3 pr-4">Timestamp</th>
                  <th className="pb-3 pr-4">Action</th>
                  <th className="pb-3 pr-4">Actor</th>
                  <th className="pb-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.activity.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 pr-4 font-mono text-[#71717a] tabular-nums">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[#f5c542]">{log.action}</td>
                    <td className="py-3 pr-4 text-[#d4d4d8]">{log.actorEmail}</td>
                    <td className="py-3 text-[#a1a1aa]">{log.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Private Proof Preview Modal */}
      {previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Inspect uploaded proof screenshot"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="glass-surface relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium text-[#f5f5f7]">Submission Proof (Private)</p>
              <button
                type="button"
                aria-label="Close proof preview"
                onClick={() => {
                  URL.revokeObjectURL(previewUrl);
                  setPreviewUrl(null);
                }}
                className="rounded-lg p-1.5 text-[#a1a1aa] hover:bg-white/10 hover:text-[#f5f5f7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewUrl}
              alt="Submitted verification proof"
              className="max-h-[75vh] w-full rounded-xl bg-black/70 object-contain"
            />
          </div>
        </div>
      )}

      {/* Policy-Based Revoke Confirmation Modal */}
      {revokeTargetId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Revoke activation code"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleConfirmRevoke}
            className="glass-surface w-full max-w-md rounded-2xl p-6"
          >
            <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">
              Revoke Activation Code
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1aa]">
              Provide a policy-based reason. This action resets the member&apos;s Premium status
              and notifies them directly.
            </p>
            <textarea
              required
              minLength={5}
              rows={3}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Explain why this code is being revoked under published policy..."
              className="mt-4 w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-[#f5f5f7] outline-none focus:border-[#dc2626]"
            />
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRevokeTargetId(null)}
                className="min-h-[40px] rounded-xl border border-white/15 px-4 py-2 text-xs text-[#d4d4d8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={revoking}
                className="min-h-[40px] rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#ef4444] disabled:opacity-50"
              >
                {revoking ? 'Revoking...' : 'Confirm Revoke'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
