import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { ArrowBigUp, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  addFeatureSubmission,
  deleteFeatureSubmission,
  timestampToMs,
  upvoteFeatureSubmission,
} from '../lib/socialService';
import {
  FeatureSubmission,
  formatCompactNumber,
  formatRelativeTime,
  getInitials,
  sanitizeHttpUrl,
  SiteFeature,
  SocialPost,
  UserProfile,
} from '../types/social';
import { Avatar } from './Avatar';
import { FeatureIcon } from './FeatureIcon';

interface FeatureRendererProps {
  feature: SiteFeature;
  variant: 'page' | 'card' | 'sidebar';
  darkMode: boolean;
  accentColor: string;
  posts: SocialPost[];
  profilesById: Record<string, UserProfile>;
  currentUid?: string;
  isFounder?: boolean;
  isPreview?: boolean;
  onRequireAuth?: () => void;
  onEditFeature?: (feature: SiteFeature) => void;
  onOpenPost?: (post: SocialPost) => void;
}

function buildSandboxedSrcDoc(
  htmlCode: string,
  darkMode: boolean,
  accentColor: string,
  featureId: string
): string {
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#FF5A1F';
  const safeId = featureId.replace(/[^a-zA-Z0-9_-]/g, '');
  const trimmed = htmlCode.trim();
  const isFullDoc = /<!doctype/i.test(trimmed) || /<html[\s>]/i.test(trimmed);

  const themeVars = `<style id="suncheck-host-theme">
  :root {
    --accent: ${safeAccent};
    --bg: ${darkMode ? '#0B0D12' : '#FAFAFB'};
    --card: ${darkMode ? '#131720' : '#FFFFFF'};
    --fg: ${darkMode ? '#F1F4F9' : '#10131A'};
    --muted: ${darkMode ? '#94A3B8' : '#64748B'};
    --border: ${darkMode ? '#1E293B' : '#E2E8F0'};
    color-scheme: ${darkMode ? 'dark' : 'light'};
  }
  * { box-sizing: border-box; max-width: 100%; }
  html, body {
    width: 100%;
    max-width: 100%;
    margin: 0;
    padding: 0;
    background: transparent;
    color: var(--fg);
    font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
    overflow-x: hidden;
  }
  img, video, canvas, svg {
    max-width: 100% !important;
    height: auto;
  }
  table {
    display: block;
    max-width: 100%;
    overflow-x: auto;
  }
  button, input, select, textarea {
    font-family: inherit;
  }
</style>`;

  const resizeScript = `<script>
(function() {
  var id = "${safeId}";
  function sendHeight() {
    try {
      var h = Math.max(document.documentElement.scrollHeight || 0, document.body ? document.body.scrollHeight : 0);
      window.parent.postMessage({ type: 'suncheck-feature-height', id: id, height: h }, '*');
    } catch (e) {}
  }
  window.addEventListener('load', sendHeight);
  window.addEventListener('resize', sendHeight);
  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(sendHeight);
    ro.observe(document.documentElement);
    if (document.body) ro.observe(document.body);
  }
  if (typeof MutationObserver !== 'undefined') {
    var mo = new MutationObserver(sendHeight);
    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
  }
  setTimeout(sendHeight, 80);
  setTimeout(sendHeight, 320);
  setTimeout(sendHeight, 800);
})();
</script>`;

  if (isFullDoc) {
    let docStr = trimmed;
    if (/<\/head>/i.test(docStr)) {
      docStr = docStr.replace(/<\/head>/i, `${themeVars}</head>`);
    } else {
      docStr = `${themeVars}${docStr}`;
    }
    if (/<\/body>/i.test(docStr)) {
      docStr = docStr.replace(/<\/body>/i, `${resizeScript}</body>`);
    } else {
      docStr = `${docStr}${resizeScript}`;
    }
    return docStr;
  }

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
${themeVars}
</head>
<body>
${trimmed}
${resizeScript}
</body>
</html>`;
}

const SandboxedInteractiveApp: React.FC<{
  feature: SiteFeature;
  darkMode: boolean;
  accentColor: string;
  compact: boolean;
}> = ({ feature, darkMode, accentColor, compact }) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [height, setHeight] = useState<number>(compact ? 280 : 440);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { type?: string; id?: string; height?: number } | null;
      if (data?.type === 'suncheck-feature-height' && typeof data.height === 'number') {
        const clamped = Math.max(compact ? 180 : 240, Math.min(820, Math.ceil(data.height + 8)));
        setHeight(clamped);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [compact]);

  const srcDoc = useMemo(
    () => buildSandboxedSrcDoc(feature.htmlCode, darkMode, accentColor, feature.id),
    [feature.htmlCode, darkMode, accentColor, feature.id]
  );

  return (
    <div className="w-full max-w-full overflow-hidden rounded-xl">
      <iframe
        ref={iframeRef}
        title={feature.title}
        sandbox="allow-scripts allow-forms"
        srcDoc={srcDoc}
        style={{ height: `${height}px` }}
        className="w-full max-w-full border-0 rounded-xl bg-transparent block"
      />
    </div>
  );
};

const CountdownWidget: React.FC<{ feature: SiteFeature }> = ({ feature }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const targetMs = feature.targetIso ? Date.parse(feature.targetIso) : NaN;
  const diff = Number.isFinite(targetMs) ? Math.max(0, targetMs - nowMs) : 0;
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  const safeCtaUrl = sanitizeHttpUrl(feature.ctaUrl);

  return (
    <div className="flex flex-col gap-3">
      {Number.isFinite(targetMs) ? (
        diff === 0 ? (
          <div className="p-3 rounded-xl bg-[var(--suncheck-accent)]/10 text-[var(--suncheck-accent)] text-sm font-bold text-center">
            Countdown complete
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
            {[
              { label: 'Days', value: days },
              { label: 'Hrs', value: hours },
              { label: 'Min', value: mins },
              { label: 'Sec', value: secs },
            ].map((unit) => (
              <div
                key={unit.label}
                className="py-2.5 px-1 rounded-xl bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800"
              >
                <div className="font-display font-extrabold text-xl text-slate-900 dark:text-white">
                  {String(unit.value).padStart(2, '0')}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {unit.label}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Set a target date in Founder Studio to activate the timer.
        </p>
      )}

      {feature.ctaLabel && safeCtaUrl && (
        <a
          href={safeCtaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[40px] px-4 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
        >
          <span>{feature.ctaLabel}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
};

const LeaderboardWidget: React.FC<{
  posts: SocialPost[];
  profilesById: Record<string, UserProfile>;
  compact: boolean;
  onOpenPost?: (post: SocialPost) => void;
}> = ({ posts, profilesById, compact, onOpenPost }) => {
  const topPosts = useMemo(() => {
    return [...posts]
      .filter((p) => p.visibility === 'public')
      .sort((a, b) => b.likesCount + b.upvotesCount - (a.likesCount + a.upvotesCount))
      .slice(0, compact ? 4 : 8);
  }, [posts, compact]);

  const topCreators = useMemo(() => {
    const scoreMap: Record<string, number> = {};
    for (const p of posts) {
      if (p.visibility !== 'public') continue;
      scoreMap[p.authorId] = (scoreMap[p.authorId] || 0) + p.likesCount + p.upvotesCount + p.commentsCount;
    }
    return Object.values(profilesById)
      .map((prof) => ({
        profile: prof,
        score: (scoreMap[prof.uid] || 0) + prof.followersCount * 2,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, compact ? 4 : 6);
  }, [posts, profilesById, compact]);

  if (topCreators.length === 0 && topPosts.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Rankings update automatically as creators publish posts and receive votes.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {topCreators.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
            Top Creators
          </p>
          <div className="flex flex-col gap-2">
            {topCreators.map((entry, idx) => (
              <div
                key={entry.profile.uid}
                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-[#0B0D12]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 text-xs font-extrabold text-[var(--suncheck-accent)] tabular-nums">
                    #{idx + 1}
                  </span>
                  <Avatar
                    src={entry.profile.avatarUrl}
                    name={entry.profile.displayName}
                    initials={getInitials(entry.profile.displayName)}
                    accentColor={entry.profile.accentColor}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {entry.profile.displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {entry.profile.handle}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                  {formatCompactNumber(entry.score)} pts
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!compact && topPosts.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
            Trending Posts
          </p>
          <div className="flex flex-col gap-2">
            {topPosts.map((post, idx) => (
              <button
                key={post.id}
                type="button"
                onClick={() => onOpenPost?.(post)}
                className="text-left flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12] hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-extrabold text-slate-400 tabular-nums">
                    {idx + 1}.
                  </span>
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {post.title || post.body}
                  </span>
                </div>
                <span className="text-xs font-semibold text-[var(--suncheck-accent)] tabular-nums shrink-0">
                  {formatCompactNumber(post.likesCount + post.upvotesCount)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const FeedbackBoxWidget: React.FC<{
  feature: SiteFeature;
  profilesById: Record<string, UserProfile>;
  currentUid?: string;
  isFounder?: boolean;
  isPreview?: boolean;
  onRequireAuth?: () => void;
}> = ({ feature, profilesById, currentUid, isFounder, isPreview, onRequireAuth }) => {
  const [submissions, setSubmissions] = useState<FeatureSubmission[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (isPreview || !feature.id || feature.id === 'preview') return;
    setLoadError(null);
    const subQuery = query(
      collection(db, 'site_features', feature.id, 'submissions'),
      limit(40)
    );
    const unsub = onSnapshot(
      subQuery,
      (snap) => {
        const list: FeatureSubmission[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            featureId: String(data.featureId || feature.id),
            authorId: String(data.authorId || ''),
            title: String(data.title || ''),
            body: String(data.body || ''),
            upvotesCount: Number(data.upvotesCount ?? 1),
            createdAtMs: timestampToMs(data.createdAt),
          };
        });
        list.sort((a, b) => b.upvotesCount - a.upvotesCount || b.createdAtMs - a.createdAtMs);
        setSubmissions(list);
      },
      (err) => {
        console.warn('Feature submissions listener error:', err);
        setLoadError('Unable to load submissions right now.');
      }
    );
    return unsub;
  }, [feature.id, isPreview]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPreview) return;
    if (!currentUid) {
      onRequireAuth?.();
      return;
    }
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await addFeatureSubmission({
        featureId: feature.id,
        authorId: currentUid,
        title,
        body,
      });
      setTitle('');
      setBody('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <input
          type="text"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Share an idea, request, or topic..."
          className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-xs text-slate-900 dark:text-slate-100"
        />
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={300}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Optional details..."
            className="flex-1 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-xs text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={submitting || !title.trim() || isPreview}
            className="min-h-[38px] px-3.5 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{currentUid ? 'Submit' : 'Sign in'}</span>
          </button>
        </div>
      </form>

      {loadError && (
        <p className="text-xs text-rose-500">{loadError}</p>
      )}
      {isPreview ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Live member submissions will appear here once published.
        </p>
      ) : submissions.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
          No entries yet. Be the first to add one!
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {submissions.map((item) => {
            const author = profilesById[item.authorId];
            const canDelete = Boolean(isFounder || (currentUid && currentUid === item.authorId));
            return (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  {item.body && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 whitespace-pre-line">
                      {item.body}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1">
                    {author?.displayName || 'Member'} · {formatRelativeTime(item.createdAtMs)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      currentUid
                        ? upvoteFeatureSubmission(feature.id, item)
                        : onRequireAuth?.()
                    }
                    className="min-h-[32px] px-2.5 rounded-lg bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 hover:border-[var(--suncheck-accent)]"
                  >
                    <ArrowBigUp className="w-4 h-4 text-[var(--suncheck-accent)]" />
                    <span className="tabular-nums">{item.upvotesCount}</span>
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => deleteFeatureSubmission(feature.id, item.id)}
                      aria-label="Delete submission"
                      className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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

export const FeatureRenderer: React.FC<FeatureRendererProps> = ({
  feature,
  variant,
  darkMode,
  accentColor,
  posts,
  profilesById,
  currentUid,
  isFounder,
  isPreview,
  onRequireAuth,
  onEditFeature,
  onOpenPost,
}) => {
  const compact = variant === 'sidebar';

  return (
    <section
      className={`bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl ${
        variant === 'page' ? 'p-5' : 'p-4'
      }`}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[var(--suncheck-accent)]/12 text-[var(--suncheck-accent)] flex items-center justify-center shrink-0">
            <FeatureIcon name={feature.icon} className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2
              className={`font-display font-bold text-slate-900 dark:text-slate-100 leading-tight ${
                variant === 'page' ? 'text-xl' : 'text-sm'
              }`}
            >
              {feature.title}
            </h2>
            {feature.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {feature.description}
              </p>
            )}
          </div>
        </div>

        {isFounder && onEditFeature && !isPreview && (
          <button
            type="button"
            onClick={() => onEditFeature(feature)}
            title="Edit this feature"
            className="min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--suncheck-accent)] bg-[var(--suncheck-accent)]/10 hover:bg-[var(--suncheck-accent)]/15 flex items-center gap-1 shrink-0"
          >
            <Pencil className="w-3 h-3" />
            <span>Edit</span>
          </button>
        )}
      </div>

      {feature.kind === 'interactive_app' && (
        <SandboxedInteractiveApp
          feature={feature}
          darkMode={darkMode}
          accentColor={accentColor}
          compact={compact}
        />
      )}

      {feature.kind === 'countdown' && <CountdownWidget feature={feature} />}

      {feature.kind === 'leaderboard' && (
        <LeaderboardWidget
          posts={posts}
          profilesById={profilesById}
          compact={compact}
          onOpenPost={onOpenPost}
        />
      )}

      {feature.kind === 'feedback_box' && (
        <FeedbackBoxWidget
          feature={feature}
          profilesById={profilesById}
          currentUid={currentUid}
          isFounder={isFounder}
          isPreview={isPreview}
          onRequireAuth={onRequireAuth}
        />
      )}

      {(feature.kind === 'faq_guide' || feature.kind === 'embed_links') && (
        <div className="flex flex-col gap-2.5">
          {feature.items.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No items added to this section yet.
            </p>
          ) : (
            feature.items.map((item) => {
              const safeUrl = sanitizeHttpUrl(item.url);
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200/70 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h3>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[var(--suncheck-accent)] flex items-center gap-1 hover:underline shrink-0"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {item.body && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 whitespace-pre-line">
                      {item.body}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
};
