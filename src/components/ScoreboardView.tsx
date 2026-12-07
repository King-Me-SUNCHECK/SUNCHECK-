import React, { useMemo, useState } from 'react';
import { Award, BadgeCheck, Flame, Heart, Medal, Trophy, Users } from 'lucide-react';
import {
  formatCompactNumber,
  getInitials,
  getVerificationProgress,
  isFounderProfile,
  isUserVerified100k,
  SocialPost,
  UserProfile,
  VERIFICATION_FOLLOWER_GOAL,
} from '../types/social';
import { Avatar } from './Avatar';
import { UserBadges } from './UserBadges';

interface ScoreboardViewProps {
  profilesById: Record<string, UserProfile>;
  posts: SocialPost[];
  currentUid?: string;
  founderUid?: string;
  followingIds: Set<string>;
  onRequireAuth: () => void;
  onToggleFollow: (targetUid: string) => void;
  onOpenCreator: (authorId: string) => void;
}

type ScoreboardSort = 'score' | 'followers' | 'posts' | 'verified';

interface CreatorRankRow {
  profile: UserProfile;
  postsCount: number;
  totalLikes: number;
  totalUpvotes: number;
  score: number;
}

export const ScoreboardView: React.FC<ScoreboardViewProps> = ({
  profilesById,
  posts,
  currentUid,
  founderUid,
  followingIds,
  onRequireAuth,
  onToggleFollow,
  onOpenCreator,
}) => {
  const [sortBy, setSortBy] = useState<ScoreboardSort>('score');

  const rankedRows = useMemo(() => {
    const statsByUid: Record<
      string,
      { postsCount: number; totalLikes: number; totalUpvotes: number }
    > = {};

    for (const post of posts) {
      if (post.visibility !== 'public') continue;
      if (!statsByUid[post.authorId]) {
        statsByUid[post.authorId] = { postsCount: 0, totalLikes: 0, totalUpvotes: 0 };
      }
      statsByUid[post.authorId].postsCount += 1;
      statsByUid[post.authorId].totalLikes += Math.max(0, post.likesCount);
      statsByUid[post.authorId].totalUpvotes += Math.max(0, post.upvotesCount);
    }

    const rows: CreatorRankRow[] = Object.values(profilesById).map((profile) => {
      const s = statsByUid[profile.uid] || {
        postsCount: 0,
        totalLikes: 0,
        totalUpvotes: 0,
      };
      const score =
        profile.followersCount * 10 +
        s.totalLikes * 2 +
        s.totalUpvotes * 2 +
        s.postsCount * 5;
      return {
        profile,
        postsCount: s.postsCount,
        totalLikes: s.totalLikes,
        totalUpvotes: s.totalUpvotes,
        score,
      };
    });

    const filtered =
      sortBy === 'verified'
        ? rows.filter((r) => isUserVerified100k(r.profile.followersCount))
        : rows;

    filtered.sort((a, b) => {
      if (sortBy === 'followers') {
        return b.profile.followersCount - a.profile.followersCount || b.score - a.score;
      }
      if (sortBy === 'posts') {
        return b.postsCount - a.postsCount || b.score - a.score;
      }
      return b.score - a.score || b.profile.followersCount - a.profile.followersCount;
    });

    return filtered;
  }, [profilesById, posts, sortBy]);

  const totalCreators = Object.keys(profilesById).length;
  const verifiedCreatorsCount = useMemo(
    () =>
      Object.values(profilesById).filter((p) =>
        isUserVerified100k(p.followersCount)
      ).length,
    [profilesById]
  );

  const podium = rankedRows.slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[var(--suncheck-accent)]" />
              <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-50">
                User Ranking Scoreboard
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Live creator rankings based on followers, likes, upvotes, and public posts. Reach{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                {formatCompactNumber(VERIFICATION_FOLLOWER_GOAL)} followers
              </strong>{' '}
              to earn the Verified Creator checkmark.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <span className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
              <span>{totalCreators} Creators</span>
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-sky-500/10 font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
              <BadgeCheck className="w-3.5 h-3.5" />
              <span>{verifiedCreatorsCount} Verified</span>
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-[#0B0D12] rounded-xl overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'score', label: 'Top Score' },
              { id: 'followers', label: 'Most Followers' },
              { id: 'posts', label: 'Most Posts' },
              { id: 'verified', label: '100K+ Verified' },
            ] as Array<{ id: ScoreboardSort; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSortBy(tab.id)}
              className={`min-h-[36px] flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                sortBy === tab.id
                  ? 'bg-white dark:bg-[#1E2433] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {podium.length > 0 && sortBy !== 'verified' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {podium.map((row, idx) => {
            const isCreatorFounder = isFounderProfile(row.profile.uid, founderUid);
            const rankNum = idx + 1;
            const ringClass =
              rankNum === 1
                ? 'border-amber-400/60 bg-gradient-to-b from-amber-500/10 to-white dark:to-[#131720]'
                : rankNum === 2
                ? 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#131720]'
                : 'border-orange-300/60 dark:border-orange-500/30 bg-white dark:bg-[#131720]';

            return (
              <div
                key={row.profile.uid}
                onClick={() => onOpenCreator(row.profile.uid)}
                className={`border rounded-2xl p-4 cursor-pointer hover:border-[var(--suncheck-accent)] transition-colors flex flex-col items-center text-center ${ringClass}`}
              >
                <div className="flex items-center gap-1 text-xs font-bold mb-2">
                  <Medal
                    className={`w-4 h-4 ${
                      rankNum === 1
                        ? 'text-amber-500'
                        : rankNum === 2
                        ? 'text-slate-400'
                        : 'text-orange-500'
                    }`}
                  />
                  <span className="text-slate-700 dark:text-slate-200">#{rankNum}</span>
                </div>
                <Avatar
                  src={row.profile.avatarUrl}
                  name={row.profile.displayName}
                  initials={getInitials(row.profile.displayName)}
                  accentColor={row.profile.accentColor}
                  size="lg"
                />
                <div className="mt-2.5 flex items-center justify-center gap-1 flex-wrap max-w-full">
                  <span className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                    {row.profile.displayName}
                  </span>
                  <UserBadges
                    isFounder={isCreatorFounder}
                    followersCount={row.profile.followersCount}
                    size="xs"
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full">
                  {row.profile.handle}
                </p>
                <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 w-full flex items-center justify-around text-xs tabular-nums">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {formatCompactNumber(row.score)}
                    </p>
                    <p className="text-[10px] text-slate-500">Score</p>
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {formatCompactNumber(row.profile.followersCount)}
                    </p>
                    <p className="text-[10px] text-slate-500">Followers</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {rankedRows.length === 0 ? (
        <div className="py-14 px-6 text-center bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl">
          <Award className="w-10 h-10 mx-auto text-[var(--suncheck-accent)] mb-3" />
          <p className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
            {sortBy === 'verified'
              ? 'No creators have reached 100K followers yet'
              : 'No creators on the scoreboard yet'}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {sortBy === 'verified'
              ? 'Creators automatically earn the blue Verified Creator badge as soon as they reach 100,000 real followers.'
              : 'Sign in and publish your first post to appear on the live SUNCHECK Scoreboard.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {rankedRows.map((row, index) => {
            const isMe = Boolean(currentUid && currentUid === row.profile.uid);
            const isFollowing = followingIds.has(row.profile.uid);
            const isCreatorFounder = isFounderProfile(row.profile.uid, founderUid);
            const verif = getVerificationProgress(row.profile.followersCount);

            return (
              <div
                key={row.profile.uid}
                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#171C28] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className={`w-7 h-7 rounded-xl text-xs font-bold tabular-nums flex items-center justify-center shrink-0 ${
                      index === 0
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : index === 1
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        : index === 2
                        ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    #{index + 1}
                  </span>

                  <button
                    type="button"
                    onClick={() => onOpenCreator(row.profile.uid)}
                    className="flex items-center gap-3 min-w-0 text-left flex-1"
                  >
                    <Avatar
                      src={row.profile.avatarUrl}
                      name={row.profile.displayName}
                      initials={getInitials(row.profile.displayName)}
                      accentColor={row.profile.accentColor}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                          {row.profile.displayName}
                        </span>
                        <UserBadges
                          isFounder={isCreatorFounder}
                          followersCount={row.profile.followersCount}
                          size="xs"
                        />
                        {isMe && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            You
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {row.profile.handle}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 max-w-[240px]">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              verif.verified ? 'bg-sky-500' : 'bg-[var(--suncheck-accent)]'
                            }`}
                            style={{ width: `${verif.percent}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {verif.verified
                            ? '100K Verified'
                            : `${formatCompactNumber(verif.current)} / 100K`}
                        </span>
                      </div>
                    </div>
                  </button>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pl-10 sm:pl-0">
                  <div className="flex items-center gap-3 text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    <span title="Rank Score" className="flex items-center gap-1 font-bold text-slate-900 dark:text-white">
                      <Flame className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                      {formatCompactNumber(row.score)}
                    </span>
                    <span title="Followers">
                      <strong>{formatCompactNumber(row.profile.followersCount)}</strong>{' '}
                      <span className="text-slate-500">followers</span>
                    </span>
                    <span title="Total Likes" className="hidden md:flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 text-rose-500" />
                      {formatCompactNumber(row.totalLikes)}
                    </span>
                    <span title="Public Posts" className="hidden lg:inline text-slate-500">
                      {row.postsCount} posts
                    </span>
                  </div>

                  {!isMe && (
                    <button
                      type="button"
                      onClick={() =>
                        currentUid ? onToggleFollow(row.profile.uid) : onRequireAuth()
                      }
                      className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isFollowing
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                          : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-[var(--suncheck-accent)] dark:hover:bg-[var(--suncheck-accent)] dark:hover:text-white'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
