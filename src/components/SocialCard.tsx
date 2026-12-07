import React, { useState } from 'react';
import {
  ArrowBigDown,
  ArrowBigUp,
  Bookmark,
  Check,
  Film,
  Heart,
  MessageSquare,
  Music2,
  Pencil,
  Pin,
  Repeat2,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  formatCompactNumber,
  formatRelativeTime,
  getInitials,
  isFounderProfile,
  SocialPost,
  UserInteraction,
  UserProfile,
} from '../types/social';
import { Avatar } from './Avatar';
import { RealMediaPlayer } from './RealMediaPlayer';
import { UserBadges } from './UserBadges';

interface SocialCardProps {
  post: SocialPost;
  author?: UserProfile;
  currentUid?: string;
  isFounder?: boolean;
  founderUid?: string;
  isPinned?: boolean;
  interaction?: UserInteraction;
  isFollowing: boolean;
  onRequireAuth: () => void;
  onToggleFollow: (authorId: string) => void;
  onLike: (post: SocialPost) => void;
  onUpvote: (post: SocialPost, delta: 1 | -1) => void;
  onRepost: (post: SocialPost) => void;
  onBookmark: (post: SocialPost) => void;
  onVotePoll: (post: SocialPost, optionId: string) => void;
  onEditPost: (post: SocialPost) => void;
  onDeletePost: (postId: string) => void;
  onOpenThread: (post: SocialPost) => void;
  onOpenVideoTheater: (post: SocialPost) => void;
  onOpenInClips: (post: SocialPost) => void;
  onSelectCommunity: (community: string) => void;
  onOpenCreator?: (authorId: string) => void;
}

const FORMAT_LABEL: Record<SocialPost['format'], string> = {
  video: 'Video',
  clip: 'Clip',
  post: 'Post',
  thread: 'Thread',
};

