import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BadgeCheck,
  Bookmark,
  Check,
  Film,
  Home,
  Image as ImageIcon,
  Link2,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareText,
  Moon,
  Palette,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  Upload,
  User as UserIcon,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  testConnection,
} from './lib/firebase';
import {
  applyPostEngagement,
  ensureUserAccount,
  removePost,
  saveSiteConfig,
  timestampToMs,
  toggleFollowCreator,
  updateMyProfile,
} from './lib/socialService';
import {
  BannerPattern,
  BannerStyle,
  DEFAULT_SITE_CONFIG,
  FeatureIconName,
  FeatureKind,
  FeaturePlacement,
  FeedFilter,
  formatCompactNumber,
  FOUNDER_EMAIL,
  getInitials,
  getUniqueBannerDefaults,
  getVerificationProgress,
  isFounderProfile,
  NavDestination,
  PostFormat,
  SiteConfig,
  SiteFeature,
  SocialPost,
  UserInteraction,
  UserProfile,
  VERIFICATION_FOLLOWER_GOAL,
} from './types/social';
import { Avatar } from './components/Avatar';
import { AvatarBannerStudioModal } from './components/AvatarBannerStudioModal';
import { ClipsReelView } from './components/ClipsReelView';
import { ComposerModal } from './components/ComposerModal';
import { CreatorProfileModal } from './components/CreatorProfileModal';
import { EditPostModal } from './components/EditPostModal';
import { FeatureIcon } from './components/FeatureIcon';
import { FeatureRenderer } from './components/FeatureRenderer';
import { FounderStudioModal } from './components/FounderStudioModal';
import { ScoreboardView } from './components/ScoreboardView';
import { SocialCard } from './components/SocialCard';
import { SuncheckLogo } from './components/SuncheckLogo';
import { ThreadDrawer } from './components/ThreadDrawer';
import { UserBadges } from './components/UserBadges';
import { UserBanner } from './components/UserBanner';
import { VideoTheaterModal } from './components/VideoTheaterModal';

