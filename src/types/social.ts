export type PostFormat = 'video' | 'clip' | 'post' | 'thread';

export type NavDestination = 'home' | 'clips' | 'videos' | 'threads' | 'scoreboard' | 'saved' | 'profile' | 'feature';

export type FeedFilter = 'all' | PostFormat | 'following';

export type BannerStyle = 'mesh' | 'aurora' | 'grid' | 'topo' | 'minimal' | 'image';

export type BannerPattern = 'none' | 'dots' | 'waves' | 'prism' | 'horizon';

export interface UserProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  avatarUrl: string;
  accentColor: string;
  bannerUrl?: string;
  bannerStyle?: BannerStyle;
  bannerColorA?: string;
  bannerColorB?: string;
  bannerPattern?: BannerPattern;
  bannerTagline?: string;
  bannerBadge?: string;
  isPublic: boolean;
  followersCount: number;
  followingCount: number;
  createdAtMs: number;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface CommentRecord {
  id: string;
  postId: string;
  parentId: string;
  authorId: string;
  body: string;
  upvotesCount: number;
  createdAtMs: number;
}

export interface CommentNode extends CommentRecord {
  replies: CommentNode[];
}

export interface UserInteraction {
  userId: string;
  postId: string;
  liked: boolean;
  vote: -1 | 0 | 1;
  reposted: boolean;
  bookmarked: boolean;
  pollOptionId: string;
}

export interface SocialPost {
  id: string;
  format: PostFormat;
  visibility: 'public' | 'private';
  authorId: string;
  title: string;
  body: string;
  community: string;
  mediaUrl: string;
  mediaType: 'none' | 'image' | 'video';
  audioTrack: string;
  pollQuestion: string;
  pollOptions: PollOption[];
  likesCount: number;
  upvotesCount: number;
  repostsCount: number;
  commentsCount: number;
  createdAtMs: number;
}

export const FOUNDER_EMAIL = 'idrisali5113@gmail.com';

export interface SiteConfig {
  isPublic: boolean;
  siteName: string;
  accentColor: string;
  announcementEnabled: boolean;
  announcementTitle: string;
  announcementBody: string;
  welcomeBlurb: string;
  pinnedPostId: string;
  communities: string[];
  showClipsTab: boolean;
  showVideosTab: boolean;
  showThreadsTab: boolean;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
  founderUid?: string;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  isPublic: true,
  siteName: 'SUNCHECK',
  accentColor: '#FF5A1F',
  announcementEnabled: false,
  announcementTitle: '',
  announcementBody: '',
  welcomeBlurb: 'Videos, vertical clips, real-time posts, and nested community threads.',
  pinnedPostId: '',
  communities: ['c/General', 'c/Videos', 'c/Music', 'c/Design', 'c/Tech', 'c/Gaming', 'c/Film'],
  showClipsTab: true,
  showVideosTab: true,
  showThreadsTab: true,
  googleSiteVerification: '',
  bingSiteVerification: '',
  founderUid: '',
};

export const VERIFICATION_FOLLOWER_GOAL = 100_000;

export function isUserVerified100k(followersCount?: number): boolean {
  return Number(followersCount || 0) >= VERIFICATION_FOLLOWER_GOAL;
}

export function getVerificationProgress(followersCount?: number): {
  verified: boolean;
  current: number;
  goal: number;
  percent: number;
  remaining: number;
} {
  const current = Math.max(0, Math.floor(Number(followersCount || 0)));
  const verified = current >= VERIFICATION_FOLLOWER_GOAL;
  const percent = Math.min(100, Math.round((current / VERIFICATION_FOLLOWER_GOAL) * 1000) / 10);
  const remaining = Math.max(0, VERIFICATION_FOLLOWER_GOAL - current);
  return {
    verified,
    current,
    goal: VERIFICATION_FOLLOWER_GOAL,
    percent,
    remaining,
  };
}

export function isFounderProfile(
  targetUid: string | undefined,
  founderUidFromConfig?: string,
  signedInFounderUid?: string
): boolean {
  if (!targetUid) return false;
  if (founderUidFromConfig && targetUid === founderUidFromConfig) return true;
  if (signedInFounderUid && targetUid === signedInFounderUid) return true;
  return false;
}

export type FeatureKind =
  | 'interactive_app'
  | 'leaderboard'
  | 'countdown'
  | 'embed_links'
  | 'feedback_box'
  | 'faq_guide';

export type FeaturePlacement = 'home_top' | 'sidebar' | 'nav_page' | 'floating_widget';

export type FeatureIconName =
  | 'Sparkles'
  | 'Trophy'
  | 'Clock'
  | 'MessageCircle'
  | 'BookOpen'
  | 'Link'
  | 'Gamepad2'
  | 'Zap'
  | 'Music'
  | 'Palette'
  | 'Sliders'
  | 'Star';

export interface FeatureItem {
  id: string;
  title: string;
  body: string;
  url: string;
}

export interface SiteFeature {
  id: string;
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
  createdBy: string;
  createdAtMs: number;
}

export interface FeatureSubmission {
  id: string;
  featureId: string;
  authorId: string;
  title: string;
  body: string;
  upvotesCount: number;
  createdAtMs: number;
}

export interface SiteConfigPatch {
  siteName?: string;
  accentColor?: string;
  welcomeBlurb?: string;
  announcementEnabled?: boolean;
  announcementTitle?: string;
  announcementBody?: string;
  addCommunities?: string[];
  showClipsTab?: boolean;
  showVideosTab?: boolean;
  showThreadsTab?: boolean;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
}

export const TOPIC_COMMUNITIES = DEFAULT_SITE_CONFIG.communities;

export const BANNER_PALETTE_PRESETS: Array<{ name: string; colorA: string; colorB: string }> = [
  { name: 'Solar Flare', colorA: '#FF5A1F', colorB: '#7C3AED' },
  { name: 'Cyber Tide', colorA: '#06B6D4', colorB: '#3B82F6' },
  { name: 'Rose Dusk', colorA: '#E11D48', colorB: '#F59E0B' },
  { name: 'Emerald Aurora', colorA: '#10B981', colorB: '#0F766E' },
  { name: 'Midnight Prism', colorA: '#6366F1', colorB: '#EC4899' },
  { name: 'Obsidian Gold', colorA: '#D97706', colorB: '#1E293B' },
];

export function hashUidSeed(uid: string): number {
  let h = 2166136261;
  for (let i = 0; i < uid.length; i += 1) {
    h ^= uid.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getUniqueBannerDefaults(uid: string): {
  bannerStyle: BannerStyle;
  bannerColorA: string;
  bannerColorB: string;
  bannerPattern: BannerPattern;
} {
  const seed = hashUidSeed(uid || 'suncheck');
  const styles: BannerStyle[] = ['mesh', 'aurora', 'grid', 'topo', 'minimal'];
  const patterns: BannerPattern[] = ['waves', 'dots', 'prism', 'horizon', 'none'];
  const palette = BANNER_PALETTE_PRESETS[seed % BANNER_PALETTE_PRESETS.length];
  return {
    bannerStyle: styles[(seed >> 3) % styles.length],
    bannerColorA: palette.colorA,
    bannerColorB: palette.colorB,
    bannerPattern: patterns[(seed >> 6) % patterns.length],
  };
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(num);
}

export function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestampMs).toLocaleDateString();
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function sanitizeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeSafeImageSrc(rawVal: string): string {
  const trimmed = rawVal.trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}
