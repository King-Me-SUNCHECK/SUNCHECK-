import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import {
  formatRelativeTime,
  getInitials,
  isFounderProfile,
  SocialPost,
  UserProfile,
} from '../types/social';
import { Avatar } from './Avatar';
import { ThreadTree } from './ThreadTree';
import { UserBadges } from './UserBadges';

interface ThreadDrawerProps {
  post: SocialPost | null;
  author?: UserProfile | null;
  currentUid?: string;
  isFounder?: boolean;
  founderUid?: string;
  profilesById: Record<string, UserProfile>;
  onRequireAuth: () => void;
  onClose: () => void;
}

export const ThreadDrawer: React.FC<ThreadDrawerProps> = ({
  post,
  author,
  currentUid,
  isFounder,
  founderUid,
  profilesById,
  onRequireAuth,
  onClose,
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center sm:justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[520px] h-[88dvh] sm:h-full bg-white dark:bg-[#131720] rounded-t-3xl sm:rounded-none sm:border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3" />

        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 truncate">
              Thread · {post.commentsCount} replies
            </h3>
            {post.community && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{post.community}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close thread"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <Avatar
                src={author?.avatarUrl}
                name={authorName}
                initials={getInitials(authorName)}
                accentColor={author?.accentColor || '#FF5A1F'}
                size="sm"
              />
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {authorName}
                </span>
                <UserBadges
                  isFounder={isFounderProfile(post.authorId, founderUid, isFounder ? currentUid : undefined)}
                  followersCount={author?.followersCount}
                  size="sm"
                />
                <span>{author?.handle || '@creator'}</span>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeTime(post.createdAtMs)}</span>
              </div>
            </div>
            {post.title && (
              <h4 className="mt-3 font-display font-bold text-lg text-slate-900 dark:text-slate-50">
                {post.title}
              </h4>
            )}
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {post.body}
            </p>
          </div>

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
  );
};
