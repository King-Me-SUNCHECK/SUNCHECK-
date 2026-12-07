import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const PORT = Number(process.env.PORT) || 3000;
const FOUNDER_EMAIL = 'idrisali5113@gmail.com';
const IS_PROD = process.env.NODE_ENV === 'production';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
  apiKey?: string;
}

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(
  fs.readFileSync(firebaseConfigPath, 'utf8')
) as FirebaseAppletConfig;
const FIRESTORE_DB_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const FIREBASE_API_KEY = firebaseConfig.apiKey || '';
const DEFAULT_PUBLIC_ORIGIN = 'https://ais-pre-6plnkx3dlvbwkg4a2ceeta-540834355469.us-east5.run.app';

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

async function verifySignedInUser(authHeader: string | undefined): Promise<{
  uid: string;
  email: string;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('UNAUTHENTICATED');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new Error('UNAUTHENTICATED');
  }

  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer: `https://securetoken.google.com/${firebaseConfig.projectId}`,
    audience: firebaseConfig.projectId,
  });

  const email = typeof payload.email === 'string' ? payload.email : '';
  const emailVerified = payload.email_verified === true;
  const uid = typeof payload.sub === 'string' ? payload.sub : '';

  if (!uid || !emailVerified) {
    throw new Error('UNAUTHENTICATED');
  }

  return { uid, email };
}

async function verifyFounderToken(authHeader: string | undefined): Promise<{
  uid: string;
  email: string;
}> {
  const user = await verifySignedInUser(authHeader);
  if (user.email !== FOUNDER_EMAIL) {
    throw new Error('FORBIDDEN');
  }
  return user;
}

function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function sanitizeGeneratedSvg(rawSvg: string, mode: 'icon' | 'banner'): string {
  const viewBox = mode === 'icon' ? '0 0 512 512' : '0 0 1200 400';
  let svg = rawSvg.trim();
  const svgMatch = svg.match(/<svg[\s\S]*<\/svg>/i);
  if (svgMatch) {
    svg = svgMatch[0];
  } else {
    return '';
  }

  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*\/?>/gi, '')
    .replace(/<image[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:href|xlink:href)\s*=\s*(?:"(?:https?:|javascript:|data:)[^"]*"|'(?:https?:|javascript:|data:)[^']*')/gi, '')
    .replace(/javascript:/gi, '');

  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace(/<svg\b/i, `<svg viewBox="${viewBox}"`);
  }
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  return svg.slice(0, 32000);
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const VALID_KINDS = [
  'interactive_app',
  'leaderboard',
  'countdown',
  'embed_links',
  'feedback_box',
  'faq_guide',
] as const;

const VALID_PLACEMENTS = ['home_top', 'sidebar', 'nav_page', 'floating_widget'] as const;

const VALID_ICONS = [
  'Sparkles',
  'Trophy',
  'Clock',
  'MessageCircle',
  'BookOpen',
  'Link',
  'Gamepad2',
  'Zap',
  'Music',
  'Palette',
  'Sliders',
  'Star',
] as const;

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeOptionalHttpUrl(val: unknown, maxLen = 500): string {
  const str = clampString(val, maxLen);
  if (!str) return '';
  try {
    const parsed = new URL(str);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, maxLen);
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeGeneratedResponse(raw: Record<string, unknown>) {
  const actionType =
    raw.actionType === 'update_site_config' || raw.actionType === 'both'
      ? raw.actionType
      : 'create_or_update_feature';

  const summary = clampString(raw.summary, 400) || 'Feature blueprint generated.';

  const rawFeature =
    raw.feature && typeof raw.feature === 'object'
      ? (raw.feature as Record<string, unknown>)
      : null;

  const feature = rawFeature
    ? {
        title: clampString(rawFeature.title, 80) || 'Custom Feature',
        description: clampString(rawFeature.description, 300),
        kind: (VALID_KINDS.includes(rawFeature.kind as (typeof VALID_KINDS)[number])
          ? rawFeature.kind
          : 'interactive_app') as (typeof VALID_KINDS)[number],
        placement: (VALID_PLACEMENTS.includes(rawFeature.placement as (typeof VALID_PLACEMENTS)[number])
          ? rawFeature.placement
          : 'nav_page') as (typeof VALID_PLACEMENTS)[number],
        icon: (VALID_ICONS.includes(rawFeature.icon as (typeof VALID_ICONS)[number])
          ? rawFeature.icon
          : 'Sparkles') as (typeof VALID_ICONS)[number],
        htmlCode:
          typeof rawFeature.htmlCode === 'string'
            ? rawFeature.htmlCode.slice(0, 48000)
            : '',
        targetIso: clampString(rawFeature.targetIso, 64),
        ctaLabel: clampString(rawFeature.ctaLabel, 60),
        ctaUrl: sanitizeOptionalHttpUrl(rawFeature.ctaUrl, 500),
        items: Array.isArray(rawFeature.items)
          ? rawFeature.items.slice(0, 15).map((item, idx) => {
              const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
              return {
                id: clampString(obj.id, 64) || `item_${idx + 1}`,
                title: clampString(obj.title, 120) || `Item ${idx + 1}`,
                body: clampString(obj.body, 600),
                url: sanitizeOptionalHttpUrl(obj.url, 500),
              };
            })
          : [],
      }
    : null;

  const rawPatch =
    raw.siteConfigPatch && typeof raw.siteConfigPatch === 'object'
      ? (raw.siteConfigPatch as Record<string, unknown>)
      : null;

  const siteConfigPatch: Record<string, unknown> = {};
  if (rawPatch) {
    const siteName = clampString(rawPatch.siteName, 40);
    if (siteName) siteConfigPatch.siteName = siteName;

    if (typeof rawPatch.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawPatch.accentColor.trim())) {
      siteConfigPatch.accentColor = rawPatch.accentColor.trim();
    }
    const welcomeBlurb = clampString(rawPatch.welcomeBlurb, 280);
    if (welcomeBlurb) siteConfigPatch.welcomeBlurb = welcomeBlurb;

    if (typeof rawPatch.announcementEnabled === 'boolean') {
      siteConfigPatch.announcementEnabled = rawPatch.announcementEnabled;
    }
    if (typeof rawPatch.announcementTitle === 'string' && rawPatch.announcementTitle.trim()) {
      siteConfigPatch.announcementTitle = rawPatch.announcementTitle.trim().slice(0, 140);
    }
    if (typeof rawPatch.announcementBody === 'string' && rawPatch.announcementBody.trim()) {
      siteConfigPatch.announcementBody = rawPatch.announcementBody.trim().slice(0, 500);
    }
    if (Array.isArray(rawPatch.addCommunities)) {
      const cleaned = rawPatch.addCommunities
        .map((c) => clampString(c, 32))
        .filter((c) => c.length >= 2)
        .slice(0, 10)
        .map((c) => (c.startsWith('c/') ? c : `c/${c.replace(/[^a-zA-Z0-9_]/g, '')}`).slice(0, 32))
        .filter((c) => c.length >= 3);
      if (cleaned.length > 0) siteConfigPatch.addCommunities = cleaned;
    }
    if (typeof rawPatch.showClipsTab === 'boolean') {
      siteConfigPatch.showClipsTab = rawPatch.showClipsTab;
    }
    if (typeof rawPatch.showVideosTab === 'boolean') {
      siteConfigPatch.showVideosTab = rawPatch.showVideosTab;
    }
    if (typeof rawPatch.showThreadsTab === 'boolean') {
      siteConfigPatch.showThreadsTab = rawPatch.showThreadsTab;
    }
    const gVerify = sanitizeVerificationCode(rawPatch.googleSiteVerification);
    if (gVerify) {
      siteConfigPatch.googleSiteVerification = gVerify;
    }
    const bVerify = sanitizeVerificationCode(rawPatch.bingSiteVerification);
    if (bVerify) {
      siteConfigPatch.bingSiteVerification = bVerify;
    }
  }

  return {
    actionType,
    summary,
    feature,
    siteConfigPatch: Object.keys(siteConfigPatch).length > 0 ? siteConfigPatch : null,
  };
}

