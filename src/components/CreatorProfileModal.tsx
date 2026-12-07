import React, { useEffect } from 'react';
import { BadgeCheck, X } from 'lucide-react';
import {
  formatCompactNumber,
  getInitials,
  getVerificationProgress,
  isFounderProfile,
  UserProfile,
  VERIFICATION_FOLLOWER_GOAL,
} from '../types/social';
import { Avatar } from './Avatar';
import { UserBadges } from './UserBadges';
import { UserBanner } from './UserBanner';

interface CreatorProfileModalProps {
  creator: UserProfile | null;
  currentUid?: string;
  founderUid?: string;
  isFollowing: boolean;
  onRequireAuth: () => void;
  onToggleFollow: (targetUid: string) => void;
  onCustomizeMine?: () => void;
  onClose: () => void;
}

export const CreatorProfileModal: React.FC<CreatorProfileModalProps> = ({
  creator,
  currentUid,
  founderUid,
  isFollowing,
  onRequireAuth,
  onToggleFollow,
  onCustomizeMine,
  onClose,
}) => {
  useEffect(() => {
    if (!creator) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [creator, onClose]);

  if (!creator) return null;
  const isMe = Boolean(currentUid && currentUid === creator.uid);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-white dark:bg-[#131720] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        <UserBanner profile={creator} heightClass="h-32 sm:h-36">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close creator profile"
            className="absolute top-3 right-3 min-h-[36px] min-w-[36px] rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </UserBanner>

        <div className="px-5 pb-5">
          <div className="-mt-9 relative flex items-end justify-between gap-3">
            <div className="rounded-full p-1 bg-white dark:bg-[#131720] shadow-md">
              <Avatar
                src={creator.avatarUrl}
                name={creator.displayName}
                initials={getInitials(creator.displayName)}
                accentColor={creator.accentColor}
                size="lg"
              />
            </div>

            {isMe ? (
              onCustomizeMine && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCustomizeMine();
                  }}
                  className="min-h-[38px] px-4 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-semibold"
                >
                  Customize Icon &amp; Banner
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => (currentUid ? onToggleFollow(creator.uid) : onRequireAuth())}
                className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold transition-colors ${
                  isFollowing
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    : 'bg-[var(--suncheck-accent)] text-white hover:opacity-90'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            )}
          </div>

          <div className="mt-3">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                {creator.displayName}
              </h3>
              <UserBadges
                isFounder={isFounderProfile(creator.uid, founderUid)}
                followersCount={creator.followersCount}
                size="md"
                showVerifiedText
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{creator.handle}</p>
            {creator.bio && (
              <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {creator.bio}
              </p>
            )}
          </div>

          {(() => {
            const verif = getVerificationProgress(creator.followersCount);
            return (
              <div className="mt-4 p-3 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <BadgeCheck className={`w-4 h-4 ${verif.verified ? 'text-sky-500' : 'text-slate-400'}`} />
                    <span>
                      {verif.verified
                        ? 'Verified Creator (100K+ Followers)'
                        : '100K Verification Progress'}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCompactNumber(verif.current)} / {formatCompactNumber(VERIFICATION_FOLLOWER_GOAL)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      verif.verified ? 'bg-sky-500' : 'bg-[var(--suncheck-accent)]'
                    }`}
                    style={{ width: `${verif.percent}%` }}
                  />
                </div>
              </div>
            );
          })()}

          <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-5 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            <span>
              <strong className="text-slate-900 dark:text-white">
                {formatCompactNumber(creator.followingCount)}
              </strong>{' '}
              Following
            </span>
            <span>
              <strong className="text-slate-900 dark:text-white">
                {formatCompactNumber(creator.followersCount)}
              </strong>{' '}
              Followers
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
