import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart2,
  Film,
  Link as LinkIcon,
  MessageSquareText,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { createPost, uploadUserMedia } from '../lib/socialService';
import {
  getInitials,
  PollOption,
  PostFormat,
  TOPIC_COMMUNITIES,
  UserProfile,
} from '../types/social';
import { Avatar } from './Avatar';

interface ComposerModalProps {
  isOpen: boolean;
  initialFormat?: PostFormat;
  currentProfile: UserProfile;
  communities: string[];
  onClose: () => void;
  onPublished: (format: PostFormat) => void;
}

export const ComposerModal: React.FC<ComposerModalProps> = ({
  isOpen,
  initialFormat = 'post',
  currentProfile,
  communities,
  onClose,
  onPublished,
}) => {
  const availableCommunities = useMemo(
    () => (communities.length > 0 ? communities : [...TOPIC_COMMUNITIES]),
    [communities]
  );
  const [format, setFormat] = useState<PostFormat>(initialFormat);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [community, setCommunity] = useState<string>(availableCommunities[0]);
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'video'>('none');
  const [audioTrack, setAudioTrack] = useState('');
  const [enablePoll, setEnablePoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);

  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormat(initialFormat);
      setErrorMsg(null);
      setCommunity((prev) =>
        availableCommunities.includes(prev) ? prev : availableCommunities[0]
      );
    }
  }, [isOpen, initialFormat, availableCommunities]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    setUploadPct(0);

    const detectedType = file.type.startsWith('video/') ? 'video' : 'image';
    try {
      const url = await uploadUserMedia(currentProfile.uid, file, setUploadPct);
      setMediaUrl(url);
      setMediaType(detectedType);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Upload failed (${err.message}). You can also paste a direct media URL below.`
          : 'Upload failed. You can also paste a direct media URL below.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleMediaUrlChange = (val: string) => {
    setMediaUrl(val);
    const lower = val.toLowerCase();
    if (!val.trim()) {
      setMediaType('none');
    } else if (
      lower.includes('.mp4') ||
      lower.includes('.webm') ||
      lower.includes('.mov') ||
      format === 'video' ||
      format === 'clip'
    ) {
      setMediaType('video');
    } else {
      setMediaType('image');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if ((!cleanTitle && !cleanBody) || publishing || uploading) return;

    setErrorMsg(null);
    setPublishing(true);

    const validPollOpts: PollOption[] =
      format === 'post' && enablePoll
        ? pollOptions
            .map((label) => label.trim())
            .filter(Boolean)
            .slice(0, 4)
            .map((label, idx) => ({
              id: `opt_${idx + 1}`,
              label,
              votes: 0,
            }))
        : [];

    if (format === 'post' && enablePoll && validPollOpts.length < 2) {
      setErrorMsg('Please enter at least 2 poll options or remove the poll.');
      setPublishing(false);
      return;
    }

    try {
      await createPost({
        authorId: currentProfile.uid,
        format,
        title: cleanTitle,
        body: cleanBody,
        community: format === 'post' ? '' : community,
        mediaUrl: mediaUrl.trim(),
        mediaType: mediaUrl.trim() ? mediaType : 'none',
        audioTrack: format === 'clip' ? audioTrack.trim() : '',
        pollQuestion: format === 'post' && enablePoll ? pollQuestion.trim() : '',
        pollOptions: validPollOpts,
      });

      setTitle('');
      setBody('');
      setMediaUrl('');
      setMediaType('none');
      setAudioTrack('');
      setEnablePoll(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      onPublished(format);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish post.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-white dark:bg-[#131720] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3" />

        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
            Create on Suncheck
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
            {(
              [
                { id: 'post', label: 'Post', icon: BarChart2 },
                { id: 'thread', label: 'Thread', icon: MessageSquareText },
                { id: 'clip', label: 'Clip', icon: Film },
                { id: 'video', label: 'Video', icon: Video },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setFormat(id)}
                className={`min-h-[40px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  format === id
                    ? 'bg-white dark:bg-[#1E2433] text-[var(--suncheck-accent)] shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto flex-1 flex flex-col gap-3.5">
          <div className="flex items-center gap-3">
            <Avatar
              src={currentProfile.avatarUrl}
              name={currentProfile.displayName}
              initials={getInitials(currentProfile.displayName)}
              accentColor={currentProfile.accentColor}
              size="sm"
            />
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 mr-1.5">
                {currentProfile.displayName}
              </span>
              <span>{currentProfile.handle}</span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {errorMsg}
            </div>
          )}

          {format !== 'post' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Community Topic
              </label>
              <select
                value={community}
                onChange={(e) => setCommunity(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/40"
              >
                {availableCommunities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          {format !== 'post' && (
            <input
              type="text"
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                format === 'thread'
                  ? 'Thread headline...'
                  : format === 'video'
                  ? 'Video title...'
                  : 'Clip title...'
              }
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/40"
            />
          )}

          <textarea
            rows={format === 'thread' ? 5 : 3}
            maxLength={4000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              format === 'post'
                ? "What's happening?"
                : format === 'thread'
                ? 'Start the community discussion...'
                : 'Add a caption or description...'
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/40"
          />

          {/* Real Media File Upload or URL */}
          {format !== 'thread' && (
            <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {format === 'post' ? 'Attach Image or Video (optional)' : 'Upload Video / Media'}
                </span>
                <label className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 hover:border-[var(--suncheck-accent)] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                  <span>{uploading ? `Uploading ${uploadPct}%` : 'Choose File'}</span>
                  <input
                    type="file"
                    accept={format === 'post' ? 'image/*,video/*' : 'video/*,image/*'}
                    onChange={handleFileChange}
                    disabled={uploading}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="relative">
                <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  maxLength={1000}
                  value={mediaUrl}
                  onChange={(e) => handleMediaUrlChange(e.target.value)}
                  placeholder="Or paste direct image/video URL (https://...)"
                  className="w-full min-h-[38px] pl-8 pr-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/40"
                />
                {mediaUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setMediaUrl('');
                      setMediaType('none');
                    }}
                    aria-label="Clear media"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {format === 'clip' && (
                <input
                  type="text"
                  maxLength={120}
                  value={audioTrack}
                  onChange={(e) => setAudioTrack(e.target.value)}
                  placeholder="Audio credit (optional)"
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] text-xs text-slate-900 dark:text-slate-100"
                />
              )}
            </div>
          )}

          {/* Optional Poll Builder */}
          {format === 'post' && (
            <div>
              <button
                type="button"
                onClick={() => setEnablePoll((p) => !p)}
                className="text-xs font-semibold text-[var(--suncheck-accent)] hover:underline"
              >
                {enablePoll ? 'Remove poll' : '+ Add poll'}
              </button>

              {enablePoll && (
                <div className="mt-2.5 flex flex-col gap-2">
                  <input
                    type="text"
                    maxLength={200}
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="Poll question (optional)"
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm text-slate-900 dark:text-slate-100"
                  />
                  {pollOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={80}
                        value={opt}
                        onChange={(e) => {
                          const next = [...pollOptions];
                          next[idx] = e.target.value;
                          setPollOptions(next);
                        }}
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm text-slate-900 dark:text-slate-100"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                          aria-label="Remove option"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollOptions.length < 4 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions([...pollOptions, ''])}
                      className="self-start inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[var(--suncheck-accent)]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add option
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={publishing || uploading || (!body.trim() && !title.trim())}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 disabled:opacity-45 text-white text-sm font-semibold transition-colors"
            >
              {publishing ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