export const SocialCard: React.FC<SocialCardProps> = ({
  post,
  author,
  currentUid,
  isFounder,
  founderUid,
  isPinned,
  interaction,
  isFollowing,
  onRequireAuth,
  onToggleFollow,
  onLike,
  onUpvote,
  onRepost,
  onBookmark,
  onVotePoll,
  onEditPost,
  onDeletePost,
  onOpenThread,
  onOpenVideoTheater,
  onOpenInClips,
  onSelectCommunity,
  onOpenCreator,
}) => {
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    const postShareUrl = `${window.location.origin}/?post=${encodeURIComponent(post.id)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(postShareUrl).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const authorName = author?.displayName || 'Creator';
  const authorHandle = author?.handle || '@creator';
  const totalPollVotes = post.pollOptions.reduce((sum, o) => sum + o.votes, 0);
  const userVote = interaction?.vote ?? 0;
  const likedByMe = interaction?.liked ?? false;
  const repostedByMe = interaction?.reposted ?? false;
  const bookmarkedByMe = interaction?.bookmarked ?? false;
  const isMyPost = Boolean(currentUid && post.authorId === currentUid);
  const canManage = Boolean(isMyPost || isFounder);

  return (
    <article className="bg-white dark:bg-[#131720] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 transition-colors">
      {isPinned && (
        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--suncheck-accent)]">
          <Pin className="w-3.5 h-3.5" />
          <span>Featured by Founder</span>
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onOpenCreator?.(post.authorId)}
            className="shrink-0 text-left rounded-full focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/50"
            aria-label={`View ${authorName} profile`}
          >
            <Avatar
              src={author?.avatarUrl}
              name={authorName}
              initials={getInitials(authorName)}
              accentColor={author?.accentColor || '#FF5A1F'}
              size="md"
            />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onOpenCreator?.(post.authorId)}
                className="font-semibold text-[15px] text-slate-900 dark:text-slate-100 hover:text-[var(--suncheck-accent)] truncate transition-colors text-left"
              >
                {authorName}
              </button>
              <UserBadges
                isFounder={isFounderProfile(post.authorId, founderUid, isFounder ? currentUid : undefined)}
                followersCount={author?.followersCount}
                size="sm"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {authorHandle}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap mt-0.5">
              <span>{FORMAT_LABEL[post.format]}</span>
              {post.community && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onSelectCommunity(post.community)}
                    className="font-medium text-slate-700 dark:text-slate-300 hover:text-[var(--suncheck-accent)] transition-colors"
                  >
                    {post.community}
                  </button>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{formatRelativeTime(post.createdAtMs)}</span>
              {post.visibility === 'private' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-600 dark:text-amber-400 font-medium">Hidden</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isMyPost && (
            <button
              type="button"
              onClick={() => (currentUid ? onToggleFollow(post.authorId) : onRequireAuth())}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isFollowing
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-[var(--suncheck-accent)] dark:hover:bg-[var(--suncheck-accent)] dark:hover:text-white'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => onEditPost(post)}
                aria-label="Edit post"
                title="Edit post"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-[var(--suncheck-accent)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onDeletePost(post.id)}
                aria-label="Delete post"
                title="Delete post"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-3.5">
        {post.title && (
          <h2
            onClick={() =>
              post.format === 'video'
                ? onOpenVideoTheater(post)
                : post.format === 'clip'
                ? onOpenInClips(post)
                : onOpenThread(post)
            }
            className="font-display font-bold text-lg sm:text-[19px] leading-snug text-slate-900 dark:text-slate-50 cursor-pointer hover:text-[var(--suncheck-accent)] transition-colors"
          >
            {post.title}
          </h2>
        )}

        {post.body && (
          <p
            className={`text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line ${
              post.title ? 'mt-2' : ''
            }`}
          >
            {post.body}
          </p>
        )}

        {post.format === 'video' && post.mediaUrl && (
          <div className="mt-3.5">
            <RealMediaPlayer
              mode="video"
              mediaUrl={post.mediaUrl}
              mediaType={post.mediaType}
              title={post.title}
              onExpandTheater={() => onOpenVideoTheater(post)}
            />
          </div>
        )}

        {post.format === 'clip' && (
          <div className="mt-3.5 flex flex-col sm:flex-row sm:items-end gap-4">
            {post.mediaUrl && (
              <div className="w-full max-w-[290px] mx-auto sm:mx-0">
                <RealMediaPlayer
                  mode="clip"
                  mediaUrl={post.mediaUrl}
                  mediaType={post.mediaType}
                  title={post.title}
                />
              </div>
            )}
            <div className="flex-1 flex flex-col justify-between gap-3 py-1">
              {post.audioTrack && (
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <Music2 className="w-4 h-4 text-[var(--suncheck-accent)] shrink-0" />
                  <span className="truncate font-medium">{post.audioTrack}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => onOpenInClips(post)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-[var(--suncheck-accent)] hover:text-white text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition-colors w-full sm:w-auto"
              >
                <Film className="w-4 h-4" />
                <span>Open in Clips Feed</span>
              </button>
            </div>
          </div>
        )}

        {post.format === 'post' && post.mediaUrl && (
          <div className="mt-3.5 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900">
            {post.mediaType === 'video' ? (
              <video src={post.mediaUrl} controls playsInline className="w-full max-h-[420px] bg-black" />
            ) : !imgFailed ? (
              <img
                src={post.mediaUrl}
                alt={post.body.slice(0, 60) || 'Post image'}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full max-h-[420px] object-cover"
              />
            ) : (
              <div className="h-44 flex items-center justify-center text-slate-500 text-sm">
                Unable to load attached image
              </div>
            )}
          </div>
        )}

        {post.pollOptions.length >= 2 && (
          <div className="mt-3.5 flex flex-col gap-2">
            {post.pollQuestion && (
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {post.pollQuestion}
              </p>
            )}
            {post.pollOptions.map((opt) => {
              const hasVoted = Boolean(interaction?.pollOptionId);
              const isSelected = interaction?.pollOptionId === opt.id;
              const pct = totalPollVotes > 0 ? Math.round((opt.votes / totalPollVotes) * 100) : 0;

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => (currentUid ? onVotePoll(post, opt.id) : onRequireAuth())}
                  className={`relative min-h-[44px] w-full text-left rounded-xl border px-3.5 py-2.5 overflow-hidden transition-colors ${
                    isSelected
                      ? 'border-[var(--suncheck-accent)] bg-[var(--suncheck-accent)]/5'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                  }`}
                >
                  {hasVoted && (
                    <div
                      className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                        isSelected ? 'bg-[var(--suncheck-accent)]/15' : 'bg-slate-200/60 dark:bg-slate-800/70'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  <div className="relative flex items-center justify-between gap-3 text-sm">
                    <span
                      className={`font-medium ${
                        isSelected
                          ? 'text-[var(--suncheck-accent)] font-semibold'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </span>
                    {hasVoted && (
                      <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                        {pct}%
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {formatCompactNumber(totalPollVotes)} votes
            </p>
          </div>
        )}

        {post.format === 'thread' && (
          <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => onOpenThread(post)}
              className="text-xs font-semibold text-[var(--suncheck-accent)] hover:underline"
            >
              Open discussion thread ({post.commentsCount} replies)
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1 text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-0.5 sm:gap-1.5 flex-wrap">
          <div className="flex items-center rounded-xl bg-slate-100/80 dark:bg-slate-800/60">
            <button
              type="button"
              onClick={() => (currentUid ? onUpvote(post, 1) : onRequireAuth())}
              aria-label="Upvote"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-l-xl transition-colors ${
                userVote === 1 ? 'text-[var(--suncheck-accent)]' : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowBigUp className={`w-5 h-5 ${userVote === 1 ? 'fill-current' : ''}`} />
            </button>
            <span
              className={`text-xs font-bold tabular-nums px-1 ${
                userVote === 1
                  ? 'text-[var(--suncheck-accent)]'
                  : userVote === -1
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              {formatCompactNumber(post.upvotesCount)}
            </span>
            <button
              type="button"
              onClick={() => (currentUid ? onUpvote(post, -1) : onRequireAuth())}
              aria-label="Downvote"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-r-xl transition-colors ${
                userVote === -1
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowBigDown className={`w-5 h-5 ${userVote === -1 ? 'fill-current' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => (currentUid ? onLike(post) : onRequireAuth())}
            aria-label="Like"
            className={`min-h-[40px] px-2.5 flex items-center gap-1.5 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
              likedByMe
                ? 'text-rose-500 bg-rose-500/10'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-rose-500'
            }`}
          >
            <Heart className={`w-4 h-4 ${likedByMe ? 'fill-current' : ''}`} />
            <span>{formatCompactNumber(post.likesCount)}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenThread(post)}
            aria-label="Open thread comments"
            className="min-h-[40px] px-2.5 flex items-center gap-1.5 rounded-xl text-xs font-semibold tabular-nums hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            <span>{formatCompactNumber(post.commentsCount)}</span>
          </button>

          <button
            type="button"
            onClick={() => (currentUid ? onRepost(post) : onRequireAuth())}
            aria-label="Repost"
            className={`min-h-[40px] px-2.5 flex items-center gap-1.5 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
              repostedByMe
                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-emerald-600 dark:hover:text-emerald-400'
            }`}
          >
            <Repeat2 className="w-4 h-4" />
            <span className="hidden sm:inline">{formatCompactNumber(post.repostsCount)}</span>
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => (currentUid ? onBookmark(post) : onRequireAuth())}
            aria-label={bookmarkedByMe ? 'Remove bookmark' : 'Save bookmark'}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
              bookmarkedByMe
                ? 'text-[var(--suncheck-accent)] bg-[var(--suncheck-accent)]/10'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${bookmarkedByMe ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share post link"
            className="min-h-[40px] px-2.5 flex items-center gap-1 rounded-xl text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <Share2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
