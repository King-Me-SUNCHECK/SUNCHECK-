import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Film,
  Heart,
  MessageSquare,
  Music2,
  Share2,
} from 'lucide-react';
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
import { UserBadges } from './UserBadges';

interface ClipsReelViewProps {
  clips: SocialPost[];
  profilesById: Record<string, UserProfile>;
  currentUid?: string;
  founderUid?: string;
  interactions: Record<string, UserInteraction>;
  followingIds: Set<string>;
  initialClipId?: string;
  onRequireAuth: () => void;
  onToggleFollow: (authorId: string) => void;
  onLike: (post: SocialPost) => void;
  onBookmark: (post: SocialPost) => void;
  onOpenComments: (post: SocialPost) => void;
  onCreateClip: () => void;
}

export const ClipsReelView: React.FC<ClipsReelViewProps> = ({
  clips,
  profilesById,
  currentUid,
  founderUid,
  interactions,
  followingIds,
  initialClipId,
  onRequireAuth,
  onToggleFollow,
  onLike,
  onBookmark,
  onOpenComments,
  onCreateClip,
}) => {
  const [activeIndex, setActiveIndex] = useState(() => {
    if (!initialClipId) return 0;
    const idx = clips.findIndex((c) => c.id === initialClipId);
    return idx >= 0 ? idx : 0;
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!initialClipId || !containerRef.current) return;
    const idx = clips.findIndex((c) => c.id === initialClipId);
    if (idx >= 0) {
      setActiveIndex(idx);
      const child = containerRef.current.children[idx] as HTMLElement | undefined;
      child?.scrollIntoView({ behavior: 'auto' });
    }
  }, [initialClipId, clips]);

  const scrollToClip = (idx: number) => {
    const clamped = Math.max(0, Math.min(clips.length - 1, idx));
    setActiveIndex(clamped);
    const child = containerRef.current?.children[clamped] as HTMLElement | undefined;
    child?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < clips.length) {
      setActiveIndex(idx);
    }
  };

  if (clips.length === 0) {
    return (
      <div className="py-16 px-6 text-center bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl">
        <Film className="w-10 h-10 mx-auto text-slate-400 mb-3" />
        <p className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
          No clips published yet
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
          Upload a real short video or vertical clip to start the Clips feed.
        </p>
        <button
          type="button"
          onClick={onCreateClip}
          className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 text-white text-xs font-semibold transition-colors"
        >
          Upload First Clip
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center w-full">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="w-full max-w-[430px] h-[calc(100dvh-148px)] md:h-[calc(100dvh-88px)] overflow-y-scroll snap-y snap-mandatory no-scrollbar rounded-3xl bg-black shadow-xl"
      >
        {clips.map((clip, idx) => {
          const author = profilesById[clip.authorId];
          const authorName = author?.displayName || 'Creator';
          const isFollowing = followingIds.has(clip.authorId);
          const inter = interactions[clip.id];
          const likedByMe = inter?.liked ?? false;
          const bookmarkedByMe = inter?.bookmarked ?? false;
          const isActive = idx === activeIndex;

          return (
            <div
              key={clip.id}
              className="relative w-full h-full snap-start snap-always flex items-center justify-center bg-black overflow-hidden"
            >
              <div className="w-full h-full flex items-center justify-center">
                {clip.mediaUrl ? (
                  <RealMediaPlayer
                    mode="clip"
                    mediaUrl={clip.mediaUrl}
                    mediaType={clip.mediaType}
                    title={clip.title || 'Clip'}
                    autoPlay={isActive}
                  />
                ) : (
                  <div className="p-8 text-center text-white">
                    <p className="font-display font-bold text-xl">{clip.title}</p>
                    <p className="mt-2 text-sm text-white/80">{clip.body}</p>
                  </div>
                )}
              </div>

              <div className="absolute left-4 right-20 bottom-16 z-20 text-white pointer-events-none">
                <div className="flex items-center gap-2.5 pointer-events-auto">
                  <Avatar
                    src={author?.avatarUrl}
                    name={authorName}
                    initials={getInitials(authorName)}
                    accentColor={author?.accentColor || '#FF5A1F'}
                    size="sm"
                  />
                  <span className="font-semibold text-sm drop-shadow">{authorName}</span>
                  <UserBadges
                    isFounder={isFounderProfile(clip.authorId, founderUid)}
                    followersCount={author?.followersCount}
                    size="xs"
                  />
                  {clip.authorId !== currentUid && (
                    <button
                      type="button"
                      onClick={() => (currentUid ? onToggleFollow(clip.authorId) : onRequireAuth())}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        isFollowing
                          ? 'bg-white/20 text-white backdrop-blur-sm'
                          : 'bg-[var(--suncheck-accent)] text-white'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
                {clip.title && (
                  <p className="mt-2 font-display font-bold text-base leading-snug drop-shadow">
                    {clip.title}
                  </p>
                )}
                {clip.body && (
                  <p className="mt-1 text-xs text-white/90 line-clamp-2 drop-shadow">
                    {clip.body}
                  </p>
                )}
                {clip.audioTrack && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-white/85">
                    <Music2 className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                    <span className="truncate">{clip.audioTrack}</span>
                  </div>
                )}
              </div>

              <div className="absolute right-3 bottom-20 z-20 flex flex-col items-center gap-4 text-white">
                <button
                  type="button"
                  onClick={() => (currentUid ? onLike(clip) : onRequireAuth())}
                  aria-label="Like clip"
                  className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px]"
                >
                  <span
                    className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center transition-transform active:scale-90 ${
                      likedByMe ? 'bg-rose-500 text-white' : 'bg-black/45 text-white hover:bg-black/65'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${likedByMe ? 'fill-current' : ''}`} />
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums drop-shadow">
                    {formatCompactNumber(clip.likesCount)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenComments(clip)}
                  aria-label="Open clip thread"
                  className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px]"
                >
                  <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md flex items-center justify-center transition-colors">
                    <MessageSquare className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums drop-shadow">
                    {formatCompactNumber(clip.commentsCount)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => (currentUid ? onBookmark(clip) : onRequireAuth())}
                  aria-label="Bookmark clip"
                  className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px]"
                >
                  <span
                    className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${
                      bookmarkedByMe ? 'bg-[var(--suncheck-accent)] text-white' : 'bg-black/45 text-white hover:bg-black/65'
                    }`}
                  >
                    <Bookmark className={`w-5 h-5 ${bookmarkedByMe ? 'fill-current' : ''}`} />
                  </span>
                  <span className="text-[11px] font-semibold drop-shadow">Save</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href).catch(() => {});
                    setCopiedId(clip.id);
                    setTimeout(() => setCopiedId(null), 1600);
                  }}
                  aria-label="Share clip"
                  className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px]"
                >
                  <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md flex items-center justify-center transition-colors">
                    {copiedId === clip.id ? (
                      <Check className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <Share2 className="w-5 h-5" />
                    )}
                  </span>
                  <span className="text-[11px] font-semibold drop-shadow">
                    {copiedId === clip.id ? 'Copied' : 'Share'}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {clips.length > 1 && (
        <div className="hidden md:flex flex-col gap-2 ml-4">
          <button
            type="button"
            onClick={() => scrollToClip(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="Previous clip"
            className="w-11 h-11 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-[var(--suncheck-accent)] hover:text-[var(--suncheck-accent)] disabled:opacity-35 transition-colors"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <span className="text-center text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
            {activeIndex + 1}/{clips.length}
          </span>
          <button
            type="button"
            onClick={() => scrollToClip(activeIndex + 1)}
            disabled={activeIndex === clips.length - 1}
            aria-label="Next clip"
            className="w-11 h-11 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-[var(--suncheck-accent)] hover:text-[var(--suncheck-accent)] disabled:opacity-35 transition-colors"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
};
