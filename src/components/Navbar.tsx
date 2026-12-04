import { Home, Users, Wallet, UserPlus, ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { NavTab } from '../types';

interface NavbarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  isAdminSignedIn: boolean;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'members', label: 'Members' },
  { id: 'subscriptions', label: 'Funds & Fees' },
  { id: 'registration', label: 'National Reg' },
  { id: 'admin', label: 'Admin' },
];

export function Navbar({ activeTab, onTabChange, isAdminSignedIn }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 md:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('overview')}
          className="flex items-center gap-2.5 text-left min-w-0 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 rounded-md"
        >
          <img
            src={APP_CONFIG.logoUrl}
            alt={APP_CONFIG.orgName}
            referrerPolicy="no-referrer"
            className="w-8 h-8 md:w-9 md:h-9 rounded-lg object-cover border border-stone-200 shrink-0 bg-white"
          />
          <span className="font-display text-sm sm:text-base md:text-lg font-bold tracking-tight text-stone-900 whitespace-nowrap truncate max-w-[200px] sm:max-w-xs">
            {APP_CONFIG.orgName}
          </span>
        </button>

        {/* Zone 2: Clean Typography Navigation Links (Desktop) */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`py-1.5 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-emerald-900 border-emerald-800 font-semibold'
                    : 'border-transparent hover:text-stone-900 hover:border-stone-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onTabChange(isAdminSignedIn ? 'admin' : 'subscriptions')}
            className="px-3.5 py-2 md:px-4 md:py-2 text-xs md:text-sm font-semibold text-white bg-emerald-900 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            {isAdminSignedIn ? 'Admin Console' : 'Pay Monthly Fee'}
          </button>
        </div>
      </div>
    </header>
  );
}

interface MobileBottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

const MOBILE_TABS: { id: NavTab; label: string; icon: typeof Home }[] = [
  { id: 'overview', label: 'Home', icon: Home },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'subscriptions', label: 'Funds', icon: Wallet },
  { id: 'registration', label: 'Register', icon: UserPlus },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
];

export function MobileBottomNav({ activeTab, onTabChange }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 pb-safe no-print"
    >
      <div className="grid grid-cols-5 items-center h-14">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] transition-colors cursor-pointer ${
                active ? 'text-emerald-900' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
              <span className="text-[10px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
