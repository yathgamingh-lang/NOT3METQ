import { useEffect, useState, type FormEvent } from 'react';
import { Bell, Check, CheckCheck, Copy, Loader2, LogOut, ShieldCheck, Laptop, XCircle } from 'lucide-react';
import {
  claimInitialAdminApi,
  formatDate,
  markAllNotificationsReadApi,
  updateDisplayNameApi,
  fetchConnectedDevicesApi,
  revokeConnectedDeviceApi,
} from '../lib/api.ts';
import type { ConnectedDevice, PortalNotification, PortalUser } from '../types/portal.ts';
import { SocialIntegrations } from './SocialIntegrations.tsx';

interface ProfileViewProps {
  user: PortalUser;
  isAdmin: boolean;
  canClaimInitialAdmin: boolean;
  notifications: PortalNotification[];
  onRefresh: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileView({
  user,
  isAdmin,
  canClaimInitialAdmin,
  notifications,
  onRefresh,
  onSignOut,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [saving, setSaving] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [markingRead, setMarkingRead] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [devices, setDevices] = useState<ConnectedDevice[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(true);
  const [revokingDevice, setRevokingDevice] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const loadDevices = async () => {
    setLoadingDevices(true);
    try { const result = await fetchConnectedDevicesApi(); setDevices(result.devices); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to load connected devices.'); }
    finally { setLoadingDevices(false); }
  };

  const handleRevokeDevice = async (id: number) => {
    if (!window.confirm('Revoke this terminal device? It will no longer be trusted by the account.')) return;
    setRevokingDevice(id);
    try { await revokeConnectedDeviceApi(id); await loadDevices(); setMessage('Device access revoked.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to revoke device.'); }
    finally { setRevokingDevice(null); }
  };

  useEffect(() => { void loadDevices(); }, []);

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    if (displayName.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await updateDisplayNameApi(displayName.trim());
      setMessage('Display name updated.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update display name.');
    } finally {
      setSaving(false);
    }
  };

  const handleClaimAdmin = async () => {
    setError(null);
    setMessage(null);
    setClaiming(true);
    try {
      await claimInitialAdminApi();
      setMessage('Administrator access claimed for this account.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim administrator access.');
    } finally {
      setClaiming(false);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingRead(true);
    try {
      await markAllNotificationsReadApi();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update notifications.');
    } finally {
      setMarkingRead(false);
    }
  };

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      setError('Unable to copy UID.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Account Summary */}
      <section className="glass-surface rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] text-[#d4af37]">
              Account Profile
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-[#f5f5f7]">
              {user.displayName}
            </h2>
            <p className="mt-1 text-sm text-[#a1a1aa]">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#d4d4d8] whitespace-nowrap transition-colors hover:border-[#dc2626]/50 hover:text-[#fecaca]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>

        <dl className="mt-7 grid grid-cols-1 gap-x-8 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-[#a1a1aa]">Membership Status</dt>
            <dd className="mt-1 text-sm font-semibold capitalize text-[#f5f5f7]">
              {user.membershipStatus}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#a1a1aa]">Premium Verification</dt>
            <dd className="mt-1 text-sm font-semibold capitalize text-[#f5c542]">
              {user.premiumStatus === 'none' ? 'Not submitted' : user.premiumStatus}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#a1a1aa]">Portal Role</dt>
            <dd className="mt-1 text-sm font-semibold capitalize text-[#f5f5f7]">
              {isAdmin ? 'Administrator' : 'Member'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#a1a1aa]">Account Created</dt>
            <dd className="mt-1 font-mono text-sm text-[#d4d4d8] tabular-nums">
              {formatDate(user.createdAt)}
            </dd>
          </div>
        </dl>

        <div className="mt-6 border-t border-white/[0.08] pt-5">
          <p className="text-xs text-[#a1a1aa]">Firebase UID</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <code className="rounded-lg bg-black/50 px-3 py-1.5 font-mono text-xs text-[#d4d4d8]">
              {user.uid}
            </code>
            <button
              type="button"
              onClick={handleCopyUid}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#a1a1aa] hover:border-[#d4af37]/40 hover:text-[#f5f5f7]"
            >
              {copiedUid ? <Check className="h-3.5 w-3.5 text-[#f5c542]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedUid ? 'Copied' : 'Copy UID'}</span>
            </button>
          </div>
        </div>

        {/* Display Name Editor */}
        <form onSubmit={handleSaveName} className="mt-7 border-t border-white/[0.08] pt-6">
          <label
            htmlFor="profile-display-name"
            className="block text-xs font-medium text-[#d4d4d8]"
          >
            Update Display Name
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              id="profile-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="min-h-[44px] w-full max-w-sm rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-[#f5f5f7] outline-none focus:border-[#d4af37]"
            />
            <button
              type="submit"
              disabled={saving}
              className="btn-gold-glow inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold whitespace-nowrap disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
          {message && <p className="mt-2.5 text-xs text-[#f5c542]">{message}</p>}
          {error && <p className="mt-2.5 text-xs text-[#fca5a5]">{error}</p>}
        </form>
      </section>

      {/* One-time Initial Admin Bootstrap (only visible when backend confirms zero admins & no env allowlist) */}
      {canClaimInitialAdmin && !isAdmin && (
        <section className="glass-surface-gold rounded-2xl p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#f5c542]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-base font-semibold text-[#f5f5f7]">
                First-Run Owner Setup
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#d4d4d8]">
                No administrator allowlist (`ADMIN_UID_ALLOWLIST` / `ADMIN_EMAIL_ALLOWLIST`) is
                configured yet and no admin account exists in the database. If you are the portal
                owner, claim the initial administrator role below. This locks permanently once
                claimed.
              </p>
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaimAdmin}
                className="btn-gold-glow mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
              >
                {claiming && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Claim Initial Admin Access</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Provider OAuth configuration */}
      <SocialIntegrations />

      {/* Connected terminal devices */}
      <section className="glass-surface rounded-2xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <Laptop className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">Connected Devices</h3>
        </div>
        <p className="mt-1 text-xs text-[#a1a1aa]">Review terminals linked to this account. Revoking a device invalidates its stored device credential.</p>
        {loadingDevices ? <p className="mt-5 text-sm text-[#a1a1aa]">Loading devices…</p> : devices.length === 0 ? <p className="mt-5 text-sm text-[#a1a1aa]">No terminals linked yet. Use <code>not3 pair</code> in your terminal to connect one.</p> : (
          <ul className="mt-5 divide-y divide-white/[0.07]">
            {devices.map((device) => <li key={device.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
              <div className="flex items-center gap-3"><Laptop className="h-4 w-4 text-[#d4af37]" /><div><p className="text-sm font-medium text-[#f5f5f7]">{device.deviceName}</p><p className="mt-1 text-xs text-[#a1a1aa]">{device.platform} · Linked {formatDate(device.createdAt)} · Last seen {formatDate(device.lastSeenAt)}</p><p className="mt-1 text-[11px] text-[#a1a1aa]">{device.revokedAt ? 'Revoked' : 'Active'}</p></div></div>
              {!device.revokedAt && <button type="button" disabled={revokingDevice === device.id} onClick={() => void handleRevokeDevice(device.id)} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-400/25 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/10 disabled:opacity-50"><XCircle className="h-3.5 w-3.5" />{revokingDevice === device.id ? 'Revoking…' : 'Revoke'}</button>}
            </li>)}
          </ul>
        )}
      </section>

      {/* Notifications Inbox */}
      <section className="glass-surface rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">
              Notifications
            </h3>
            {unreadCount > 0 && (
              <span className="font-mono text-xs text-[#f5c542] tabular-nums">
                ({unreadCount} unread)
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={markingRead}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#d4d4d8] hover:border-[#d4af37]/40 hover:text-[#f5f5f7]"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark All Read</span>
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="mt-5 text-sm text-[#a1a1aa]">No notifications yet.</p>
        ) : (
          <ul className="mt-5 divide-y divide-white/[0.07]">
            {notifications.map((note) => (
              <li key={note.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p
                    className={`text-sm font-medium ${
                      note.isRead ? 'text-[#d4d4d8]' : 'text-[#f5f5f7]'
                    }`}
                  >
                    {note.title}
                  </p>
                  <span className="font-mono text-xs text-[#71717a] tabular-nums">
                    {formatDate(note.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">{note.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
