import { lazy, useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { Loader2, Megaphone } from 'lucide-react';
import { auth, logOut } from './lib/firebase.ts';
import { fetchLatestRelease, fetchMe } from './lib/api.ts';
import { ParticleField } from './components/ParticleField.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { PortalShell } from './components/PortalShell.tsx';
import { LatestReleaseCard } from './components/LatestReleaseCard.tsx';

import { EcosystemLockedCards } from './components/EcosystemLockedCards.tsx';
import { OwnerProfileSection } from './components/OwnerProfileSection.tsx';
const AiPremiumSection = lazy(() => import('./components/AiPremiumSection.tsx').then((m) => ({ default: m.AiPremiumSection })));
const ProfileView = lazy(() => import('./components/ProfileView.tsx').then((m) => ({ default: m.ProfileView })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard.tsx').then((m) => ({ default: m.AdminDashboard })));
const LegalPages = lazy(() => import('./components/LegalPages.tsx').then((m) => ({ default: m.LegalPages })));
const NotFoundView = lazy(() => import('./components/NotFoundView.tsx').then((m) => ({ default: m.NotFoundView })));
const PairDevice = lazy(() => import('./components/PairDevice.tsx').then((m) => ({ default: m.PairDevice })));
const DeveloperApiSection = lazy(() => import('./components/DeveloperApiSection.tsx').then((m) => ({ default: m.DeveloperApiSection })));
const SecuritySetup = lazy(() => import('./components/SecuritySetup.tsx').then((m) => ({ default: m.SecuritySetup })));
const SecurityLoginChallenge = lazy(() => import('./components/SecurityLoginChallenge.tsx').then((m) => ({ default: m.SecurityLoginChallenge })));








import { clearMfaSessionApi } from './lib/api.ts';
import type {
  GitHubReleaseInfo,
  MePayload,
  PortalDisplaySettings,
  PortalRoute,
} from './types/portal.ts';

const DEFAULT_SETTINGS: PortalDisplaySettings = {
  customBannerNote: '',
  showAssets: true,
  showNotesPreview: true,
  onekeyLaunchLabel: '',
  terminalLaunchLabel: '',
  ownerBio: '',
  ownerContactEmail: '',
};

const PATH_TO_ROUTE: Record<string, PortalRoute> = {
  '/': 'overview',
  '/dashboard': 'overview',
  '/release': 'release',
  '/premium': 'premium',
  '/ecosystem': 'ecosystem',
  '/developer': 'developer',
  '/api-keys': 'api',
  '/profile': 'profile',
  '/admin': 'admin',
  '/pair': 'pair',
  '/privacy': 'privacy',
  '/terms': 'terms',
};

const ROUTE_TO_PATH: Record<PortalRoute, string> = {
  overview: '/',
  release: '/release',
  premium: '/premium',
  ecosystem: '/ecosystem',
  developer: '/developer',
  api: '/api-keys',
  profile: '/profile',
  admin: '/admin',
  pair: '/pair',
  privacy: '/privacy',
  terms: '/terms',
  'not-found': '/404',
};

function resolveCurrentRoute(): PortalRoute {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_ROUTE[path] ?? 'not-found';
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [route, setRoute] = useState<PortalRoute>(() => resolveCurrentRoute());
  const [meData, setMeData] = useState<MePayload | null>(null);
  const [meLoading, setMeLoading] = useState(false);
  const [meError, setMeError] = useState<string | null>(null);
  const [securityOpen, setSecurityOpen] = useState(false);

  const [release, setRelease] = useState<GitHubReleaseInfo | null>(null);
  const [releaseSettings, setReleaseSettings] = useState<PortalDisplaySettings>(DEFAULT_SETTINGS);
  const [releaseLoading, setReleaseLoading] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);

  const navigate = useCallback((next: PortalRoute) => {
    setRoute(next);
    const targetPath = ROUTE_TO_PATH[next];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(resolveCurrentRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setMeData(null);
        setMeError(null);
      }
    });
    return unsubscribe;
  }, []);

  const loadRelease = useCallback(async (forceRefresh = false) => {
    setReleaseLoading(true);
    setReleaseError(null);
    try {
      const payload = await fetchLatestRelease(forceRefresh);
      setRelease(payload.release);
      setReleaseSettings(payload.displaySettings);
    } catch (err) {
      setReleaseError(
        err instanceof Error ? err.message : 'Unable to reach release metadata service.',
      );
    } finally {
      setReleaseLoading(false);
    }
  }, []);

  const loadMe = useCallback(async () => {
    setMeLoading(true);
    setMeError(null);
    try {
      const payload = await fetchMe();
      setMeData(payload);
      setReleaseSettings(payload.portalSettings);
    } catch (err) {
      setMeError(err instanceof Error ? err.message : 'Unable to load your dashboard.');
    } finally {
      setMeLoading(false);
    }
  }, []);

  useEffect(() => {
    if (firebaseUser) {
      void loadMe();
      void loadRelease(false);
    }
  }, [firebaseUser, loadMe, loadRelease]);

  const handleSignOut = async () => {
    try { await clearMfaSessionApi(); } catch { /* local sign-out must still proceed */ }
    await logOut();
    setMeData(null);
    navigate('overview');
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060608] text-[#d4d4d8]">
        <ParticleField />
        <div className="relative z-10 flex items-center gap-3 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-[#d4af37]" aria-hidden="true" />
          <span>Initializing NOT3METQ Portal...</span>
        </div>
      </div>
    );
  }

  // Publicly accessible legal pages even before sign-in
  if (!firebaseUser && (route === 'privacy' || route === 'terms')) {
    return (
      <div className="min-h-screen bg-[#060608]">
        <ParticleField />
        <div className="relative z-10">
          <LegalPages type={route} onBack={() => navigate('overview')} />
        </div>
      </div>
    );
  }

  // Required first-screen authentication gate
  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[#060608]">
        <ParticleField />
        <AuthScreen onNavigateLegal={(legal) => navigate(legal)} />
      </div>
    );
  }

  if (meLoading && !meData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060608] text-[#d4d4d8]">
        <ParticleField />
        <div className="relative z-10 flex items-center gap-3 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-[#d4af37]" aria-hidden="true" />
          <span>Loading your NOT3METQ workspace...</span>
        </div>
      </div>
    );
  }

  if (meError && !meData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060608] px-6">
        <ParticleField />
        <div className="glass-surface relative z-10 max-w-md rounded-2xl p-8 text-center">
          <h1 className="font-display text-xl font-semibold text-[#f5f5f7]">
            Unable to load account
          </h1>
          <p className="mt-2 text-sm text-[#fca5a5]">{meError}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void loadMe()}
              className="btn-gold-glow min-h-[42px] rounded-xl px-5 py-2 text-sm font-semibold"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[42px] rounded-xl border border-white/15 px-5 py-2 text-sm text-[#d4d4d8]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!meData) return null;
  if (!meData.mfa?.complete && securityOpen) return <SecuritySetup user={meData.user} status={meData.mfa} onComplete={loadMe} onSkip={() => setSecurityOpen(false)} />;
  if (meData.mfa.authenticatorEnabled && meData.mfa.sessionVerified === false) return <SecurityLoginChallenge user={meData.user} onComplete={loadMe} />;

  const unreadCount = meData.notifications.filter((n) => !n.isRead).length;
  const activeSettings = meData.portalSettings ?? releaseSettings;

  const renderContent = () => {
    switch (route) {
      case 'overview':
        return (
          <div className="space-y-8">
            {/* Active Portal Announcements */}
            {meData.announcements.length > 0 && (
              <div className="space-y-3">
                {meData.announcements.map((a) => (
                  <div
                    key={a.id}
                    className={`rounded-2xl border px-5 py-3.5 text-sm ${
                      a.tone === 'alert'
                        ? 'border-[#dc2626]/40 bg-[#dc2626]/10 text-[#fecaca]'
                        : a.tone === 'gold'
                          ? 'border-[#d4af37]/35 bg-[#d4af37]/[0.08] text-[#fef3c7]'
                          : 'border-white/12 bg-white/[0.04] text-[#d4d4d8]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Megaphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-medium">{a.title}</p>
                        <p className="mt-0.5 text-xs opacity-90">{a.body}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <LatestReleaseCard
              release={release}
              displaySettings={activeSettings}
              loading={releaseLoading}
              error={releaseError}
              onRefresh={() => void loadRelease(true)}
            />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="glass-surface rounded-2xl p-6">
                <p className="text-xs text-[#a1a1aa]">Membership Status</p>
                <p className="mt-2 font-display text-2xl font-semibold capitalize text-[#f5f5f7]">
                  {meData.user.membershipStatus}
                </p>
                <p className="mt-2 text-xs text-[#a1a1aa]">
                  Account created {new Date(meData.user.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="glass-surface rounded-2xl p-6">
                <p className="text-xs text-[#a1a1aa]">AI Premium Verification</p>
                <p className="mt-2 font-display text-2xl font-semibold capitalize text-[#f5c542]">
                  {meData.user.premiumStatus === 'none'
                    ? 'Not Requested'
                    : meData.user.premiumStatus}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('premium')}
                  className="mt-2 text-xs font-medium text-[#d4af37] hover:underline"
                >
                  Open Verification Flow
                </button>
              </div>
              <div className="glass-surface rounded-2xl p-6">
                <p className="text-xs text-[#a1a1aa]">Official Ecosystem</p>
                <p className="mt-2 font-display text-2xl font-semibold text-[#f5f5f7]">
                  2 Upcoming
                </p>
                <button
                  type="button"
                  onClick={() => navigate('ecosystem')}
                  className="mt-2 text-xs font-medium text-[#d4af37] hover:underline"
                >
                  View ONEKEY & Terminal
                </button>
              </div>
            </div>

            <EcosystemLockedCards settings={activeSettings} />
            <OwnerProfileSection settings={activeSettings} />
          </div>
        );

      case 'release':
        return (
          <LatestReleaseCard
            release={release}
            displaySettings={activeSettings}
            loading={releaseLoading}
            error={releaseError}
            onRefresh={() => void loadRelease(true)}
            expanded
          />
        );

      case 'premium':
        return (
          <AiPremiumSection
            premium={meData.premium}
            onRefresh={loadMe}
            onNavigateLegal={(legal) => navigate(legal)}
          />
        );

      case 'ecosystem':
        return (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-medium tracking-[0.14em] text-[#d4af37]">
                Ecosystem Roadmap
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#f5f5f7]">
                Upcoming NOT3METQ Modules
              </h2>
              <p className="mt-1.5 text-sm text-[#a1a1aa]">
                Both modules remain locked until officially released by NOTQSHO.
              </p>
            </div>
            <EcosystemLockedCards settings={activeSettings} />
          </div>
        );

      case 'developer':
        return <OwnerProfileSection settings={activeSettings} />;

      case 'api':
        return <DeveloperApiSection />;

      case 'profile':
        return (
          <ProfileView
            user={meData.user}
            isAdmin={meData.isAdmin}
            canClaimInitialAdmin={meData.canClaimInitialAdmin}
            notifications={meData.notifications}
            onRefresh={loadMe}
            onSignOut={handleSignOut}
          />
        );

      case 'pair':
        return <PairDevice />;

      case 'admin':
        if (!meData.isAdmin) {
          return (
            <div className="glass-surface rounded-2xl p-8 text-center">
              <h2 className="font-display text-xl font-semibold text-[#f5f5f7]">
                Administrator Access Required
              </h2>
              <p className="mt-2 text-sm text-[#a1a1aa]">
                This section is restricted to explicitly authorized NOTQSHO administrators.
              </p>
              <button
                type="button"
                onClick={() => navigate('overview')}
                className="btn-gold-glow mt-6 min-h-[42px] rounded-xl px-5 py-2 text-sm font-semibold"
              >
                Return to Dashboard
              </button>
            </div>
          );
        }
        return <AdminDashboard onPortalDataChanged={loadMe} />;

      case 'privacy':
      case 'terms':
        return <LegalPages type={route} onBack={() => navigate('overview')} />;

      case 'not-found':
      default:
        return <NotFoundView onGoHome={() => navigate('overview')} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#060608]">
      <ParticleField />
      <PortalShell
        route={route}
        onNavigate={navigate}
        user={meData.user}
        isAdmin={meData.isAdmin}
        unreadNotifications={unreadCount}
        onSignOut={handleSignOut}
      >
        {!meData.mfa.complete && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4">
            <div><p className="text-sm font-semibold text-white">Protect your NOT3METQ account</p><p className="mt-1 text-xs text-zinc-400">Add an optional extra layer of sign-in protection to your account.</p></div>
            <button type="button" onClick={() => setSecurityOpen(true)} className="min-h-10 rounded-xl bg-white px-4 text-xs font-semibold text-black">Set up authenticator</button>
          </div>
        )}
        {renderContent()}
      </PortalShell>
    </div>
  );
}
