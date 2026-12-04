import { useState } from 'react';
import { Shield } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';

interface HeroBannerProps {
  onPrimaryCta: () => void;
  onSecondaryCta: () => void;
}

/**
 * Strict 16:9 Centered Banner:
 * - Maintains exact 16:9 aspect ratio (aspect-video) across mobile and desktop screens.
 * - Centers logo, title, and main copy inside a protected middle column (max-w-xl),
 *   keeping outer left and right margins clean and unobstructed so zero text crops on narrow screens.
 */
export function HeroBanner({ onPrimaryCta, onSecondaryCta }: HeroBannerProps) {
  const [bannerError, setBannerError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  return (
    <section className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6">
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden border border-stone-200 bg-emerald-950">
        {!bannerError ? (
          <img
            src={APP_CONFIG.bannerImageUrl}
            alt={APP_CONFIG.orgName}
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-950 via-emerald-900 to-stone-900" />
        )}

        {/* Measured contrast scrim preserving clean outer edges */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/55 to-black/75"
        />

        {/* Centered Safe Zone: outer sides remain open & clean */}
        <div className="relative z-10 h-full w-full flex flex-col items-center justify-center px-6 sm:px-14 md:px-24 text-center">
          <div className="w-10 h-10 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-xl bg-white p-1 border border-white/30 shadow-sm mb-2 sm:mb-3 flex items-center justify-center overflow-hidden shrink-0">
            {!logoError ? (
              <img
                src={APP_CONFIG.logoUrl}
                alt={`${APP_CONFIG.orgName} Logo`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-lg"
                onError={() => setLogoError(true)}
              />
            ) : (
              <Shield className="w-6 h-6 text-emerald-900" aria-hidden="true" />
            )}
          </div>

          <p className="text-[10px] sm:text-xs font-medium tracking-wide text-emerald-100/90 mb-0.5 sm:mb-1 whitespace-nowrap">
            Est. {APP_CONFIG.establishedYear} · {APP_CONFIG.location}
          </p>

          <h1
            className="font-display text-base sm:text-2xl md:text-4xl font-bold text-white tracking-tight leading-tight max-w-lg"
            style={{ textWrap: 'balance' }}
          >
            {APP_CONFIG.orgName}
          </h1>

          <p className="text-[11px] sm:text-sm md:text-base text-stone-100/90 mt-1 sm:mt-2 max-w-md line-clamp-2">
            {APP_CONFIG.taglineBn}
          </p>

          <div className="mt-2.5 sm:mt-5 flex items-center justify-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onPrimaryCta}
              className="px-3 py-1.5 sm:px-5 sm:py-2.5 text-[11px] sm:text-sm font-semibold text-emerald-950 bg-white hover:bg-stone-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pay Monthly Fee
            </button>
            <button
              type="button"
              onClick={onSecondaryCta}
              className="px-3 py-1.5 sm:px-5 sm:py-2.5 text-[11px] sm:text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              National Registration
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
