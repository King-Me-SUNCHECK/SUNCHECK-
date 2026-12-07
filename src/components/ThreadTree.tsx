import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { ArrowBigDown, ArrowBigUp, MessageSquare, MinusSquare, PlusSquare, Trash2 } from 'lucide-react';
import { db } from '../lib/firebase';
import { addPostComment, deletePostComment, timestampToMs, voteComment } from '../lib/socialService';
import {
  CommentNode,
  CommentRecord,
  formatCompactNumber,
  formatRelativeTime,
  getInitials,
  isFounderProfile,
  UserProfile,
} from '../types/social';
import { Avatar } from './Avatar';
import { UserBadges } from './UserBadges';

interface ThreadTreeProps {
  postId: string;
  currentUid?: string;
  isFounder?: boolean;
  founderUid?: string;
  profilesById: Record<string, UserProfile>;
  onRequireAuth: () => void;
}

interface CommentBranchProps {
  postId: string;
  comment: CommentNode;
  depth: number;
  currentUid?: string;
  isFounder?: boolean;
  founderUid?: string;
  profilesById: Record<string, UserProfile>;
  onRequireAuth: () => void;
  onReply: (parentId: string, body: string) => Promise<void>;
  onVote: (comment: CommentRecord, delta: 1 | -1) => Promise<void>;
  onDelete: (commentId: string) => Promise<void>;
}

function countAllReplies(node: CommentNode): number {
  return node.replies.reduce((acc, r) => acc + 1 + countAllReplies(r), 0);
}

function buildCommentTree(records: CommentRecord[], sortBy: 'top' | 'new'): CommentNode[] {
  const byId = new Map<string, CommentNode>();
  for (const r of records) {
    byId.set(r.id, { ...r, replies: [] });
  }

  const roots: CommentNode[] = [];
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)!.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  const sorter = (a: CommentNode, b: CommentNode) => {
    if (sortBy === 'top') return b.upvotesCount - a.upvotesCount;
    return b.createdAtMs - a.createdAtMs;
  };

  const sortRecursive = (list: CommentNode[]) => {
    list.sort(sorter);
    for (const item of list) {
      if (item.replies.length > 0) sortRecursive(item.replies);
    }
  };
  sortRecursive(roots);
  return roots;
}

