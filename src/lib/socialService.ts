import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import {
  BannerPattern,
  BannerStyle,
  CommentRecord,
  DEFAULT_SITE_CONFIG,
  FeatureIconName,
  FeatureItem,
  FeatureKind,
  FeaturePlacement,
  FeatureSubmission,
  getUniqueBannerDefaults,
  PollOption,
  PostFormat,
  sanitizeSafeImageSrc,
  SiteConfig,
  SiteFeature,
  SocialPost,
  UserInteraction,
  UserProfile,
} from '../types/social';

function sanitizeHandle(raw: string, uid: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 24);
  if (cleaned.length >= 2) return `@${cleaned.toLowerCase()}`;
  return `@user_${uid.slice(0, 6).toLowerCase()}`;
}

export function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

export async function ensureUserAccount(user: User): Promise<UserProfile> {
  const uid = user.uid;
  const privatePath = `users_private/${uid}`;
  const profilePath = `profiles/${uid}`;

  try {
    const privateRef = doc(db, 'users_private', uid);
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        uid,
        email: (user.email || 'user@example.com').slice(0, 254),
        role: user.email === 'idrisali5113@gmail.com' ? 'admin' : 'member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privatePath);
  }

  try {
    const profileRef = doc(db, 'profiles', uid);
    const profileSnap = await getDoc(profileRef);
    const bannerDefaults = getUniqueBannerDefaults(uid);
    if (!profileSnap.exists()) {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 60);
      const handle = sanitizeHandle(user.email?.split('@')[0] || displayName, uid);
      const safeAvatar = sanitizeSafeImageSrc(user.photoURL || '').slice(0, 80000);
      const newProfile = {
        uid,
        displayName,
        handle,
        bio: '',
        avatarUrl: safeAvatar,
        accentColor: bannerDefaults.bannerColorA,
        bannerUrl: '',
        bannerStyle: bannerDefaults.bannerStyle,
        bannerColorA: bannerDefaults.bannerColorA,
        bannerColorB: bannerDefaults.bannerColorB,
        bannerPattern: bannerDefaults.bannerPattern,
        bannerTagline: '',
        bannerBadge: user.email === 'idrisali5113@gmail.com' ? 'Founder' : '',
        isPublic: true,
        followersCount: 0,
        followingCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(profileRef, newProfile);
      return {
        uid,
        displayName,
        handle,
        bio: '',
        avatarUrl: newProfile.avatarUrl,
        accentColor: newProfile.accentColor,
        bannerUrl: '',
        bannerStyle: newProfile.bannerStyle,
        bannerColorA: newProfile.bannerColorA,
        bannerColorB: newProfile.bannerColorB,
        bannerPattern: newProfile.bannerPattern,
        bannerTagline: '',
        bannerBadge: newProfile.bannerBadge,
        isPublic: true,
        followersCount: 0,
        followingCount: 0,
        createdAtMs: Date.now(),
      };
    }

    const data = profileSnap.data();
    return {
      uid: String(data.uid),
      displayName: String(data.displayName),
      handle: String(data.handle),
      bio: String(data.bio || ''),
      avatarUrl: String(data.avatarUrl || ''),
      accentColor: String(data.accentColor || '#FF5A1F'),
      bannerUrl: String(data.bannerUrl || ''),
      bannerStyle: (data.bannerStyle || bannerDefaults.bannerStyle) as BannerStyle,
      bannerColorA: String(data.bannerColorA || bannerDefaults.bannerColorA),
      bannerColorB: String(data.bannerColorB || bannerDefaults.bannerColorB),
      bannerPattern: (data.bannerPattern || bannerDefaults.bannerPattern) as BannerPattern,
      bannerTagline: String(data.bannerTagline || ''),
      bannerBadge: String(data.bannerBadge || ''),
      isPublic: Boolean(data.isPublic),
      followersCount: Number(data.followersCount || 0),
      followingCount: Number(data.followingCount || 0),
      createdAtMs: timestampToMs(data.createdAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, profilePath);
  }
}

export async function updateMyProfile(
  uid: string,
  updates: { displayName: string; handle: string; bio: string }
): Promise<void> {
  const path = `profiles/${uid}`;
  const cleanName = updates.displayName.trim().slice(0, 60) || 'Creator';
  const cleanHandle = sanitizeHandle(updates.handle.replace(/^@/, ''), uid);
  const cleanBio = updates.bio.trim().slice(0, 280);

  try {
    await updateDoc(doc(db, 'profiles', uid), {
      displayName: cleanName,
      handle: cleanHandle,
      bio: cleanBio,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateProfileAppearance(
  uid: string,
  updates: {
    avatarUrl?: string;
    accentColor?: string;
    bannerUrl?: string;
    bannerStyle?: BannerStyle;
    bannerColorA?: string;
    bannerColorB?: string;
    bannerPattern?: BannerPattern;
    bannerTagline?: string;
    bannerBadge?: string;
  }
): Promise<void> {
  const path = `profiles/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.avatarUrl !== undefined) {
    payload.avatarUrl = sanitizeSafeImageSrc(updates.avatarUrl).slice(0, 80000);
  }
  if (updates.accentColor !== undefined && /^#[0-9a-fA-F]{6}$/.test(updates.accentColor.trim())) {
    payload.accentColor = updates.accentColor.trim();
  }
  if (updates.bannerUrl !== undefined) {
    payload.bannerUrl = sanitizeSafeImageSrc(updates.bannerUrl).slice(0, 120000);
  }
  if (updates.bannerStyle !== undefined) {
    payload.bannerStyle = updates.bannerStyle;
  }
  if (updates.bannerColorA !== undefined && /^#[0-9a-fA-F]{6}$/.test(updates.bannerColorA.trim())) {
    payload.bannerColorA = updates.bannerColorA.trim();
  }
  if (updates.bannerColorB !== undefined && /^#[0-9a-fA-F]{6}$/.test(updates.bannerColorB.trim())) {
    payload.bannerColorB = updates.bannerColorB.trim();
  }
  if (updates.bannerPattern !== undefined) {
    payload.bannerPattern = updates.bannerPattern;
  }
  if (updates.bannerTagline !== undefined) {
    payload.bannerTagline = updates.bannerTagline.trim().slice(0, 80);
  }
  if (updates.bannerBadge !== undefined) {
    payload.bannerBadge = updates.bannerBadge.trim().slice(0, 24);
  }

  try {
    await updateDoc(doc(db, 'profiles', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function encodeCanvasWithinBudget(
  canvas: HTMLCanvasElement,
  maxChars: number
): string {
  const qualities = [0.86, 0.72, 0.56, 0.42];
  for (const q of qualities) {
    const webp = canvas.toDataURL('image/webp', q);
    if (webp.startsWith('data:image/webp;base64,') && webp.length <= maxChars) {
      return webp;
    }
    const jpeg = canvas.toDataURL('image/jpeg', q);
    if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= maxChars) {
      return jpeg;
    }
  }
  return canvas.toDataURL('image/jpeg', 0.32).slice(0, maxChars);
}

export async function rasterizeSvgToDataUrl(
  svg: string,
  width: number,
  height: number,
  maxChars: number
): Promise<string> {
  const clean = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not render AI artwork.'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, width, height);
    return encodeCanvasWithinBudget(canvas, maxChars);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function rasterizeImageUrlToDataUrl(
  srcUrl: string,
  width: number,
  height: number,
  maxChars: number
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not load selected icon image.'));
    el.src = srcUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  const srcAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const targetAspect = width / height;
  let drawW = width;
  let drawH = height;
  let dx = 0;
  let dy = 0;
  if (srcAspect > targetAspect) {
    drawH = height;
    drawW = height * srcAspect;
    dx = (width - drawW) / 2;
  } else {
    drawW = width;
    drawH = width / Math.max(0.01, srcAspect);
    dy = (height - drawH) / 2;
  }
  ctx.drawImage(img, dx, dy, drawW, drawH);
  return encodeCanvasWithinBudget(canvas, maxChars);
}

export async function persistVisualFromCanvas(
  uid: string,
  canvas: HTMLCanvasElement,
  kind: 'icon' | 'banner'
): Promise<string> {
  const maxChars = kind === 'icon' ? 72000 : 112000;
  const compressedDataUrl = encodeCanvasWithinBudget(canvas, maxChars);

  try {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.88)
    );
    if (blob) {
      const file = new File([blob], `${kind}_${Date.now()}.webp`, { type: 'image/webp' });
      const uploadedUrl = await Promise.race([
        uploadUserMedia(uid, file, () => {}),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error('Storage upload timed out')), 4500)
        ),
      ]);
      if (uploadedUrl && uploadedUrl.length <= maxChars) {
        return uploadedUrl;
      }
    }
  } catch {
    // Fall back seamlessly to bounded WebP/JPEG data URL so icons & banners always persist cleanly
  }

  return compressedDataUrl;
}

export function uploadUserMedia(
  uid: string,
  file: File,
  onProgress: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    const storageRef = ref(storage, `users/${uid}/media/${Date.now()}_${safeName}`);
    const task = uploadBytesResumable(storageRef, file);

    task.on(
      'state_changed',
      (snapshot) => {
        const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        onProgress(pct);
      },
      (error) => reject(error),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function createPost(params: {
  authorId: string;
  format: PostFormat;
  title: string;
  body: string;
  community: string;
  mediaUrl: string;
  mediaType: 'none' | 'image' | 'video';
  audioTrack: string;
  pollQuestion: string;
  pollOptions: PollOption[];
}): Promise<string> {
  const postRef = doc(collection(db, 'posts'));
  const postId = postRef.id;
  const path = `posts/${postId}`;

  const payload = {
    id: postId,
    format: params.format,
    visibility: 'public',
    authorId: params.authorId,
    title: params.title.trim().slice(0, 180),
    body: params.body.trim().slice(0, 4000),
    community: params.community.trim().slice(0, 40),
    mediaUrl: params.mediaUrl.trim().slice(0, 1000),
    mediaType: params.mediaType,
    audioTrack: params.audioTrack.trim().slice(0, 120),
    pollQuestion: params.pollQuestion.trim().slice(0, 200),
    pollOptions: params.pollOptions.slice(0, 4).map((o) => ({
      id: o.id.slice(0, 64),
      label: o.label.trim().slice(0, 80),
      votes: 0,
    })),
    likesCount: 0,
    upvotesCount: 1,
    repostsCount: 0,
    commentsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(postRef, payload);
    return postId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removePost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function applyPostEngagement(params: {
  uid: string;
  post: SocialPost;
  currentInteraction: UserInteraction | undefined;
  action:
    | { type: 'like' }
    | { type: 'upvote'; delta: 1 | -1 }
    | { type: 'repost' }
    | { type: 'bookmark' }
    | { type: 'poll'; optionId: string };
}): Promise<void> {
  const { uid, post, currentInteraction, action } = params;
  const prev: UserInteraction = currentInteraction || {
    userId: uid,
    postId: post.id,
    liked: false,
    vote: 0,
    reposted: false,
    bookmarked: false,
    pollOptionId: '',
  };

  let nextLiked = prev.liked;
  let nextVote = prev.vote;
  let nextReposted = prev.reposted;
  let nextBookmarked = prev.bookmarked;
  let nextPollOptionId = prev.pollOptionId;

  let likesDiff = 0;
  let upvotesDiff = 0;
  let repostsDiff = 0;
  let nextPollOptions = post.pollOptions;

  if (action.type === 'like') {
    nextLiked = !prev.liked;
    likesDiff = nextLiked ? 1 : -1;
  } else if (action.type === 'upvote') {
    nextVote = prev.vote === action.delta ? 0 : action.delta;
    upvotesDiff = nextVote - prev.vote;
  } else if (action.type === 'repost') {
    nextReposted = !prev.reposted;
    repostsDiff = nextReposted ? 1 : -1;
  } else if (action.type === 'bookmark') {
    nextBookmarked = !prev.bookmarked;
  } else if (action.type === 'poll') {
    if (prev.pollOptionId === action.optionId) return;
    nextPollOptionId = action.optionId;
    nextPollOptions = post.pollOptions.map((opt) => {
      if (opt.id === action.optionId) return { ...opt, votes: opt.votes + 1 };
      if (opt.id === prev.pollOptionId) return { ...opt, votes: Math.max(0, opt.votes - 1) };
      return opt;
    });
  }

  const batch = writeBatch(db);
  const interactionRef = doc(db, 'profiles', uid, 'interactions', post.id);
  const postRef = doc(db, 'posts', post.id);

  batch.set(interactionRef, {
    userId: uid,
    postId: post.id,
    liked: nextLiked,
    vote: nextVote,
    reposted: nextReposted,
    bookmarked: nextBookmarked,
    pollOptionId: nextPollOptionId,
    updatedAt: serverTimestamp(),
  });

  if (action.type !== 'bookmark') {
    const postUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (likesDiff !== 0) postUpdates.likesCount = Math.max(0, post.likesCount + likesDiff);
    if (upvotesDiff !== 0) postUpdates.upvotesCount = post.upvotesCount + upvotesDiff;
    if (repostsDiff !== 0) postUpdates.repostsCount = Math.max(0, post.repostsCount + repostsDiff);
    if (action.type === 'poll') postUpdates.pollOptions = nextPollOptions;
    batch.update(postRef, postUpdates);
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `posts/${post.id}`);
  }
}

export async function addPostComment(params: {
  postId: string;
  authorId: string;
  parentId: string;
  body: string;
}): Promise<void> {
  const commentRef = doc(collection(db, 'posts', params.postId, 'comments'));
  const commentId = commentRef.id;
  const postRef = doc(db, 'posts', params.postId);

  const batch = writeBatch(db);
  batch.set(commentRef, {
    id: commentId,
    postId: params.postId,
    parentId: params.parentId,
    authorId: params.authorId,
    body: params.body.trim().slice(0, 2000),
    upvotesCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(postRef, {
    commentsCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `posts/${params.postId}/comments/${commentId}`);
  }
}

export async function voteComment(params: {
  postId: string;
  comment: CommentRecord;
  delta: 1 | -1;
}): Promise<void> {
  const path = `posts/${params.postId}/comments/${params.comment.id}`;
  try {
    await updateDoc(doc(db, 'posts', params.postId, 'comments', params.comment.id), {
      upvotesCount: params.comment.upvotesCount + params.delta,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleFollowCreator(params: {
  myUid: string;
  targetUid: string;
  currentlyFollowing: boolean;
}): Promise<void> {
  const { myUid, targetUid, currentlyFollowing } = params;
  if (myUid === targetUid) return;

  const followRef = doc(db, 'profiles', myUid, 'following', targetUid);
  const myProfileRef = doc(db, 'profiles', myUid);
  const targetProfileRef = doc(db, 'profiles', targetUid);

  const batch = writeBatch(db);
  if (currentlyFollowing) {
    batch.delete(followRef);
    batch.update(myProfileRef, {
      followingCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    batch.update(targetProfileRef, {
      followersCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(followRef, {
      followerId: myUid,
      targetUserId: targetUid,
      createdAt: serverTimestamp(),
    });
    batch.update(myProfileRef, {
      followingCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(targetProfileRef, {
      followersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profiles/${myUid}/following/${targetUid}`);
  }
}

export function normalizeVerificationToken(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const contentMatch = trimmed.match(/content=["']([A-Za-z0-9_-]{1,128})["']/i);
  let candidate = contentMatch ? contentMatch[1] : trimmed;
  if (/^google[A-Za-z0-9_-]{6,120}\.html$/i.test(candidate)) {
    candidate = candidate.replace(/\.html$/i, '');
  }
  return /^[A-Za-z0-9_-]{1,128}$/.test(candidate) ? candidate : '';
}

export async function saveSiteConfig(uid: string, config: SiteConfig): Promise<void> {
  const path = 'site_config/main';
  const cleanCommunities = config.communities
    .map((c) => c.trim().slice(0, 32))
    .filter((c) => c.length >= 3)
    .slice(0, 20);

  const cleanAccent = /^#[0-9a-fA-F]{6}$/.test(config.accentColor.trim())
    ? config.accentColor.trim()
    : DEFAULT_SITE_CONFIG.accentColor;

  try {
    await setDoc(doc(db, 'site_config', 'main'), {
      isPublic: true,
      siteName: config.siteName.trim().slice(0, 40) || DEFAULT_SITE_CONFIG.siteName,
      accentColor: cleanAccent,
      announcementEnabled: Boolean(config.announcementEnabled),
      announcementTitle: config.announcementTitle.trim().slice(0, 140),
      announcementBody: config.announcementBody.trim().slice(0, 500),
      welcomeBlurb: config.welcomeBlurb.trim().slice(0, 280),
      pinnedPostId: config.pinnedPostId.trim().slice(0, 128),
      communities: cleanCommunities.length > 0 ? cleanCommunities : ['c/General'],
      showClipsTab: config.showClipsTab ?? true,
      showVideosTab: config.showVideosTab ?? true,
      showThreadsTab: config.showThreadsTab ?? true,
      googleSiteVerification: normalizeVerificationToken(config.googleSiteVerification),
      bingSiteVerification: normalizeVerificationToken(config.bingSiteVerification),
      founderUid: (config.founderUid || uid).trim().slice(0, 128),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updatePostContent(
  postId: string,
  updates: {
    title: string;
    body: string;
    community: string;
    visibility: 'public' | 'private';
    mediaUrl?: string;
    mediaType?: 'none' | 'image' | 'video';
    audioTrack?: string;
  }
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      title: updates.title.trim().slice(0, 180),
      body: updates.body.trim().slice(0, 4000),
      community: updates.community.trim().slice(0, 40),
      visibility: updates.visibility,
      mediaUrl: (updates.mediaUrl ?? '').trim().slice(0, 1000),
      mediaType: updates.mediaType ?? 'none',
      audioTrack: (updates.audioTrack ?? '').trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePostComment(postId: string, commentId: string): Promise<void> {
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId, 'comments', commentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

function cleanFeatureItems(items: FeatureItem[]): FeatureItem[] {
  return items.slice(0, 15).map((item, idx) => ({
    id: (item.id || `item_${idx + 1}`).trim().slice(0, 64) || `item_${idx + 1}`,
    title: (item.title || `Item ${idx + 1}`).trim().slice(0, 120) || `Item ${idx + 1}`,
    body: (item.body || '').trim().slice(0, 600),
    url: (item.url || '').trim().slice(0, 500),
  }));
}

export async function createSiteFeature(params: {
  createdBy: string;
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
}): Promise<string> {
  const featRef = doc(collection(db, 'site_features'));
  const featureId = featRef.id;
  const path = `site_features/${featureId}`;

  const payload = {
    id: featureId,
    title: params.title.trim().slice(0, 80) || 'Custom Feature',
    description: params.description.trim().slice(0, 300),
    kind: params.kind,
    placement: params.placement,
    icon: params.icon.trim().slice(0, 40) || 'Sparkles',
    enabled: Boolean(params.enabled),
    sortOrder: Math.max(0, Math.min(1000, Math.round(params.sortOrder || 0))),
    htmlCode: params.htmlCode.slice(0, 50000),
    targetIso: params.targetIso.trim().slice(0, 64),
    ctaLabel: params.ctaLabel.trim().slice(0, 60),
    ctaUrl: params.ctaUrl.trim().slice(0, 500),
    items: cleanFeatureItems(params.items),
    createdBy: params.createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(featRef, payload);
    return featureId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSiteFeature(
  feature: Omit<SiteFeature, 'createdAtMs'>
): Promise<void> {
  const path = `site_features/${feature.id}`;
  try {
    await updateDoc(doc(db, 'site_features', feature.id), {
      title: feature.title.trim().slice(0, 80) || 'Custom Feature',
      description: feature.description.trim().slice(0, 300),
      kind: feature.kind,
      placement: feature.placement,
      icon: feature.icon.trim().slice(0, 40) || 'Sparkles',
      enabled: Boolean(feature.enabled),
      sortOrder: Math.max(0, Math.min(1000, Math.round(feature.sortOrder || 0))),
      htmlCode: feature.htmlCode.slice(0, 50000),
      targetIso: feature.targetIso.trim().slice(0, 64),
      ctaLabel: feature.ctaLabel.trim().slice(0, 60),
      ctaUrl: feature.ctaUrl.trim().slice(0, 500),
      items: cleanFeatureItems(feature.items),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteSiteFeature(featureId: string): Promise<void> {
  const path = `site_features/${featureId}`;
  try {
    await deleteDoc(doc(db, 'site_features', featureId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addFeatureSubmission(params: {
  featureId: string;
  authorId: string;
  title: string;
  body: string;
}): Promise<void> {
  const subRef = doc(collection(db, 'site_features', params.featureId, 'submissions'));
  const subId = subRef.id;
  const path = `site_features/${params.featureId}/submissions/${subId}`;
  try {
    await setDoc(subRef, {
      id: subId,
      featureId: params.featureId,
      authorId: params.authorId,
      title: params.title.trim().slice(0, 120),
      body: params.body.trim().slice(0, 1000),
      upvotesCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function upvoteFeatureSubmission(
  featureId: string,
  submission: FeatureSubmission
): Promise<void> {
  const path = `site_features/${featureId}/submissions/${submission.id}`;
  try {
    await updateDoc(doc(db, 'site_features', featureId, 'submissions', submission.id), {
      upvotesCount: submission.upvotesCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFeatureSubmission(
  featureId: string,
  submissionId: string
): Promise<void> {
  const path = `site_features/${featureId}/submissions/${submissionId}`;
  try {
    await deleteDoc(doc(db, 'site_features', featureId, 'submissions', submissionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
