import { useState, type ReactNode } from 'react';
import {
  Bell,
  Boxes,
  Crown,
  Download,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  User,
  Users,
  KeyRound,
  X,
} from 'lucide-react';
import type { PortalRoute, PortalUser } from '../types/portal.ts';

interface PortalShellProps {
  route: PortalRoute;
  onNavigate: (route: PortalRoute) => void;
  user: PortalUser;
  isAdmin: boolean;
  unreadNotifications: number;
  onSignOut: () => Promise<void>;
  children: ReactNode;
}

const ROUTE_TITLES: Record<PortalRoute, string> = {
  overview: 'Dashboard',
  release: 'Latest Release',
  premium: 'AI Premium',
  ecosystem: 'Ecosystem',
  developer: 'Developer & Organization',
  api: 'NOT3METQ Developer API',
  profile: 'Profile & Alerts',
  admin: 'Admin Console',
  pair: 'Pair Device',
  privacy: 'Privacy Policy',
  terms: 'Verification Policy',
  'not-found': 'Not Found',
};

export function PortalShell({
  route,
  onNavigate,
  user,
  isAdmin,
  unreadNotifications,
  onSignOut,
  children,
}: PortalShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{
    id: PortalRoute;
    label: string;
    icon: typeof LayoutDashboard;
    adminOnly?: boolean;
  }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'release', label: 'Latest Release', icon: Download },
    { id: 'premium', label: 'AI Premium', icon: Crown },
    { id: 'ecosystem', label: 'Ecosystem', icon: Boxes },
    { id: 'developer', label: 'NOTQSHO Profile', icon: Users },
    { id: 'api', label: 'Developer API', icon: KeyRound },
    { id: 'profile', label: 'Account', icon: User },
    ...(isAdmin
      ? [{ id: 'admin' as const, label: 'Admin Console', icon: Shield, adminOnly: true }]
      : []),
  ];

  const selectRoute = (target: PortalRoute) => {
    onNavigate(target);
    setMobileOpen(false);
  };

  return (
    <div className="relative z-10 flex min-h-screen w-full">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-white/[0.07] bg-[#08080b]/90 px-4 py-6 backdrop-blur-xl lg:flex">
        <div>
          <button
            type="button"
            onClick={() => selectRoute('overview')}
            className="flex w-full items-center px-3 py-2 text-left"
          >
            <span className="font-display text-xl font-bold tracking-[0.16em] text-[#f5f5f7]">
              NOT3METQ
            </span>
          </button>

          <nav aria-label="Portal navigation" className="mt-8 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectRoute(item.id)}
                  className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#d4af37]/14 text-[#fef3c7]'
                      : 'text-[#a1a1aa] hover:bg-white/[0.05] hover:text-[#f5f5f7]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[#f5c542]' : item.adminOnly ? 'text-[#ef4444]' : 'text-[#71717a]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-4 border-t border-white/[0.07] pt-5">
          <div className="px-3">
            <p className="truncate text-sm font-medium text-[#f5f5f7]">{user.displayName}</p>
            <p className="mt-0.5 text-xs capitalize text-[#a1a1aa]">
              {user.membershipStatus} Member
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[#a1a1aa] transition-colors hover:bg-white/[0.05] hover:text-[#fecaca]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div className="flex h-full w-72 max-w-[85vw] flex-col justify-between border-r border-white/10 bg-[#08080b] p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-bold tracking-[0.16em] text-[#f5f5f7]">
                  NOT3METQ
                </span>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-2 text-[#a1a1aa] hover:bg-white/10 hover:text-[#f5f5f7]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-6 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = route === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectRoute(item.id)}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium ${
                        active
                          ? 'bg-[#d4af37]/14 text-[#fef3c7]'
                          : 'text-[#a1a1aa] hover:bg-white/[0.05] hover:text-[#f5f5f7]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex gap-4 text-xs text-[#a1a1aa]">
                <button type="button" onClick={() => selectRoute('privacy')} className="hover:underline">
                  Privacy
                </button>
                <button type="button" onClick={() => selectRoute('terms')} className="hover:underline">
                  Policy
                </button>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border border-white/10 px-3.5 text-sm text-[#fecaca]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean 3-Zone Top Bar (<= 64px height for <= 15% mobile sticky cap) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-6 border-b border-white/[0.07] bg-[#060608]/85 px-4 backdrop-blur-xl sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[#d4d4d8] hover:bg-white/[0.08] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-display text-base font-semibold tracking-tight text-[#f5f5f7] sm:text-lg">
              {ROUTE_TITLES[route]}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => selectRoute('profile')}
              aria-label={
                unreadNotifications > 0
                  ? `View ${unreadNotifications} unread notifications`
                  : 'View notifications'
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-[#d4d4d8] whitespace-nowrap transition-colors hover:border-[#d4af37]/40 hover:text-[#f5f5f7]"
            >
              <Bell className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="font-mono font-medium text-[#f5c542] tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-8">
          {children}
        </main>

        <footer className="mt-auto border-t border-white/[0.06] px-4 py-6 sm:px-8">
          <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-4 text-xs text-[#71717a]">
            <span>NOT3METQ · Developed by Yatharth Shrivastava · NOTQSHO</span>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => selectRoute('privacy')}
                className="hover:text-[#d4d4d8] hover:underline"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => selectRoute('terms')}
                className="hover:text-[#d4d4d8] hover:underline"
              >
                Terms & Verification Policy
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
