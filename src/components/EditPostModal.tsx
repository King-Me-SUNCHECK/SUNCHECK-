import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { updatePostContent } from '../lib/socialService';
import { SocialPost } from '../types/social';

interface EditPostModalProps {
  post: SocialPost | null;
  communities: string[];
  onClose: () => void;
}

export const EditPostModal: React.FC<EditPostModalProps> = ({
  post,
  communities,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [community, setCommunity] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [mediaUrl, setMediaUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (post) {
      setTitle(post.title);
      setBody(post.body);
      setCommunity(post.community);
      setVisibility(post.visibility);
      setMediaUrl(post.mediaUrl);
      setErrorMsg(null);
    }
  }, [post]);

  if (!post) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!title.trim() && !body.trim()) || saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await updatePostContent(post.id, {
        title,
        body,
        community: post.format === 'post' ? '' : community,
        visibility,
        mediaUrl,
        mediaType: mediaUrl.trim()
          ? post.mediaType === 'none'
            ? 'image'
            : post.mediaType
          : 'none',
        audioTrack: post.audioTrack,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update post.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white dark:bg-[#131720] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
            Edit {post.format}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 flex flex-col gap-3.5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {errorMsg}
            </div>
          )}

          {post.format !== 'post' && (
            <input
              type="text"
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title..."
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 text-sm font-semibold"
            />
          )}

          <textarea
            rows={4}
            maxLength={4000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Post body..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 py-2.5 text-sm"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {post.format !== 'post' && (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Community</label>
                <select
                  value={community}
                  onChange={(e) => setCommunity(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm"
                >
                  {communities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm"
              >
                <option value="public">Public</option>
                <option value="private">Private (Hidden)</option>
              </select>
            </div>
          </div>

          {post.format !== 'thread' && (
            <input
              type="url"
              maxLength={1000}
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="Media URL (optional)"
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-xs"
            />
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || (!title.trim() && !body.trim())}
              className="min-h-[40px] px-5 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 disabled:opacity-45 text-white text-sm font-semibold"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
