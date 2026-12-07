import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Palette,
  RefreshCw,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { POPULAR_SOCIAL_ICONS } from '../data/popularIcons';
import { auth } from '../lib/firebase';
import {
  persistVisualFromCanvas,
  rasterizeImageUrlToDataUrl,
  rasterizeSvgToDataUrl,
  updateProfileAppearance,
} from '../lib/socialService';
import {
  BANNER_PALETTE_PRESETS,
  BannerPattern,
  BannerStyle,
  getInitials,
  getUniqueBannerDefaults,
  sanitizeSafeImageSrc,
  UserProfile,
} from '../types/social';
import { Avatar } from './Avatar';
import { UserBanner } from './UserBanner';

interface AvatarBannerStudioModalProps {
  isOpen: boolean;
  profile: UserProfile;
  initialFocus?: 'icon' | 'banner';
  onClose: () => void;
}

const AI_ART_STYLES = [
  'Vibrant Neon',
  '3D Glossy',
  'Retro Arcade',
  'Minimal Emblem',
  'Anime Cel',
  'Cosmic Glow',
];

const BANNER_STYLES: Array<{ id: BannerStyle; label: string }> = [
  { id: 'mesh', label: 'Mesh Aura' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'grid', label: 'Cyber Grid' },
  { id: 'topo', label: 'Topo Lines' },
  { id: 'minimal', label: 'Gradient' },
  { id: 'image', label: 'Photo / AI' },
];

const BANNER_PATTERNS: Array<{ id: BannerPattern; label: string }> = [
  { id: 'waves', label: 'Waves' },
  { id: 'dots', label: 'Halftone' },
  { id: 'prism', label: 'Prism' },
  { id: 'horizon', label: 'Sun Horizon' },
  { id: 'none', label: 'Clean' },
];

const BADGE_PRESETS = ['Creator', 'Builder', 'Streamer', 'Musician', 'Designer', 'VIP'];

