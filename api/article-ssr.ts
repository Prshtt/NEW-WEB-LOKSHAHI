import fs from 'fs';
import path from 'path';
import {
  type VercelRequest,
  type VercelResponse,
  getPgPool,
  resolveVercelAdmin,
  stripHtmlTags,
} from './_db.ts';

let cachedIndexHtml: string | null = null;

function escapeAttr(str?: string | null): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

function serializePreloadedArticle(article: any): string {
  return JSON.stringify(article)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

async function getHtmlTemplate(baseUrl: string): Promise<string> {
  if (cachedIndexHtml) return cachedIndexHtml;

  const candidates = [
    path.resolve(process.cwd(), 'dist/index.html'),
    path.resolve(process.cwd(), 'index.html'),
  ];

  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        if (raw.includes('/assets/') || p.endsWith('dist/index.html')) {
          cachedIndexHtml = raw;
          return raw;
        }
      }
    } catch (e) {}
  }

  try {
    const resp = await fetch(`${baseUrl}/index.html`);
    if (resp.ok) {
      const text = await resp.text();
      if (text && text.includes('<head>') && text.includes('/assets/')) {
        cachedIndexHtml = text;
        return text;
      }
    }
  } catch (e) {}

  return fs.existsSync(candidates[1])
    ? fs.readFileSync(candidates[1], 'utf-8')
    : '<!doctype html><html lang="mr"><head><meta charset="UTF-8" /><title>Lokshahi Live News</title></head><body><div id="root"></div></body></html>';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'www.lokshahilivenews.com').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim() || 'https';
  const baseUrl = host.includes('lokshahilivenews.com') ? `https://${host}` : `${proto}://${host}`;

  let rawSlug = ((req.query?.slug as string) || '').replace(/\/+$/, '');
  if (!rawSlug && req.url) {
    const parts = req.url.split('?')[0].split('/').filter(Boolean);
    rawSlug = parts[parts.length - 1] || '';
  }

  let decodedSlug = rawSlug;
  try {
    decodedSlug = decodeURIComponent(rawSlug).replace(/\/+$/, '');
  } catch (e) {}

  let article: any = null;
  let isAdmin = false;
  const pool = getPgPool();

  if (pool && decodedSlug) {
    try {
      const isNum = /^\d+$/.test(decodedSlug);
      const idNum = isNum ? parseInt(decodedSlug, 10) : -1;
      const query = isNum
        ? `SELECT n.*, COALESCE(NULLIF(n.category_name_mr, ''), c.name_mr) AS category_name_mr,
                  COALESCE(NULLIF(n.category_name_en, ''), c.name_en) AS category_name_en
           FROM news_articles n LEFT JOIN categories c ON n.category_slug = c.slug
           WHERE n.id = $1 OR n.slug = $2 OR n.slug = $3 LIMIT 1`
        : `SELECT n.*, COALESCE(NULLIF(n.category_name_mr, ''), c.name_mr) AS category_name_mr,
                  COALESCE(NULLIF(n.category_name_en, ''), c.name_en) AS category_name_en
           FROM news_articles n LEFT JOIN categories c ON n.category_slug = c.slug
           WHERE n.slug = $1 OR n.slug = $2 LIMIT 1`;
      const result = await pool.query(query, isNum ? [idNum, decodedSlug, rawSlug] : [decodedSlug, rawSlug]);
      if (result.rows.length > 0) {
        article = result.rows[0];
      }
      if (article && Number(article.is_published) !== 1) {
        isAdmin = Boolean(await resolveVercelAdmin(req, pool));
      }
    } catch (e) {
      console.error('Vercel SSR DB lookup error:', e);
      // DB failed — fall through to internal API fallback below
    }
  }

  // If DB query failed or pool unavailable, call internal /api/news/:slug
  if (!article && decodedSlug) {
    try {
      const internalBase = `${proto}://${host}`;
      const resp = await fetch(`${internalBase}/api/news/${encodeURIComponent(decodedSlug)}`);
      if (resp.ok) {
        const json = await resp.json();
        article = json?.article || null;
      }
    } catch (e) {
      console.error('SSR internal API fallback error:', e);
    }
  }

  if (!article && !pool && process.env.BACKEND_API_URL && decodedSlug) {
    try {
      const backendBase = process.env.BACKEND_API_URL.trim().replace(/\/+$/, '');
      const resp = await fetch(`${backendBase}/api/news/${encodeURIComponent(decodedSlug)}`);
      if (resp.ok) {
        const json = await resp.json();
        article = json?.article || null;
      }
    } catch (e) {}
  }

  let html = await getHtmlTemplate(baseUrl);
  let statusCode = 200;

  if (article && (article.is_published === 1 || isAdmin)) {
    const cleanTitle = stripHtmlTags(article.social_title || article.title_mr || article.title_en);
    const cleanDesc =
      stripHtmlTags(article.social_description || article.description_mr || article.description_en) || cleanTitle;
    const pageTitle = `${cleanTitle} | लोकशाही LIVE NEWS`;
    const articleUrl = `${baseUrl}/article/${encodeURIComponent(article.slug)}`;

    const rawImage = (article.social_image && String(article.social_image).trim()) || article.featured_image || '';
    let imageUrl = `${baseUrl}/logo.png`;
    let mimeType = 'image/jpeg';

    if (rawImage.startsWith('data:image/')) {
      imageUrl = `${baseUrl}/api/og-image/${encodeURIComponent(article.slug)}`;
      const m = rawImage.match(/^data:(image\/[a-zA-Z0-9+.-]+);/);
      if (m?.[1]) mimeType = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
    } else if (rawImage.startsWith('http://') || rawImage.startsWith('https://')) {
      imageUrl = rawImage.startsWith('http://') ? rawImage.replace('http://', 'https://') : rawImage;
    } else if (rawImage && !rawImage.startsWith('blob:')) {
      imageUrl = `${baseUrl}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`;
    }

    const escapedTitle = escapeAttr(cleanTitle);
    const escapedPageTitle = escapeAttr(pageTitle);
    const escapedDesc = escapeAttr(cleanDesc);

    const metaBlock = `<!-- META_TAGS_START -->
    <title>${escapedPageTitle}</title>
    <meta name="description" content="${escapedDesc}" />
    <link rel="canonical" href="${articleUrl}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Lokshahi Live News" />
    <meta property="og:title" content="${escapedTitle}" />
    <meta property="og:description" content="${escapedDesc}" />
    <meta property="og:image" content="${imageUrl}" />
    <meta property="og:image:secure_url" content="${imageUrl}" />
    <meta property="og:image:alt" content="${escapedTitle}" />
    <meta property="og:image:type" content="${mimeType}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:url" content="${articleUrl}" />
    <meta property="og:locale" content="mr_IN" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapedTitle}" />
    <meta name="twitter:description" content="${escapedDesc}" />
    <meta name="twitter:image" content="${imageUrl}" />
    <meta name="twitter:image:alt" content="${escapedTitle}" />
    <!-- META_TAGS_END -->`;

    if (html.includes('<!-- META_TAGS_START -->') && html.includes('<!-- META_TAGS_END -->')) {
      html = html.replace(/<!-- META_TAGS_START -->[\s\S]*?<!-- META_TAGS_END -->/, metaBlock);
    } else if (html.includes('<head>')) {
      html = html.replace('<head>', `<head>\n${metaBlock}`);
    }

    html = html.replace(
      '</head>',
      `<script>window.__PRELOADED_ARTICLE__ = ${serializePreloadedArticle(article)};</script>\n</head>`
    );
  } else {
    // Serve HTTP 200 SPA shell with noindex so upstream CDN/proxies never replace with 404.html redirect to '/'
    statusCode = 200;
    const notFoundMeta = `<!-- META_TAGS_START -->
    <title>बातमी सापडली नाही | Lokshahi Live News</title>
    <meta name="description" content="आपण शोधत असलेली बातमी उपलब्ध नाही किंवा हलवली गेली आहे." />
    <meta name="robots" content="noindex, nofollow" />
    <!-- META_TAGS_END -->`;
    if (html.includes('<!-- META_TAGS_START -->') && html.includes('<!-- META_TAGS_END -->')) {
      html = html.replace(/<!-- META_TAGS_START -->[\s\S]*?<!-- META_TAGS_END -->/, notFoundMeta);
    }
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  return res.status(statusCode).send(html);
}
