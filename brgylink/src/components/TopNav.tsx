import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatLocalPhNumber } from '../lib/firebase';
import type { AppLanguage } from '../lib/i18n';

export type ActiveTab =
  | 'overview'
  | 'request'
  | 'tracker'
  | 'advisories'
  | 'admin'
  | 'developer';

interface TopNavProps {
  lang: AppLanguage;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  user: User | null;
  isManager: boolean;
  isDeveloper: boolean;
  pendingManagerCount: number;
  unreadCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function TopNav({
  lang,
  activeTab,
  onSelectTab,
  user,
  isManager,
  isDeveloper,
  pendingManagerCount,
  unreadCount,
  onSignIn,
  onSignOut,
}: TopNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isIlo = lang === 'ilo';

  const navItems: { id: ActiveTab; label: string }[] = isIlo
    ? [
        { id: 'overview', label: 'Pakabuklan' },
        { id: 'request', label: 'Baro a Kiddaw' },
        {
          id: 'tracker',
          label:
            unreadCount > 0 ? `Dagiti Kiddawko (${unreadCount})` : 'Dagiti Kiddawko',
        },
        { id: 'advisories', label: 'Pakaammo' },
      ]
    : [
        { id: 'overview', label: 'Overview' },
        { id: 'request', label: 'New Request' },
        {
          id: 'tracker',
          label: unreadCount > 0 ? `My Requests (${unreadCount})` : 'My Requests',
        },
        { id: 'advisories', label: 'Advisories' },
      ];

  if (isManager) {
    navItems.push({
      id: 'admin',
      label: isIlo
        ? pendingManagerCount > 0
          ? `Manager (${pendingManagerCount})`
          : 'Manager'
        : pendingManagerCount > 0
        ? `Manager Desk (${pendingManagerCount})`
        : 'Manager Desk',
    });
  }

  if (isDeveloper) {
    navItems.push({
      id: 'developer',
      label: isIlo ? 'Debeloper' : 'Developer',
    });
  }

  const handleNavClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-800"
        >
          BaranggayDesk
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label={isIlo ? 'Kangrunaan a nabigasion' : 'Primary navigation'}
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 ${
                  isActive
                    ? 'border-blue-800 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={
                isIlo
                  ? `Nakastrek kas ${
                      user.phoneNumber
                        ? formatLocalPhNumber(user.phoneNumber)
                        : user.email || 'Umili'
                    }`
                  : `Signed in as ${
                      user.phoneNumber
                        ? formatLocalPhNumber(user.phoneNumber)
                        : user.email || 'Resident'
                    }`
              }
              className="hidden md:inline-flex items-center px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
            >
              <span className="max-w-[140px] truncate tabular-nums">
                {user.displayName?.split(' ')[0] ||
                  (user.phoneNumber
                    ? formatLocalPhNumber(user.phoneNumber)
                    : '') ||
                  (isIlo ? 'Umili' : 'Resident')}
              </span>
              <span aria-hidden="true" className="mx-1.5 text-slate-400">
                ·
              </span>
              <span>{isIlo ? 'Rummuar' : 'Sign Out'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
            >
              {isIlo ? 'Sumrek ti Umili' : 'Resident Sign In'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={
              mobileMenuOpen
                ? isIlo
                  ? 'Irikep ti menu'
                  : 'Close menu'
                : isIlo
                ? 'Lukatan ti menu'
                : 'Open menu'
            }
            className="md:hidden p-2.5 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {user && (
            <div className="pt-2 mt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignOut();
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {isIlo ? 'Rummuar' : 'Sign Out'} (
                {user.phoneNumber
                  ? formatLocalPhNumber(user.phoneNumber)
                  : user.email || ''}
                )
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
