import React, { useId } from 'react';
import {
  BannerPattern,
  BannerStyle,
  getUniqueBannerDefaults,
  hashUidSeed,
  sanitizeSafeImageSrc,
  UserProfile,
} from '../types/social';

interface UserBannerProps {
  profile: Pick<
    UserProfile,
    | 'uid'
    | 'displayName'
    | 'bannerUrl'
    | 'bannerStyle'
    | 'bannerColorA'
    | 'bannerColorB'
    | 'bannerPattern'
    | 'bannerTagline'
    | 'bannerBadge'
  >;
  heightClass?: string;
  compact?: boolean;
  children?: React.ReactNode;
}

export const UserBanner: React.FC<UserBannerProps> = ({
  profile,
  heightClass = 'h-36 sm:h-44',
  compact = false,
  children,
}) => {
  const patternId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const defaults = getUniqueBannerDefaults(profile.uid);
  const style: BannerStyle = profile.bannerStyle || defaults.bannerStyle;
  const colorA = profile.bannerColorA || defaults.bannerColorA;
  const colorB = profile.bannerColorB || defaults.bannerColorB;
  const pattern: BannerPattern = profile.bannerPattern || defaults.bannerPattern;
  const safeBannerUrl = sanitizeSafeImageSrc(profile.bannerUrl || '');
  const showImage = Boolean(safeBannerUrl && style === 'image');

  const seed = hashUidSeed(profile.uid || 'suncheck');
  const angle = 110 + (seed % 70);
  const orb1X = 14 + (seed % 32);
  const orb1Y = 22 + ((seed >> 4) % 45);
  const orb2X = 62 + ((seed >> 7) % 28);
  const orb2Y = 18 + ((seed >> 10) % 55);

  const backgroundCss = (() => {
    if (style === 'minimal') {
      return `linear-gradient(${angle}deg, ${colorA}, ${colorB})`;
    }
    if (style === 'aurora') {
      return `
        radial-gradient(90% 130% at ${orb1X}% 15%, ${colorA}E6 0%, transparent 62%),
        radial-gradient(85% 120% at ${orb2X}% 90%, ${colorB}E6 0%, transparent 60%),
        linear-gradient(135deg, #0D111A 0%, #171D2B 100%)
      `;
    }
    if (style === 'grid' || style === 'topo') {
      return `
        radial-gradient(70% 100% at ${orb2X}% ${orb2Y}%, ${colorB}AA 0%, transparent 70%),
        linear-gradient(${angle}deg, ${colorA}DD 0%, #101520 55%, ${colorB}CC 100%)
      `;
    }
    // default 'mesh'
    return `
      radial-gradient(65% 95% at ${orb1X}% ${orb1Y}%, ${colorA} 0%, transparent 68%),
      radial-gradient(70% 105% at ${orb2X}% ${orb2Y}%, ${colorB} 0%, transparent 70%),
      radial-gradient(50% 80% at 50% 100%, ${colorA}88 0%, transparent 65%),
      linear-gradient(${angle}deg, #0E131D 0%, #192030 100%)
    `;
  })();

  return (
    <div
      className={`relative w-full overflow-hidden select-none ${heightClass}`}
      style={{ background: backgroundCss }}
    >
      {showImage && (
        <img
          src={safeBannerUrl}
          alt={`${profile.displayName} banner`}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {!showImage && style === 'grid' && (
        <svg
          aria-hidden="true"
          className="absolute inset-0 w-full h-full opacity-25 mix-blend-overlay"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id={`grid_${patternId}`} width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#grid_${patternId})`} />
        </svg>
      )}

      {!showImage && style === 'topo' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 900 300"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-25"
        >
          <path
            d="M-40 240 C 160 120, 320 290, 520 170 C 690 70, 790 210, 940 110"
            fill="none"
            stroke="white"
            strokeWidth="2.5"
          />
          <path
            d="M-40 190 C 180 70, 340 250, 540 130 C 710 30, 810 170, 940 60"
            fill="none"
            stroke="white"
            strokeWidth="1.5"
          />
          <path
            d="M-40 285 C 190 175, 350 325, 560 215 C 720 115, 815 245, 940 165"
            fill="none"
            stroke="white"
            strokeWidth="1.5"
          />
        </svg>
      )}

      {!showImage && pattern === 'dots' && (
        <svg aria-hidden="true" className="absolute inset-0 w-full h-full opacity-25">
          <defs>
            <pattern id={`dots_${patternId}`} width="18" height="18" patternUnits="userSpaceOnUse">
              <circle cx="3" cy="3" r="1.6" fill="white" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#dots_${patternId})`} />
        </svg>
      )}

      {!showImage && pattern === 'waves' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 320"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-20"
        >
          <path
            d="M0 190 Q 220 90 460 190 T 920 170 T 1200 130 L 1200 320 L 0 320 Z"
            fill="white"
          />
          <path
            d="M0 240 Q 260 160 540 240 T 1000 220 T 1200 185 L 1200 320 L 0 320 Z"
            fill="white"
            fillOpacity="0.6"
          />
        </svg>
      )}

      {!showImage && pattern === 'prism' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 320"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-20"
        >
          <polygon points="820,0 1200,0 1200,320 660,320" fill="white" fillOpacity="0.35" />
          <polygon points="940,0 1200,0 1200,220 840,220" fill="white" fillOpacity="0.3" />
          <polygon points="0,0 240,0 80,320 0,320" fill="white" fillOpacity="0.18" />
        </svg>
      )}

      {!showImage && pattern === 'horizon' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 320"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-25"
        >
          <circle cx="960" cy="145" r="88" fill="white" fillOpacity="0.35" />
          <rect x="0" y="210" width="1200" height="2" fill="white" fillOpacity="0.55" />
          <rect x="0" y="232" width="1200" height="2" fill="white" fillOpacity="0.35" />
          <rect x="0" y="258" width="1200" height="2" fill="white" fillOpacity="0.2" />
        </svg>
      )}

      {/* Subtle readability gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-black/15 pointer-events-none" />

      {/* Custom Badge & Tagline */}
      {!compact && (profile.bannerBadge || profile.bannerTagline) && (
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 flex-wrap pointer-events-none">
          {profile.bannerBadge ? (
            <span className="px-2.5 py-1 rounded-lg bg-black/45 backdrop-blur-md border border-white/20 text-[11px] font-bold tracking-wide text-white shadow-sm">
              {profile.bannerBadge}
            </span>
          ) : (
            <span />
          )}
          {profile.bannerTagline && (
            <span className="px-2.5 py-1 rounded-lg bg-black/40 backdrop-blur-md border border-white/15 text-[11px] font-medium text-white/95 max-w-[75%] truncate">
              {profile.bannerTagline}
            </span>
          )}
        </div>
      )}

      {children}
    </div>
  );
};