const CommentBranch: React.FC<CommentBranchProps> = ({
  comment,
  depth,
  currentUid,
  isFounder,
  founderUid,
  profilesById,
  onRequireAuth,
  onReply,
  onVote,
  onDelete,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const author = profilesById[comment.authorId];
  const displayName = author?.displayName || 'Member';
  const handle = author?.handle || '@member';
  const initials = getInitials(displayName);
  const canDelete = Boolean(isFounder || (currentUid && comment.authorId === currentUid));

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid) {
      onRequireAuth();
      return;
    }
    const trimmed = replyText.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onReply(comment.id, trimmed);
      setReplyText('');
      setIsReplying(false);
      setCollapsed(false);
    } finally {
      setSubmitting(false);
    }
  };

  const totalDescendants = countAllReplies(comment);

  return (
    <div
      className={
        depth > 0
          ? 'mt-3'
          : 'py-3 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0'
      }
    >
      <div className="flex items-start gap-2.5">
        <div className="flex flex-col items-center shrink-0">
          <Avatar
            src={author?.avatarUrl}
            name={displayName}
            initials={initials}
            accentColor={author?.accentColor || '#FF5A1F'}
            size="xs"
          />
          {!collapsed && comment.replies.length > 0 && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse thread branch"
              title="Click line to collapse thread"
              className="w-5 flex-1 min-h-[24px] flex justify-center py-1 group cursor-pointer"
            >
              <span className="w-[1.5px] h-full bg-slate-200 dark:bg-slate-800 group-hover:bg-[var(--suncheck-accent)] transition-colors rounded-full" />
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
              {displayName}
            </span>
            <UserBadges
              isFounder={isFounderProfile(comment.authorId, founderUid, isFounder ? currentUid : undefined)}
              followersCount={author?.followersCount}
              size="xs"
            />
            <span className="truncate">{handle}</span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeTime(comment.createdAtMs)}</span>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand thread' : 'Collapse thread'}
              className="ml-auto text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded"
            >
              {collapsed ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--suncheck-accent)]">
                  <PlusSquare className="w-3.5 h-3.5" />
                  {totalDescendants + 1} hidden
                </span>
              ) : (
                <MinusSquare className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {!collapsed && (
            <>
              <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                {comment.body}
              </p>

              <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => (currentUid ? onVote(comment, 1) : onRequireAuth())}
                    aria-label="Upvote comment"
                    className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--suncheck-accent)] transition-colors"
                  >
                    <ArrowBigUp className="w-4 h-4" />
                  </button>
                  <span className="font-semibold tabular-nums px-0.5">
                    {formatCompactNumber(comment.upvotesCount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => (currentUid ? onVote(comment, -1) : onRequireAuth())}
                    aria-label="Downvote comment"
                    className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-sky-500 transition-colors"
                  >
                    <ArrowBigDown className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!currentUid) {
                      onRequireAuth();
                      return;
                    }
                    setIsReplying((r) => !r);
                  }}
                  className="min-h-[32px] px-2 flex items-center gap-1.5 rounded-md font-medium hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>

                {canDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(comment.id)}
                    aria-label="Delete comment"
                    className="min-h-[32px] px-2 flex items-center gap-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {isReplying && (
                <form onSubmit={handleSubmitReply} className="mt-2.5 flex flex-col gap-2">
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Reply to ${displayName}...`}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/40"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsReplying(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !replyText.trim()}
                      className="px-3.5 py-1.5 rounded-lg bg-[var(--suncheck-accent)] hover:opacity-90 disabled:opacity-45 text-white text-xs font-semibold transition-colors"
                    >
                      {submitting ? 'Posting...' : 'Post Reply'}
                    </button>
                  </div>
                </form>
              )}

              {comment.replies.length > 0 && (
                <div className="mt-2 pl-2 sm:pl-3 border-l border-slate-200 dark:border-slate-800">
                  {comment.replies.map((reply) => (
                    <CommentBranch
                      key={reply.id}
                      postId={comment.postId}
                      comment={reply}
                      depth={depth + 1}
                      currentUid={currentUid}
                      isFounder={isFounder}
                      founderUid={founderUid}
                      profilesById={profilesById}
                      onRequireAuth={onRequireAuth}
                      onReply={onReply}
                      onVote={onVote}
                      onDelete={onDelete}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const ThreadTree: React.FC<ThreadTreeProps> = ({
  postId,
  currentUid,
  isFounder,
  founderUid,
  profilesById,
  onRequireAuth,
}) => {
  const [records, setRecords] = useState<CommentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sortBy, setSortBy] = useState<'top' | 'new'>('top');

  useEffect(() => {
    if (!postId) return;
    setLoading(true);
    const path = `posts/${postId}/comments`;
    const q = query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'desc'), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const loaded: CommentRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            postId: String(data.postId || postId),
            parentId: String(data.parentId || ''),
            authorId: String(data.authorId || ''),
            body: String(data.body || ''),
            upvotesCount: Number(data.upvotesCount ?? 1),
            createdAtMs: timestampToMs(data.createdAt),
          };
        });
        setRecords(loaded);
        setLoading(false);
      },
      (error) => {
        console.warn('Thread comments listener error:', error);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [postId]);

  const tree = useMemo(() => buildCommentTree(records, sortBy), [records, sortBy]);

  const handleSubmitTop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid) {
      onRequireAuth();
      return;
    }
    const trimmed = newComment.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await addPostComment({
        postId,
        authorId: currentUid,
        parentId: '',
        body: trimmed,
      });
      setNewComment('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col">
      {currentUid ? (
        <form onSubmit={handleSubmitTop} className="mb-4">
          <textarea
            rows={2}
            maxLength={2000}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add your perspective to the thread..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/40"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg">
              <button
                type="button"
                onClick={() => setSortBy('top')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  sortBy === 'top'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Top
              </button>
              <button
                type="button"
                onClick={() => setSortBy('new')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  sortBy === 'new'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Newest
              </button>
            </div>
            <button
              type="submit"
              disabled={submitting || !newComment.trim()}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 disabled:opacity-45 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? 'Posting...' : 'Comment'}
            </button>
          </div>
        </form>
      ) : (
        <div className="mb-4 p-3.5 rounded-xl bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-600 dark:text-slate-400">
            Sign in with Google to reply or vote in this thread.
          </span>
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[var(--suncheck-accent)] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Sign In
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading discussion...
        </div>
      ) : tree.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No replies yet. Start the conversation above.
        </div>
      ) : (
        <div>
          {tree.map((comment) => (
            <CommentBranch
              key={comment.id}
              postId={postId}
              comment={comment}
              depth={0}
              currentUid={currentUid}
              isFounder={isFounder}
              founderUid={founderUid}
              profilesById={profilesById}
              onRequireAuth={onRequireAuth}
              onReply={(parentId, body) =>
                addPostComment({
                  postId,
                  authorId: currentUid!,
                  parentId,
                  body,
                })
              }
              onVote={(c, delta) =>
                voteComment({
                  postId,
                  comment: c,
                  delta,
                })
              }
              onDelete={(commentId) => deletePostComment(postId, commentId)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
