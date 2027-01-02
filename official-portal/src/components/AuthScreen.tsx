import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Github, Loader2, ShieldCheck } from 'lucide-react';
import {
  formatFirebaseAuthError,
  loginWithEmail,
  requestPasswordReset,
  signInWithGoogle,
  signInWithGitHub,
  signUpWithEmail,
} from '../lib/firebase.ts';
import type { PortalRoute } from '../types/portal.ts';

type AuthMode = 'login' | 'signup' | 'reset';

interface AuthScreenProps {
  onNavigateLegal: (route: Extract<PortalRoute, 'privacy' | 'terms'>) => void;
}

import heroPortalImage from '../assets/images/hero_not3metq_portal_1798550957871.jpg';

const HERO_IMAGE_URL = heroPortalImage;

export function AuthScreen({ onNavigateLegal }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [githubLoading, setGithubLoading] = useState(false);
  const [githubLinkPending, setGithubLinkPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccess(null);
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccess(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      if (githubLinkPending) {
        setGithubLinkPending(false);
        setSuccess('GitHub has been linked to your existing NOT3METQ account.');
      }
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGitHubSignIn = async () => {
    setError(null); setSuccess(null); setGithubLoading(true);
    try { await signInWithGitHub(); } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/account-exists-with-different-credential') setGithubLinkPending(true);
      setError(formatFirebaseAuthError(err));
    }
    finally { setGithubLoading(false); }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await requestPasswordReset(email);
        setSuccess('Password reset link sent. Check your inbox and spam folder.');
      } else if (mode === 'signup') {
        if (displayName.trim().length < 2) {
          setError('Please enter your display name (at least 2 characters).');
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters long.');
          setLoading(false);
          return;
        }
        await signUpWithEmail(displayName, email, password);
        setSuccess('Account created. Opening your NOT3METQ dashboard...');
      } else {
        if (!password) {
          setError('Please enter your password.');
          setLoading(false);
          return;
        }
        await loginWithEmail(email, password);
        if (githubLinkPending) {
          setGithubLinkPending(false);
          setSuccess('GitHub has been linked to your existing NOT3METQ account.');
        }
      }
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative z-10 flex min-h-screen w-full items-stretch bg-[#060608]">
      {/* Left Architectural Showcase Column */}
      <div className="relative hidden w-1/2 overflow-hidden border-r border-white/[0.07] lg:flex lg:flex-col lg:justify-between">
        {!imageError ? (
          <img
            src={HERO_IMAGE_URL}
            alt="NOT3METQ obsidian architectural glass and gold planes"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,175,55,0.22),rgba(10,10,14,1)_58%,rgba(220,38,38,0.14)_100%)]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#060608] via-[#060608]/55 to-[#060608]/45" />

        <div className="relative z-10 flex items-center justify-between px-12 pt-10">
          <span className="brand-mark font-display text-xl font-bold tracking-[0.14em]">
            NOT3METQ
          </span>
          <span className="text-xs tracking-[0.16em] text-[#d4af37]/90">NOTQSHO</span>
        </div>

        <div className="relative z-10 max-w-xl px-12 pb-12">
          <p className="mb-3 text-xs font-medium tracking-[0.16em] text-[#d4af37]">
            Official Software Portal
          </p>
          <h1 className="font-display text-balance text-5xl font-semibold leading-[1.08] tracking-tight text-[#f5f5f7]">
            Your Software. Your Ecosystem.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#d4d4d8]">
            Sign in to access official NOT3METQ releases from GitHub, submit YouTube subscription
            verification for AI Premium eligibility, and manage your NOTQSHO account.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-5 text-xs text-[#a1a1aa]">
            <span>Developer: Yatharth Shrivastava</span>
            <span aria-hidden="true">·</span>
            <span>Organization: NOTQSHO</span>
            <span aria-hidden="true">·</span>
            <span>Verified Release Channel</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Column */}
      <div className="flex w-full flex-col justify-between px-6 py-8 sm:px-10 lg:w-1/2 lg:px-16">
        <div className="flex items-center justify-between lg:justify-end">
          <span className="font-display text-lg font-bold tracking-[0.14em] text-[#f5f5f7] lg:hidden">
            NOT3METQ
          </span>
          <div className="flex items-center gap-2 text-xs text-[#a1a1aa]">
            <ShieldCheck className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
            <span>Protected Portal Access</span>
          </div>
        </div>

        <div className="mx-auto my-8 w-full max-w-md">
          <div className="glass-surface rounded-2xl p-7 shadow-2xl shadow-black/60 sm:p-8">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#f5f5f7]">
              {mode === 'login'
                ? 'Sign in to NOT3METQ'
                : mode === 'signup'
                  ? 'Create your account'
                  : 'Reset your password'}
            </h2>
            <p className="mt-1.5 text-sm text-[#a1a1aa]">
              {mode === 'login'
                ? 'Authenticate to enter the official dashboard.'
                : mode === 'signup'
                  ? 'Register to track releases and AI Premium verification.'
                  : 'Enter your account email to receive a reset link.'}
            </p>

            {/* Segmented Mode Control */}
            {mode !== 'reset' && (
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-white/[0.04] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors ${
                    mode === 'login'
                      ? 'bg-white/[0.12] text-[#f5f5f7]'
                      : 'text-[#a1a1aa] hover:text-[#f5f5f7]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                  className={`whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors ${
                    mode === 'signup'
                      ? 'bg-white/[0.12] text-[#f5f5f7]'
                      : 'text-[#a1a1aa] hover:text-[#f5f5f7]'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {/* Google Sign-In */}
            {mode !== 'reset' && (
              <div className="mt-5">
                <button
                  type="button"
                  disabled={googleLoading || loading}
                  onClick={handleGoogleSignIn}
                  className="flex min-h-[44px] w-full items-center justify-center gap-3 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-[#f5f5f7] transition-colors hover:border-[#d4af37]/50 hover:bg-white/[0.09] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4af37] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#d4af37]" aria-hidden="true" />
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                    </svg>
                  )}
                  <span className="whitespace-nowrap">Continue with Google</span>
                </button>

                <div className="my-5 flex items-center gap-3 text-xs text-[#71717a]">
                  <span className="h-px flex-1 bg-white/[0.08]" />
                  <span>or continue with email</span>
                  <span className="h-px flex-1 bg-white/[0.08]" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" disabled={loading || googleLoading || githubLoading} onClick={handleGitHubSignIn} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#d4af37]/30 bg-black px-3 text-sm font-medium text-white transition hover:border-[#d4af37] disabled:opacity-50">
                    {githubLoading ? <Loader2 className="h-4 w-4 animate-spin text-[#d4af37]" /> : <Github className="h-4 w-4 text-[#d4af37]" />} GitHub
                  </button>
                  <div className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#d4af37]/30 bg-black px-3 text-sm font-medium text-white/70" aria-label="Organization SSO coming soon">
                    <span className="text-[#d4af37]">Organization SSO</span>
                    <span className="rounded-md border border-[#d4af37]/30 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-[#d4af37]">Coming Soon</span>
                  </div>
                </div>
              </div>
            )}

            {githubLinkPending && (
              <div role="status" className="mb-4 rounded-xl border border-[#d4af37]/40 bg-[#d4af37]/10 px-4 py-3 text-xs leading-relaxed text-[#fef3c7]">
                GitHub account detected. Sign in with the account's original Google provider, or enter its existing email and password below. We will link GitHub after that sign-in succeeds.
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/10 px-4 py-3 text-xs leading-relaxed text-[#fecaca]"
              >
                {error}
              </div>
            )}
            {success && (
              <div
                role="status"
                className="mb-4 rounded-xl border border-[#d4af37]/40 bg-[#d4af37]/10 px-4 py-3 text-xs leading-relaxed text-[#fef3c7]"
              >
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-display-name"
                    className="mb-1.5 block text-xs font-medium text-[#d4d4d8]"
                  >
                    Display Name
                  </label>
                  <input
                    id="auth-display-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="min-h-[44px] w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-[#f5f5f7] placeholder-[#71717a] outline-none transition-colors focus:border-[#d4af37]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-[#d4d4d8]"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="min-h-[44px] w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-[#f5f5f7] placeholder-[#71717a] outline-none transition-colors focus:border-[#d4af37]"
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-[#d4d4d8]"
                    >
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-xs text-[#d4af37] hover:text-[#f5c542] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                      className="min-h-[44px] w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 pr-11 text-sm text-[#f5f5f7] placeholder-[#71717a] outline-none transition-colors focus:border-[#d4af37]"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#a1a1aa] hover:text-[#f5f5f7]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading || githubLoading}
                className="btn-gold-glow mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>
                  {mode === 'login'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
                </span>
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full py-2 text-center text-xs text-[#a1a1aa] hover:text-[#f5f5f7]"
                >
                  Back to Sign In
                </button>
              )}
            </form>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.06] pt-5 text-xs text-[#71717a]">
          <span>NOT3METQ · NOTQSHO</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigateLegal('privacy')}
              className="hover:text-[#d4d4d8] hover:underline"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigateLegal('terms')}
              className="hover:text-[#d4d4d8] hover:underline"
            >
              Terms & Verification Policy
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
