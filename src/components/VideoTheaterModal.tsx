import React, { useEffect } from 'react';
import { ArrowBigDown, ArrowBigUp, Bookmark, Heart, X } from 'lucide-react';
import {
  formatCompactNumber,
  getInitials,
  isFounderProfile,
  SocialPost,
  UserInteraction,
  UserProfile,
} from '../types/social';
import { Avatar } from './Avatar';
import { RealMediaPlayer } from './RealMediaPlayer';
import { ThreadTree } from './ThreadTree';
import { UserBadges } from './UserBadges';

interface VideoTheaterModalProps {
  post: SocialPost | null;
  author?: UserProfile | null;
  currentUid?: string;
  isFounder?: boolean;
  founderUid?: string;
  profilesById: Record<string, UserProfile>;
  interaction?: UserInteraction;
  isFollowing: boolean;
  onRequireAuth: () => void;
  onClose: () => void;
  onToggleFollow: (authorId: string) => void;
  onLike: (post: SocialPost) => void;
  onUpvote: (post: SocialPost, delta: 1 | -1) => void;
  onBookmark: (post: SocialPost) => void;
}

export const VideoTheaterModal: React.FC<VideoTheaterModalProps> = ({
  post,
  author,
  currentUid,
  isFounder,
  founderUid,
  profilesById,
  interaction,
  isFollowing,
  onRequireAuth,
  onClose,
  onToggleFollow,
  onLike,
  onUpvote,
  onBookmark,
}) => {
  useEffect(() => {
    if (!post) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [post, onClose]);

  if (!post) return null;

  const authorName = author?.displayName || 'Creator';
  const userVote = interaction?.vote ?? 0;
  const likedByMe = interaction?.liked ?? false;
  const bookmarkedByMe = interaction?.bookmarked ?? false;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 lg:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl h-full sm:h-[90vh] bg-white dark:bg-[#131720] sm:rounded-3xl overflow-hidden flex flex-col lg:flex-row border border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        <div className="flex-1 flex flex-col overflow-y-auto p-4 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>{post.community || 'Suncheck Watch'}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close video theater"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <RealMediaPlayer
            mode="video"
            mediaUrl={post.mediaUrl}
            mediaType={post.mediaType}
            title={post.title}
            autoPlay
          />

          <h2 className="mt-4 font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-slate-50">
            {post.title}
          </h2>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Avatar
                src={author?.avatarUrl}
                name={authorName}
                initials={getInitials(authorName)}
                accentColor={author?.accentColor || '#FF5A1F'}
                size="md"
              />
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {authorName}
                  </span>
                  <UserBadges
                    isFounder={isFounderProfile(post.authorId, founderUid, isFounder ? currentUid : undefined)}
                    followersCount={author?.followersCount}
                    size="sm"
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatCompactNumber(author?.followersCount ?? 0)} followers
                </p>
              </div>
              {post.authorId !== currentUid && (
                <button
                  type="button"
                  onClick={() => (currentUid ? onToggleFollow(post.authorId) : onRequireAuth())}
                  className={`ml-2 min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    isFollowing
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      : 'bg-[var(--suncheck-accent)] text-white hover:opacity-90'
                  }`}
                >
                  {isFollowing ? 'Subscribed' : 'Subscribe'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => (currentUid ? onUpvote(post, 1) : onRequireAuth())}
                  aria-label="Upvote video"
                  className={`min-h-[40px] px-2.5 flex items-center gap-1 rounded-l-xl text-xs font-semibold tabular-nums ${
                    userVote === 1 ? 'text-[var(--suncheck-accent)]' : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <ArrowBigUp className={`w-5 h-5 ${userVote === 1 ? 'fill-current' : ''}`} />
                  <span>{formatCompactNumber(post.upvotesCount)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => (currentUid ? onUpvote(post, -1) : onRequireAuth())}
                  aria-label="Downvote video"
                  className={`min-h-[40px] px-2 flex items-center rounded-r-xl ${
                    userVote === -1 ? 'text-sky-500' : 'text-slate-500'
                  }`}
                >
                  <ArrowBigDown className={`w-5 h-5 ${userVote === -1 ? 'fill-current' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => (currentUid ? onLike(post) : onRequireAuth())}
                className={`min-h-[40px] px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold tabular-nums transition-colors ${
                  likedByMe
                    ? 'bg-rose-500/10 text-rose-500'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Heart className={`w-4 h-4 ${likedByMe ? 'fill-current' : ''}`} />
                <span>{formatCompactNumber(post.likesCount)}</span>
              </button>

              <button
                type="button"
                onClick={() => (currentUid ? onBookmark(post) : onRequireAuth())}
                aria-label="Bookmark video"
                className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                  bookmarkedByMe
                    ? 'bg-[var(--suncheck-accent)]/15 text-[var(--suncheck-accent)]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${bookmarkedByMe ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
            {post.body}
          </p>
        </div>

        <div className="w-full lg:w-[400px] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col bg-slate-50/50 dark:bg-[#0B0D12]/40 max-h-[42vh] lg:max-h-full">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
              Discussion Thread ({post.commentsCount})
            </h3>
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            <ThreadTree
              postId={post.id}
              currentUid={currentUid}
              isFounder={isFounder}
              founderUid={founderUid}
              profilesById={profilesById}
              onRequireAuth={onRequireAuth}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