export const AvatarBannerStudioModal: React.FC<AvatarBannerStudioModalProps> = ({
  isOpen,
  profile,
  initialFocus = 'icon',
  onClose,
}) => {
  const wasOpenRef = useRef(false);
  const [section, setSection] = useState<'icon' | 'banner'>(initialFocus);
  const [iconSourceTab, setIconSourceTab] = useState<'popular' | 'gallery' | 'ai' | 'url'>('popular');
  const [bannerSourceTab, setBannerSourceTab] = useState<'designer' | 'gallery' | 'ai'>('designer');

  // Icon Draft State
  const [draftAvatarUrl, setDraftAvatarUrl] = useState(profile.avatarUrl);
  const [draftAccentColor, setDraftAccentColor] = useState(profile.accentColor);
  const [customIconUrlInput, setCustomIconUrlInput] = useState('');

  // Gallery Cropper State (shared cleanly for Icon or Banner)
  const [cropFileImg, setCropFileImg] = useState<HTMLImageElement | null>(null);
  const [cropMode, setCropMode] = useState<'icon' | 'banner'>('icon');
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffsetX, setCropOffsetX] = useState(0);
  const [cropOffsetY, setCropOffsetY] = useState(0);
  const cropPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Banner Draft State
  const defaults = getUniqueBannerDefaults(profile.uid);
  const [draftBannerUrl, setDraftBannerUrl] = useState(profile.bannerUrl || '');
  const [draftBannerStyle, setDraftBannerStyle] = useState<BannerStyle>(
    profile.bannerStyle || defaults.bannerStyle
  );
  const [draftBannerColorA, setDraftBannerColorA] = useState(
    profile.bannerColorA || defaults.bannerColorA
  );
  const [draftBannerColorB, setDraftBannerColorB] = useState(
    profile.bannerColorB || defaults.bannerColorB
  );
  const [draftBannerPattern, setDraftBannerPattern] = useState<BannerPattern>(
    profile.bannerPattern || defaults.bannerPattern
  );
  const [draftBannerTagline, setDraftBannerTagline] = useState(profile.bannerTagline || '');
  const [draftBannerBadge, setDraftBannerBadge] = useState(profile.bannerBadge || '');

  // AI Image Generation State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiStyle, setAiStyle] = useState(AI_ART_STYLES[0]);
  const [generatingAi, setGeneratingAi] = useState(false);

  const [processingLocal, setProcessingLocal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    const d = getUniqueBannerDefaults(profile.uid);
    setSection(initialFocus);
    setDraftAvatarUrl(profile.avatarUrl);
    setDraftAccentColor(profile.accentColor);
    setCustomIconUrlInput(profile.avatarUrl.startsWith('http') ? profile.avatarUrl : '');
    setDraftBannerUrl(profile.bannerUrl || '');
    setDraftBannerStyle(profile.bannerStyle || d.bannerStyle);
    setDraftBannerColorA(profile.bannerColorA || d.bannerColorA);
    setDraftBannerColorB(profile.bannerColorB || d.bannerColorB);
    setDraftBannerPattern(profile.bannerPattern || d.bannerPattern);
    setDraftBannerTagline(profile.bannerTagline || '');
    setDraftBannerBadge(profile.bannerBadge || '');
    setCropFileImg(null);
    setStatusMsg(null);
    setErrorMsg(null);
  }, [isOpen, initialFocus, profile]);

  // Redraw cropper canvas whenever image / zoom / pan changes
  useEffect(() => {
    const canvas = cropPreviewCanvasRef.current;
    if (!canvas || !cropFileImg) return;
    const width = cropMode === 'icon' ? 256 : 720;
    const height = cropMode === 'icon' ? 256 : 240;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#0B0D12';
    ctx.fillRect(0, 0, width, height);

    const imgW = cropFileImg.naturalWidth;
    const imgH = cropFileImg.naturalHeight;
    const baseScale = Math.max(width / Math.max(1, imgW), height / Math.max(1, imgH));
    const scale = baseScale * cropZoom;
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const maxShiftX = Math.max(0, (drawW - width) / 2);
    const maxShiftY = Math.max(0, (drawH - height) / 2);
    const dx = (width - drawW) / 2 + (cropOffsetX / 100) * maxShiftX;
    const dy = (height - drawH) / 2 + (cropOffsetY / 100) * maxShiftY;

    ctx.drawImage(cropFileImg, dx, dy, drawW, drawH);
  }, [cropFileImg, cropMode, cropZoom, cropOffsetX, cropOffsetY]);

  if (!isOpen) return null;

  const handleLoadGalleryFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    targetMode: 'icon' | 'banner'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file (PNG, JPG, or WebP).');
      return;
    }

    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setCropMode(targetMode);
        setCropFileImg(img);
        setCropZoom(1.1);
        setCropOffsetX(0);
        setCropOffsetY(0);
      };
      img.onerror = () => setErrorMsg('Could not read the selected photo.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCrop = async () => {
    const previewCanvas = cropPreviewCanvasRef.current;
    if (!previewCanvas || !cropFileImg) return;
    setProcessingLocal(true);
    setErrorMsg(null);
    try {
      const outCanvas = document.createElement('canvas');
      outCanvas.width = cropMode === 'icon' ? 256 : 960;
      outCanvas.height = cropMode === 'icon' ? 256 : 320;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      ctx.drawImage(previewCanvas, 0, 0, outCanvas.width, outCanvas.height);

      const finalUrl = await persistVisualFromCanvas(profile.uid, outCanvas, cropMode);
      if (cropMode === 'icon') {
        setDraftAvatarUrl(finalUrl);
        setStatusMsg('Gallery photo applied to icon preview.');
      } else {
        setDraftBannerUrl(finalUrl);
        setDraftBannerStyle('image');
        setStatusMsg('Gallery photo applied to banner preview.');
      }
      setCropFileImg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process photo.');
    } finally {
      setProcessingLocal(false);
    }
  };

  const handleSelectPopularIcon = async (src: string, label: string) => {
    setProcessingLocal(true);
    setErrorMsg(null);
    try {
      const portableDataUrl = await rasterizeImageUrlToDataUrl(src, 256, 256, 72000);
      setDraftAvatarUrl(portableDataUrl);
      setStatusMsg(`Selected "${label}" icon.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load icon.');
    } finally {
      setProcessingLocal(false);
    }
  };

  const handleGenerateAiVisual = async (targetMode: 'icon' | 'banner') => {
    const trimmed = aiPrompt.trim();
    if (trimmed.length < 2 || generatingAi) return;

    setGeneratingAi(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Please sign in again to generate AI artwork.');
      }

      const res = await fetch('/api/ai/generate-visual', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          prompt: trimmed,
          mode: targetMode,
          style: aiStyle,
          primaryColor: draftBannerColorA,
          secondaryColor: draftBannerColorB,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not generate AI image.');
      }

      const rasterized = await rasterizeSvgToDataUrl(
        data.svg,
        targetMode === 'icon' ? 256 : 960,
        targetMode === 'icon' ? 256 : 320,
        targetMode === 'icon' ? 72000 : 112000
      );

      if (targetMode === 'icon') {
        setDraftAvatarUrl(rasterized);
      } else {
        setDraftBannerUrl(rasterized);
        setDraftBannerStyle('image');
      }
      setStatusMsg(data.summary || 'AI artwork generated and applied to preview.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleShuffleUniqueBanner = () => {
    const preset =
      BANNER_PALETTE_PRESETS[Math.floor(Math.random() * BANNER_PALETTE_PRESETS.length)];
    const styles: BannerStyle[] = ['mesh', 'aurora', 'grid', 'topo', 'minimal'];
    const patterns: BannerPattern[] = ['waves', 'dots', 'prism', 'horizon'];
    setDraftBannerColorA(preset.colorA);
    setDraftBannerColorB(preset.colorB);
    setDraftAccentColor(preset.colorA);
    setDraftBannerStyle(styles[Math.floor(Math.random() * styles.length)]);
    setDraftBannerPattern(patterns[Math.floor(Math.random() * patterns.length)]);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateProfileAppearance(profile.uid, {
        avatarUrl: draftAvatarUrl,
        accentColor: draftAccentColor,
        bannerUrl: draftBannerUrl,
        bannerStyle: draftBannerStyle,
        bannerColorA: draftBannerColorA,
        bannerColorB: draftBannerColorB,
        bannerPattern: draftBannerPattern,
        bannerTagline: draftBannerTagline,
        bannerBadge: draftBannerBadge,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save icon & banner.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl bg-white dark:bg-[#131720] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[94dvh] flex flex-col"
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100 truncate">
              Icon &amp; Banner Studio
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Customize your profile icon and unique personal banner
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close studio"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 sm:p-5 flex flex-col gap-4">
          {/* Live Profile Header Preview */}
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12]">
            <UserBanner
              profile={{
                uid: profile.uid,
                displayName: profile.displayName,
                bannerUrl: draftBannerUrl,
                bannerStyle: draftBannerStyle,
                bannerColorA: draftBannerColorA,
                bannerColorB: draftBannerColorB,
                bannerPattern: draftBannerPattern,
                bannerTagline: draftBannerTagline,
                bannerBadge: draftBannerBadge,
              }}
              heightClass="h-28 sm:h-36"
            />
            <div className="px-4 pb-3.5 -mt-8 relative flex items-end justify-between gap-3">
              <div className="flex items-end gap-3 min-w-0">
                <div className="rounded-full p-1 bg-white dark:bg-[#131720] shadow-md shrink-0">
                  <Avatar
                    src={draftAvatarUrl}
                    name={profile.displayName}
                    initials={getInitials(profile.displayName)}
                    accentColor={draftAccentColor}
                    size="lg"
                  />
                </div>
                <div className="pb-0.5 min-w-0">
                  <p className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                    {profile.displayName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {profile.handle}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 hidden sm:inline">
                Live Preview
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Main Section Switcher: Icon vs Banner */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setSection('icon');
                setCropFileImg(null);
              }}
              className={`min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                section === 'icon'
                  ? 'bg-white dark:bg-[#1E2433] text-[var(--suncheck-accent)] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>User Icon</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('banner');
                setCropFileImg(null);
              }}
              className={`min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                section === 'banner'
                  ? 'bg-white dark:bg-[#1E2433] text-[var(--suncheck-accent)] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>Unique Banner</span>
            </button>
          </div>

          {/* Interactive Photo Cropper Overlay Panel */}
          {cropFileImg && (
            <div className="p-4 rounded-2xl border border-[var(--suncheck-accent)]/35 bg-slate-50 dark:bg-[#0B0D12] flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Adjust {cropMode === 'icon' ? 'Icon Crop' : 'Banner Framing'}
                </p>
                <button
                  type="button"
                  onClick={() => setCropFileImg(null)}
                  className="text-xs font-semibold text-slate-500 hover:text-rose-500"
                >
                  Cancel Crop
                </button>
              </div>

              <div className="flex justify-center">
                <canvas
                  ref={cropPreviewCanvasRef}
                  className={
                    cropMode === 'icon'
                      ? 'w-44 h-44 rounded-full border-2 border-[var(--suncheck-accent)] shadow-md'
                      : 'w-full max-w-md aspect-[3/1] rounded-xl border-2 border-[var(--suncheck-accent)] shadow-md'
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Zoom ({cropZoom.toFixed(1)}x)
                  </span>
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.05"
                    value={cropZoom}
                    onChange={(e) => setCropZoom(Number(e.target.value))}
                    className="accent-[var(--suncheck-accent)]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Horizontal Pan
                  </span>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    step="2"
                    value={cropOffsetX}
                    onChange={(e) => setCropOffsetX(Number(e.target.value))}
                    className="accent-[var(--suncheck-accent)]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Vertical Pan
                  </span>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    step="2"
                    value={cropOffsetY}
                    onChange={(e) => setCropOffsetY(Number(e.target.value))}
                    className="accent-[var(--suncheck-accent)]"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={processingLocal}
                onClick={handleApplyCrop}
                className="min-h-[42px] px-4 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {processingLocal ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Apply Cropped Photo</span>
              </button>
            </div>
          )}

          {/* SECTION 1: ICON CUSTOMIZATION */}
          {section === 'icon' && !cropFileImg && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {(
                  [
                    { id: 'popular', label: 'Popular Icons', icon: Sparkles },
                    { id: 'gallery', label: 'Gallery Photo', icon: Upload },
                    { id: 'ai', label: 'AI Generate', icon: Wand2 },
                    { id: 'url', label: 'URL / Monogram', icon: LinkIcon },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setIconSourceTab(id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                      iconSourceTab === id
                        ? 'bg-[var(--suncheck-accent)] text-white border-transparent'
                        : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {iconSourceTab === 'popular' && (
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2.5">
                    Tap any popular social avatar style to preview it on your profile:
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {POPULAR_SOCIAL_ICONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={processingLocal}
                        onClick={() => handleSelectPopularIcon(item.src, item.label)}
                        className="group p-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] hover:border-[var(--suncheck-accent)] transition-colors flex flex-col items-center gap-2 text-center"
                      >
                        <img
                          src={item.src}
                          alt={item.label}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover ring-2 ring-transparent group-hover:ring-[var(--suncheck-accent)] transition-all"
                        />
                        <div className="min-w-0 w-full">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {item.label}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {item.category}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {iconSourceTab === 'gallery' && (
                <label className="p-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[var(--suncheck-accent)] bg-slate-50 dark:bg-[#0B0D12] flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-colors">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--suncheck-accent)]/12 text-[var(--suncheck-accent)] flex items-center justify-center">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Choose a photo from your gallery
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                    Upload any picture from your phone or computer, then zoom and frame it inside a clean circular avatar.
                  </p>
                  <span className="mt-1 min-h-[38px] px-4 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-semibold inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Select Photo</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleLoadGalleryFile(e, 'icon')}
                    className="sr-only"
                  />
                </label>
              )}

              {iconSourceTab === 'ai' && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Describe your custom AI avatar icon:
                  </p>
                  <input
                    type="text"
                    maxLength={400}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="e.g., Golden phoenix emblem, Neon synthwave wolf, Minimalist astronaut visor..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {AI_ART_STYLES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setAiStyle(st)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          aiStyle === st
                            ? 'bg-[var(--suncheck-accent)] text-white'
                            : 'bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={generatingAi || aiPrompt.trim().length < 2}
                    onClick={() => handleGenerateAiVisual('icon')}
                    className="min-h-[42px] px-4 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {generatingAi ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Generating Icon...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        <span>Generate AI Icon</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {iconSourceTab === 'url' && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Direct Image URL (optional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        maxLength={500}
                        value={customIconUrlInput}
                        onChange={(e) => setCustomIconUrlInput(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const safe = sanitizeSafeImageSrc(customIconUrlInput);
                          if (!safe) {
                            setErrorMsg('Please enter a valid https:// image URL.');
                            return;
                          }
                          setDraftAvatarUrl(safe);
                          setErrorMsg(null);
                          setStatusMsg('Image URL applied.');
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shrink-0"
                      >
                        Apply
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Monogram Ring Color:
                      </span>
                      <input
                        type="color"
                        value={draftAccentColor}
                        onChange={(e) => setDraftAccentColor(e.target.value)}
                        className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftAvatarUrl('');
                        setCustomIconUrlInput('');
                        setStatusMsg('Switched to monogram avatar.');
                      }}
                      className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Use Initials Monogram
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: UNIQUE CUSTOMIZABLE BANNER */}
          {section === 'banner' && !cropFileImg && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'designer', label: 'Unique Designer', icon: Palette },
                      { id: 'gallery', label: 'Gallery Photo', icon: Upload },
                      { id: 'ai', label: 'AI Banner', icon: Wand2 },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setBannerSourceTab(id)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                        bannerSourceTab === id
                          ? 'bg-[var(--suncheck-accent)] text-white border-transparent'
                          : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleShuffleUniqueBanner}
                  className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Unique Mix</span>
                </button>
              </div>

              {bannerSourceTab === 'designer' && (
                <div className="flex flex-col gap-3.5 p-4 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                      Banner Style
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {BANNER_STYLES.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          disabled={st.id === 'image' && !draftBannerUrl}
                          onClick={() => setDraftBannerStyle(st.id)}
                          className={`min-h-[36px] px-2 rounded-xl text-[11px] font-semibold border transition-colors disabled:opacity-40 ${
                            draftBannerStyle === st.id
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                              : 'bg-white dark:bg-[#131720] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                      Texture Overlay
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {BANNER_PATTERNS.map((pat) => (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => {
                            if (draftBannerStyle === 'image') setDraftBannerStyle('mesh');
                            setDraftBannerPattern(pat.id);
                          }}
                          className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                            draftBannerPattern === pat.id && draftBannerStyle !== 'image'
                              ? 'bg-[var(--suncheck-accent)] text-white border-transparent'
                              : 'bg-white dark:bg-[#131720] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {pat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <input
                          type="color"
                          value={draftBannerColorA}
                          onChange={(e) => {
                            setDraftBannerColorA(e.target.value);
                            setDraftAccentColor(e.target.value);
                            if (draftBannerStyle === 'image') setDraftBannerStyle('mesh');
                          }}
                          className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                        />
                        <span>Primary</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <input
                          type="color"
                          value={draftBannerColorB}
                          onChange={(e) => {
                            setDraftBannerColorB(e.target.value);
                            if (draftBannerStyle === 'image') setDraftBannerStyle('mesh');
                          }}
                          className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                        />
                        <span>Glow</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {BANNER_PALETTE_PRESETS.map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          title={p.name}
                          onClick={() => {
                            setDraftBannerColorA(p.colorA);
                            setDraftBannerColorB(p.colorB);
                            setDraftAccentColor(p.colorA);
                            if (draftBannerStyle === 'image') setDraftBannerStyle('mesh');
                          }}
                          style={{
                            background: `linear-gradient(135deg, ${p.colorA}, ${p.colorB})`,
                          }}
                          className="w-7 h-7 rounded-full border-2 border-white dark:border-slate-800 shadow-sm hover:scale-110 transition-transform"
                        />
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Signature Banner Badge (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={24}
                        value={draftBannerBadge}
                        onChange={(e) => setDraftBannerBadge(e.target.value)}
                        placeholder="e.g., Creator, Founder, Live..."
                        className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3 text-xs"
                      />
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {BADGE_PRESETS.map((b) => (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setDraftBannerBadge(b)}
                            className="px-2 py-0.5 rounded-md bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[var(--suncheck-accent)]"
                          >
                            {b}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Banner Tagline (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={draftBannerTagline}
                        onChange={(e) => setDraftBannerTagline(e.target.value)}
                        placeholder="e.g., Making beats & short films..."
                        className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {bannerSourceTab === 'gallery' && (
                <label className="p-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[var(--suncheck-accent)] bg-slate-50 dark:bg-[#0B0D12] flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-colors">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--suncheck-accent)]/12 text-[var(--suncheck-accent)] flex items-center justify-center">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Upload a banner photo from your gallery
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                    Crop any landscape or portrait photo into a crisp 3:1 widescreen header for your profile.
                  </p>
                  <span className="mt-1 min-h-[38px] px-4 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-semibold inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Select Banner Photo</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleLoadGalleryFile(e, 'banner')}
                    className="sr-only"
                  />
                </label>
              )}

              {bannerSourceTab === 'ai' && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Generate bespoke AI banner artwork:
                  </p>
                  <input
                    type="text"
                    maxLength={400}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="e.g., Futuristic neon skyline at dusk, Cosmic ocean horizon with soundwaves..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] px-3.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {AI_ART_STYLES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setAiStyle(st)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          aiStyle === st
                            ? 'bg-[var(--suncheck-accent)] text-white'
                            : 'bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={generatingAi || aiPrompt.trim().length < 2}
                    onClick={() => handleGenerateAiVisual('banner')}
                    className="min-h-[42px] px-4 rounded-xl bg-[var(--suncheck-accent)] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {generatingAi ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Generating Banner...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        <span>Generate AI Banner</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0 bg-white dark:bg-[#131720]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || processingLocal || generatingAi}
            onClick={handleSave}
            className="min-h-[42px] px-5 rounded-xl bg-[var(--suncheck-accent)] hover:opacity-90 disabled:opacity-50 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-opacity"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Icon & Banner'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