const STORAGE_THEME_KEY = 'suncheck_theme_v1';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [signInPromptOpen, setSignInPromptOpen] = useState(false);

  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [siteConfigLoaded, setSiteConfigLoaded] = useState(false);
  const [features, setFeatures] = useState<SiteFeature[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [profilesById, setProfilesById] = useState<Record<string, UserProfile>>({});
  const [interactions, setInteractions] = useState<Record<string, UserInteraction>>({});
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const syncedFounderUidRef = useRef<string | null>(null);

  const [nav, setNav] = useState<NavDestination>('home');
  const [activeFeatureId, setActiveFeatureId] = useState<string | null>(null);
  const [openFloatingFeatureId, setOpenFloatingFeatureId] = useState<string | null>(null);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [selectedCommunity, setSelectedCommunity] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [activeTheaterId, setActiveTheaterId] = useState<string | null>(null);
  const [activeClipStartId, setActiveClipStartId] = useState<string | undefined>(undefined);

  const [composerOpen, setComposerOpen] = useState(false);
  const [composerInitialFormat, setComposerInitialFormat] = useState<PostFormat>('post');
  const [founderStudioOpen, setFounderStudioOpen] = useState(false);
  const [founderStudioInitialTab, setFounderStudioInitialTab] = useState<
    'ai' | 'features' | 'theme' | 'communities' | 'posts'
  >('ai');
  const [editingFeatureForStudio, setEditingFeatureForStudio] = useState<SiteFeature | null>(null);
  const [editingPost, setEditingPost] = useState<SocialPost | null>(null);
  const [appearanceStudioOpen, setAppearanceStudioOpen] = useState(false);
  const [appearanceStudioFocus, setAppearanceStudioFocus] = useState<'icon' | 'banner'>('icon');
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedSiteLink, setCopiedSiteLink] = useState(false);
  const [firestoreNotice, setFirestoreNotice] = useState<string | null>(null);

  const [profileTab, setProfileTab] = useState<'posts' | 'liked'>('posts');
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editHandle, setEditHandle] = useState('');
  const [editBio, setEditBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const handleCopySiteLink = async () => {
    const shareUrl = window.location.origin;
    let success = false;
    try {
      await navigator.clipboard.writeText(shareUrl);
      success = true;
    } catch {
      try {
        const el = document.createElement('textarea');
        el.value = shareUrl;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        success = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        success = false;
      }
    }
    if (success) {
      setCopiedSiteLink(true);
      window.setTimeout(() => setCopiedSiteLink(false), 2200);
    }
  };

  const isFounder = Boolean(
    firebaseUser?.email &&
      firebaseUser.emailVerified &&
      firebaseUser.email === FOUNDER_EMAIL
  );

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    const safeAccent = /^#[0-9a-fA-F]{6}$/.test(siteConfig.accentColor)
      ? siteConfig.accentColor
      : DEFAULT_SITE_CONFIG.accentColor;
    document.documentElement.style.setProperty('--suncheck-accent', safeAccent);
    const name = siteConfig.siteName || 'SUNCHECK';
    document.title = `${name} — Videos, Clips, Posts & Threads`;

    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) canonicalLink.setAttribute('href', canonicalUrl);
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', canonicalUrl);
    const ogImageUrl = `${window.location.origin}/og-card.jpg`;
    const ogImage = document.querySelector('meta[property="og:image"]');
    if (ogImage) ogImage.setAttribute('content', ogImageUrl);
    const twitterImage = document.querySelector('meta[name="twitter:image"]');
    if (twitterImage) twitterImage.setAttribute('content', ogImageUrl);
  }, [siteConfig.accentColor, siteConfig.siteName]);

  // Support SEO/shared deep links (?tab=videos|clips|threads|scoreboard, ?q=..., ?post=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (
      tabParam === 'videos' ||
      tabParam === 'clips' ||
      tabParam === 'threads' ||
      tabParam === 'scoreboard'
    ) {
      setNav(tabParam);
    }
    const qParam = params.get('q');
    if (qParam) {
      setSearchQuery(qParam.slice(0, 120));
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const postParam = params.get('post');
    if (!postParam || posts.length === 0) return;
    const target = posts.find((p) => p.id === postParam);
    if (!target) return;
    if (target.format === 'video') {
      setActiveTheaterId(target.id);
    } else if (target.format === 'clip') {
      setActiveClipStartId(target.id);
      setNav('clips');
    } else {
      setActiveThreadId(target.id);
    }
  }, [posts]);

  // Real Firebase Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const prof = await ensureUserAccount(user);
          setMyProfile(prof);
          setEditName(prof.displayName);
          setEditHandle(prof.handle);
          setEditBio(prof.bio);
          setSignInPromptOpen(false);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Unable to initialize user profile.');
        }
      } else {
        setMyProfile(null);
        setInteractions({});
        setFollowingIds(new Set());
        setFounderStudioOpen(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Publicly readable Firestore listeners (works before AND after login)
  useEffect(() => {
    if (!authReady) return;

    const unsubConfig = onSnapshot(
      doc(db, 'site_config', 'main'),
      (snap) => {
        setSiteConfigLoaded(true);
        if (!snap.exists()) {
          setSiteConfig(DEFAULT_SITE_CONFIG);
          return;
        }
        const data = snap.data();
        setSiteConfig({
          isPublic: Boolean(data.isPublic ?? true),
          siteName: String(data.siteName || DEFAULT_SITE_CONFIG.siteName),
          accentColor: String(data.accentColor || DEFAULT_SITE_CONFIG.accentColor),
          announcementEnabled: Boolean(data.announcementEnabled),
          announcementTitle: String(data.announcementTitle || ''),
          announcementBody: String(data.announcementBody || ''),
          welcomeBlurb: String(data.welcomeBlurb || DEFAULT_SITE_CONFIG.welcomeBlurb),
          pinnedPostId: String(data.pinnedPostId || ''),
          communities:
            Array.isArray(data.communities) && data.communities.length > 0
              ? data.communities.map(String)
              : DEFAULT_SITE_CONFIG.communities,
          showClipsTab: data.showClipsTab !== false,
          showVideosTab: data.showVideosTab !== false,
          showThreadsTab: data.showThreadsTab !== false,
          googleSiteVerification: String(data.googleSiteVerification || ''),
          bingSiteVerification: String(data.bingSiteVerification || ''),
          founderUid: String(data.founderUid || ''),
        });
      },
      () => {
        // If site_config/main hasn't been created yet by the founder, gracefully use defaults
        setSiteConfigLoaded(true);
        setSiteConfig(DEFAULT_SITE_CONFIG);
      }
    );

    const featuresQuery = isFounder
      ? query(collection(db, 'site_features'), limit(40))
      : query(collection(db, 'site_features'), where('enabled', '==', true), limit(30));

    const unsubFeatures = onSnapshot(
      featuresQuery,
      (snap) => {
        const list: SiteFeature[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            title: String(data.title || 'Custom Feature'),
            description: String(data.description || ''),
            kind: (data.kind || 'interactive_app') as FeatureKind,
            placement: (data.placement || 'nav_page') as FeaturePlacement,
            icon: (data.icon || 'Sparkles') as FeatureIconName,
            enabled: Boolean(data.enabled),
            sortOrder: Number(data.sortOrder ?? 0),
            htmlCode: String(data.htmlCode || ''),
            targetIso: String(data.targetIso || ''),
            ctaLabel: String(data.ctaLabel || ''),
            ctaUrl: String(data.ctaUrl || ''),
            items: Array.isArray(data.items)
              ? data.items.map((it: Record<string, unknown>, idx: number) => ({
                  id: String(it?.id || `item_${idx}`),
                  title: String(it?.title || ''),
                  body: String(it?.body || ''),
                  url: String(it?.url || ''),
                }))
              : [],
            createdBy: String(data.createdBy || ''),
            createdAtMs: timestampToMs(data.createdAt),
          };
        });
        list.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAtMs - b.createdAtMs);
        setFeatures(list);
      },
      (err) => {
        console.warn('site_features listener warning:', err);
        setFirestoreNotice('Some custom features could not be loaded right now.');
      }
    );

    const postsQuery = isFounder
      ? query(collection(db, 'posts'), limit(80))
      : query(collection(db, 'posts'), where('visibility', '==', 'public'), limit(50));

    const unsubPosts = onSnapshot(
      postsQuery,
      (snap) => {
        const list: SocialPost[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            format: (data.format || 'post') as PostFormat,
            visibility: data.visibility === 'private' ? 'private' : 'public',
            authorId: String(data.authorId || ''),
            title: String(data.title || ''),
            body: String(data.body || ''),
            community: String(data.community || ''),
            mediaUrl: String(data.mediaUrl || ''),
            mediaType: (data.mediaType || 'none') as 'none' | 'image' | 'video',
            audioTrack: String(data.audioTrack || ''),
            pollQuestion: String(data.pollQuestion || ''),
            pollOptions: Array.isArray(data.pollOptions) ? data.pollOptions : [],
            likesCount: Number(data.likesCount ?? 0),
            upvotesCount: Number(data.upvotesCount ?? 1),
            repostsCount: Number(data.repostsCount ?? 0),
            commentsCount: Number(data.commentsCount ?? 0),
            createdAtMs: timestampToMs(data.createdAt),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setPosts(list);
      },
      (err) => {
        console.warn('posts listener warning:', err);
        setFirestoreNotice('Unable to sync live posts right now.');
      }
    );

    const profilesQuery = query(
      collection(db, 'profiles'),
      where('isPublic', '==', true),
      limit(50)
    );
    const unsubProfiles = onSnapshot(
      profilesQuery,
      (snap) => {
        const map: Record<string, UserProfile> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          const pUid = String(data.uid || d.id);
          const defaults = getUniqueBannerDefaults(pUid);
          map[pUid] = {
            uid: pUid,
            displayName: String(data.displayName || 'Creator'),
            handle: String(data.handle || '@creator'),
            bio: String(data.bio || ''),
            avatarUrl: String(data.avatarUrl || ''),
            accentColor: String(data.accentColor || '#FF5A1F'),
            bannerUrl: String(data.bannerUrl || ''),
            bannerStyle: (data.bannerStyle || defaults.bannerStyle) as BannerStyle,
            bannerColorA: String(data.bannerColorA || defaults.bannerColorA),
            bannerColorB: String(data.bannerColorB || defaults.bannerColorB),
            bannerPattern: (data.bannerPattern || defaults.bannerPattern) as BannerPattern,
            bannerTagline: String(data.bannerTagline || ''),
            bannerBadge: String(data.bannerBadge || ''),
            isPublic: Boolean(data.isPublic),
            followersCount: Number(data.followersCount ?? 0),
            followingCount: Number(data.followingCount ?? 0),
            createdAtMs: timestampToMs(data.createdAt),
          };
        });
        setProfilesById(map);
        if (firebaseUser?.uid && map[firebaseUser.uid]) {
          setMyProfile(map[firebaseUser.uid]);
        }
      },
      (err) => {
        console.warn('profiles listener warning:', err);
      }
    );

    return () => {
      unsubConfig();
      unsubFeatures();
      unsubPosts();
      unsubProfiles();
    };
  }, [authReady, isFounder, firebaseUser?.uid]);

  // Ensure the verified Founder UID is persisted publicly in site_config/main so all visitors see the Founder badge
  useEffect(() => {
    if (!siteConfigLoaded || !isFounder || !myProfile?.uid) return;
    if (siteConfig.founderUid === myProfile.uid) return;
    if (syncedFounderUidRef.current === myProfile.uid) return;
    syncedFounderUidRef.current = myProfile.uid;
    saveSiteConfig(myProfile.uid, {
      ...siteConfig,
      founderUid: myProfile.uid,
    }).catch(() => {
      syncedFounderUidRef.current = null;
    });
  }, [siteConfigLoaded, isFounder, myProfile?.uid, siteConfig]);

  const effectiveFounderUid = siteConfig.founderUid || (isFounder ? myProfile?.uid : undefined);

  // Authenticated User-Scoped Listeners
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid || !myProfile) return;

    const interQuery = query(collection(db, 'profiles', uid, 'interactions'), limit(100));
    const unsubInteractions = onSnapshot(
      interQuery,
      (snap) => {
        const map: Record<string, UserInteraction> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          const postId = String(data.postId || d.id);
          map[postId] = {
            userId: String(data.userId || uid),
            postId,
            liked: Boolean(data.liked),
            vote: (data.vote ?? 0) as -1 | 0 | 1,
            reposted: Boolean(data.reposted),
            bookmarked: Boolean(data.bookmarked),
            pollOptionId: String(data.pollOptionId || ''),
          };
        });
        setInteractions(map);
      },
      (err) => {
        console.warn('interactions listener warning:', err);
      }
    );

    const followQuery = query(collection(db, 'profiles', uid, 'following'), limit(100));
    const unsubFollowing = onSnapshot(
      followQuery,
      (snap) => {
        const nextSet = new Set<string>();
        snap.docs.forEach((d) => nextSet.add(d.id));
        setFollowingIds(nextSet);
      },
      (err) => {
        console.warn('following listener warning:', err);
      }
    );

    return () => {
      unsubInteractions();
      unsubFollowing();
    };
  }, [authReady, uid, myProfile?.uid]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setSignInPromptOpen(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    if (nav === 'saved' || nav === 'profile') setNav('home');
  };

  const requireAuth = () => {
    setAuthError(null);
    setSignInPromptOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || savingProfile) return;
    setSavingProfile(true);
    try {
      await updateMyProfile(uid, {
        displayName: editName,
        handle: editHandle,
        bio: editBio,
      });
      setEditingProfile(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const openComposer = (format: PostFormat = 'post') => {
    if (!myProfile) {
      requireAuth();
      return;
    }
    setComposerInitialFormat(format);
    setComposerOpen(true);
  };

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = posts.filter((post) => {
      if (post.visibility === 'private' && !isFounder && post.authorId !== uid) return false;
      const author = profilesById[post.authorId];
      if (selectedCommunity && post.community !== selectedCommunity) return false;
      if (nav === 'saved' && !interactions[post.id]?.bookmarked) return false;
      if (nav === 'threads' && post.format !== 'thread') return false;
      if (nav === 'videos' && post.format !== 'video') return false;
      if (nav === 'profile') {
        if (!uid) return false;
        if (profileTab === 'posts' && post.authorId !== uid) return false;
        if (profileTab === 'liked' && !interactions[post.id]?.liked) return false;
      }
      if (nav === 'home') {
        if (feedFilter === 'following' && (!uid || (!followingIds.has(post.authorId) && post.authorId !== uid))) {
          return false;
        }
        if (feedFilter !== 'all' && feedFilter !== 'following' && post.format !== feedFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${post.title} ${post.body} ${post.community} ${author?.displayName || ''} ${author?.handle || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (siteConfig.pinnedPostId && nav === 'home' && feedFilter === 'all' && !selectedCommunity && !q) {
      const pinnedIdx = list.findIndex((p) => p.id === siteConfig.pinnedPostId);
      if (pinnedIdx > 0) {
        const [pinned] = list.splice(pinnedIdx, 1);
        list.unshift(pinned);
      }
    }

    return list;
  }, [
    posts,
    isFounder,
    uid,
    profilesById,
    selectedCommunity,
    nav,
    interactions,
    profileTab,
    feedFilter,
    followingIds,
    searchQuery,
    siteConfig.pinnedPostId,
  ]);

  const clipsList = useMemo(
    () => posts.filter((p) => p.format === 'clip' && p.visibility === 'public'),
    [posts]
  );
  const otherRegisteredCreators = useMemo(
    () => Object.values(profilesById).filter((p) => p.uid !== uid),
    [profilesById, uid]
  );

  const communityCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of siteConfig.communities) counts[c] = 0;
    for (const p of posts) {
      if (p.visibility === 'public' && p.community) {
        counts[p.community] = (counts[p.community] || 0) + 1;
      }
    }
    return counts;
  }, [posts, siteConfig.communities]);

  const activeThreadPost = useMemo(
    () => posts.find((p) => p.id === activeThreadId) || null,
    [posts, activeThreadId]
  );
  const activeTheaterPost = useMemo(
    () => posts.find((p) => p.id === activeTheaterId) || null,
    [posts, activeTheaterId]
  );

  const activeFeature = useMemo(
    () => features.find((f) => f.id === activeFeatureId && (f.enabled || isFounder)) || null,
    [features, activeFeatureId, isFounder]
  );

  const enabledFeatures = useMemo(() => features.filter((f) => f.enabled), [features]);
  const navPageFeatures = useMemo(
    () => enabledFeatures.filter((f) => f.placement === 'nav_page'),
    [enabledFeatures]
  );
  const homeTopFeatures = useMemo(
    () => enabledFeatures.filter((f) => f.placement === 'home_top'),
    [enabledFeatures]
  );
  const sidebarFeatures = useMemo(
    () => enabledFeatures.filter((f) => f.placement === 'sidebar'),
    [enabledFeatures]
  );
  const floatingFeatures = useMemo(
    () => enabledFeatures.filter((f) => f.placement === 'floating_widget'),
    [enabledFeatures]
  );
  const openFloatingFeature = useMemo(
    () => floatingFeatures.find((f) => f.id === openFloatingFeatureId) || null,
    [floatingFeatures, openFloatingFeatureId]
  );

  const openFounderStudio = (
    tab: 'ai' | 'features' | 'theme' | 'communities' | 'posts' = 'ai',
    editFeature: SiteFeature | null = null
  ) => {
    setFounderStudioInitialTab(tab);
    setEditingFeatureForStudio(editFeature);
    setFounderStudioOpen(true);
  };

  const openAppearanceStudio = (focus: 'icon' | 'banner' = 'icon') => {
    if (!myProfile) {
      requireAuth();
      return;
    }
    setAppearanceStudioFocus(focus);
    setAppearanceStudioOpen(true);
  };

  const selectedCreator = useMemo(
    () => (selectedCreatorId ? profilesById[selectedCreatorId] || null : null),
    [selectedCreatorId, profilesById]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] dark:bg-[#0B0D12] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <SuncheckLogo siteName={siteConfig.siteName} accentColor={siteConfig.accentColor} />
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading {siteConfig.siteName}...</p>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: NavDestination;
    label: string;
    icon: React.FC<{ className?: string }>;
    requiresAuth?: boolean;
    hidden?: boolean;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'clips', label: 'Clips', icon: Film, hidden: !siteConfig.showClipsTab },
    { id: 'videos', label: 'Videos', icon: Video, hidden: !siteConfig.showVideosTab },
    { id: 'threads', label: 'Threads', icon: MessageSquareText, hidden: !siteConfig.showThreadsTab },
    { id: 'scoreboard', label: 'Scoreboard', icon: Trophy },
    { id: 'saved', label: 'Saved', icon: Bookmark, requiresAuth: true },
    { id: 'profile', label: 'Profile', icon: UserIcon, requiresAuth: true },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFB] dark:bg-[#0B0D12] text-slate-900 dark:text-slate-100">
      {/* Mobile Compact Sticky Top Bar */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/90 dark:bg-[#131720]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setNav('home');
            setSelectedCommunity(null);
          }}
          className="flex items-center"
        >
          <SuncheckLogo siteName={siteConfig.siteName} accentColor={siteConfig.accentColor} />
        </button>

        <div className="flex items-center gap-1">
          {isFounder && (
            <button
              type="button"
              onClick={() => openFounderStudio('ai')}
              aria-label="Open Founder Builder Studio"
              className="min-h-[38px] px-2.5 rounded-xl bg-[var(--suncheck-accent)]/12 text-[var(--suncheck-accent)] text-xs font-semibold flex items-center gap-1"
            >
              <Wand2 className="w-4 h-4" />
              <span>Build</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setNav('scoreboard');
              setActiveFeatureId(null);
            }}
            aria-label="Open User Ranking Scoreboard"
            title="Scoreboard"
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
              nav === 'scoreboard'
                ? 'bg-[var(--suncheck-accent)]/15 text-[var(--suncheck-accent)]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Trophy className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleCopySiteLink}
            aria-label={copiedSiteLink ? 'Link copied' : 'Copy website link'}
            title={copiedSiteLink ? 'Link copied!' : 'Copy website link'}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {copiedSiteLink ? (
              <Check className="w-5 h-5 text-emerald-500" />
            ) : (
              <Link2 className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileSearchOpen((o) => !o)}
            aria-label="Toggle search"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          {myProfile ? (
            <button
              type="button"
              onClick={() => setNav('profile')}
              aria-label="Open profile"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <Avatar
                src={myProfile.avatarUrl}
                name={myProfile.displayName}
                initials={getInitials(myProfile.displayName)}
                accentColor={myProfile.accentColor}
                size="xs"
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={requireAuth}
              className="min-h-[36px] px-3 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {mobileSearchOpen && (
        <div className="md:hidden px-4 py-2.5 bg-white dark:bg-[#131720] border-b border-slate-200 dark:border-slate-800">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search videos, clips, threads..."
              className="w-full min-h-[40px] pl-9 pr-8 rounded-xl bg-slate-100 dark:bg-[#0B0D12] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Desktop 3-Column Layout */}
      <div className="max-w-[1380px] mx-auto flex justify-center gap-6 px-0 sm:px-4 lg:px-6">
        <aside className="hidden md:flex flex-col justify-between sticky top-0 h-screen w-[220px] lg:w-[248px] shrink-0 py-6 pr-2">
          <div className="flex flex-col gap-5">
            <button
              type="button"
              onClick={() => {
                setNav('home');
                setSelectedCommunity(null);
              }}
              className="px-3 text-left"
            >
              <SuncheckLogo siteName={siteConfig.siteName} accentColor={siteConfig.accentColor} />
            </button>

            <nav className="flex flex-col gap-1 overflow-y-auto no-scrollbar" aria-label="Main navigation">
              {navItems.map(({ id, label, icon: Icon, requiresAuth, hidden }) => {
                if (hidden || (requiresAuth && !myProfile)) return null;
                const active = nav === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setNav(id);
                      setActiveFeatureId(null);
                      if (id !== 'threads') setSelectedCommunity(null);
                    }}
                    className={`min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3.5 text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}

              {navPageFeatures.map((feat) => {
                const active = nav === 'feature' && activeFeatureId === feat.id;
                return (
                  <button
                    key={feat.id}
                    type="button"
                    onClick={() => {
                      setNav('feature');
                      setActiveFeatureId(feat.id);
                      setSelectedCommunity(null);
                    }}
                    className={`min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3.5 text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <FeatureIcon name={feat.icon} className="w-5 h-5 shrink-0 text-[var(--suncheck-accent)]" />
                    <span className="truncate">{feat.title}</span>
                  </button>
                );
              })}

              {isFounder && (
                <button
                  type="button"
                  onClick={() => openFounderStudio('ai')}
                  className="mt-1 min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3 text-[14px] font-semibold text-[var(--suncheck-accent)] bg-[var(--suncheck-accent)]/10 hover:bg-[var(--suncheck-accent)]/15 transition-colors whitespace-nowrap shrink-0"
                >
                  <Wand2 className="w-5 h-5 shrink-0" />
                  <span>Feature Builder</span>
                </button>
              )}
            </nav>

            <button
              type="button"
              onClick={() => openComposer('post')}
              className="min-h-[48px] px-5 rounded-2xl bg-[var(--suncheck-accent)] hover:opacity-90 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus className="w-5 h-5" />
              <span>Create Post</span>
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleCopySiteLink}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-[var(--suncheck-accent)] transition-colors"
            >
              <span>{copiedSiteLink ? 'Link Copied!' : 'Copy Site Link'}</span>
              {copiedSiteLink ? (
                <Check className="w-4 h-4 text-emerald-500" />
              ) : (
                <Link2 className="w-4 h-4 text-[var(--suncheck-accent)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <span>{darkMode ? 'Dark Mode' : 'Light Mode'}</span>
              {darkMode ? <Sun className="w-4 h-4 text-[var(--suncheck-accent)]" /> : <Moon className="w-4 h-4" />}
            </button>

            {myProfile ? (
              <div className="p-2.5 rounded-2xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setNav('profile')}
                    className="flex items-center gap-2.5 min-w-0 text-left"
                  >
                    <Avatar
                      src={myProfile.avatarUrl}
                      name={myProfile.displayName}
                      initials={getInitials(myProfile.displayName)}
                      accentColor={myProfile.accentColor}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 flex-wrap">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {myProfile.displayName}
                        </p>
                        <UserBadges
                          isFounder={isFounder}
                          followersCount={myProfile.followersCount}
                          size="xs"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {myProfile.handle}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title="Sign out"
                    aria-label="Sign out"
                    className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => openAppearanceStudio('icon')}
                  className="w-full min-h-[34px] px-2.5 rounded-xl bg-slate-100 dark:bg-[#0B0D12] hover:bg-[var(--suncheck-accent)]/12 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:text-[var(--suncheck-accent)] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Palette className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                  <span>Icon &amp; Banner Bar</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={requireAuth}
                className="min-h-[44px] px-4 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[var(--suncheck-accent)] dark:hover:bg-[var(--suncheck-accent)] dark:hover:text-white transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        </aside>

        {/* Center Main Stream */}
        <main
          className={`flex-1 min-w-0 pb-24 md:pb-12 pt-4 sm:pt-6 px-3 sm:px-0 ${
            nav === 'videos' ? 'max-w-[820px]' : 'max-w-[680px]'
          }`}
        >
          {firestoreNotice && (
            <div className="mb-4 px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2 text-xs text-amber-700 dark:text-amber-300">
              <span>{firestoreNotice}</span>
              <button
                type="button"
                onClick={() => setFirestoreNotice(null)}
                aria-label="Dismiss notice"
                className="p-1 hover:opacity-75"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Founder Site Announcement Banner */}
          {siteConfig.announcementEnabled &&
            (siteConfig.announcementTitle || siteConfig.announcementBody) && (
              <div className="mb-4 p-4 rounded-2xl bg-[var(--suncheck-accent)]/10 border border-[var(--suncheck-accent)]/25 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Megaphone className="w-5 h-5 text-[var(--suncheck-accent)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    {siteConfig.announcementTitle && (
                      <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {siteConfig.announcementTitle}
                      </p>
                    )}
                    {siteConfig.announcementBody && (
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 mt-0.5 whitespace-pre-line">
                        {siteConfig.announcementBody}
                      </p>
                    )}
                  </div>
                </div>
                {isFounder && (
                  <button
                    type="button"
                    onClick={() => openFounderStudio('theme')}
                    className="text-xs font-semibold text-[var(--suncheck-accent)] hover:underline shrink-0"
                  >
                    Edit
                  </button>
                )}
              </div>
            )}

          {/* Mobile Strip for Founder-Added Custom Nav Pages */}
          {navPageFeatures.length > 0 && (
            <div className="md:hidden mb-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {navPageFeatures.map((feat) => {
                const active = nav === 'feature' && activeFeatureId === feat.id;
                return (
                  <button
                    key={feat.id}
                    type="button"
                    onClick={() => {
                      setNav('feature');
                      setActiveFeatureId(feat.id);
                    }}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[var(--suncheck-accent)] text-white'
                        : 'bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <FeatureIcon name={feat.icon} className="w-3.5 h-3.5" />
                    <span>{feat.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Logged-out Guest Welcome Strip */}
          {!myProfile && (
            <div className="mb-4 p-4 rounded-2xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {siteConfig.siteName}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {siteConfig.welcomeBlurb}
                </p>
              </div>
              <button
                type="button"
                onClick={requireAuth}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
              >
                Sign in to Post &amp; Reply
              </button>
            </div>
          )}

          {selectedCommunity && (
            <div className="mb-4 px-4 py-3 rounded-2xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <p className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                {selectedCommunity}
              </p>
              <button
                type="button"
                onClick={() => setSelectedCommunity(null)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
              >
                All communities
              </button>
            </div>
          )}

          {nav === 'clips' && (
            <ClipsReelView
              clips={clipsList}
              profilesById={profilesById}
              currentUid={myProfile?.uid}
              founderUid={effectiveFounderUid}
              interactions={interactions}
              followingIds={followingIds}
              initialClipId={activeClipStartId}
              onRequireAuth={requireAuth}
              onToggleFollow={(targetUid) =>
                myProfile &&
                toggleFollowCreator({
                  myUid: myProfile.uid,
                  targetUid,
                  currentlyFollowing: followingIds.has(targetUid),
                })
              }
              onLike={(post) =>
                myProfile &&
                applyPostEngagement({
                  uid: myProfile.uid,
                  post,
                  currentInteraction: interactions[post.id],
                  action: { type: 'like' },
                })
              }
              onBookmark={(post) =>
                myProfile &&
                applyPostEngagement({
                  uid: myProfile.uid,
                  post,
                  currentInteraction: interactions[post.id],
                  action: { type: 'bookmark' },
                })
              }
              onOpenComments={(post) => setActiveThreadId(post.id)}
              onCreateClip={() => openComposer('clip')}
            />
          )}

          {nav === 'videos' && (
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-50">
                    Videos
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Long-form video uploads and discussion threads
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openComposer('video')}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
                >
                  Upload Video
                </button>
              </div>

              {filteredPosts.length === 0 ? (
                <div className="py-16 px-6 text-center bg-white dark:bg-[#131720] rounded-2xl border border-slate-200 dark:border-slate-800">
                  <Video className="w-10 h-10 mx-auto text-slate-400 mb-3" />
                  <p className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
                    No videos uploaded yet
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Publish the first video to start the watch feed.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredPosts.map((video) => {
                    const author = profilesById[video.authorId];
                    const authorName = author?.displayName || 'Creator';
                    return (
                      <div
                        key={video.id}
                        onClick={() => setActiveTheaterId(video.id)}
                        className="group bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden cursor-pointer hover:border-[var(--suncheck-accent)]/60 transition-colors flex flex-col"
                      >
                        <div className="relative aspect-video bg-black overflow-hidden">
                          {video.mediaUrl && video.mediaType === 'video' ? (
                            <video
                              src={video.mediaUrl}
                              preload="metadata"
                              className="w-full h-full object-cover"
                            />
                          ) : video.mediaUrl ? (
                            <img
                              src={video.mediaUrl}
                              alt={video.title || 'Video cover'}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/70">
                              <Video className="w-10 h-10" />
                            </div>
                          )}
                        </div>
                        <div className="p-4 flex gap-3">
                          <Avatar
                            src={author?.avatarUrl}
                            name={authorName}
                            initials={getInitials(authorName)}
                            accentColor={author?.accentColor || '#FF5A1F'}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <h3 className="font-display font-bold text-sm leading-snug text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-[var(--suncheck-accent)] transition-colors">
                              {video.title || 'Untitled Video'}
                            </h3>
                            <div className="mt-1 flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                              <span>{authorName}</span>
                              <UserBadges
                                isFounder={isFounderProfile(video.authorId, effectiveFounderUid)}
                                followersCount={author?.followersCount}
                                size="xs"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {nav === 'threads' && (
            <div className="flex flex-col gap-4 mb-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-50">
                    Threads
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Community discussions with collapsible nested replies
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openComposer('thread')}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
                >
                  New Thread
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCommunity(null)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    !selectedCommunity
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  All Threads
                </button>
                {siteConfig.communities.map((slug) => (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => setSelectedCommunity(selectedCommunity === slug ? null : slug)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      selectedCommunity === slug
                        ? 'bg-[var(--suncheck-accent)] text-white'
                        : 'bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {slug}
                  </button>
                ))}
              </div>
            </div>
          )}

          {nav === 'saved' && (
            <div className="mb-4">
              <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-50">
                Saved Bookmarks
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Your bookmarked videos, clips, posts, and threads
              </p>
            </div>
          )}

          {nav === 'profile' && myProfile && (
            <div className="mb-5 bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              {/* Unique Personal User Banner */}
              <UserBanner profile={myProfile} heightClass="h-36 sm:h-44">
                <button
                  type="button"
                  onClick={() => openAppearanceStudio('banner')}
                  className="absolute bottom-3 right-3 min-h-[34px] px-3 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Customize Banner</span>
                </button>
              </UserBanner>

              <div className="px-4 sm:px-5 pb-5">
                <div className="-mt-10 relative flex items-end justify-between gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openAppearanceStudio('icon')}
                    title="Change user icon"
                    className="group relative rounded-full p-1.5 bg-white dark:bg-[#131720] shadow-lg"
                  >
                    <Avatar
                      src={myProfile.avatarUrl}
                      name={myProfile.displayName}
                      initials={getInitials(myProfile.displayName)}
                      accentColor={myProfile.accentColor}
                      size="xl"
                    />
                    <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-[var(--suncheck-accent)] text-white flex items-center justify-center shadow ring-2 ring-white dark:ring-[#131720] group-hover:scale-105 transition-transform">
                      <ImageIcon className="w-3.5 h-3.5" />
                    </span>
                  </button>

                  <div className="flex items-center gap-2 flex-wrap pt-2">
                    {isFounder && (
                      <button
                        type="button"
                        onClick={() => openFounderStudio('ai')}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[var(--suncheck-accent)]/12 text-[var(--suncheck-accent)] text-xs font-semibold flex items-center gap-1.5"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Founder Studio</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCopySiteLink}
                      className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 hover:border-[var(--suncheck-accent)] transition-colors"
                    >
                      {copiedSiteLink ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditName(myProfile.displayName);
                        setEditHandle(myProfile.handle);
                        setEditBio(myProfile.bio);
                        setEditingProfile((v) => !v);
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {editingProfile ? 'Cancel' : 'Edit Info'}
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50">
                      {myProfile.displayName}
                    </h1>
                    <UserBadges
                      isFounder={isFounder}
                      followersCount={myProfile.followersCount}
                      size="md"
                      showVerifiedText
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{myProfile.handle}</p>
                  {myProfile.bio && (
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 max-w-lg">
                      {myProfile.bio}
                    </p>
                  )}
                </div>

                {/* 100K Follower Verification Status Card */}
                {(() => {
                  const verif = getVerificationProgress(myProfile.followersCount);
                  return (
                    <div className="mt-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          <BadgeCheck
                            className={`w-4 h-4 ${verif.verified ? 'text-sky-500' : 'text-slate-400'}`}
                          />
                          <span>
                            {verif.verified
                              ? 'Verified Creator (100K+ Followers Unlocked)'
                              : 'Creator Verification (100K Followers Goal)'}
                          </span>
                        </span>
                        <span className="font-bold tabular-nums text-slate-700 dark:text-slate-200">
                          {formatCompactNumber(verif.current)} /{' '}
                          {formatCompactNumber(VERIFICATION_FOLLOWER_GOAL)} ({verif.percent}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            verif.verified ? 'bg-sky-500' : 'bg-[var(--suncheck-accent)]'
                          }`}
                          style={{ width: `${verif.percent}%` }}
                        />
                      </div>
                      {!verif.verified && (
                        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {formatCompactNumber(verif.remaining)} more followers needed to earn the
                          Verified badge across posts, clips, comments, and the Scoreboard.
                        </p>
                      )}
                    </div>
                  );
                })()}

                {/* Fully Coded Icon & Banner Customization Bar */}
                <div className="mt-4 p-3 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Icon &amp; Banner Customization Bar
                    </span>
                    <button
                      type="button"
                      onClick={() => openAppearanceStudio('icon')}
                      className="text-xs font-semibold text-[var(--suncheck-accent)] hover:underline"
                    >
                      Open Full Studio
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => openAppearanceStudio('icon')}
                      className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 hover:border-[var(--suncheck-accent)] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                      <span>Gallery Photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAppearanceStudio('icon')}
                      className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 hover:border-[var(--suncheck-accent)] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                      <span>AI Generator</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAppearanceStudio('icon')}
                      className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 hover:border-[var(--suncheck-accent)] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                      <span>Popular Icons</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAppearanceStudio('banner')}
                      className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 hover:border-[var(--suncheck-accent)] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Palette className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                      <span>Unique Banner</span>
                    </button>
                  </div>
                </div>

                {editingProfile && (
                  <form
                    onSubmit={handleSaveProfile}
                    className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        maxLength={60}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Display name"
                        className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm"
                      />
                      <input
                        type="text"
                        maxLength={31}
                        value={editHandle}
                        onChange={(e) => setEditHandle(e.target.value)}
                        placeholder="@handle"
                        className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 text-sm"
                      />
                    </div>
                    <textarea
                      rows={2}
                      maxLength={280}
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                      placeholder="Write a short bio..."
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="self-end min-h-[38px] px-4 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-semibold"
                    >
                      {savingProfile ? 'Saving...' : 'Save Changes'}
                    </button>
                  </form>
                )}

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    <span>
                      <strong className="text-slate-900 dark:text-white">{followingIds.size}</strong> Following
                    </span>
                    <span>
                      <strong className="text-slate-900 dark:text-white">
                        {formatCompactNumber(myProfile.followersCount)}
                      </strong>{' '}
                      Followers
                    </span>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setProfileTab('posts')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        profileTab === 'posts'
                          ? 'bg-white dark:bg-[#1E2433] text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      My Posts
                    </button>
                    <button
                      type="button"
                      onClick={() => setProfileTab('liked')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        profileTab === 'liked'
                          ? 'bg-white dark:bg-[#1E2433] text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Liked
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {nav === 'home' && (
            <div className="flex flex-col gap-3.5 mb-4">
              {myProfile && (
                <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openAppearanceStudio('icon')}
                      title="Customize Icon & Banner"
                      className="shrink-0 rounded-full"
                    >
                      <Avatar
                        src={myProfile.avatarUrl}
                        name={myProfile.displayName}
                        initials={getInitials(myProfile.displayName)}
                        accentColor={myProfile.accentColor}
                        size="sm"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => openComposer('post')}
                      className="flex-1 min-h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-[#0B0D12] hover:bg-slate-200/70 dark:hover:bg-slate-800/80 text-left text-sm text-slate-500 dark:text-slate-400 transition-colors"
                    >
                      Share a post, start a thread, or upload a clip...
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 overflow-x-auto no-scrollbar">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openComposer('video')}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Video className="w-4 h-4 text-rose-500" />
                        <span>Video</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openComposer('clip')}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Film className="w-4 h-4 text-sky-500" />
                        <span>Clip</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openComposer('thread')}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <MessageSquareText className="w-4 h-4 text-[var(--suncheck-accent)]" />
                        <span>Thread</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openAppearanceStudio('icon')}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Palette className="w-4 h-4 text-[var(--suncheck-accent)]" />
                        <span>Icon &amp; Banner</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => openComposer('post')}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Post
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-[#131720] rounded-2xl overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'For You' },
                    ...(myProfile ? [{ id: 'following' as FeedFilter, label: 'Following' }] : []),
                    { id: 'video', label: 'Videos' },
                    { id: 'clip', label: 'Clips' },
                    { id: 'post', label: 'Posts' },
                    { id: 'thread', label: 'Threads' },
                  ] as Array<{ id: FeedFilter; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFeedFilter(tab.id)}
                    className={`min-h-[38px] flex-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      feedFilter === tab.id
                        ? 'bg-white dark:bg-[#222836] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {nav === 'feature' && activeFeature && (
            <div className="flex flex-col gap-4">
              <FeatureRenderer
                feature={activeFeature}
                variant="page"
                darkMode={darkMode}
                accentColor={siteConfig.accentColor}
                posts={posts}
                profilesById={profilesById}
                currentUid={myProfile?.uid}
                isFounder={isFounder}
                onRequireAuth={requireAuth}
                onEditFeature={(f) => openFounderStudio('features', f)}
                onOpenPost={(p) =>
                  p.format === 'video' ? setActiveTheaterId(p.id) : setActiveThreadId(p.id)
                }
              />
            </div>
          )}

          {nav === 'home' && homeTopFeatures.length > 0 && (
            <div className="flex flex-col gap-3.5 mb-4">
              {homeTopFeatures.map((feat) => (
                <FeatureRenderer
                  key={feat.id}
                  feature={feat}
                  variant="card"
                  darkMode={darkMode}
                  accentColor={siteConfig.accentColor}
                  posts={posts}
                  profilesById={profilesById}
                  currentUid={myProfile?.uid}
                  isFounder={isFounder}
                  onRequireAuth={requireAuth}
                  onEditFeature={(f) => openFounderStudio('features', f)}
                  onOpenPost={(p) =>
                    p.format === 'video' ? setActiveTheaterId(p.id) : setActiveThreadId(p.id)
                  }
                />
              ))}
            </div>
          )}

          {nav === 'scoreboard' && (
            <ScoreboardView
              profilesById={profilesById}
              posts={posts}
              currentUid={myProfile?.uid}
              founderUid={effectiveFounderUid}
              followingIds={followingIds}
              onRequireAuth={requireAuth}
              onToggleFollow={(targetUid) =>
                myProfile &&
                toggleFollowCreator({
                  myUid: myProfile.uid,
                  targetUid,
                  currentlyFollowing: followingIds.has(targetUid),
                })
              }
              onOpenCreator={(authorId) => setSelectedCreatorId(authorId)}
            />
          )}

          {nav !== 'clips' && nav !== 'videos' && nav !== 'feature' && nav !== 'scoreboard' && (
            <div className="flex flex-col gap-4">
              {filteredPosts.length === 0 ? (
                <div className="py-16 px-6 text-center bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl">
                  <p className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
                    {posts.length === 0 ? 'SUNCHECK is live' : 'No matching posts'}
                  </p>
                  <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    {posts.length === 0
                      ? myProfile
                        ? 'Publish your first post, thread, clip, or video to get started.'
                        : 'No public posts have been published yet. Sign in to post first.'
                      : 'Try clearing your filter or search query.'}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      posts.length === 0
                        ? openComposer('post')
                        : (() => {
                            setSearchQuery('');
                            setSelectedCommunity(null);
                            setNav('home');
                            setFeedFilter('all');
                          })()
                    }
                    className="mt-5 min-h-[42px] px-5 py-2 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 text-white text-xs font-semibold transition-opacity"
                  >
                    {posts.length === 0
                      ? myProfile
                        ? 'Create First Post'
                        : 'Sign in to Post'
                      : 'Show All Posts'}
                  </button>
                </div>
              ) : (
                filteredPosts.map((post) => (
                  <SocialCard
                    key={post.id}
                    post={post}
                    author={profilesById[post.authorId]}
                    currentUid={myProfile?.uid}
                    isFounder={isFounder}
                    founderUid={effectiveFounderUid}
                    isPinned={siteConfig.pinnedPostId === post.id}
                    interaction={interactions[post.id]}
                    isFollowing={followingIds.has(post.authorId)}
                    onRequireAuth={requireAuth}
                    onToggleFollow={(targetUid) =>
                      myProfile &&
                      toggleFollowCreator({
                        myUid: myProfile.uid,
                        targetUid,
                        currentlyFollowing: followingIds.has(targetUid),
                      })
                    }
                    onLike={(p) =>
                      myProfile &&
                      applyPostEngagement({
                        uid: myProfile.uid,
                        post: p,
                        currentInteraction: interactions[p.id],
                        action: { type: 'like' },
                      })
                    }
                    onUpvote={(p, delta) =>
                      myProfile &&
                      applyPostEngagement({
                        uid: myProfile.uid,
                        post: p,
                        currentInteraction: interactions[p.id],
                        action: { type: 'upvote', delta },
                      })
                    }
                    onRepost={(p) =>
                      myProfile &&
                      applyPostEngagement({
                        uid: myProfile.uid,
                        post: p,
                        currentInteraction: interactions[p.id],
                        action: { type: 'repost' },
                      })
                    }
                    onBookmark={(p) =>
                      myProfile &&
                      applyPostEngagement({
                        uid: myProfile.uid,
                        post: p,
                        currentInteraction: interactions[p.id],
                        action: { type: 'bookmark' },
                      })
                    }
                    onVotePoll={(p, optionId) =>
                      myProfile &&
                      applyPostEngagement({
                        uid: myProfile.uid,
                        post: p,
                        currentInteraction: interactions[p.id],
                        action: { type: 'poll', optionId },
                      })
                    }
                    onEditPost={(p) => setEditingPost(p)}
                    onDeletePost={(id) => removePost(id)}
                    onOpenThread={(p) => setActiveThreadId(p.id)}
                    onOpenVideoTheater={(p) => setActiveTheaterId(p.id)}
                    onOpenInClips={(p) => {
                      setActiveClipStartId(p.id);
                      setNav('clips');
                    }}
                    onSelectCommunity={(slug) => {
                      setSelectedCommunity(slug);
                      setNav('threads');
                    }}
                    onOpenCreator={(authorId) => setSelectedCreatorId(authorId)}
                  />
                ))
              )}
            </div>
          )}
        </main>

        {/* Right Discovery & Real Users Sidebar */}
        <aside className="hidden xl:flex flex-col gap-5 sticky top-0 h-screen w-[320px] shrink-0 py-6 overflow-y-auto no-scrollbar">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Suncheck..."
              className="w-full min-h-[44px] pl-10 pr-9 rounded-2xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--suncheck-accent)]/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {sidebarFeatures.map((feat) => (
            <FeatureRenderer
              key={feat.id}
              feature={feat}
              variant="sidebar"
              darkMode={darkMode}
              accentColor={siteConfig.accentColor}
              posts={posts}
              profilesById={profilesById}
              currentUid={myProfile?.uid}
              isFounder={isFounder}
              onRequireAuth={requireAuth}
              onEditFeature={(f) => openFounderStudio('features', f)}
              onOpenPost={(p) =>
                p.format === 'video' ? setActiveTheaterId(p.id) : setActiveThreadId(p.id)
              }
            />
          ))}

          <section className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                Topic Communities
              </h2>
              {isFounder && (
                <button
                  type="button"
                  onClick={() => openFounderStudio('communities')}
                  className="text-xs font-semibold text-[var(--suncheck-accent)] hover:underline"
                >
                  Manage
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2.5">
              {siteConfig.communities.map((slug) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => {
                    setSelectedCommunity(slug);
                    setNav('threads');
                  }}
                  className="flex items-center justify-between gap-2 text-left group py-1"
                >
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[var(--suncheck-accent)] transition-colors truncate">
                    {slug}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {communityCounts[slug] || 0} posts
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                People on Suncheck
              </h2>
              <button
                type="button"
                onClick={() => {
                  setNav('scoreboard');
                  setActiveFeatureId(null);
                }}
                className="text-xs font-semibold text-[var(--suncheck-accent)] hover:underline flex items-center gap-1"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Scoreboard</span>
              </button>
            </div>
            {otherRegisteredCreators.length === 0 ? (
              <div className="flex flex-col gap-2.5">
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  No other users have signed up yet. Share your published site link to invite people.
                </p>
                <button
                  type="button"
                  onClick={handleCopySiteLink}
                  className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 hover:border-[var(--suncheck-accent)] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copiedSiteLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">Site Link Copied!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5 text-[var(--suncheck-accent)]" />
                      <span>Copy Site Link</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {otherRegisteredCreators.slice(0, 6).map((creator) => {
                  const isFollowing = followingIds.has(creator.uid);
                  return (
                    <div key={creator.uid} className="flex items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedCreatorId(creator.uid)}
                        className="flex items-center gap-2.5 min-w-0 text-left group"
                      >
                        <Avatar
                          src={creator.avatarUrl}
                          name={creator.displayName}
                          initials={getInitials(creator.displayName)}
                          accentColor={creator.accentColor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 flex-wrap">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[var(--suncheck-accent)] truncate transition-colors">
                              {creator.displayName}
                            </p>
                            <UserBadges
                              isFounder={isFounderProfile(creator.uid, effectiveFounderUid)}
                              followersCount={creator.followersCount}
                              size="xs"
                            />
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {creator.handle}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          myProfile
                            ? toggleFollowCreator({
                                myUid: myProfile.uid,
                                targetUid: creator.uid,
                                currentlyFollowing: isFollowing,
                              })
                            : requireAuth()
                        }
                        className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isFollowing
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-[var(--suncheck-accent)] dark:hover:bg-[var(--suncheck-accent)] dark:hover:text-white'
                        }`}
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (respects SiteConfig tabs & includes Menu) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#131720]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-1"
      >
        <button
          type="button"
          onClick={() => {
            setNav('home');
            setActiveFeatureId(null);
          }}
          className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 ${
            nav === 'home' ? 'text-[var(--suncheck-accent)]' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-semibold">Home</span>
        </button>

        {siteConfig.showClipsTab && (
          <button
            type="button"
            onClick={() => {
              setNav('clips');
              setActiveFeatureId(null);
            }}
            className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 ${
              nav === 'clips' ? 'text-[var(--suncheck-accent)]' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Film className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Clips</span>
          </button>
        )}

        <div className="flex items-center justify-center px-1">
          <button
            type="button"
            onClick={() => openComposer('post')}
            aria-label="Create new post"
            className="w-12 h-10 rounded-2xl bg-[var(--suncheck-accent)] text-white flex items-center justify-center shadow-md active:scale-95 transition-transform"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {siteConfig.showVideosTab && (
          <button
            type="button"
            onClick={() => {
              setNav('videos');
              setActiveFeatureId(null);
            }}
            className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 ${
              nav === 'videos' ? 'text-[var(--suncheck-accent)]' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Video className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Videos</span>
          </button>
        )}

        {siteConfig.showThreadsTab && (
          <button
            type="button"
            onClick={() => {
              setNav('threads');
              setActiveFeatureId(null);
            }}
            className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 ${
              nav === 'threads' ? 'text-[var(--suncheck-accent)]' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <MessageSquareText className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Threads</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="More pages and tools"
          className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 text-slate-500 dark:text-slate-400"
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px] font-semibold">More</span>
        </button>
      </nav>

      {/* Mobile Responsive Menu Sheet */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-white dark:bg-[#131720] rounded-t-3xl border-t border-slate-200 dark:border-slate-800 max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <SuncheckLogo siteName={siteConfig.siteName} accentColor={siteConfig.accentColor} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex flex-col gap-4">
              {myProfile ? (
                <div className="flex flex-col gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNav('profile');
                        setMobileMenuOpen(false);
                      }}
                      className="flex items-center gap-3 min-w-0 text-left"
                    >
                      <Avatar
                        src={myProfile.avatarUrl}
                        name={myProfile.displayName}
                        initials={getInitials(myProfile.displayName)}
                        accentColor={myProfile.accentColor}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {myProfile.displayName}
                          </p>
                          <UserBadges
                            isFounder={isFounder}
                            followersCount={myProfile.followersCount}
                            size="xs"
                          />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {myProfile.handle}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        handleSignOut();
                      }}
                      className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-500"
                    >
                      Sign Out
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openAppearanceStudio('icon');
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <Palette className="w-4 h-4" />
                    <span>Customize Icon &amp; Banner</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    requireAuth();
                  }}
                  className="min-h-[44px] rounded-2xl bg-[var(--suncheck-accent)] text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign in with Google</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNav('scoreboard');
                    setActiveFeatureId(null);
                    setMobileMenuOpen(false);
                  }}
                  className="col-span-2 min-h-[42px] px-3.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Trophy className="w-4 h-4" />
                  <span>User Ranking Scoreboard &amp; 100K Verification</span>
                </button>
                {myProfile && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setNav('saved');
                        setMobileMenuOpen(false);
                      }}
                      className="min-h-[42px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs font-semibold flex items-center gap-2"
                    >
                      <Bookmark className="w-4 h-4 text-[var(--suncheck-accent)]" />
                      <span>Saved Posts</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNav('profile');
                        setMobileMenuOpen(false);
                      }}
                      className="min-h-[42px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs font-semibold flex items-center gap-2"
                    >
                      <UserIcon className="w-4 h-4 text-[var(--suncheck-accent)]" />
                      <span>My Profile</span>
                    </button>
                  </>
                )}
                {isFounder && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openFounderStudio('ai');
                    }}
                    className="col-span-2 min-h-[42px] px-3.5 rounded-xl bg-[var(--suncheck-accent)]/12 text-[var(--suncheck-accent)] text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>Founder Studio &amp; Feature Builder</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopySiteLink}
                  className="col-span-2 min-h-[42px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  {copiedSiteLink ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">Website Link Copied!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-4 h-4 text-[var(--suncheck-accent)]" />
                      <span>Copy Website Link</span>
                    </>
                  )}
                </button>
              </div>

              {navPageFeatures.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
                    Features &amp; Pages
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {navPageFeatures.map((feat) => (
                      <button
                        key={feat.id}
                        type="button"
                        onClick={() => {
                          setNav('feature');
                          setActiveFeatureId(feat.id);
                          setMobileMenuOpen(false);
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-xs font-semibold flex items-center gap-2.5 text-left"
                      >
                        <FeatureIcon name={feat.icon} className="w-4 h-4 text-[var(--suncheck-accent)]" />
                        <span className="truncate">{feat.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
                  Topic Communities
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {siteConfig.communities.map((slug) => (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => {
                        setSelectedCommunity(slug);
                        setNav('threads');
                        setMobileMenuOpen(false);
                      }}
                      className="min-h-[34px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {slug} ({communityCounts[slug] || 0})
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sign-In Modal for Logged-Out Visitors */}
      {signInPromptOpen && !myProfile && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSignInPromptOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white dark:bg-[#131720] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-3">
              <SuncheckLogo />
              <button
                type="button"
                onClick={() => setSignInPromptOpen(false)}
                aria-label="Close sign in"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              Sign in to join the conversation
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Sign in with your Google account to publish posts, upload videos or clips, vote, follow creators, and reply in threads.
            </p>
            {authError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                {authError}
              </div>
            )}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="mt-5 w-full min-h-[46px] rounded-2xl bg-[var(--suncheck-accent)] hover:opacity-90 disabled:opacity-60 text-white font-semibold text-sm transition-opacity"
            >
              {signingIn ? 'Signing in...' : 'Continue with Google'}
            </button>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <ThreadDrawer
        post={activeThreadPost}
        author={activeThreadPost ? profilesById[activeThreadPost.authorId] : null}
        currentUid={myProfile?.uid}
        isFounder={isFounder}
        founderUid={effectiveFounderUid}
        profilesById={profilesById}
        onRequireAuth={requireAuth}
        onClose={() => setActiveThreadId(null)}
      />

      <VideoTheaterModal
        post={activeTheaterPost}
        author={activeTheaterPost ? profilesById[activeTheaterPost.authorId] : null}
        currentUid={myProfile?.uid}
        isFounder={isFounder}
        founderUid={effectiveFounderUid}
        profilesById={profilesById}
        interaction={activeTheaterPost ? interactions[activeTheaterPost.id] : undefined}
        isFollowing={activeTheaterPost ? followingIds.has(activeTheaterPost.authorId) : false}
        onRequireAuth={requireAuth}
        onClose={() => setActiveTheaterId(null)}
        onToggleFollow={(targetUid) =>
          myProfile &&
          toggleFollowCreator({
            myUid: myProfile.uid,
            targetUid,
            currentlyFollowing: followingIds.has(targetUid),
          })
        }
        onLike={(p) =>
          myProfile &&
          applyPostEngagement({
            uid: myProfile.uid,
            post: p,
            currentInteraction: interactions[p.id],
            action: { type: 'like' },
          })
        }
        onUpvote={(p, delta) =>
          myProfile &&
          applyPostEngagement({
            uid: myProfile.uid,
            post: p,
            currentInteraction: interactions[p.id],
            action: { type: 'upvote', delta },
          })
        }
        onBookmark={(p) =>
          myProfile &&
          applyPostEngagement({
            uid: myProfile.uid,
            post: p,
            currentInteraction: interactions[p.id],
            action: { type: 'bookmark' },
          })
        }
      />

      {myProfile && (
        <ComposerModal
          isOpen={composerOpen}
          initialFormat={composerInitialFormat}
          currentProfile={myProfile}
          communities={siteConfig.communities}
          onClose={() => setComposerOpen(false)}
          onPublished={(fmt) => {
            if (fmt === 'clip') setNav('clips');
            else if (fmt === 'video') setNav('videos');
            else if (fmt === 'thread') setNav('threads');
            else {
              setNav('home');
              setFeedFilter('all');
            }
          }}
        />
      )}

      {/* Floating Quick-Launch Feature Buttons & Drawer */}
      {floatingFeatures.length > 0 && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-30 flex flex-col items-end gap-2">
          {floatingFeatures.map((feat) => (
            <button
              key={feat.id}
              type="button"
              onClick={() =>
                setOpenFloatingFeatureId((cur) => (cur === feat.id ? null : feat.id))
              }
              className="min-h-[42px] px-4 rounded-full bg-[var(--suncheck-accent)] text-white text-xs font-bold shadow-lg flex items-center gap-2 hover:opacity-95 transition-opacity"
            >
              <FeatureIcon name={feat.icon} className="w-4 h-4" />
              <span>{feat.title}</span>
            </button>
          ))}
        </div>
      )}

      {openFloatingFeature && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setOpenFloatingFeatureId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white dark:bg-[#131720] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 p-4 max-h-[85dvh] overflow-y-auto shadow-2xl"
          >
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setOpenFloatingFeatureId(null)}
                aria-label="Close tool"
                className="min-h-[34px] min-w-[34px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <FeatureRenderer
              feature={openFloatingFeature}
              variant="card"
              darkMode={darkMode}
              accentColor={siteConfig.accentColor}
              posts={posts}
              profilesById={profilesById}
              currentUid={myProfile?.uid}
              isFounder={isFounder}
              onRequireAuth={requireAuth}
              onEditFeature={(f) => {
                setOpenFloatingFeatureId(null);
                openFounderStudio('features', f);
              }}
              onOpenPost={(p) => {
                setOpenFloatingFeatureId(null);
                if (p.format === 'video') setActiveTheaterId(p.id);
                else setActiveThreadId(p.id);
              }}
            />
          </div>
        </div>
      )}

      {isFounder && myProfile && (
        <FounderStudioModal
          isOpen={founderStudioOpen}
          founderUid={myProfile.uid}
          siteConfig={siteConfig}
          features={features}
          posts={posts}
          profilesById={profilesById}
          darkMode={darkMode}
          initialTab={founderStudioInitialTab}
          initialEditingFeature={editingFeatureForStudio}
          onClose={() => {
            setFounderStudioOpen(false);
            setEditingFeatureForStudio(null);
          }}
          onEditPost={(p) => {
            setFounderStudioOpen(false);
            setEditingPost(p);
          }}
          onDeletePost={(id) => removePost(id)}
          onOpenComposer={() => openComposer('post')}
          onOpenFeaturePage={(fid) => {
            setNav('feature');
            setActiveFeatureId(fid);
          }}
        />
      )}

      <EditPostModal
        post={editingPost}
        communities={siteConfig.communities}
        onClose={() => setEditingPost(null)}
      />

      {myProfile && (
        <AvatarBannerStudioModal
          isOpen={appearanceStudioOpen}
          profile={myProfile}
          initialFocus={appearanceStudioFocus}
          onClose={() => setAppearanceStudioOpen(false)}
        />
      )}

      <CreatorProfileModal
        creator={selectedCreator}
        currentUid={myProfile?.uid}
        founderUid={effectiveFounderUid}
        isFollowing={selectedCreator ? followingIds.has(selectedCreator.uid) : false}
        onRequireAuth={requireAuth}
        onToggleFollow={(targetUid) =>
          myProfile &&
          toggleFollowCreator({
            myUid: myProfile.uid,
            targetUid,
            currentlyFollowing: followingIds.has(targetUid),
          })
        }
        onCustomizeMine={() => openAppearanceStudio('icon')}
        onClose={() => setSelectedCreatorId(null)}
      />
    </div>
  );
}
