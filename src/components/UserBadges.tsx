import React from 'react';
import { BadgeCheck, Crown } from 'lucide-react';
import { isUserVerified100k } from '../types/social';

interface UserBadgesProps {
  isFounder?: boolean;
  followersCount?: number;
  size?: 'xs' | 'sm' | 'md';
  showVerifiedText?: boolean;
}

export const UserBadges: React.FC<UserBadgesProps> = ({
  isFounder = false,
  followersCount = 0,
  size = 'sm',
  showVerifiedText = false,
}) => {
  const isVerified = isUserVerified100k(followersCount);
  if (!isFounder && !isVerified) return null;

  const checkSize =
    size === 'xs' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span className="inline-flex items-center gap-1 shrink-0 align-middle">
      {isVerified && (
        <span
          title="Verified Creator (100K+ Followers)"
          aria-label="Verified Creator (100K+ Followers)"
          className="inline-flex items-center gap-0.5 text-sky-500 dark:text-sky-400"
        >
          <BadgeCheck className={`${checkSize} fill-sky-500 text-white dark:fill-sky-400 dark:text-slate-950`} />
          {showVerifiedText && (
            <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400">
              Verified
            </span>
          )}
        </span>
      )}
      {isFounder && (
        <span
          title="SUNCHECK Founder"
          aria-label="SUNCHECK Founder"
          className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white font-bold shadow-xs ${
            size === 'xs'
              ? 'px-1.5 py-0.5 text-[9px]'
              : size === 'md'
              ? 'px-2.5 py-0.5 text-[11px]'
              : 'px-2 py-0.5 text-[10px]'
          }`}
        >
          <Crown className={size === 'xs' ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          <span>Founder</span>
        </span>
      )}
    </span>
  );
};
