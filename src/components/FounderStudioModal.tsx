import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Eye,
  EyeOff,
  Globe,
  Link2,
  Loader2,
  Palette,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  createSiteFeature,
  deleteSiteFeature,
  normalizeVerificationToken,
  saveSiteConfig,
  updatePostContent,
  updateSiteFeature,
} from '../lib/socialService';
import {
  FeatureIconName,
  FeatureItem,
  FeatureKind,
  FeaturePlacement,
  SiteConfig,
  SiteConfigPatch,
  SiteFeature,
  SocialPost,
  UserProfile,
} from '../types/social';
import { FeatureIcon } from './FeatureIcon';
import { FeatureRenderer } from './FeatureRenderer';

interface FounderStudioModalProps {
  isOpen: boolean;
  founderUid: string;
  siteConfig: SiteConfig;
  features: SiteFeature[];
  posts: SocialPost[];
  profilesById: Record<string, UserProfile>;
  darkMode: boolean;
  initialTab?: 'ai' | 'features' | 'theme' | 'communities' | 'posts';
  initialEditingFeature?: SiteFeature | null;
  onClose: () => void;
  onEditPost: (post: SocialPost) => void;
  onDeletePost: (postId: string) => void;
  onOpenComposer: () => void;
  onOpenFeaturePage: (featureId: string) => void;
}

interface GeneratedFeatureDraft {
  id?: string;
  createdBy?: string;
  createdAtMs?: number;
  title: string;
  description: string;
  kind: FeatureKind;
  placement: FeaturePlacement;
  icon: FeatureIconName;
  enabled: boolean;
  sortOrder: number;
  htmlCode: string;
  targetIso: string;
  ctaLabel: string;
  ctaUrl: string;
  items: FeatureItem[];
}

const ACCENT_PRESETS = ['#FF5A1F', '#E11D48', '#7C3AED', '#2563EB', '#059669', '#D97706'];

const PLACEMENT_LABELS: Record<FeaturePlacement, string> = {
  nav_page: 'New Navigation Page',
  home_top: 'Top of Home Feed',
  sidebar: 'Right Sidebar',
  floating_widget: 'Floating Tool Drawer',
};

const ICON_OPTIONS: FeatureIconName[] = [
  'Sparkles',
  'Trophy',
  'Gamepad2',
  'MessageCircle',
  'Clock',
  'BookOpen',
  'Link',
  'Zap',
  'Music',
  'Palette',
  'Sliders',
  'Star',
];

const KIND_OPTIONS: Array<{ value: FeatureKind; label: string }> = [
  { value: 'interactive_app', label: 'Interactive App / HTML+JS' },
  { value: 'feedback_box', label: 'Live Idea & Voting Box' },
  { value: 'leaderboard', label: 'Top Creators Leaderboard' },
  { value: 'countdown', label: 'Countdown Timer' },
  { value: 'faq_guide', label: 'Guide / Rules / FAQ' },
  { value: 'embed_links', label: 'Resource Links Directory' },
];

const AI_PROMPTS = [
  'Set up Google Search Console verification and add a live SEO status checker in the sidebar',
  'Add a Creator Leaderboard page in the navigation bar ranking top creators and posts',
  'Add a Community Idea & Feature Request Box page where members can submit ideas and upvote them',
  'Build an interactive Suncheck Arcade mini-game page in the navigation bar',
  'Create an interactive Beat Pad & Synth studio tool in the navigation bar',
  'Add a live launch countdown widget in the right sidebar',
];

