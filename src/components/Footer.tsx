import { APP_CONFIG } from '../config/appConfig';
import type { NavTab } from '../types';

interface FooterProps {
  onNavigate: (tab: NavTab) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-stone-200 bg-white mt-14 pb-20 md:pb-8 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <img
            src={APP_CONFIG.logoUrl}
            alt={APP_CONFIG.orgName}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover border border-stone-200 bg-white"
          />
          <div>
            <p className="font-display text-sm font-bold text-stone-900">
              {APP_CONFIG.orgName} ({APP_CONFIG.orgNameBn})
            </p>
            <p className="text-xs text-stone-500">
              Est. {APP_CONFIG.establishedYear} · {APP_CONFIG.location} · {APP_CONFIG.contactEmail}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-stone-600">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="hover:text-emerald-900 transition-colors cursor-pointer"
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => onNavigate('members')}
            className="hover:text-emerald-900 transition-colors cursor-pointer"
          >
            Member Directory
          </button>
          <button
            type="button"
            onClick={() => onNavigate('subscriptions')}
            className="hover:text-emerald-900 transition-colors cursor-pointer"
          >
            Fund & Subscriptions
          </button>
          <button
            type="button"
            onClick={() => onNavigate('registration')}
            className="hover:text-emerald-900 transition-colors cursor-pointer"
          >
            National Registration
          </button>
        </div>
      </div>
    </footer>
  );
}