interface PublicSeoConfig {
  siteName: string;
  welcomeBlurb: string;
  googleSiteVerification: string;
  bingSiteVerification: string;
}

let cachedSeo: { data: PublicSeoConfig; fetchedAt: number } | null = null;

function sanitizeVerificationCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  const contentMatch = trimmed.match(/content=["']([A-Za-z0-9_-]{1,128})["']/i);
  let candidate = contentMatch ? contentMatch[1] : trimmed;
  if (/^google[A-Za-z0-9_-]{6,120}\.html$/i.test(candidate)) {
    candidate = candidate.replace(/\.html$/i, '');
  }
  return /^[A-Za-z0-9_-]{1,128}$/.test(candidate) ? candidate : '';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function resolvePublicOrigin(req: express.Request): string {
  const forwardedHost = typeof req.headers['x-forwarded-host'] === 'string'
    ? req.headers['x-forwarded-host'].split(',')[0].trim()
    : '';
  const rawHost = forwardedHost || (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');
  const forwardedProto = typeof req.headers['x-forwarded-proto'] === 'string'
    ? req.headers['x-forwarded-proto'].split(',')[0].trim()
    : '';

  if (rawHost && !rawHost.startsWith('localhost') && !rawHost.startsWith('127.0.0.1')) {
    const proto = forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : 'https';
    return `${proto}://${rawHost}`;
  }

  const envUrl = process.env.APP_URL;
  if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/+$/, '');
  }

  if (rawHost) {
    return `http://${rawHost}`;
  }
  return DEFAULT_PUBLIC_ORIGIN;
}

async function fetchPublicSiteSeo(forceFresh = false): Promise<PublicSeoConfig> {
  const now = Date.now();
  if (!forceFresh && cachedSeo && now - cachedSeo.fetchedAt < 10000) {
    return cachedSeo.data;
  }

  const fallback: PublicSeoConfig = {
    siteName: 'SUNCHECK',
    welcomeBlurb: 'Videos, vertical clips, real-time posts, and nested community threads.',
    googleSiteVerification: sanitizeVerificationCode(process.env.GOOGLE_SITE_VERIFICATION),
    bingSiteVerification: sanitizeVerificationCode(process.env.BING_SITE_VERIFICATION),
  };

  try {
    const keyQuery = FIREBASE_API_KEY ? `?key=${encodeURIComponent(FIREBASE_API_KEY)}` : '';
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(FIRESTORE_DB_ID)}/documents/site_config/main${keyQuery}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(2500) });
    if (resp.ok) {
      const json = (await resp.json()) as {
        fields?: Record<string, { stringValue?: string }>;
      };
      const fields = json.fields || {};
      const data: PublicSeoConfig = {
        siteName: clampString(fields.siteName?.stringValue, 40) || fallback.siteName,
        welcomeBlurb: clampString(fields.welcomeBlurb?.stringValue, 280) || fallback.welcomeBlurb,
        googleSiteVerification:
          sanitizeVerificationCode(fields.googleSiteVerification?.stringValue) || fallback.googleSiteVerification,
        bingSiteVerification:
          sanitizeVerificationCode(fields.bingSiteVerification?.stringValue) || fallback.bingSiteVerification,
      };
      cachedSeo = { data, fetchedAt: now };
      return data;
    }
  } catch {
    // Use fallback on transient network timeout
  }

  cachedSeo = { data: fallback, fetchedAt: now };
  return fallback;
}

async function fetchPublicPostEntriesForSitemap(): Promise<Array<{ id: string; lastmod: string }>> {
  try {
    const keyQuery = FIREBASE_API_KEY ? `?key=${encodeURIComponent(FIREBASE_API_KEY)}` : '';
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(FIRESTORE_DB_ID)}/documents:runQuery${keyQuery}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'posts' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'visibility' },
              op: 'EQUAL',
              value: { stringValue: 'public' },
            },
          },
          limit: 50,
        },
      }),
      signal: AbortSignal.timeout(2500),
    });
    if (!resp.ok) return [];
    const rows = (await resp.json()) as Array<{
      document?: {
        name?: string;
        updateTime?: string;
        fields?: Record<string, { stringValue?: string }>;
      };
    }>;
    if (!Array.isArray(rows)) return [];
    const results: Array<{ id: string; lastmod: string }> = [];
    for (const row of rows) {
      const d = row.document;
      if (!d || d.fields?.visibility?.stringValue !== 'public') continue;
      const id = d.name ? d.name.split('/').pop() || '' : '';
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) continue;
      const lastmod = d.updateTime ? d.updateTime.slice(0, 10) : new Date().toISOString().slice(0, 10);
      results.push({ id, lastmod });
    }
    return results;
  } catch {
    return [];
  }
}