export const FounderStudioModal: React.FC<FounderStudioModalProps> = ({
  isOpen,
  founderUid,
  siteConfig,
  features,
  posts,
  profilesById,
  darkMode,
  initialTab = 'ai',
  initialEditingFeature = null,
  onClose,
  onEditPost,
  onDeletePost,
  onOpenComposer,
  onOpenFeaturePage,
}) => {
  const [tab, setTab] = useState<'ai' | 'features' | 'theme' | 'communities' | 'posts'>(initialTab);

  // Theme & SiteConfig State
  const [siteName, setSiteName] = useState(siteConfig.siteName);
  const [accentColor, setAccentColor] = useState(siteConfig.accentColor);
  const [announcementEnabled, setAnnouncementEnabled] = useState(siteConfig.announcementEnabled);
  const [announcementTitle, setAnnouncementTitle] = useState(siteConfig.announcementTitle);
  const [announcementBody, setAnnouncementBody] = useState(siteConfig.announcementBody);
  const [welcomeBlurb, setWelcomeBlurb] = useState(siteConfig.welcomeBlurb);
  const [pinnedPostId, setPinnedPostId] = useState(siteConfig.pinnedPostId);
  const [communities, setCommunities] = useState<string[]>(siteConfig.communities);
  const [showClipsTab, setShowClipsTab] = useState(siteConfig.showClipsTab);
  const [showVideosTab, setShowVideosTab] = useState(siteConfig.showVideosTab);
  const [showThreadsTab, setShowThreadsTab] = useState(siteConfig.showThreadsTab);
  const [googleSiteVerification, setGoogleSiteVerification] = useState(
    siteConfig.googleSiteVerification || ''
  );
  const [bingSiteVerification, setBingSiteVerification] = useState(
    siteConfig.bingSiteVerification || ''
  );
  const [copiedSeoUrl, setCopiedSeoUrl] = useState<'sitemap' | 'robots' | null>(null);
  const [seoStatusLoading, setSeoStatusLoading] = useState(false);
  const [seoStatusInfo, setSeoStatusInfo] = useState<{
    origin: string;
    robotsUrl: string;
    sitemapUrl: string;
    googleVerificationActive: boolean;
    googleVerificationToken: string;
    bingVerificationActive: boolean;
    publicPostCount: number;
  } | null>(null);
  const [newCommunity, setNewCommunity] = useState('');

  // AI Builder State
  const [aiPrompt, setAiPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiEngineNote, setAiEngineNote] = useState<string | null>(null);
  const [draftFeature, setDraftFeature] = useState<GeneratedFeatureDraft | null>(null);
  const [draftConfigPatch, setDraftConfigPatch] = useState<SiteConfigPatch | null>(null);
  const [showDraftCode, setShowDraftCode] = useState(false);

  // Manual Feature Editor State
  const [manualDraft, setManualDraft] = useState<GeneratedFeatureDraft | null>(null);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wasOpenRef = useRef(false);
  const lastEditFeatureIdRef = useRef<string | null>(null);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    const targetEditId = initialEditingFeature?.id ?? null;
    const editFeatureChanged = isOpen && targetEditId !== null && targetEditId !== lastEditFeatureIdRef.current;
    wasOpenRef.current = isOpen;

    if (!justOpened && !editFeatureChanged) return;
    lastEditFeatureIdRef.current = targetEditId;

    setTab(initialEditingFeature ? 'features' : initialTab);
    setSiteName(siteConfig.siteName);
    setAccentColor(siteConfig.accentColor);
    setAnnouncementEnabled(siteConfig.announcementEnabled);
    setAnnouncementTitle(siteConfig.announcementTitle);
    setAnnouncementBody(siteConfig.announcementBody);
    setWelcomeBlurb(siteConfig.welcomeBlurb);
    setPinnedPostId(siteConfig.pinnedPostId);
    setCommunities(siteConfig.communities);
    setShowClipsTab(siteConfig.showClipsTab);
    setShowVideosTab(siteConfig.showVideosTab);
    setShowThreadsTab(siteConfig.showThreadsTab);
    setGoogleSiteVerification(siteConfig.googleSiteVerification || '');
    setBingSiteVerification(siteConfig.bingSiteVerification || '');
    setManualDraft(
      initialEditingFeature
        ? {
            ...initialEditingFeature,
          }
        : null
    );
    setSavedNotice(null);
    setErrorMsg(null);
  }, [isOpen, siteConfig, initialTab, initialEditingFeature]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const copySeoEndpoint = async (type: 'sitemap' | 'robots') => {
    const url = `${window.location.origin}/${type === 'sitemap' ? 'sitemap.xml' : 'robots.txt'}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSeoUrl(type);
      setTimeout(() => setCopiedSeoUrl(null), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleCheckSeoStatus = async () => {
    setSeoStatusLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/seo/status');
      const rawText = await res.text();
      const parsed = rawText ? JSON.parse(rawText) : null;
      if (!res.ok || !parsed) {
        throw new Error('Could not check live SEO endpoints.');
      }
      setSeoStatusInfo(parsed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to check SEO status.');
    } finally {
      setSeoStatusLoading(false);
    }
  };

  const persistConfig = async (overrides?: Partial<SiteConfig>) => {
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      await saveSiteConfig(founderUid, {
        isPublic: true,
        siteName: overrides?.siteName ?? siteName,
        accentColor: overrides?.accentColor ?? accentColor,
        announcementEnabled: overrides?.announcementEnabled ?? announcementEnabled,
        announcementTitle: overrides?.announcementTitle ?? announcementTitle,
        announcementBody: overrides?.announcementBody ?? announcementBody,
        welcomeBlurb: overrides?.welcomeBlurb ?? welcomeBlurb,
        pinnedPostId: overrides?.pinnedPostId ?? pinnedPostId,
        communities: overrides?.communities ?? communities,
        showClipsTab: overrides?.showClipsTab ?? showClipsTab,
        showVideosTab: overrides?.showVideosTab ?? showVideosTab,
        showThreadsTab: overrides?.showThreadsTab ?? showThreadsTab,
        googleSiteVerification: overrides?.googleSiteVerification ?? googleSiteVerification,
        bingSiteVerification: overrides?.bingSiteVerification ?? bingSiteVerification,
        founderUid: siteConfig.founderUid || founderUid,
      });
      showToast('Live website updated');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateWithAi = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const prompt = aiPrompt.trim();
    if (!prompt || generating) return;

    setGenerating(true);
    setErrorMsg(null);
    setAiSummary(null);
    setAiEngineNote(null);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Please sign in again to verify your founder session.');
      }

      const res = await fetch('/api/founder/generate-feature', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          prompt,
          currentSiteConfig: {
            siteName,
            accentColor,
          },
          editingFeature: draftFeature
            ? {
                title: draftFeature.title,
                kind: draftFeature.kind,
                placement: draftFeature.placement,
                description: draftFeature.description,
                htmlCode: draftFeature.htmlCode,
              }
            : null,
        }),
      });

      const rawText = await res.text();
      let data: Record<string, any> | null = null;
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, any>) : null;
      } catch {
        throw new Error(
          res.ok
            ? 'Builder returned an unexpected response format.'
            : `Builder request failed (${res.status}).`
        );
      }
      if (!res.ok || !data) {
        throw new Error(data?.error || 'Could not generate feature.');
      }

      setAiSummary(data.summary || 'Feature ready to preview and publish.');
      setAiEngineNote(typeof data.engineNote === 'string' ? data.engineNote : null);
      if (data.feature) {
        setDraftFeature({
          id: draftFeature?.id,
          createdBy: draftFeature?.createdBy,
          createdAtMs: draftFeature?.createdAtMs,
          title: data.feature.title || 'New Feature',
          description: data.feature.description || '',
          kind: data.feature.kind || 'interactive_app',
          placement: data.feature.placement || 'nav_page',
          icon: data.feature.icon || 'Sparkles',
          enabled: true,
          sortOrder: draftFeature?.sortOrder ?? features.length,
          htmlCode: data.feature.htmlCode || '',
          targetIso: data.feature.targetIso || '',
          ctaLabel: data.feature.ctaLabel || '',
          ctaUrl: data.feature.ctaUrl || '',
          items: Array.isArray(data.feature.items) ? data.feature.items : [],
        });
      } else {
        setDraftFeature(null);
      }

      setDraftConfigPatch(data.siteConfigPatch || null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI Builder failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handlePublishAiDraft = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      let createdOrUpdatedId = draftFeature?.id || '';
      if (draftFeature) {
        if (draftFeature.id) {
          await updateSiteFeature({
            id: draftFeature.id,
            title: draftFeature.title,
            description: draftFeature.description,
            kind: draftFeature.kind,
            placement: draftFeature.placement,
            icon: draftFeature.icon,
            enabled: draftFeature.enabled,
            sortOrder: draftFeature.sortOrder,
            htmlCode: draftFeature.htmlCode,
            targetIso: draftFeature.targetIso,
            ctaLabel: draftFeature.ctaLabel,
            ctaUrl: draftFeature.ctaUrl,
            items: draftFeature.items,
            createdBy: draftFeature.createdBy || founderUid,
          });
        } else {
          createdOrUpdatedId = await createSiteFeature({
            createdBy: founderUid,
            title: draftFeature.title,
            description: draftFeature.description,
            kind: draftFeature.kind,
            placement: draftFeature.placement,
            icon: draftFeature.icon,
            enabled: true,
            sortOrder: features.length,
            htmlCode: draftFeature.htmlCode,
            targetIso: draftFeature.targetIso,
            ctaLabel: draftFeature.ctaLabel,
            ctaUrl: draftFeature.ctaUrl,
            items: draftFeature.items,
          });
        }
      }

      if (draftConfigPatch) {
        const mergedCommunities = draftConfigPatch.addCommunities
          ? Array.from(new Set([...communities, ...draftConfigPatch.addCommunities])).slice(0, 20)
          : communities;
        const nextGoogleVerify = draftConfigPatch.googleSiteVerification ?? googleSiteVerification;
        const nextBingVerify = draftConfigPatch.bingSiteVerification ?? bingSiteVerification;
        await saveSiteConfig(founderUid, {
          isPublic: true,
          siteName: draftConfigPatch.siteName ?? siteName,
          accentColor: draftConfigPatch.accentColor ?? accentColor,
          welcomeBlurb: draftConfigPatch.welcomeBlurb ?? welcomeBlurb,
          announcementEnabled: draftConfigPatch.announcementEnabled ?? announcementEnabled,
          announcementTitle: draftConfigPatch.announcementTitle ?? announcementTitle,
          announcementBody: draftConfigPatch.announcementBody ?? announcementBody,
          pinnedPostId,
          communities: mergedCommunities,
          showClipsTab: draftConfigPatch.showClipsTab ?? showClipsTab,
          showVideosTab: draftConfigPatch.showVideosTab ?? showVideosTab,
          showThreadsTab: draftConfigPatch.showThreadsTab ?? showThreadsTab,
          googleSiteVerification: nextGoogleVerify,
          bingSiteVerification: nextBingVerify,
          founderUid: siteConfig.founderUid || founderUid,
        });
        setGoogleSiteVerification(nextGoogleVerify);
        setBingSiteVerification(nextBingVerify);
        if (draftConfigPatch.siteName) setSiteName(draftConfigPatch.siteName);
        if (draftConfigPatch.accentColor) setAccentColor(draftConfigPatch.accentColor);
      }

      const publishedPlacement = draftFeature?.placement;
      setDraftFeature(null);
      setDraftConfigPatch(null);
      setAiPrompt('');
      setAiSummary(null);
      setAiEngineNote(null);
      showToast('Published live to website for all visitors');

      if (publishedPlacement === 'nav_page' && createdOrUpdatedId) {
        onOpenFeaturePage(createdOrUpdatedId);
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish feature.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManualDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualDraft) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      if (manualDraft.id) {
        await updateSiteFeature({
          id: manualDraft.id,
          title: manualDraft.title,
          description: manualDraft.description,
          kind: manualDraft.kind,
          placement: manualDraft.placement,
          icon: manualDraft.icon,
          enabled: manualDraft.enabled,
          sortOrder: manualDraft.sortOrder,
          htmlCode: manualDraft.htmlCode,
          targetIso: manualDraft.targetIso,
          ctaLabel: manualDraft.ctaLabel,
          ctaUrl: manualDraft.ctaUrl,
          items: manualDraft.items,
          createdBy: manualDraft.createdBy || founderUid,
        });
      } else {
        await createSiteFeature({
          createdBy: founderUid,
          title: manualDraft.title,
          description: manualDraft.description,
          kind: manualDraft.kind,
          placement: manualDraft.placement,
          icon: manualDraft.icon,
          enabled: manualDraft.enabled,
          sortOrder: features.length,
          htmlCode: manualDraft.htmlCode,
          targetIso: manualDraft.targetIso,
          ctaLabel: manualDraft.ctaLabel,
          ctaUrl: manualDraft.ctaUrl,
          items: manualDraft.items,
        });
      }
      setManualDraft(null);
      showToast('Feature saved live');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save feature.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFeatureEnabled = async (f: SiteFeature) => {
    await updateSiteFeature({
      ...f,
      enabled: !f.enabled,
    });
  };

  const handleAddCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCommunity.trim().replace(/^c\//i, '').replace(/[^a-zA-Z0-9_]/g, '');
    if (!cleaned || communities.length >= 20) return;
    const slug = `c/${cleaned}`.slice(0, 32);
    if (communities.includes(slug)) {
      setNewCommunity('');
      return;
    }
    const next = [...communities, slug];
    setCommunities(next);
    setNewCommunity('');
    await persistConfig({ communities: next });
  };

  const handleRemoveCommunity = async (slug: string) => {
    if (communities.length <= 1) return;
    const next = communities.filter((c) => c !== slug);
    setCommunities(next);
    await persistConfig({ communities: next });
  };

  const handleToggleVisibility = async (post: SocialPost) => {
    const nextVisibility = post.visibility === 'public' ? 'private' : 'public';
    await updatePostContent(post.id, {
      title: post.title,
      body: post.body,
      community: post.community,
      visibility: nextVisibility,
      mediaUrl: post.mediaUrl,
      mediaType: post.mediaType,
      audioTrack: post.audioTrack,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-3xl bg-white dark:bg-[#131720] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3" />

        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[var(--suncheck-accent)]" />
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
                Founder Studio &amp; Live Feature Builder
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Build features, pages, tools, and theme updates live inside {siteConfig.siteName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Founder Studio"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3.5">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'ai', label: 'AI Builder', icon: Wand2 },
                { id: 'features', label: `Features (${features.length})`, icon: Sparkles },
                { id: 'theme', label: 'Theme & Banner', icon: Palette },
                { id: 'communities', label: 'Communities', icon: Plus },
                { id: 'posts', label: `Posts (${posts.length})`, icon: Pencil },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`min-h-[38px] flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                    tab === t.id
                      ? 'bg-white dark:bg-[#1E2433] text-[var(--suncheck-accent)] shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {errorMsg}
            </div>
          )}
          {savedNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>{savedNotice}</span>
            </div>
          )}

          {/* TAB 1: AI FEATURE BUILDER */}
          {tab === 'ai' && (
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-2xl bg-[var(--suncheck-accent)]/8 border border-[var(--suncheck-accent)]/20">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Describe any feature you want to add or change on your website
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Build new navigation pages, interactive mini-games, music tools, live idea &amp; voting boards, leaderboards, countdowns, or restyle your site theme — published straight to your live URL.
                </p>
              </div>

              <form onSubmit={handleGenerateWithAi} className="flex flex-col gap-2.5">
                {draftFeature && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0B0D12] text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      Iterating on: <strong className="text-slate-900 dark:text-white">{draftFeature.title}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftFeature(null);
                        setDraftConfigPatch(null);
                        setAiSummary(null);
                        setAiEngineNote(null);
                      }}
                      className="text-rose-500 font-semibold hover:underline"
                    >
                      Start Fresh
                    </button>
                  </div>
                )}

                <textarea
                  rows={3}
                  maxLength={2000}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder='e.g., Set up Google Search Console <meta name="google-site-verification" content="..." /> OR Add a Creator Leaderboard page...'
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/40"
                />

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Preview changes before publishing live
                  </span>
                  <button
                    type="submit"
                    disabled={generating || aiPrompt.trim().length < 3}
                    className="min-h-[42px] px-5 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 disabled:opacity-45 text-white text-xs font-semibold flex items-center gap-2 transition-opacity"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Building Feature...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        <span>{draftFeature ? 'Update Preview' : 'Build Preview'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {!draftFeature && !draftConfigPatch && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Quick Feature Ideas (tap to load):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {AI_PROMPTS.map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setAiPrompt(sample)}
                        className="text-left px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0B0D12] hover:bg-slate-200/80 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-slate-800 transition-colors"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(draftFeature || draftConfigPatch) && (
                <div className="border border-slate-200 dark:border-slate-700 rounded-2xl p-4 bg-slate-50/70 dark:bg-[#0B0D12] flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--suncheck-accent)]">
                        Ready to Publish
                      </span>
                      {aiSummary && (
                        <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                          {aiSummary}
                        </p>
                      )}
                      {aiEngineNote && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          {aiEngineNote}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handlePublishAiDraft}
                      className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Check className="w-4 h-4" />
                      <span>{saving ? 'Publishing...' : 'Publish Live to Website'}</span>
                    </button>
                  </div>

                  {draftConfigPatch && (
                    <div className="p-3 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-xs flex flex-col gap-1">
                      <p className="font-bold text-slate-900 dark:text-white">
                        Site Theme &amp; Config Changes:
                      </p>
                      {draftConfigPatch.siteName && (
                        <p className="text-slate-600 dark:text-slate-300">
                          Brand Name: <strong>{draftConfigPatch.siteName}</strong>
                        </p>
                      )}
                      {draftConfigPatch.accentColor && (
                        <p className="text-slate-600 dark:text-slate-300 flex items-center gap-2">
                          Accent Color:{' '}
                          <span
                            className="inline-block w-3.5 h-3.5 rounded-full border border-white/40"
                            style={{ backgroundColor: draftConfigPatch.accentColor }}
                          />
                          <strong>{draftConfigPatch.accentColor}</strong>
                        </p>
                      )}
                      {draftConfigPatch.announcementTitle && (
                        <p className="text-slate-600 dark:text-slate-300">
                          Announcement: <strong>{draftConfigPatch.announcementTitle}</strong>
                        </p>
                      )}
                      {draftConfigPatch.welcomeBlurb && (
                        <p className="text-slate-600 dark:text-slate-300">
                          Tagline: {draftConfigPatch.welcomeBlurb}
                        </p>
                      )}
                      {draftConfigPatch.addCommunities && (
                        <p className="text-slate-600 dark:text-slate-300">
                          New Communities: {draftConfigPatch.addCommunities.join(', ')}
                        </p>
                      )}
                      {draftConfigPatch.googleSiteVerification && (
                        <p className="text-emerald-600 dark:text-emerald-400">
                          Google Search Console Verification:{' '}
                          <strong>{draftConfigPatch.googleSiteVerification}</strong>
                        </p>
                      )}
                      {draftConfigPatch.bingSiteVerification && (
                        <p className="text-emerald-600 dark:text-emerald-400">
                          Bing Webmaster Verification:{' '}
                          <strong>{draftConfigPatch.bingSiteVerification}</strong>
                        </p>
                      )}
                    </div>
                  )}

                  {draftFeature && (
                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            Feature Title
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={draftFeature.title}
                            onChange={(e) =>
                              setDraftFeature({ ...draftFeature, title: e.target.value })
                            }
                            className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            Where It Appears
                          </label>
                          <select
                            value={draftFeature.placement}
                            onChange={(e) =>
                              setDraftFeature({
                                ...draftFeature,
                                placement: e.target.value as FeaturePlacement,
                              })
                            }
                            className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3 text-xs"
                          >
                            {(Object.keys(PLACEMENT_LABELS) as FeaturePlacement[]).map((p) => (
                              <option key={p} value={p}>
                                {PLACEMENT_LABELS[p]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            Icon
                          </label>
                          <select
                            value={draftFeature.icon}
                            onChange={(e) =>
                              setDraftFeature({
                                ...draftFeature,
                                icon: e.target.value as FeatureIconName,
                              })
                            }
                            className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3 text-xs"
                          >
                            {ICON_OPTIONS.map((ic) => (
                              <option key={ic} value={ic}>
                                {ic}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {draftFeature.kind === 'interactive_app' && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowDraftCode((v) => !v)}
                            className="text-xs font-semibold text-[var(--suncheck-accent)] flex items-center gap-1 hover:underline"
                          >
                            <Code2 className="w-3.5 h-3.5" />
                            <span>{showDraftCode ? 'Hide HTML/CSS/JS Code' : 'View / Edit HTML+CSS+JS Code'}</span>
                          </button>
                          {showDraftCode && (
                            <textarea
                              rows={8}
                              value={draftFeature.htmlCode}
                              onChange={(e) =>
                                setDraftFeature({ ...draftFeature, htmlCode: e.target.value })
                              }
                              className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-3 font-mono text-xs"
                            />
                          )}
                        </div>
                      )}

                      <FeatureRenderer
                        feature={{
                          ...draftFeature,
                          id: draftFeature.id || 'preview',
                          createdBy: founderUid,
                          createdAtMs: Date.now(),
                        }}
                        variant={draftFeature.placement === 'sidebar' ? 'sidebar' : 'card'}
                        darkMode={darkMode}
                        accentColor={draftConfigPatch?.accentColor || accentColor}
                        posts={posts}
                        profilesById={profilesById}
                        isPreview
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: MANAGE & BUILD FEATURES MANUALLY */}
          {tab === 'features' && (
            <div className="flex flex-col gap-4">
              {manualDraft ? (
                <form onSubmit={handleSaveManualDraft} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                      {manualDraft.id ? `Edit: ${manualDraft.title}` : 'Create Custom Feature'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setManualDraft(null)}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      Back to list
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Title
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={manualDraft.title}
                        onChange={(e) => setManualDraft({ ...manualDraft, title: e.target.value })}
                        placeholder="e.g., Creator Leaderboard"
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Feature Type
                      </label>
                      <select
                        value={manualDraft.kind}
                        onChange={(e) =>
                          setManualDraft({ ...manualDraft, kind: e.target.value as FeatureKind })
                        }
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm"
                      >
                        {KIND_OPTIONS.map((k) => (
                          <option key={k.value} value={k.value}>
                            {k.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Placement
                      </label>
                      <select
                        value={manualDraft.placement}
                        onChange={(e) =>
                          setManualDraft({
                            ...manualDraft,
                            placement: e.target.value as FeaturePlacement,
                          })
                        }
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm"
                      >
                        {(Object.keys(PLACEMENT_LABELS) as FeaturePlacement[]).map((p) => (
                          <option key={p} value={p}>
                            {PLACEMENT_LABELS[p]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Icon
                      </label>
                      <select
                        value={manualDraft.icon}
                        onChange={(e) =>
                          setManualDraft({
                            ...manualDraft,
                            icon: e.target.value as FeatureIconName,
                          })
                        }
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm"
                      >
                        {ICON_OPTIONS.map((ic) => (
                          <option key={ic} value={ic}>
                            {ic}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={manualDraft.description}
                      onChange={(e) =>
                        setManualDraft({ ...manualDraft, description: e.target.value })
                      }
                      placeholder="Short subtitle for visitors..."
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm"
                    />
                  </div>

                  {manualDraft.kind === 'interactive_app' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Custom HTML / CSS / JavaScript (runs sandboxed on site)
                      </label>
                      <textarea
                        rows={8}
                        maxLength={50000}
                        value={manualDraft.htmlCode}
                        onChange={(e) =>
                          setManualDraft({ ...manualDraft, htmlCode: e.target.value })
                        }
                        placeholder="<div style='padding:16px'>...</div>"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] p-3 font-mono text-xs"
                      />
                    </div>
                  )}

                  {manualDraft.kind === 'countdown' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Target Date/Time (ISO)
                        </label>
                        <input
                          type="datetime-local"
                          value={manualDraft.targetIso ? manualDraft.targetIso.slice(0, 16) : ''}
                          onChange={(e) =>
                            setManualDraft({
                              ...manualDraft,
                              targetIso: e.target.value ? new Date(e.target.value).toISOString() : '',
                            })
                          }
                          className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          CTA Label (optional)
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={manualDraft.ctaLabel}
                          onChange={(e) =>
                            setManualDraft({ ...manualDraft, ctaLabel: e.target.value })
                          }
                          className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          CTA URL (optional)
                        </label>
                        <input
                          type="url"
                          maxLength={500}
                          value={manualDraft.ctaUrl}
                          onChange={(e) =>
                            setManualDraft({ ...manualDraft, ctaUrl: e.target.value })
                          }
                          className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {(manualDraft.kind === 'faq_guide' || manualDraft.kind === 'embed_links') && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Cards / Links ({manualDraft.items.length}/15)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            manualDraft.items.length < 15 &&
                            setManualDraft({
                              ...manualDraft,
                              items: [
                                ...manualDraft.items,
                                {
                                  id: `item_${Date.now()}`,
                                  title: 'New Entry',
                                  body: '',
                                  url: '',
                                },
                              ],
                            })
                          }
                          className="text-xs font-semibold text-[var(--suncheck-accent)]"
                        >
                          + Add Entry
                        </button>
                      </div>
                      {manualDraft.items.map((item, idx) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 flex flex-col gap-2"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              maxLength={120}
                              value={item.title}
                              onChange={(e) => {
                                const next = [...manualDraft.items];
                                next[idx] = { ...item, title: e.target.value };
                                setManualDraft({ ...manualDraft, items: next });
                              }}
                              placeholder="Title"
                              className="flex-1 min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-2.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setManualDraft({
                                  ...manualDraft,
                                  items: manualDraft.items.filter((_, i) => i !== idx),
                                })
                              }
                              className="text-rose-500 p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <input
                            type="text"
                            maxLength={600}
                            value={item.body}
                            onChange={(e) => {
                              const next = [...manualDraft.items];
                              next[idx] = { ...item, body: e.target.value };
                              setManualDraft({ ...manualDraft, items: next });
                            }}
                            placeholder="Description / answer"
                            className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-2.5 text-xs"
                          />
                          <input
                            type="url"
                            maxLength={500}
                            value={item.url}
                            onChange={(e) => {
                              const next = [...manualDraft.items];
                              next[idx] = { ...item, url: e.target.value };
                              setManualDraft({ ...manualDraft, items: next });
                            }}
                            placeholder="Optional https:// link"
                            className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-2.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setManualDraft(null)}
                      className="min-h-[40px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving || !manualDraft.title.trim()}
                      className="min-h-[40px] px-5 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Live Feature'}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Live features added directly to your website without redeployment.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTab('ai')}
                        className="min-h-[36px] px-3 rounded-xl bg-[var(--suncheck-accent)]/12 text-[var(--suncheck-accent)] text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>AI Builder</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setManualDraft({
                            title: '',
                            description: '',
                            kind: 'feedback_box',
                            placement: 'nav_page',
                            icon: 'Sparkles',
                            enabled: true,
                            sortOrder: features.length,
                            htmlCode: '',
                            targetIso: '',
                            ctaLabel: '',
                            ctaUrl: '',
                            items: [],
                          })
                        }
                        className="min-h-[36px] px-3.5 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Build Manually</span>
                      </button>
                    </div>
                  </div>

                  {features.length === 0 ? (
                    <div className="py-10 px-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                      <Sparkles className="w-8 h-8 mx-auto text-[var(--suncheck-accent)] mb-2" />
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        No custom features published yet
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Use the AI Builder tab or click Build Manually to add pages, tools, leaderboards, or mini-apps live.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                      {features.map((feat) => (
                        <div
                          key={feat.id}
                          className="p-3.5 bg-white dark:bg-[#131720] flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-[var(--suncheck-accent)]/12 text-[var(--suncheck-accent)] flex items-center justify-center shrink-0">
                              <FeatureIcon name={feat.icon} className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {feat.title}
                                </p>
                                {!feat.enabled && (
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                    Hidden
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {PLACEMENT_LABELS[feat.placement]} · {feat.kind.replace('_', ' ')}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setDraftFeature({ ...feat });
                                setDraftConfigPatch(null);
                                setAiPrompt('');
                                setAiSummary('Ready to refine with AI.');
                                setTab('ai');
                              }}
                              title="Refine with AI"
                              className="min-h-[34px] px-2.5 rounded-xl text-xs font-semibold text-[var(--suncheck-accent)] hover:bg-[var(--suncheck-accent)]/10 flex items-center gap-1"
                            >
                              <Wand2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">AI Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleFeatureEnabled(feat)}
                              title={feat.enabled ? 'Hide from visitors' : 'Publish live'}
                              className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {feat.enabled ? (
                                <Eye className="w-4 h-4" />
                              ) : (
                                <EyeOff className="w-4 h-4 text-amber-500" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setManualDraft({ ...feat })}
                              title="Edit settings or code"
                              className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-slate-400 hover:text-[var(--suncheck-accent)] hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteSiteFeature(feat.id)}
                              title="Delete feature"
                              className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 3: THEME, BRANDING, NAVIGATION & BANNER */}
          {tab === 'theme' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Site Brand Name
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Brand Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent cursor-pointer shrink-0"
                    />
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ACCENT_PRESETS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setAccentColor(c)}
                          aria-label={`Use color ${c}`}
                          className={`w-6 h-6 rounded-full border-2 transition-transform ${
                            accentColor.toUpperCase() === c
                              ? 'scale-110 border-slate-900 dark:border-white'
                              : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 flex flex-col gap-2.5">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Core Navigation Tabs
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Clips Tab', val: showClipsTab, set: setShowClipsTab },
                    { label: 'Videos Tab', val: showVideosTab, set: setShowVideosTab },
                    { label: 'Threads Tab', val: showThreadsTab, set: setShowThreadsTab },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => item.set(!item.val)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                        item.val
                          ? 'bg-[var(--suncheck-accent)] text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {item.label}: {item.val ? 'Shown' : 'Hidden'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Show Site Announcement Banner
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Displays at the top of the feed for all visitors and members
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAnnouncementEnabled((v) => !v)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                    announcementEnabled
                      ? 'bg-[var(--suncheck-accent)] text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {announcementEnabled ? 'Enabled' : 'Off'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Announcement Headline
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={announcementTitle}
                  onChange={(e) => setAnnouncementTitle(e.target.value)}
                  placeholder="e.g., Welcome to SUNCHECK"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Announcement Message
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={announcementBody}
                  onChange={(e) => setAnnouncementBody(e.target.value)}
                  placeholder="Write an update or release note for visitors..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Site Welcome Blurb (shown to logged-out visitors)
                </label>
                <textarea
                  rows={2}
                  maxLength={280}
                  value={welcomeBlurb}
                  onChange={(e) => setWelcomeBlurb(e.target.value)}
                  placeholder="Describe your website in one sentence..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Google Search Console & Bing SEO Verification */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[var(--suncheck-accent)]" />
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Google Search Console &amp; SEO Indexing
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={seoStatusLoading}
                      onClick={handleCheckSeoStatus}
                      className="min-h-[30px] px-2.5 rounded-lg bg-[var(--suncheck-accent)]/12 text-[var(--suncheck-accent)] text-[11px] font-semibold flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3 h-3 ${seoStatusLoading ? 'animate-spin' : ''}`} />
                      <span>{seoStatusLoading ? 'Checking...' : 'Check Live Status'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copySeoEndpoint('sitemap')}
                      className="min-h-[30px] px-2.5 rounded-lg bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1"
                    >
                      {copiedSeoUrl === 'sitemap' ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Link2 className="w-3 h-3 text-[var(--suncheck-accent)]" />
                      )}
                      <span>{copiedSeoUrl === 'sitemap' ? 'Copied Sitemap' : 'Copy Sitemap URL'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copySeoEndpoint('robots')}
                      className="min-h-[30px] px-2.5 rounded-lg bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1"
                    >
                      {copiedSeoUrl === 'robots' ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Link2 className="w-3 h-3 text-[var(--suncheck-accent)]" />
                      )}
                      <span>{copiedSeoUrl === 'robots' ? 'Copied Robots' : 'Copy robots.txt'}</span>
                    </button>
                  </div>
                </div>

                {seoStatusInfo && (
                  <div className="p-3 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-[11px] flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        Live SEO &amp; Verification Status
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          seoStatusInfo.googleVerificationActive
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {seoStatusInfo.googleVerificationActive
                          ? 'Google Verification Tag Active'
                          : 'Google Tag Not Set Yet'}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 break-all">
                      Sitemap: <strong>{seoStatusInfo.sitemapUrl}</strong> ({seoStatusInfo.publicPostCount}{' '}
                      public posts indexed)
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 break-all">
                      Robots: <strong>{seoStatusInfo.robotsUrl}</strong>
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Google Search Console Verification Code
                    </label>
                    <input
                      type="text"
                      maxLength={220}
                      value={googleSiteVerification}
                      onChange={(e) =>
                        setGoogleSiteVerification(
                          normalizeVerificationToken(e.target.value) || e.target.value.replace(/[^A-Za-z0-9_-]/g, '')
                        )
                      }
                      placeholder='Paste token or <meta name="google-site-verification" ...>'
                      className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Bing Webmaster Verification Code (msvalidate.01)
                    </label>
                    <input
                      type="text"
                      maxLength={220}
                      value={bingSiteVerification}
                      onChange={(e) =>
                        setBingSiteVerification(
                          normalizeVerificationToken(e.target.value) || e.target.value.replace(/[^A-Za-z0-9_-]/g, '')
                        )
                      }
                      placeholder="Optional Bing verification token"
                      className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  <strong>Important for Google Search:</strong> Preview links ending in <code>ais-pre-...run.app</code> sit behind Google AI Studio&apos;s cookie check, so Google Search Console cannot crawl them. Deploy once for <strong>$0</strong> on <strong>Vercel</strong> (Save to GitHub &rarr; Import at vercel.com) or <strong>Render</strong>, add that URL in Firebase Auth &rarr; Authorized domains, then verify it in Google Search Console and submit <code>/sitemap.xml</code>.
                </p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => persistConfig()}
                className="self-end min-h-[42px] px-5 py-2 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 disabled:opacity-50 text-white text-sm font-semibold transition-opacity"
              >
                {saving ? 'Saving...' : 'Save Live Site Changes'}
              </button>
            </div>
          )}

          {/* TAB 4: COMMUNITIES */}
          {tab === 'communities' && (
            <div className="flex flex-col gap-4">
              <form onSubmit={handleAddCommunity} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={30}
                  value={newCommunity}
                  onChange={(e) => setNewCommunity(e.target.value)}
                  placeholder="Add new community (e.g. Photography)"
                  className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3.5 text-sm text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={saving || !newCommunity.trim() || communities.length >= 20}
                  className="min-h-[42px] px-4 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 disabled:opacity-45 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {communities.map((slug) => (
                  <div
                    key={slug}
                    className="px-4 py-3 flex items-center justify-between gap-3 bg-white dark:bg-[#131720]"
                  >
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {slug}
                    </span>
                    <button
                      type="button"
                      disabled={communities.length <= 1 || saving}
                      onClick={() => handleRemoveCommunity(slug)}
                      aria-label={`Remove ${slug}`}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: POSTS */}
          {tab === 'posts' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pin a post to the top, edit content, hide drafts, or add new posts.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenComposer();
                  }}
                  className="min-h-[36px] px-3.5 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Post</span>
                </button>
              </div>

              {posts.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  No posts yet. Click Add Post to publish your first entry.
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  {posts.map((post) => {
                    const isPinned = pinnedPostId === post.id;
                    return (
                      <div
                        key={post.id}
                        className="p-3.5 bg-white dark:bg-[#131720] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="capitalize font-semibold text-slate-700 dark:text-slate-300">
                              {post.format}
                            </span>
                            <span>·</span>
                            <span>{post.visibility}</span>
                            {isPinned && (
                              <>
                                <span>·</span>
                                <span className="text-[var(--suncheck-accent)] font-semibold">Pinned</span>
                              </>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                            {post.title || post.body || 'Untitled'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              const nextPin = isPinned ? '' : post.id;
                              setPinnedPostId(nextPin);
                              await persistConfig({ pinnedPostId: nextPin });
                            }}
                            title={isPinned ? 'Unpin post' : 'Pin to top'}
                            aria-label={isPinned ? 'Unpin post' : 'Pin post'}
                            className={`min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center transition-colors ${
                              isPinned
                                ? 'bg-[var(--suncheck-accent)]/15 text-[var(--suncheck-accent)]'
                                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Pin className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleVisibility(post)}
                            title={post.visibility === 'public' ? 'Set private (hide)' : 'Make public'}
                            aria-label="Toggle visibility"
                            className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                          >
                            {post.visibility === 'public' ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4 text-amber-500" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditPost(post)}
                            title="Edit post"
                            aria-label="Edit post"
                            className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--suncheck-accent)]"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeletePost(post.id)}
                            title="Delete post"
                            aria-label="Delete post"
                            className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