function injectSeoMetaIntoHtml(html: string, origin: string, seo: PublicSeoConfig): string {
  const safeOrigin = origin.replace(/\/+$/, '');
  const escapedOrigin = escapeXml(safeOrigin);
  let output = html
    .replace(/__SUNCHECK_ORIGIN__/g, escapedOrigin)
    .replace(/https:\/\/ais-pre-6plnkx3dlvbwkg4a2ceeta-540834355469\.us-east5\.run\.app/g, escapedOrigin)
    .replace('<link rel="canonical" href="/" />', `<link rel="canonical" href="${escapedOrigin}/" />`)
    .replace('<meta property="og:url" content="/" />', `<meta property="og:url" content="${escapedOrigin}/" />`)
    .replace('<meta property="og:image" content="/og-card.jpg" />', `<meta property="og:image" content="${escapedOrigin}/og-card.jpg" />`)
    .replace('<meta name="twitter:image" content="/og-card.jpg" />', `<meta name="twitter:image" content="${escapedOrigin}/og-card.jpg" />`)
    .replace(/"url": "\/"/g, `"url": "${escapedOrigin}/"`)
    .replace(/"target": "\/\?q=\{search_term_string\}"/g, `"target": "${escapedOrigin}/?q={search_term_string}"`);

  const extraTags: string[] = [];
  if (seo.googleSiteVerification) {
    const token = seo.googleSiteVerification.replace(/^google/, '').replace(/\.html$/i, '');
    const metaValue = seo.googleSiteVerification.endsWith('.html') ? token : seo.googleSiteVerification;
    if (/^[A-Za-z0-9_-]{1,128}$/.test(metaValue)) {
      extraTags.push(`    <meta name="google-site-verification" content="${metaValue}" />`);
    }
  }
  if (seo.bingSiteVerification) {
    extraTags.push(`    <meta name="msvalidate.01" content="${seo.bingSiteVerification}" />`);
  }

  if (extraTags.length > 0 && output.includes('</head>')) {
    output = output.replace('</head>', `${extraTags.join('\n')}\n  </head>`);
  }
  return output;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/seo/status', async (req, res) => {
    const origin = resolvePublicOrigin(req);
    const seo = await fetchPublicSiteSeo(true);
    const posts = await fetchPublicPostEntriesForSitemap();
    res.json({
      origin,
      robotsUrl: `${origin}/robots.txt`,
      sitemapUrl: `${origin}/sitemap.xml`,
      googleVerificationActive: Boolean(seo.googleSiteVerification),
      googleVerificationToken: seo.googleSiteVerification,
      bingVerificationActive: Boolean(seo.bingSiteVerification),
      publicPostCount: posts.length,
    });
  });

  app.get('/robots.txt', (req, res) => {
    const origin = resolvePublicOrigin(req);
    res.type('text/plain; charset=utf-8').send(
      `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const origin = resolvePublicOrigin(req);
    const today = new Date().toISOString().slice(0, 10);
    const publicPosts = await fetchPublicPostEntriesForSitemap();
    const staticUrls = [
      { loc: `${origin}/`, changefreq: 'daily', priority: '1.0', lastmod: today },
      { loc: `${origin}/?tab=videos`, changefreq: 'daily', priority: '0.8', lastmod: today },
      { loc: `${origin}/?tab=clips`, changefreq: 'daily', priority: '0.8', lastmod: today },
      { loc: `${origin}/?tab=threads`, changefreq: 'daily', priority: '0.8', lastmod: today },
      { loc: `${origin}/?tab=scoreboard`, changefreq: 'daily', priority: '0.8', lastmod: today },
    ];
    const postUrls = publicPosts.map((p) => ({
      loc: `${origin}/?post=${encodeURIComponent(p.id)}`,
      changefreq: 'weekly',
      priority: '0.7',
      lastmod: p.lastmod,
    }));

    const xmlEntries = [...staticUrls, ...postUrls]
      .map(
        (u) =>
          `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n');

    res
      .type('application/xml; charset=utf-8')
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlEntries}\n</urlset>\n`);
  });

  app.get(/^\/(google[A-Za-z0-9_-]{6,120}\.html)$/, async (req, res, next) => {
    const requestedFile = req.params[0];
    const seo = await fetchPublicSiteSeo(true);
    const configured = seo.googleSiteVerification;
    if (
      configured &&
      (configured === requestedFile ||
        `${configured}.html` === requestedFile ||
        `google${configured}.html` === requestedFile)
    ) {
      res.type('text/html; charset=utf-8').send(`google-site-verification: ${requestedFile}`);
      return;
    }
    next();
  });

  function buildSmartFallbackFeatureResponse(
    prompt: string,
    siteName: string,
    accentColor: string,
    editingFeature: {
      title: string;
      kind: string;
      placement: string;
      description: string;
      htmlCode: string;
    } | null
  ) {
    const lower = prompt.toLowerCase();
    const patch: Record<string, unknown> = {};

    // 1. Detect Google Search Console / Bing verification codes or meta tags directly
    const gMetaMatch = prompt.match(/google-site-verification["'\s:=]+([A-Za-z0-9_-]{8,128})/i);
    const gFileMatch = prompt.match(/\b(google[A-Za-z0-9_-]{6,120})(?:\.html)?\b/i);
    const msMetaMatch = prompt.match(/msvalidate\.01["'\s:=]+([A-Za-z0-9_-]{8,128})/i);
    const genericTokenMatch =
      (lower.includes('search console') || lower.includes('verify') || lower.includes('verification'))
        ? prompt.match(/\b([A-Za-z0-9_-]{18,120})\b/)
        : null;

    const extractedGoogle =
      sanitizeVerificationCode(gMetaMatch?.[1]) ||
      sanitizeVerificationCode(gFileMatch?.[1]) ||
      (lower.includes('google') ? sanitizeVerificationCode(genericTokenMatch?.[1]) : '');
    const extractedBing =
      sanitizeVerificationCode(msMetaMatch?.[1]) ||
      (lower.includes('bing') ? sanitizeVerificationCode(genericTokenMatch?.[1]) : '');

    if (extractedGoogle) patch.googleSiteVerification = extractedGoogle;
    if (extractedBing) patch.bingSiteVerification = extractedBing;

    // 2. Detect color / theme updates
    const hexMatch = prompt.match(/#[0-9a-fA-F]{6}\b/);
    const namedColors: Record<string, string> = {
      crimson: '#E11D48',
      red: '#EF4444',
      rose: '#E11D48',
      purple: '#7C3AED',
      violet: '#7C3AED',
      blue: '#2563EB',
      sky: '#0284C7',
      cyan: '#06B6D4',
      emerald: '#059669',
      green: '#10B981',
      gold: '#D97706',
      amber: '#D97706',
      orange: '#FF5A1F',
      pink: '#DB2777',
    };
    if (hexMatch) {
      patch.accentColor = hexMatch[0];
    } else if (lower.includes('color') || lower.includes('theme') || lower.includes('accent')) {
      for (const [name, hex] of Object.entries(namedColors)) {
        if (lower.includes(name)) {
          patch.accentColor = hex;
          break;
        }
      }
    }

    // 3. Detect announcement / tabs / communities
    if (lower.includes('hide clips')) patch.showClipsTab = false;
    if (lower.includes('show clips')) patch.showClipsTab = true;
    if (lower.includes('hide videos')) patch.showVideosTab = false;
    if (lower.includes('show videos')) patch.showVideosTab = true;
    if (lower.includes('hide threads')) patch.showThreadsTab = false;
    if (lower.includes('show threads')) patch.showThreadsTab = true;

    const commMatches = prompt.match(/\bc\/[A-Za-z0-9_]{2,28}\b/g);
    if (commMatches && commMatches.length > 0) {
      patch.addCommunities = Array.from(new Set(commMatches)).slice(0, 8);
    }

    if (lower.includes('announcement')) {
      patch.announcementEnabled = !lower.includes('disable') && !lower.includes('turn off');
      if (patch.announcementEnabled) {
        patch.announcementTitle = `${siteName} Update`;
        patch.announcementBody = prompt.slice(0, 240);
      }
    }

    const wantsSearchConsoleGuide =
      lower.includes('search console') ||
      lower.includes('google indexing') ||
      lower.includes('seo') ||
      lower.includes('sitemap');

    if ((extractedGoogle || extractedBing) && !wantsSearchConsoleGuide) {
      return {
        actionType: 'update_site_config',
        summary: `Configured ${extractedGoogle ? 'Google Search Console' : 'Bing Webmaster'} verification (${extractedGoogle || extractedBing}) in Site Config. Click "Publish Live to Website" so the tag is active in your homepage HTML and verify in Search Console.`,
        feature: null,
        siteConfigPatch: patch,
      };
    }

    if (wantsSearchConsoleGuide) {
      const tokenNote = extractedGoogle
        ? `Verification code "${extractedGoogle}" is extracted and ready to publish.`
        : 'Paste your HTML tag or code into the Google Search Console box in Theme & Banner to activate it.';
      return {
        actionType: Object.keys(patch).length > 0 ? 'both' : 'create_or_update_feature',
        summary: `${tokenNote} Built an interactive SEO & Google Search Console Helper card for you.`,
        siteConfigPatch: Object.keys(patch).length > 0 ? patch : null,
        feature: {
          title: 'Google Search Console & SEO Check',
          description: 'Live sitemap, robots.txt, and Google Search Console setup assistant.',
          kind: 'interactive_app',
          placement: editingFeature?.placement || 'sidebar',
          icon: 'Link',
          htmlCode: `<div style="padding:16px;border-radius:14px;background:var(--card);border:1px solid var(--border);display:flex;flex-direction:column;gap:12px;">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
    <strong style="font-size:15px;">Google Search Console Readiness</strong>
    <span id="seo-badge" style="font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(16,185,129,0.14);color:#10b981;">Checking...</span>
  </div>
  <p style="font-size:12px;color:var(--muted);margin:0;line-height:1.5;">1. Copy your site URL or sitemap below.<br/>2. In Google Search Console choose <b>URL prefix</b> &rarr; <b>HTML tag</b>.<br/>3. Paste the verification code in Founder Studio &rarr; Theme &amp; Banner and click Save.</p>
  <div id="seo-details" style="font-size:12px;display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:10px;background:var(--bg);border:1px solid var(--border);">Loading live SEO endpoints...</div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;">
    <button id="copy-sitemap" style="flex:1;min-height:40px;border:none;border-radius:10px;background:var(--accent);color:#fff;font-weight:700;font-size:12px;cursor:pointer;padding:0 12px;">Copy Sitemap URL</button>
    <button id="recheck-seo" style="min-height:40px;border:1px solid var(--border);border-radius:10px;background:transparent;color:var(--fg);font-weight:600;font-size:12px;cursor:pointer;padding:0 12px;">Refresh Status</button>
  </div>
</div>
<script>
(function(){
  var sitemapUrl = '';
  function loadStatus(){
    fetch('/api/seo/status').then(function(r){return r.json();}).then(function(d){
      sitemapUrl = d.sitemapUrl || '';
      var badge = document.getElementById('seo-badge');
      var details = document.getElementById('seo-details');
      badge.textContent = d.googleVerificationActive ? 'Google Tag Active' : 'Tag Not Set Yet';
      badge.style.background = d.googleVerificationActive ? 'rgba(16,185,129,0.16)' : 'rgba(245,158,11,0.16)';
      badge.style.color = d.googleVerificationActive ? '#10b981' : '#f59e0b';
      details.innerHTML = '<div><b>Robots:</b> Ready (' + d.robotsUrl + ')</div><div><b>Sitemap:</b> Ready (' + d.sitemapUrl + ')</div><div><b>Indexed Public Posts:</b> ' + (d.publicPostCount || 0) + '</div>';
    }).catch(function(){
      document.getElementById('seo-badge').textContent = 'Ready';
    });
  }
  document.getElementById('copy-sitemap').onclick = function(){
    if (sitemapUrl && navigator.clipboard) {
      navigator.clipboard.writeText(sitemapUrl);
      this.textContent = 'Copied Sitemap!';
      var btn = this;
      setTimeout(function(){ btn.textContent = 'Copy Sitemap URL'; }, 1800);
    }
  };
  document.getElementById('recheck-seo').onclick = loadStatus;
  loadStatus();
})();
</script>`,
          targetIso: '',
          ctaLabel: '',
          ctaUrl: '',
          items: [],
        },
      };
    }

    if (lower.includes('idea') || lower.includes('feedback') || lower.includes('request') || lower.includes('suggestion') || lower.includes('voting board')) {
      return {
        actionType: Object.keys(patch).length > 0 ? 'both' : 'create_or_update_feature',
        summary: 'Created a live Community Idea & Voting Board stored in Firestore.',
        siteConfigPatch: Object.keys(patch).length > 0 ? patch : null,
        feature: {
          title: 'Community Idea Box',
          description: 'Submit feature ideas and upvote what comes next.',
          kind: 'feedback_box',
          placement: 'nav_page',
          icon: 'MessageCircle',
          htmlCode: '',
          targetIso: '',
          ctaLabel: '',
          ctaUrl: '',
          items: [],
        },
      };
    }

    if (lower.includes('leaderboard') || lower.includes('scoreboard') || lower.includes('ranking')) {
      return {
        actionType: Object.keys(patch).length > 0 ? 'both' : 'create_or_update_feature',
        summary: 'Created a live Top Creators Leaderboard module powered by real profiles and posts.',
        siteConfigPatch: Object.keys(patch).length > 0 ? patch : null,
        feature: {
          title: 'Top Creators Board',
          description: 'Live ranking of real community creators by followers and engagement.',
          kind: 'leaderboard',
          placement: lower.includes('sidebar') ? 'sidebar' : 'nav_page',
          icon: 'Trophy',
          htmlCode: '',
          targetIso: '',
          ctaLabel: '',
          ctaUrl: '',
          items: [],
        },
      };
    }

    if (lower.includes('countdown') || lower.includes('timer') || lower.includes('launch')) {
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      return {
        actionType: Object.keys(patch).length > 0 ? 'both' : 'create_or_update_feature',
        summary: 'Created a live Countdown Timer widget.',
        siteConfigPatch: Object.keys(patch).length > 0 ? patch : null,
        feature: {
          title: 'Launch Countdown',
          description: 'Counting down to the next big milestone.',
          kind: 'countdown',
          placement: lower.includes('sidebar') ? 'sidebar' : 'home_top',
          icon: 'Clock',
          htmlCode: '',
          targetIso: nextWeek,
          ctaLabel: '',
          ctaUrl: '',
          items: [],
        },
      };
    }

    if (lower.includes('arcade') || lower.includes('game')) {
      return {
        actionType: Object.keys(patch).length > 0 ? 'both' : 'create_or_update_feature',
        summary: 'Built a responsive Suncheck Solar Dash mini-game page.',
        siteConfigPatch: Object.keys(patch).length > 0 ? patch : null,
        feature: {
          title: 'Suncheck Arcade',
          description: 'Tap or click falling solar orbs before time runs out!',
          kind: 'interactive_app',
          placement: 'nav_page',
          icon: 'Gamepad2',
          htmlCode: `<div style="padding:18px;border-radius:16px;background:var(--card);border:1px solid var(--border);display:flex;flex-direction:column;gap:14px;">
  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
    <div><h2 style="margin:0;font-size:18px;">Solar Catcher</h2><p style="margin:2px 0 0;font-size:12px;color:var(--muted);">Tap glowing orbs for points</p></div>
    <div style="display:flex;gap:12px;font-weight:700;font-size:14px;"><span>Score: <b id="sc">0</b></span><span>Time: <b id="tm">20</b>s</span></div>
  </div>
  <div id="arena" style="position:relative;width:100%;height:260px;border-radius:14px;background:var(--bg);border:1px solid var(--border);overflow:hidden;touch-action:manipulation;"></div>
  <button id="start" style="min-height:44px;border:none;border-radius:12px;background:var(--accent);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">Start 20s Round</button>
</div>
<script>
(function(){
  var arena=document.getElementById('arena'), scEl=document.getElementById('sc'), tmEl=document.getElementById('tm'), btn=document.getElementById('start');
  var score=0, timeLeft=20, timer=null, spawner=null;
  function spawn(){
    var orb=document.createElement('button');
    orb.style.cssText='position:absolute;width:44px;height:44px;border-radius:999px;border:2px solid #fff;background:var(--accent);box-shadow:0 0 18px var(--accent);cursor:pointer;left:'+(Math.random()*82+4)+'%;top:'+(Math.random()*76+6)+'%;transition:transform .12s;';
    orb.onclick=function(){ score++; scEl.textContent=score; orb.remove(); spawn(); };
    arena.appendChild(orb);
    setTimeout(function(){ if(orb.parentNode) orb.remove(); }, 1300);
  }
  btn.onclick=function(){
    clearInterval(timer); clearInterval(spawner); arena.innerHTML='';
    score=0; timeLeft=20; scEl.textContent='0'; tmEl.textContent='20'; btn.disabled=true; btn.textContent='Playing...';
    spawn();
    spawner=setInterval(spawn, 650);
    timer=setInterval(function(){
      timeLeft--; tmEl.textContent=timeLeft;
      if(timeLeft<=0){ clearInterval(timer); clearInterval(spawner); arena.innerHTML='<div style="height:100%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;">Final Score: '+score+'</div>'; btn.disabled=false; btn.textContent='Play Again'; }
    }, 1000);
  };
})();
</script>`,
          targetIso: '',
          ctaLabel: '',
          ctaUrl: '',
          items: [],
        },
      };
    }

    if (lower.includes('beat') || lower.includes('synth') || lower.includes('music')) {
      return {
        actionType: Object.keys(patch).length > 0 ? 'both' : 'create_or_update_feature',
        summary: 'Built a responsive Web Audio Beat Pad & Synth Studio page.',
        siteConfigPatch: Object.keys(patch).length > 0 ? patch : null,
        feature: {
          title: 'Beat Pad Studio',
          description: 'Play live synthesized chords and drum pads right in your browser.',
          kind: 'interactive_app',
          placement: 'nav_page',
          icon: 'Music',
          htmlCode: `<div style="padding:18px;border-radius:16px;background:var(--card);border:1px solid var(--border);display:flex;flex-direction:column;gap:14px;">
  <div><h2 style="margin:0;font-size:18px;">Suncheck Synth Pad</h2><p style="margin:2px 0 0;font-size:12px;color:var(--muted);">Tap pads to play live Web Audio tones</p></div>
  <div id="pads" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(95px,1fr));gap:10px;"></div>
</div>
<script>
(function(){
  var notes=[{n:'Kick',f:110,t:'sine'},{n:'Snare',f:220,t:'triangle'},{n:'C4',f:261.6,t:'sawtooth'},{n:'E4',f:329.6,t:'sawtooth'},{n:'G4',f:392,t:'sine'},{n:'A4',f:440,t:'triangle'},{n:'B4',f:493.8,t:'sine'},{n:'C5',f:523.2,t:'triangle'}];
  var ctx=null, grid=document.getElementById('pads');
  notes.forEach(function(item){
    var b=document.createElement('button');
    b.textContent=item.n;
    b.style.cssText='min-height:64px;border-radius:14px;border:1px solid var(--border);background:var(--bg);color:var(--fg);font-weight:700;font-size:14px;cursor:pointer;transition:transform .08s,background .12s;';
    b.onclick=function(){
      ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
      var osc=ctx.createOscillator(), g=ctx.createGain();
      osc.type=item.t; osc.frequency.value=item.f;
      g.gain.setValueAtTime(0.25, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+0.32);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime+0.34);
      b.style.background='var(--accent)'; b.style.color='#fff'; b.style.transform='scale(0.96)';
      setTimeout(function(){ b.style.background='var(--bg)'; b.style.color='var(--fg)'; b.style.transform='scale(1)'; }, 160);
    };
    grid.appendChild(b);
  });
})();
</script>`,
          targetIso: '',
          ctaLabel: '',
          ctaUrl: '',
          items: [],
        },
      };
    }

    if (lower.includes('rule') || lower.includes('faq') || lower.includes('guide')) {
      return {
        actionType: Object.keys(patch).length > 0 ? 'both' : 'create_or_update_feature',
        summary: 'Created a structured Community Guide & FAQ card.',
        siteConfigPatch: Object.keys(patch).length > 0 ? patch : null,
        feature: {
          title: 'Community Guide & Rules',
          description: 'Quick guidelines and tips for everyone on the platform.',
          kind: 'faq_guide',
          placement: 'nav_page',
          icon: 'BookOpen',
          htmlCode: '',
          targetIso: '',
          ctaLabel: '',
          ctaUrl: '',
          items: [
            { id: 'r1', title: 'Share authentic media', body: 'Post videos, clips, and discussions you created or curated with credit.', url: '' },
            { id: 'r2', title: 'Earn 100K Verification', body: 'Reach 100,000 followers to unlock your verified creator badge on the Scoreboard.', url: '' },
            { id: 'r3', title: 'Respect community threads', body: 'Keep replies constructive and relevant to the topic.', url: '' },
          ],
        },
      };
    }

    // If pure config changes were detected without a widget request
    if (Object.keys(patch).length > 0 && !editingFeature) {
      return {
        actionType: 'update_site_config',
        summary: 'Prepared your requested site theme/configuration updates. Review and click Publish Live to Website.',
        feature: null,
        siteConfigPatch: patch,
      };
    }

    // General responsive interactive custom module matching the prompt
    const cleanTitle = clampString(prompt.replace(/^(add|create|build|make)\s+(a|an|the)?\s*/i, ''), 42) || 'Custom Feature';
    const safeTitleHtml = cleanTitle.replace(/[<>&"]/g, '');
    const safePromptHtml = prompt.slice(0, 220).replace(/[<>&"]/g, '');
    return {
      actionType: 'create_or_update_feature',
      summary: `Built a responsive custom interactive module for "${cleanTitle}".`,
      siteConfigPatch: Object.keys(patch).length > 0 ? patch : null,
      feature: {
        title: cleanTitle,
        description: prompt.slice(0, 140),
        kind: 'interactive_app',
        placement: editingFeature?.placement || 'nav_page',
        icon: 'Sparkles',
        htmlCode: `<div style="padding:18px;border-radius:16px;background:var(--card);border:1px solid var(--border);display:flex;flex-direction:column;gap:12px;">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
    <h2 style="margin:0;font-size:18px;">${safeTitleHtml}</h2>
    <span style="font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(255,90,31,0.14);color:var(--accent);">Live Module</span>
  </div>
  <p style="margin:0;font-size:13px;color:var(--muted);line-height:1.5;">${safePromptHtml}</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;">
    <input id="item-in" type="text" placeholder="Add an entry or note..." style="flex:1;min-width:160px;min-height:42px;padding:0 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg);color:var(--fg);font-size:13px;" />
    <button id="add-btn" style="min-height:42px;padding:0 16px;border:none;border-radius:10px;background:var(--accent);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">Add</button>
  </div>
  <div id="entries" style="display:flex;flex-direction:column;gap:8px;"></div>
</div>
<script>
(function(){
  var key='sc_mod_'+${JSON.stringify(cleanTitle.slice(0, 24))};
  var list=[];
  try{ list=JSON.parse(localStorage.getItem(key)||'[]'); }catch(e){}
  var box=document.getElementById('entries'), inp=document.getElementById('item-in');
  function render(){
    box.innerHTML='';
    list.forEach(function(txt, idx){
      var row=document.createElement('div');
      row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;background:var(--bg);border:1px solid var(--border);font-size:13px;';
      var span=document.createElement('span'); span.textContent=txt;
      var del=document.createElement('button'); del.textContent='Remove'; del.style.cssText='border:none;background:transparent;color:var(--muted);font-size:12px;cursor:pointer;';
      del.onclick=function(){ list.splice(idx,1); try{localStorage.setItem(key,JSON.stringify(list));}catch(e){} render(); };
      row.appendChild(span); row.appendChild(del); box.appendChild(row);
    });
  }
  document.getElementById('add-btn').onclick=function(){
    var v=inp.value.trim(); if(!v) return;
    list.unshift(v); inp.value='';
    try{localStorage.setItem(key,JSON.stringify(list));}catch(e){}
    render();
  };
  render();
})();
</script>`,
        targetIso: '',
        ctaLabel: '',
        ctaUrl: '',
        items: [],
      },
    };
  }

  app.post('/api/founder/generate-feature', async (req, res) => {
    try {
      await verifyFounderToken(req.headers.authorization);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'UNAUTHORIZED';
      if (msg === 'FORBIDDEN') {
        res.status(403).json({ error: 'Only the verified site founder can use the AI Feature Builder.' });
        return;
      }
      res.status(401).json({ error: 'Authentication required. Please sign in with your founder Google account.' });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (prompt.length < 3 || prompt.length > 2000) {
      res.status(400).json({ error: 'Please describe the feature or site update in 3 to 2000 characters.' });
      return;
    }

    const currentSiteName = clampString(req.body?.currentSiteConfig?.siteName, 40) || 'SUNCHECK';
    const currentAccent = clampString(req.body?.currentSiteConfig?.accentColor, 12) || '#FF5A1F';
    const editingFeature =
      req.body?.editingFeature && typeof req.body.editingFeature === 'object'
        ? {
            title: clampString(req.body.editingFeature.title, 80),
            kind: clampString(req.body.editingFeature.kind, 40),
            placement: clampString(req.body.editingFeature.placement, 40),
            description: clampString(req.body.editingFeature.description, 300),
            htmlCode:
              typeof req.body.editingFeature.htmlCode === 'string'
                ? req.body.editingFeature.htmlCode.slice(0, 20000)
                : '',
          }
        : null;

    try {
      const hasApiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
      if (!hasApiKey) {
        const builtIn = buildSmartFallbackFeatureResponse(
          prompt,
          currentSiteName,
          currentAccent,
          editingFeature
        );
        res.json({
          ...builtIn,
          engine: 'built-in',
          engineNote:
            'Built using SUNCHECK Smart Builder (add GEMINI_API_KEY in AI Studio Secrets for full Gemini AI code generation).',
        });
        return;
      }

      const ai = getGeminiClient();

      const systemInstruction = `You are the ultra-capable live in-website Feature Builder inside ${currentSiteName} (a social media platform combining widescreen videos, vertical clips, short posts/polls, nested community threads, a 100k-follower Creator Verification system, and a User Ranking Scoreboard).
The verified Founder is describing a new feature, custom page, interactive widget, Google Search Console / SEO configuration, or site-wide visual/configuration update they want added or changed directly on the live website.

Choose the best output structure:
1. "create_or_update_feature": Build a new feature module (or update the one passed in editingFeature).
   - kind = "interactive_app": Best for ANY custom interactive UI, mini-game, calculator, beat-maker/audio synth, Pomodoro timer, drawing pad, interactive quiz, poll/checklist, dashboard card, live ticker, SEO checker, or custom page layout! Write complete, self-contained HTML + <style> + <script> in "htmlCode" with ZERO external CDN dependencies so it runs reliably inside a sandboxed iframe.
     - Use CSS variables already provided by the host frame: var(--bg), var(--card), var(--fg), var(--muted), var(--border), var(--accent).
     - Design cleanly and RESPONSIVELY for both 360px mobile phones and desktop: use fluid 100% widths (width: 100%; max-width: 100%;), CSS Grid / Flexbox with flex-wrap, clamp() typography, zero fixed-pixel widths > 300px, zero horizontal scrollbars, and touch-friendly >=42px buttons with crisp contrast.
     - NEVER call window.alert, window.confirm, or window.prompt.
     - NEVER include placeholder fake social users or fake telemetry metrics unless specifically asked for a local game/tool demo state.
   - kind = "feedback_box": Best when the founder asks for a persistent user Idea Box, Feature Request board, Community Suggestion Box, Bug Report wall, or Voting Board stored in the site database.
   - kind = "leaderboard": Best when the founder asks for a live Top Creators / Trending Posts leaderboard using real site users and posts.
   - kind = "countdown": Best when the founder asks for a live event or launch countdown timer (provide a future ISO-8601 timestamp in targetIso).
   - kind = "faq_guide": Best for Rules, FAQ, About, Welcome Guide, or Handbook cards (populate "items" with {id, title, body, url:""}).
   - kind = "embed_links": Best for a curated directory of external links, merch, socials, or partner resources (populate "items" with valid https:// URLs).
   - placement:
     - "nav_page": Adds a brand new tab & full dedicated page to the website navigation bar (great for games, tools, guides, suggestion boards, music rooms).
     - "home_top": Renders directly at the top of the Home feed.
     - "sidebar": Renders in the right discovery sidebar.
     - "floating_widget": Renders as a floating quick-open tool drawer on every page.
2. "update_site_config": When the founder asks to change branding, siteName, hex accentColor (currently ${currentAccent}), welcomeBlurb, announcement banner, add communities, show/hide Clips/Videos/Threads tabs, OR configure Google Search Console verification (siteConfigPatch.googleSiteVerification) / Bing Webmaster verification (siteConfigPatch.bingSiteVerification).
   - If the founder pastes a Google Search Console <meta name="google-site-verification" content="TOKEN" /> tag or googleXXXX.html filename, extract TOKEN into siteConfigPatch.googleSiteVerification!
3. "both": When the prompt asks for both a new feature module AND site config/theme/SEO verification changes.

Only populate fields in siteConfigPatch that the founder actually asked to change. Keep strings concise and strictly within schema limits.`;

      const userContent = editingFeature
        ? `Founder request: "${prompt}"\n\nExisting feature being edited:\n${JSON.stringify(editingFeature)}`
        : `Founder request: "${prompt}"`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userContent,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              actionType: {
                type: Type.STRING,
                enum: ['create_or_update_feature', 'update_site_config', 'both'],
              },
              summary: {
                type: Type.STRING,
                description: 'Short 1-2 sentence plain-language summary of what was generated.',
              },
              feature: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  kind: {
                    type: Type.STRING,
                    enum: [...VALID_KINDS],
                  },
                  placement: {
                    type: Type.STRING,
                    enum: [...VALID_PLACEMENTS],
                  },
                  icon: {
                    type: Type.STRING,
                    enum: [...VALID_ICONS],
                  },
                  htmlCode: {
                    type: Type.STRING,
                    description: 'Self-contained HTML + CSS + JS for interactive_app features; empty string otherwise.',
                  },
                  targetIso: { type: Type.STRING },
                  ctaLabel: { type: Type.STRING },
                  ctaUrl: { type: Type.STRING },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        title: { type: Type.STRING },
                        body: { type: Type.STRING },
                        url: { type: Type.STRING },
                      },
                    },
                  },
                },
                required: ['title', 'kind', 'placement', 'icon'],
              },
              siteConfigPatch: {
                type: Type.OBJECT,
                properties: {
                  siteName: { type: Type.STRING },
                  accentColor: { type: Type.STRING },
                  welcomeBlurb: { type: Type.STRING },
                  announcementEnabled: { type: Type.BOOLEAN },
                  announcementTitle: { type: Type.STRING },
                  announcementBody: { type: Type.STRING },
                  addCommunities: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  showClipsTab: { type: Type.BOOLEAN },
                  showVideosTab: { type: Type.BOOLEAN },
                  showThreadsTab: { type: Type.BOOLEAN },
                  googleSiteVerification: { type: Type.STRING },
                  bingSiteVerification: { type: Type.STRING },
                },
              },
            },
            required: ['actionType', 'summary'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const sanitized = sanitizeGeneratedResponse(parsed);
      res.json({
        ...sanitized,
        engine: 'gemini',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate feature right now.';
      const builtIn = buildSmartFallbackFeatureResponse(
        prompt,
        currentSiteName,
        currentAccent,
        editingFeature
      );
      res.json({
        ...builtIn,
        engine: 'built-in',
        engineNote: `Gemini unavailable (${msg.slice(0, 90)}); built with SUNCHECK Smart Builder instead.`,
      });
    }
  });

  function buildProceduralVisualSvg(
    mode: 'icon' | 'banner',
    prompt: string,
    primaryColor: string,
    secondaryColor: string
  ): string {
    let hash = 2166136261;
    for (let i = 0; i < prompt.length; i++) {
      hash ^= prompt.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const seed = Math.abs(hash);
    if (mode === 'icon') {
      const cx = 220 + (seed % 72);
      const cy = 220 + ((seed >> 4) % 72);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${primaryColor}"/><stop offset="100%" stop-color="${secondaryColor}"/></linearGradient><radialGradient id="g2" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/><stop offset="60%" stop-color="${primaryColor}" stop-opacity="0.65"/><stop offset="100%" stop-color="#0B0D12" stop-opacity="0"/></radialGradient></defs><rect width="512" height="512" fill="#0B0D12"/><circle cx="256" cy="256" r="240" fill="url(#g1)" opacity="0.28"/><circle cx="${cx}" cy="${cy}" r="165" fill="url(#g2)"/><polygon points="256,88 398,256 256,424 114,256" fill="none" stroke="url(#g1)" stroke-width="18"/><circle cx="256" cy="256" r="68" fill="url(#g1)"/><circle cx="256" cy="256" r="28" fill="#ffffff" opacity="0.9"/></svg>`;
    }
    const waveY = 230 + (seed % 60);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0B0D12"/><stop offset="50%" stop-color="${secondaryColor}"/><stop offset="100%" stop-color="${primaryColor}"/></linearGradient><linearGradient id="rib" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${primaryColor}"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0.7"/></linearGradient></defs><rect width="1200" height="400" fill="url(#bg)"/><circle cx="920" cy="140" r="190" fill="${primaryColor}" opacity="0.32"/><circle cx="320" cy="90" r="140" fill="${secondaryColor}" opacity="0.35"/><path d="M0 ${waveY} Q 300 ${waveY - 120} 600 ${waveY} T 1200 ${waveY - 20} L 1200 400 L 0 400 Z" fill="url(#rib)" opacity="0.28"/><path d="M0 ${waveY + 45} Q 340 ${waveY - 40} 680 ${waveY + 35} T 1200 ${waveY + 20}" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="6"/></svg>`;
  }

  app.post('/api/ai/generate-visual', async (req, res) => {
    try {
      await verifySignedInUser(req.headers.authorization);
    } catch {
      res.status(401).json({ error: 'Please sign in with Google to generate custom AI artwork.' });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (prompt.length < 2 || prompt.length > 400) {
      res.status(400).json({ error: 'Please enter a short description between 2 and 400 characters.' });
      return;
    }

    const mode: 'icon' | 'banner' = req.body?.mode === 'banner' ? 'banner' : 'icon';
    const style = clampString(req.body?.style, 40) || 'vibrant neon';
    const primaryColor = sanitizeHexColor(req.body?.primaryColor, '#FF5A1F');
    const secondaryColor = sanitizeHexColor(req.body?.secondaryColor, '#7C3AED');

    try {
      const hasApiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
      if (!hasApiKey) {
        res.json({
          svg: buildProceduralVisualSvg(mode, prompt, primaryColor, secondaryColor),
          summary: `Generated ${style} vector artwork for "${prompt}" using built-in studio renderer.`,
          engine: 'built-in',
        });
        return;
      }

      const ai = getGeminiClient();
      const dimensions = mode === 'icon' ? '512x512 square avatar icon (viewBox="0 0 512 512")' : '1200x400 widescreen profile banner (viewBox="0 0 1200 400")';

      const systemInstruction = `You are a digital vector illustrator designing bespoke profile artwork for a social media platform.
Create a rich, expressive, layered ${dimensions} in pure inline <svg> markup matching the requested prompt and style "${style}".
Palette guidance: weave ${primaryColor} and ${secondaryColor} with complementary highlights, gradients (<linearGradient>, <radialGradient>), geometric depth, silhouettes, glow shapes, and clean composition.
${mode === 'icon'
  ? 'For an avatar icon: place a strong centered focal emblem, character silhouette, cosmic object, or expressive crest that looks crisp inside a circular crop at both 36px and 128px.'
  : 'For a profile banner: craft an atmospheric panoramic composition (horizons, ribbons, prisms, cosmic rays, city skylines, soundwaves, or abstract landscapes) leaving clean visual breathing room on the bottom-left where an avatar badge overlaps.'}
Strict technical rules:
- Output ONLY pure SVG elements (<defs>, <linearGradient>, <radialGradient>, <rect>, <circle>, <ellipse>, <path>, <polygon>, <g>).
- NEVER include <script>, <foreignObject>, <image>, event handlers, external URLs, or CSS @import.
- Set explicit viewBox="${mode === 'icon' ? '0 0 512 512' : '0 0 1200 400'}" and xmlns="http://www.w3.org/2000/svg".`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Design a ${mode} for: "${prompt}". Style: ${style}. Colors: ${primaryColor} and ${secondaryColor}.`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              svg: {
                type: Type.STRING,
                description: `Complete self-contained <svg> artwork with viewBox="${mode === 'icon' ? '0 0 512 512' : '0 0 1200 400'}".`,
              },
              summary: {
                type: Type.STRING,
                description: 'Brief 1-sentence description of the generated artwork.',
              },
            },
            required: ['svg', 'summary'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const rawSvg = typeof parsed.svg === 'string' ? parsed.svg : '';
      const cleanSvg = sanitizeGeneratedSvg(rawSvg, mode);
      if (!cleanSvg) {
        res.json({
          svg: buildProceduralVisualSvg(mode, prompt, primaryColor, secondaryColor),
          summary: `Generated ${style} vector artwork for "${prompt}".`,
          engine: 'built-in',
        });
        return;
      }

      res.json({
        svg: cleanSvg,
        summary: clampString(parsed.summary, 180) || 'Custom AI artwork generated.',
        engine: 'gemini',
      });
    } catch {
      res.json({
        svg: buildProceduralVisualSvg(mode, prompt, primaryColor, secondaryColor),
        summary: `Generated ${style} vector artwork for "${prompt}" using built-in studio renderer.`,
        engine: 'built-in',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      const accept = req.headers.accept || '';
      const isPageReq =
        req.method === 'GET' &&
        !req.path.startsWith('/api/') &&
        !req.path.startsWith('/@') &&
        !req.path.startsWith('/src/') &&
        !req.path.startsWith('/node_modules/') &&
        !req.path.includes('.') &&
        accept.includes('text/html');

      if (!isPageReq) {
        next();
        return;
      }

      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const seo = await fetchPublicSiteSeo();
        const origin = resolvePublicOrigin(req);
        res.status(200).type('text/html; charset=utf-8').send(injectSeoMetaIntoHtml(transformed, origin, seo));
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.use(async (req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        try {
          const rawHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
          const seo = await fetchPublicSiteSeo();
          const origin = resolvePublicOrigin(req);
          res.status(200).type('text/html; charset=utf-8').send(injectSeoMetaIntoHtml(rawHtml, origin, seo));
        } catch (err) {
          next(err);
        }
        return;
      }
      next();
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SUNCHECK server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SUNCHECK server:', err);
  process.exit(1);
});
