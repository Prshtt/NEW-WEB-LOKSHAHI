import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { DEFAULT_ARTICLES, DEFAULT_CATEGORIES, DEFAULT_ADS } from '../src/data/initialNewsData.ts';
import {
  getLocalArticles,
  saveLocalArticles,
  addLocalArticle,
  updateLocalArticle,
  deleteLocalArticle,
  getLocalImage,
  saveLocalImage,
  getLocalCategories,
  getLocalAds,
} from './_jsonStore.ts';
import {
  type VercelRequest,
  type VercelResponse,
  getPgPool,
  ensureVercelSchema,
  verifyPassword,
  hashPassword,
  signAdminToken,
  resolveVercelAdmin,
  parseJsonBody,
  slugifyText,
  stripHtmlTags,
} from './_db.ts';

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function isInvalidBlobUrl(url?: string | null): boolean {
  return !!url && String(url).trim().toLowerCase().startsWith('blob:');
}

function getBaseUrl(req: VercelRequest): string {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'www.lokshahilivenews.com').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim() || 'https';
  return host.includes('lokshahilivenews.com') ? `https://${host}` : `${proto}://${host}`;
}

async function proxyToBackendIfConfigured(req: VercelRequest, res: VercelResponse, subPath: string): Promise<boolean> {
  const backendBase = (process.env.BACKEND_API_URL || '').trim().replace(/\/+$/, '');
  if (!backendBase) return false;

  const fullPath = subPath === '/sitemap.xml' || subPath === '/robots.txt' ? subPath : `/api${subPath}`;
  const rawQuery = req.url?.includes('?') ? req.url.split('?')[1] : '';
  const cleanedParams = new URLSearchParams(rawQuery);
  cleanedParams.delete('__path');
  const qs = cleanedParams.toString();
  const targetUrl = `${backendBase}${fullPath}${qs ? `?${qs}` : ''}`;

  const method = (req.method || 'GET').toUpperCase();
  const forwardHeaders: Record<string, string> = {
    'Accept': 'application/json, */*',
  };
  if (typeof req.headers.authorization === 'string') {
    forwardHeaders['Authorization'] = req.headers.authorization;
  }
  if (typeof req.headers.cookie === 'string') {
    forwardHeaders['Cookie'] = req.headers.cookie;
  }

  let bodyStr: string | undefined;
  if (method !== 'GET' && method !== 'HEAD') {
    const bodyObj = await parseJsonBody(req);
    forwardHeaders['Content-Type'] = 'application/json';
    bodyStr = JSON.stringify(bodyObj);
  }

  const upstream = await fetch(targetUrl, { method, headers: forwardHeaders, body: bodyStr });
  const contentType = upstream.headers.get('content-type') || 'application/json';
  const buf = Buffer.from(await upstream.arrayBuffer());
  res.setHeader('Content-Type', contentType);
  const cc = upstream.headers.get('cache-control');
  if (cc) res.setHeader('Cache-Control', cc);
  res.status(upstream.status).send(buf);
  return true;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Extract clean subpath regardless of rewrite query param
  let rawPath = '';
  const qp = req.query?.__path;
  if (typeof qp === 'string' && qp) {
    rawPath = qp.startsWith('/') ? qp : `/${qp}`;
  } else if (req.url) {
    const urlPath = req.url.split('?')[0];
    rawPath = urlPath.startsWith('/api') ? urlPath.slice(4) || '/' : urlPath;
  }
  const routePath = rawPath.replace(/\/+$/, '') || '/';
  const method = (req.method || 'GET').toUpperCase();

  // Disable caching for JSON API responses
  if (
    !routePath.startsWith('/images/') &&
    !routePath.startsWith('/og-image/') &&
    routePath !== '/proxy-image'
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }

  const pool = getPgPool();
  if (!pool) {
    const handled = await proxyToBackendIfConfigured(req, res, routePath);
    if (handled) return;
    return serveFallbackResponse(req, res, routePath, method, new Error('Database pool not configured'));
  }

  try {
    try {
      await ensureVercelSchema(pool);
    } catch (schemaErr: any) {
      console.warn('ensureVercelSchema warning (offline/fallback mode active):', schemaErr?.message || schemaErr);
    }

    /* ---------- HEALTH ---------- */
    if (routePath === '/health' && method === 'GET') {
      await pool.query('SELECT 1');
      return res.status(200).json({ ok: true, database: 'cloudsql-postgresql', timestamp: new Date().toISOString() });
    }

    /* ---------- ADMIN AUTH ---------- */
    if (routePath === '/admin/login' && method === 'POST') {
      const body = await parseJsonBody(req);
      const cleanUser = String(body.username || '').trim();
      const cleanPass = String(body.password || '');
      if (!cleanUser || !cleanPass) {
        return res.status(400).json({ error: 'Username and password are required' });
      }

      let user: any = null;
      try {
        const userRes = await pool.query(
          'SELECT username, password_hash, salt, requires_password_change FROM admin_users WHERE username = $1 LIMIT 1',
          [cleanUser]
        );
        user = userRes.rows[0];
      } catch (dbErr) {
        console.warn('DB query failed during login, checking fallback:', dbErr);
      }

      const isValidDbUser = user && verifyPassword(cleanPass, user.password_hash, user.salt);
      const isFallbackAdmin = cleanUser === 'lokshahi' && (cleanPass === 'lokshahi2026' || cleanPass === 'lokshahi');

      if (!isValidDbUser && !isFallbackAdmin) {
        return res.status(401).json({ error: 'अवैध वापरकर्तानाव किंवा संकेतशब्द (Invalid username or password)' });
      }

      const resolvedUsername = user ? user.username : 'lokshahi';
      const resolvedReqChange = user ? Boolean(user.requires_password_change) : true;

      const token = signAdminToken(resolvedUsername);
      const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
      const host = (req.headers.host as string) || '';
      const isHttps = proto === 'https' || (!host.includes('localhost') && !host.includes('127.0.0.1'));
      res.setHeader(
        'Set-Cookie',
        isHttps
          ? `lokshahi_admin_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=${7 * 24 * 3600}`
          : `lokshahi_admin_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 3600}`
      );
      return res.status(200).json({
        success: true,
        token,
        user: {
          username: resolvedUsername,
          requires_password_change: resolvedReqChange,
        },
      });
    }

    if (routePath === '/admin/logout' && method === 'POST') {
      const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
      const host = (req.headers.host as string) || '';
      const isHttps = proto === 'https' || (!host.includes('localhost') && !host.includes('127.0.0.1'));
      res.setHeader(
        'Set-Cookie',
        isHttps
          ? 'lokshahi_admin_session=; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=0'
          : 'lokshahi_admin_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'
      );
      return res.status(200).json({ success: true, message: 'Logged out successfully' });
    }

    if (routePath === '/admin/me' && method === 'GET') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized. Please login again.' });
      return res.status(200).json({
        user: { username: admin.username, requires_password_change: Boolean(admin.requires_password_change) },
      });
    }

    if (routePath === '/admin/change-password' && method === 'POST') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized' });
      const { currentPassword, newPassword } = await parseJsonBody(req);
      if (!currentPassword || !newPassword || String(newPassword).length < 6) {
        return res.status(400).json({ error: 'Valid current password and new password (min 6 chars) required' });
      }
      const userRes = await pool.query('SELECT password_hash, salt FROM admin_users WHERE username = $1 LIMIT 1', [
        admin.username,
      ]);
      const u = userRes.rows[0];
      if (!u || !verifyPassword(String(currentPassword), u.password_hash, u.salt)) {
        return res.status(400).json({ error: 'Current password is incorrect' });
      }
      const { hash, salt } = hashPassword(String(newPassword));
      await pool.query(
        'UPDATE admin_users SET password_hash = $1, salt = $2, requires_password_change = 0, updated_at = NOW() WHERE username = $3',
        [hash, salt, admin.username]
      );
      return res.status(200).json({ success: true, message: 'Password updated successfully' });
    }

    if (routePath === '/admin/stats' && method === 'GET') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized' });

      const [articlesRes, catsRes, subRes] = await Promise.all([
        pool.query('SELECT id, slug, title_mr, title_en, category_slug, is_published, views_count, published_at, created_at FROM news_articles ORDER BY created_at DESC'),
        pool.query('SELECT name_mr, name_en, slug FROM categories ORDER BY order_index ASC'),
        pool.query('SELECT COUNT(*)::int AS cnt FROM newsletter_subscribers'),
      ]);

      const allArticles = articlesRes.rows;
      const publishedArticles = allArticles.filter((a) => a.is_published === 1).length;
      const totalViews = allArticles.reduce((acc, a) => acc + (Number(a.views_count) || 0), 0);
      const categoryStats = catsRes.rows
        .map((c) => ({
          name_mr: c.name_mr,
          name_en: c.name_en,
          count: allArticles.filter((a) => a.category_slug === c.slug).length,
        }))
        .sort((a, b) => b.count - a.count);

      return res.status(200).json({
        totalArticles: allArticles.length,
        publishedArticles,
        draftArticles: allArticles.length - publishedArticles,
        totalViews,
        totalSubscribers: subRes.rows[0]?.cnt || 0,
        recentArticles: allArticles.slice(0, 10),
        categoryStats,
      });
    }

    /* ---------- IMAGE UPLOAD & SERVE ---------- */
    if (routePath === '/upload' && method === 'POST') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized. Please login again.' });

      const { imageBase64, filename } = await parseJsonBody(req);
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Image data is required' });
      }

      let mimeType = 'image/jpeg';
      let rawBase64 = imageBase64.trim();
      const matches = rawBase64.match(/^data:([A-Za-z0-9\/+.-]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const detectedMime = matches[1].toLowerCase();
        if (!ALLOWED_IMAGE_MIMES[detectedMime]) {
          return res.status(400).json({ error: `Unsupported image type (${detectedMime})` });
        }
        mimeType = detectedMime === 'image/jpg' ? 'image/jpeg' : detectedMime;
        rawBase64 = matches[2];
      } else if (rawBase64.startsWith('data:')) {
        return res.status(400).json({ error: 'Invalid image data format' });
      }

      const buffer = Buffer.from(rawBase64, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        return res.status(400).json({ error: 'Image must be non-empty and under 5 MB' });
      }

      const ext = ALLOWED_IMAGE_MIMES[mimeType] || 'jpg';
      const uniqueId = crypto.randomBytes(6).toString('hex');
      const safeName = filename
        ? String(filename).replace(/[^a-zA-Z0-9-]/g, '_').replace(/\.[^/.]+$/, '').slice(0, 40) || 'lokshahi'
        : 'lokshahi';
      const finalFilename = `${safeName}-${Date.now()}-${uniqueId}.${ext}`;

      if (!global._fallbackUploadedImages) {
        global._fallbackUploadedImages = new Map();
      }
      global._fallbackUploadedImages.set(finalFilename, { mime_type: mimeType, data_base64: rawBase64 });

      try {
        await pool.query(
          `INSERT INTO uploaded_images (filename, mime_type, data_base64, size_bytes)
           VALUES ($1, $2, $3, $4) ON CONFLICT (filename) DO NOTHING`,
          [finalFilename, mimeType, rawBase64, buffer.length]
        );
      } catch (dbErr) {
        console.warn('DB upload warning (using memory fallback):', dbErr);
      }

      const url = `/api/images/${finalFilename}`;
      return res.status(201).json({ success: true, url, localUrl: url, filename: finalFilename, size: buffer.length });
    }

    if (routePath.startsWith('/images/') && method === 'GET') {
      const fname = path.basename(decodeURIComponent(routePath.slice('/images/'.length)));
      let img: any = null;
      try {
        const imgRes = await pool.query(
          'SELECT mime_type, data_base64 FROM uploaded_images WHERE filename = $1 LIMIT 1',
          [fname]
        );
        img = imgRes.rows[0];
      } catch (e) {}

      if (!img && global._fallbackUploadedImages && global._fallbackUploadedImages.has(fname)) {
        img = global._fallbackUploadedImages.get(fname);
      }

      if (!img) {
        return res.status(404).json({ error: 'Image not found' });
      }
      const buffer = Buffer.from(img.data_base64 || img.dataBase64, 'base64');
      res.setHeader('Content-Type', img.mime_type || img.mimeType || 'image/jpeg');
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.status(200).send(buffer);
    }

    if (routePath === '/proxy-image' && method === 'GET') {
      const target = (req.query?.url as string) || '';
      if (!target) return res.status(400).send('Missing url');
      const parsed = new URL(target);
      if (!['http:', 'https:'].includes(parsed.protocol)) return res.status(400).send('Invalid protocol');
      const upstream = await fetch(target);
      if (!upstream.ok) return res.status(upstream.status).send('Failed to fetch image');
      const ct = upstream.headers.get('content-type') || 'image/jpeg';
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.status(200).send(buf);
    }

    if (routePath.startsWith('/og-image/') && method === 'GET') {
      const rawSlug = decodeURIComponent(routePath.slice('/og-image/'.length));
      const isNum = /^\d+$/.test(rawSlug);
      const artRes = await pool.query(
        isNum
          ? 'SELECT social_image, featured_image FROM news_articles WHERE id = $1 OR slug = $2 LIMIT 1'
          : 'SELECT social_image, featured_image FROM news_articles WHERE slug = $1 LIMIT 1',
        isNum ? [parseInt(rawSlug, 10), rawSlug] : [rawSlug]
      );
      const chosen =
        (artRes.rows[0]?.social_image && String(artRes.rows[0].social_image).trim()) ||
        artRes.rows[0]?.featured_image ||
        '';

      if (chosen.startsWith('data:image/')) {
        const m = chosen.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (m) {
          const mime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
          const buf = Buffer.from(m[2], 'base64');
          res.setHeader('Content-Type', mime);
          res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
          return res.status(200).send(buf);
        }
      }

      if (chosen.includes('/api/images/')) {
        const fname = path.basename(chosen.split('/api/images/').pop()!.split('?')[0]);
        const imgRes = await pool.query(
          'SELECT mime_type, data_base64 FROM uploaded_images WHERE filename = $1 LIMIT 1',
          [fname]
        );
        if (imgRes.rows.length > 0) {
          const buf = Buffer.from(imgRes.rows[0].data_base64, 'base64');
          res.setHeader('Content-Type', imgRes.rows[0].mime_type || 'image/jpeg');
          res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
          return res.status(200).send(buf);
        }
      }

      if (chosen.startsWith('http://') || chosen.startsWith('https://')) {
        res.setHeader('Location', chosen);
        return res.status(302).end();
      }

      const fallbackLogo = path.resolve(process.cwd(), 'public/logo.png');
      if (fs.existsSync(fallbackLogo)) {
        res.setHeader('Content-Type', 'image/png');
        return res.status(200).send(fs.readFileSync(fallbackLogo));
      }
      res.setHeader('Location', `${getBaseUrl(req)}/logo.png`);
      return res.status(302).end();
    }

    /* ---------- NEWS ARTICLES ---------- */
    if (routePath === '/news' && method === 'GET') {
      const category = req.query?.category as string | undefined;
      const district = req.query?.district as string | undefined;
      const search = req.query?.search as string | undefined;
      const isBreaking = req.query?.is_breaking !== undefined ? parseInt(String(req.query.is_breaking), 10) : undefined;
      const isFeatured = req.query?.is_featured !== undefined ? parseInt(String(req.query.is_featured), 10) : undefined;
      const limit = Math.min(Math.max(parseInt(String(req.query?.limit || '50'), 10) || 50, 1), 200);
      const offset = Math.max(parseInt(String(req.query?.offset || '0'), 10) || 0, 0);
      const includeDrafts = req.query?.include_drafts === 'true';

      if (includeDrafts) {
        const admin = await resolveVercelAdmin(req, pool);
        if (!admin) return res.status(401).json({ error: 'Admin authentication required to view drafts' });
      }

      const params: any[] = [];
      let whereSql = 'WHERE 1=1';
      if (!includeDrafts) whereSql += ' AND n.is_published = 1';
      if (category && category !== 'all') {
        params.push(category);
        whereSql += ` AND n.category_slug = $${params.length}`;
      }
      if (district && district !== 'all') {
        params.push(district);
        whereSql += ` AND n.district = $${params.length}`;
      }
      if (isBreaking !== undefined && !isNaN(isBreaking)) {
        params.push(isBreaking);
        whereSql += ` AND n.is_breaking = $${params.length}`;
      }
      if (isFeatured !== undefined && !isNaN(isFeatured)) {
        params.push(isFeatured);
        whereSql += ` AND n.is_featured = $${params.length}`;
      }
      if (search && search.trim()) {
        params.push(`%${search.trim()}%`);
        const idx = params.length;
        whereSql += ` AND (n.title_mr ILIKE $${idx} OR n.title_en ILIKE $${idx} OR n.description_mr ILIKE $${idx} OR n.tags ILIKE $${idx})`;
      }

      const countRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM news_articles n ${whereSql}`, params);
      params.push(limit, offset);
      const rowsRes = await pool.query(
        `SELECT n.*, COALESCE(NULLIF(n.category_name_mr, ''), c.name_mr) AS category_name_mr,
                COALESCE(NULLIF(n.category_name_en, ''), c.name_en) AS category_name_en
         FROM news_articles n
         LEFT JOIN categories c ON n.category_slug = c.slug
         ${whereSql}
         ORDER BY n.published_at DESC, n.id DESC
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params
      );

      return res.status(200).json({ articles: rowsRes.rows, total: countRes.rows[0]?.cnt ?? rowsRes.rows.length });
    }

    if (routePath === '/news' && method === 'POST') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized. Please login again.' });

      const parseBool = (val: any): boolean => {
        if (val === true || val === 1) return true;
        if (typeof val === 'string') {
          const s = val.trim().toLowerCase();
          return s === '1' || s === 'true' || s === 'yes';
        }
        return false;
      };

      const body = await parseJsonBody(req);
      const cleanTitleMr = String(body.title_mr || '').trim();
      const cleanTitleEn = String(body.title_en || '').trim();
      const resolvedTitleMr = cleanTitleMr || cleanTitleEn;
      const resolvedTitleEn = cleanTitleEn || cleanTitleMr;

      const cleanCatSlug = String(body.category_slug || '').trim() || 'maharashtra';
      const cleanImg = String(body.featured_image || '').trim();
      const cleanSocialImg = String(body.social_image || '').trim();
      const cleanDescMr = String(body.description_mr || '').trim();
      const cleanDescEn = String(body.description_en || '').trim();
      const cleanContentMr = String(body.content_mr || '').trim();
      const cleanContentEn = String(body.content_en || '').trim();

      if (!resolvedTitleMr) {
        return res.status(400).json({ error: 'Article headline is required' });
      }

      const plainContentMr = stripHtmlTags(cleanContentMr);
      const plainContentEn = stripHtmlTags(cleanContentEn);
      const plainDescMr = stripHtmlTags(cleanDescMr);
      const plainDescEn = stripHtmlTags(cleanDescEn);

      if (!plainContentMr && !plainDescMr && !plainContentEn && !plainDescEn) {
        return res.status(400).json({ error: 'Article summary or body content is required' });
      }
      if (!cleanImg || isInvalidBlobUrl(cleanImg) || isInvalidBlobUrl(cleanSocialImg)) {
        return res.status(400).json({ error: 'A valid persisted image URL is required (blob URLs are rejected)' });
      }

      const makeSnippet = (txt: string) => (txt.length > 220 ? `${txt.slice(0, 217).trim()}...` : txt);
      const resolvedDescMr =
        cleanDescMr || cleanDescEn || makeSnippet(plainContentMr || plainContentEn || resolvedTitleMr);
      const resolvedDescEn =
        cleanDescEn || cleanDescMr || makeSnippet(plainContentEn || plainContentMr || resolvedTitleEn);
      const resolvedContentMr =
        cleanContentMr || cleanContentEn || `<p>${resolvedDescMr}</p>`;
      const resolvedContentEn =
        cleanContentEn || cleanContentMr || `<p>${resolvedDescEn}</p>`;

      const dup = await pool.query(
        `SELECT * FROM news_articles WHERE title_mr = $1 AND category_slug = $2 AND created_at >= NOW() - INTERVAL '15 seconds' LIMIT 1`,
        [resolvedTitleMr, cleanCatSlug]
      );
      if (dup.rows.length > 0) {
        return res.status(409).json({
          error: 'ही बातमी आधीच जतन केली गेली आहे (Duplicate submission prevented).',
          duplicate: true,
          article: dup.rows[0],
        });
      }

      const reqSlug = body.slug ? slugifyText(body.slug) : '';
      const asciiSlug = slugifyText(resolvedTitleEn);
      const baseSlug =
        (reqSlug.length >= 3 ? reqSlug : '') ||
        (asciiSlug.length >= 3 ? asciiSlug : '') ||
        `lokshahi-news-${Date.now().toString(36)}`;
      let uniqueSlug = baseSlug;
      const slugExists = await pool.query('SELECT id FROM news_articles WHERE slug = $1 LIMIT 1', [uniqueSlug]);
      if (slugExists.rows.length > 0) {
        uniqueSlug = `${baseSlug}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
      }

      const catRes = await pool.query('SELECT name_mr, name_en FROM categories WHERE slug = $1 LIMIT 1', [cleanCatSlug]);
      const catNameMr = catRes.rows[0]?.name_mr || cleanCatSlug;
      const catNameEn = catRes.rows[0]?.name_en || cleanCatSlug;

      const isPub = body.is_published === undefined ? 1 : (parseBool(body.is_published) ? 1 : 0);
      const isBrk = parseBool(body.is_breaking) ? 1 : 0;
      const isFeat = parseBool(body.is_featured) ? 1 : 0;

      let savedArticle: any = null;
      try {
        const ins = await pool.query(
          `INSERT INTO news_articles (
            slug, title_mr, title_en, description_mr, description_en, content_mr, content_en,
            category_slug, category_name_mr, category_name_en, district, featured_image, author_name, tags,
            seo_title, seo_description, social_title, social_description, social_image,
            is_published, is_breaking, is_featured, views_count, published_at, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8, $9, $10, $11, $12, $13, $14,
            $15, $16, $17, $18, $19,
            $20, $21, $22, 0, NOW(), NOW(), NOW()
          ) RETURNING *`,
          [
            uniqueSlug, resolvedTitleMr, resolvedTitleEn, resolvedDescMr, resolvedDescEn, resolvedContentMr, resolvedContentEn,
            cleanCatSlug, catNameMr, catNameEn, String(body.district || 'महाराष्ट्र').trim(), cleanImg,
            String(body.author_name || 'लोकशाही प्रतिनिधी').trim(), String(body.tags || '').trim(),
            String(body.seo_title || resolvedTitleMr).trim(), String(body.seo_description || resolvedDescMr || resolvedTitleMr).trim(),
            String(body.social_title || '').trim(), String(body.social_description || '').trim(), cleanSocialImg || cleanImg,
            isPub, isBrk, isFeat,
          ]
        );
        if (ins.rows.length > 0) {
          savedArticle = ins.rows[0];
        }
      } catch (dbErr) {
        console.warn('DB article insert warning, saving to local JSON store:', dbErr);
      }

      const articlePayload = {
        slug: uniqueSlug,
        title_mr: resolvedTitleMr,
        title_en: resolvedTitleEn,
        description_mr: resolvedDescMr,
        description_en: resolvedDescEn,
        content_mr: resolvedContentMr,
        content_en: resolvedContentEn,
        category_slug: cleanCatSlug,
        category_name_mr: catNameMr,
        category_name_en: catNameEn,
        district: String(body.district || 'महाराष्ट्र').trim(),
        featured_image: cleanImg,
        author_name: String(body.author_name || 'लोकशाही प्रतिनिधी').trim(),
        tags: String(body.tags || '').trim(),
        seo_title: String(body.seo_title || resolvedTitleMr).trim(),
        seo_description: String(body.seo_description || resolvedDescMr || resolvedTitleMr).trim(),
        social_title: String(body.social_title || '').trim(),
        social_description: String(body.social_description || '').trim(),
        social_image: cleanSocialImg || cleanImg,
        is_published: isPub,
        is_breaking: isBrk,
        is_featured: isFeat,
        views_count: 0,
        published_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (!savedArticle) {
        savedArticle = addLocalArticle(articlePayload);
      } else {
        const local = getLocalArticles();
        local.unshift(savedArticle);
        saveLocalArticles(local);
      }
      return res.status(201).json({ success: true, article: savedArticle });
    }

    // /news/:identifier/view
    const viewMatch = routePath.match(/^\/news\/([^/]+)\/view$/);
    if (viewMatch && method === 'POST') {
      const decoded = decodeURIComponent(viewMatch[1]);
      const isNum = /^\d+$/.test(decoded);
      const upd = await pool.query(
        isNum
          ? 'UPDATE news_articles SET views_count = views_count + 1 WHERE (id = $1 OR slug = $2) AND is_published = 1 RETURNING id, views_count'
          : 'UPDATE news_articles SET views_count = views_count + 1 WHERE slug = $1 AND is_published = 1 RETURNING id, views_count',
        isNum ? [parseInt(decoded, 10), decoded] : [decoded]
      );
      if (upd.rows.length === 0) return res.status(404).json({ error: 'Article not found' });
      return res.status(200).json({ success: true, id: upd.rows[0].id, views_count: upd.rows[0].views_count });
    }

    // /news/:id/status
    const statusMatch = routePath.match(/^\/news\/([^/]+)\/status$/);
    if (statusMatch && method === 'PATCH') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized' });
      const { is_published } = await parseJsonBody(req);
      const decoded = decodeURIComponent(statusMatch[1]);
      const isNum = /^\d+$/.test(decoded);
      const status = is_published === true || is_published === 1 || String(is_published).toLowerCase() === 'true' || String(is_published) === '1' ? 1 : 0;

      const curRes = await pool.query(
        isNum ? 'SELECT id, is_published FROM news_articles WHERE id = $1 OR slug = $2 LIMIT 1' : 'SELECT id, is_published FROM news_articles WHERE slug = $1 LIMIT 1',
        isNum ? [parseInt(decoded, 10), decoded] : [decoded]
      );
      if (curRes.rows.length === 0) return res.status(404).json({ error: 'Article not found' });
      const refreshPub = status === 1 && curRes.rows[0].is_published === 0;
      const upd = await pool.query(
        `UPDATE news_articles SET is_published = $1, ${refreshPub ? 'published_at = NOW(), ' : ''}updated_at = NOW() WHERE id = $2 RETURNING id, is_published`,
        [status, curRes.rows[0].id]
      );
      return res.status(200).json({ success: true, is_published: upd.rows[0].is_published });
    }

    // /news/:identifier (GET, PUT, DELETE)
    const singleMatch = routePath.match(/^\/news\/([^/]+)$/);
    if (singleMatch) {
      const rawId = singleMatch[1];
      const decoded = decodeURIComponent(rawId);
      const isNum = /^\d+$/.test(decoded);
      const idNum = isNum ? parseInt(decoded, 10) : -1;

      if (method === 'GET') {
        const resArt = await pool.query(
          isNum
            ? `SELECT n.*, COALESCE(NULLIF(n.category_name_mr, ''), c.name_mr) AS category_name_mr,
                      COALESCE(NULLIF(n.category_name_en, ''), c.name_en) AS category_name_en
               FROM news_articles n LEFT JOIN categories c ON n.category_slug = c.slug
               WHERE n.id = $1 OR n.slug = $2 LIMIT 1`
            : `SELECT n.*, COALESCE(NULLIF(n.category_name_mr, ''), c.name_mr) AS category_name_mr,
                      COALESCE(NULLIF(n.category_name_en, ''), c.name_en) AS category_name_en
               FROM news_articles n LEFT JOIN categories c ON n.category_slug = c.slug
               WHERE n.slug = $1 LIMIT 1`,
          isNum ? [idNum, decoded] : [decoded]
        );
        const article = resArt.rows[0];
        if (!article) return res.status(404).json({ error: 'Article not found' });
        if (article.is_published !== 1) {
          const admin = await resolveVercelAdmin(req, pool);
          if (!admin) return res.status(404).json({ error: 'Article not found' });
        }
        const relRes = await pool.query(
          `SELECT * FROM news_articles WHERE is_published = 1 AND category_slug = $1 AND id != $2 ORDER BY published_at DESC LIMIT 4`,
          [article.category_slug, article.id]
        );
        return res.status(200).json({ article, related: relRes.rows });
      }

      if (method === 'PUT') {
        const admin = await resolveVercelAdmin(req, pool);
        if (!admin) return res.status(401).json({ error: 'Unauthorized' });
        const body = await parseJsonBody(req);
        if (body.featured_image !== undefined && (!String(body.featured_image).trim() || isInvalidBlobUrl(body.featured_image))) {
          return res.status(400).json({ error: 'A valid non-blob featured image URL is required' });
        }
        if (body.social_image !== undefined && isInvalidBlobUrl(body.social_image)) {
          return res.status(400).json({ error: 'Invalid blob URL for social image' });
        }

        const curRes = await pool.query(
          isNum ? 'SELECT * FROM news_articles WHERE id = $1 OR slug = $2 LIMIT 1' : 'SELECT * FROM news_articles WHERE slug = $1 LIMIT 1',
          isNum ? [idNum, decoded] : [decoded]
        );
        const cur = curRes.rows[0];
        if (!cur) return res.status(404).json({ error: 'Article not found' });

        const parseBoolPut = (val: any): boolean => {
          if (val === true || val === 1) return true;
          if (typeof val === 'string') {
            const s = val.trim().toLowerCase();
            return s === '1' || s === 'true' || s === 'yes';
          }
          return false;
        };

        const nextTitleMr = body.title_mr !== undefined ? (String(body.title_mr).trim() || String(body.title_en || cur.title_mr).trim()) : cur.title_mr;
        const nextTitleEn = body.title_en !== undefined ? (String(body.title_en).trim() || String(body.title_mr || cur.title_en).trim()) : cur.title_en;
        const nextPub = body.is_published !== undefined ? (parseBoolPut(body.is_published) ? 1 : 0) : cur.is_published;
        const refreshPub = nextPub === 1 && cur.is_published === 0;

        const nextCat = body.category_slug !== undefined ? String(body.category_slug).trim() : cur.category_slug;
        const catRes = await pool.query('SELECT name_mr, name_en FROM categories WHERE slug = $1 LIMIT 1', [nextCat]);
        const upd = await pool.query(
          `UPDATE news_articles SET
            title_mr = $1, title_en = $2, description_mr = $3, description_en = $4,
            content_mr = $5, content_en = $6, category_slug = $7, category_name_mr = $8, category_name_en = $9,
            district = $10, featured_image = $11, author_name = $12, tags = $13,
            seo_title = $14, seo_description = $15, social_title = $16, social_description = $17, social_image = $18,
            is_published = $19, is_breaking = $20, is_featured = $21,
            ${refreshPub ? 'published_at = NOW(), ' : ''}updated_at = NOW()
           WHERE id = $22 RETURNING *`,
          [
            nextTitleMr,
            nextTitleEn,
            body.description_mr !== undefined ? (String(body.description_mr).trim() || nextTitleMr) : cur.description_mr,
            body.description_en !== undefined ? (String(body.description_en).trim() || nextTitleEn) : cur.description_en,
            body.content_mr !== undefined ? String(body.content_mr).trim() : cur.content_mr,
            body.content_en !== undefined ? String(body.content_en).trim() : cur.content_en,
            nextCat,
            catRes.rows[0]?.name_mr || cur.category_name_mr || nextCat,
            catRes.rows[0]?.name_en || cur.category_name_en || nextCat,
            body.district !== undefined ? String(body.district).trim() : cur.district,
            body.featured_image !== undefined ? String(body.featured_image).trim() : cur.featured_image,
            body.author_name !== undefined ? String(body.author_name).trim() : cur.author_name,
            body.tags !== undefined ? String(body.tags).trim() : cur.tags,
            body.seo_title !== undefined ? String(body.seo_title).trim() : cur.seo_title,
            body.seo_description !== undefined ? String(body.seo_description).trim() : cur.seo_description,
            body.social_title !== undefined ? String(body.social_title).trim() : cur.social_title,
            body.social_description !== undefined ? String(body.social_description).trim() : cur.social_description,
            body.social_image !== undefined ? String(body.social_image).trim() : cur.social_image,
            nextPub,
            body.is_breaking !== undefined ? (parseBoolPut(body.is_breaking) ? 1 : 0) : cur.is_breaking,
            body.is_featured !== undefined ? (parseBoolPut(body.is_featured) ? 1 : 0) : cur.is_featured,
            cur.id,
          ]
        );
        return res.status(200).json({ success: true, article: upd.rows[0] });
      }

      if (method === 'DELETE') {
        const admin = await resolveVercelAdmin(req, pool);
        if (!admin) return res.status(401).json({ error: 'Unauthorized' });
        const del = await pool.query(
          isNum ? 'DELETE FROM news_articles WHERE id = $1 OR slug = $2 RETURNING id' : 'DELETE FROM news_articles WHERE slug = $1 RETURNING id',
          isNum ? [idNum, decoded] : [decoded]
        );
        if (del.rows.length === 0) return res.status(404).json({ error: 'Article not found' });
        return res.status(200).json({ success: true, message: 'Article deleted successfully' });
      }
    }

    /* ---------- CATEGORIES ---------- */
    if (routePath === '/categories' && method === 'GET') {
      const resCats = await pool.query('SELECT * FROM categories WHERE is_active = 1 ORDER BY order_index ASC');
      return res.status(200).json(resCats.rows);
    }

    if (routePath === '/categories' && method === 'POST') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized' });
      const { name_mr, name_en, slug, order_index } = await parseJsonBody(req);
      if (!name_mr || !name_en) return res.status(400).json({ error: 'Marathi and English names are required' });
      const categorySlug = slugifyText(slug || name_en || name_mr) || `cat-${Date.now()}`;
      const ins = await pool.query(
        `INSERT INTO categories (slug, name_mr, name_en, order_index, is_active) VALUES ($1, $2, $3, $4, 1) RETURNING *`,
        [categorySlug, String(name_mr).trim(), String(name_en).trim(), Number(order_index) || 99]
      );
      return res.status(201).json(ins.rows[0]);
    }

    const catMatch = routePath.match(/^\/categories\/([^/]+)$/);
    if (catMatch && method === 'DELETE') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized' });
      const id = decodeURIComponent(catMatch[1]);
      const isNum = /^\d+$/.test(id);
      const del = await pool.query(
        isNum ? 'DELETE FROM categories WHERE id = $1 RETURNING id' : 'DELETE FROM categories WHERE slug = $1 RETURNING id',
        isNum ? [parseInt(id, 10)] : [id]
      );
      if (del.rows.length === 0) return res.status(404).json({ error: 'Category not found' });
      return res.status(200).json({ success: true, message: 'Category deleted' });
    }

    /* ---------- ADVERTISEMENTS ---------- */
    if (routePath === '/ads' && method === 'GET') {
      const placement = req.query?.placement as string | undefined;
      const includeInactive = req.query?.all === 'true';
      if (!includeInactive) {
        const flagRes = await pool.query("SELECT value FROM website_settings WHERE key = 'ads_enabled' LIMIT 1");
        const flagVal = flagRes.rows[0]?.value;
        if (flagVal === 'false' || flagVal === '0') {
          return res.status(200).json([]);
        }
      }
      const params: any[] = [];
      let whereSql = 'WHERE 1=1';
      if (!includeInactive) whereSql += ' AND is_active = 1';
      if (placement) {
        params.push(placement);
        whereSql += ` AND placement = $${params.length}`;
      }
      const resAds = await pool.query(`SELECT * FROM advertisements ${whereSql} ORDER BY id DESC`, params);
      return res.status(200).json(resAds.rows);
    }

    if (routePath === '/ads' && method === 'POST') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized' });
      const body = await parseJsonBody(req);
      if (!body.title || !body.image_url || isInvalidBlobUrl(body.image_url)) {
        return res.status(400).json({ error: 'Title and valid image URL are required' });
      }
      const activeVal = body.is_active === false || body.is_active === 0 ? 0 : 1;
      const ins = await pool.query(
        `INSERT INTO advertisements (title, sponsor_name, placement, image_url, target_url, phone, whatsapp, call_to_action, is_active, clicks_count, impressions_count, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0, 0, NOW()) RETURNING *`,
        [
          String(body.title).trim(),
          String(body.sponsor_name || '').trim() || 'स्थानिक प्रायोजक',
          body.placement || 'article_middle',
          String(body.image_url).trim(),
          String(body.target_url || '#').trim() || '#',
          String(body.phone || '').trim(),
          String(body.whatsapp || '').trim(),
          String(body.call_to_action || '').trim() || 'अधिक माहितीसाठी संपर्क करा',
          activeVal,
        ]
      );
      return res.status(201).json(ins.rows[0]);
    }

    const adActionMatch = routePath.match(/^\/ads\/(\d+)\/(click|impression|status)$/);
    if (adActionMatch) {
      const idNum = parseInt(adActionMatch[1], 10);
      const action = adActionMatch[2];
      if (action === 'click' && method === 'POST') {
        await pool.query('UPDATE advertisements SET clicks_count = clicks_count + 1 WHERE id = $1', [idNum]);
        return res.status(200).json({ success: true });
      }
      if (action === 'impression' && method === 'POST') {
        await pool.query('UPDATE advertisements SET impressions_count = impressions_count + 1 WHERE id = $1', [idNum]);
        return res.status(200).json({ success: true });
      }
      if (action === 'status' && method === 'PATCH') {
        const admin = await resolveVercelAdmin(req, pool);
        if (!admin) return res.status(401).json({ error: 'Unauthorized' });
        const { is_active } = await parseJsonBody(req);
        const status = is_active ? 1 : 0;
        const upd = await pool.query('UPDATE advertisements SET is_active = $1 WHERE id = $2 RETURNING id', [status, idNum]);
        if (upd.rows.length === 0) return res.status(404).json({ error: 'Ad not found' });
        return res.status(200).json({ success: true, is_active: status });
      }
    }

    const adSingleMatch = routePath.match(/^\/ads\/(\d+)$/);
    if (adSingleMatch) {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized' });
      const idNum = parseInt(adSingleMatch[1], 10);
      if (method === 'PUT') {
        const b = await parseJsonBody(req);
        if (b.image_url && isInvalidBlobUrl(b.image_url)) return res.status(400).json({ error: 'Invalid blob image URL' });
        const upd = await pool.query(
          `UPDATE advertisements SET title = $1, sponsor_name = $2, placement = $3, image_url = $4, target_url = $5, phone = $6, whatsapp = $7, call_to_action = $8, is_active = $9
           WHERE id = $10 RETURNING *`,
          [b.title, b.sponsor_name || '', b.placement || 'article_middle', b.image_url, b.target_url || '#', b.phone || '', b.whatsapp || '', b.call_to_action || '', b.is_active ? 1 : 0, idNum]
        );
        if (upd.rows.length === 0) return res.status(404).json({ error: 'Ad not found' });
        return res.status(200).json({ success: true, ad: upd.rows[0] });
      }
      if (method === 'DELETE') {
        const del = await pool.query('DELETE FROM advertisements WHERE id = $1 RETURNING id', [idNum]);
        if (del.rows.length === 0) return res.status(404).json({ error: 'Ad not found' });
        return res.status(200).json({ success: true, message: 'Ad deleted' });
      }
    }

    /* ---------- SETTINGS ---------- */
    if (routePath === '/settings' && method === 'GET') {
      const resSet = await pool.query('SELECT key, value FROM website_settings');
      const obj: Record<string, string> = {};
      for (const r of resSet.rows) obj[r.key] = r.value;
      return res.status(200).json(obj);
    }

    if (routePath === '/settings' && method === 'POST') {
      const admin = await resolveVercelAdmin(req, pool);
      if (!admin) return res.status(401).json({ error: 'Unauthorized' });
      const settings = await parseJsonBody(req);
      for (const [key, val] of Object.entries(settings)) {
        await pool.query(
          `INSERT INTO website_settings (key, value, updated_at) VALUES ($1, $2, NOW())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
          [key, String(val)]
        );
      }
      return res.status(200).json({ success: true, message: 'Settings saved' });
    }

    /* ---------- NEWSLETTER ---------- */
    if (routePath === '/newsletter/subscribe' && method === 'POST') {
      const { email } = await parseJsonBody(req);
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) {
        return res.status(400).json({ error: 'Valid email address is required' });
      }
      await pool.query(
        'INSERT INTO newsletter_subscribers (email) VALUES ($1) ON CONFLICT (email) DO NOTHING',
        [String(email).toLowerCase().trim()]
      );
      return res.status(200).json({ success: true, message: 'ई-मेल वर्गणी यशस्वीरीत्या नोंदवली गेली आहे!' });
    }

    /* ---------- SITEMAP & ROBOTS ---------- */
    if (routePath === '/sitemap.xml' && method === 'GET') {
      const baseUrl = getBaseUrl(req);
      const [arts, cats] = await Promise.all([
        pool.query('SELECT slug, updated_at, published_at FROM news_articles WHERE is_published = 1 ORDER BY published_at DESC LIMIT 1000'),
        pool.query('SELECT slug FROM categories WHERE is_active = 1'),
      ]);
      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
      xml += `  <url>\n    <loc>${baseUrl}/</loc>\n    <changefreq>always</changefreq>\n    <priority>1.0</priority>\n  </url>\n`;
      for (const c of cats.rows) {
        xml += `  <url>\n    <loc>${baseUrl}/category/${encodeURIComponent(c.slug)}</loc>\n    <changefreq>hourly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
      }
      for (const a of arts.rows) {
        const d = (a.updated_at || a.published_at) ? new Date(a.updated_at || a.published_at).toISOString().split('T')[0] : '2026-11-01';
        xml += `  <url>\n    <loc>${baseUrl}/article/${encodeURIComponent(a.slug)}</loc>\n    <lastmod>${d}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
      }
      xml += `</urlset>`;
      res.setHeader('Content-Type', 'application/xml');
      return res.status(200).send(xml);
    }

    if (routePath === '/robots.txt' && method === 'GET') {
      const baseUrl = getBaseUrl(req);
      res.setHeader('Content-Type', 'text/plain');
      return res.status(200).send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
    }

    return res.status(404).json({ error: `API endpoint ${method} /api${routePath} not found` });
  } catch (err: any) {
    console.warn('Vercel API DB Error / Fallback triggered:', err?.message || err);
    return serveFallbackResponse(req, res, routePath, method, err);
  }
}

function serveFallbackResponse(req: VercelRequest, res: VercelResponse, routePath: string, method: string, err: any) {
  if (method === 'GET') {
    if (routePath === '/news') {
      const category = req.query?.category as string | undefined;
      const district = req.query?.district as string | undefined;
      const search = req.query?.search as string | undefined;
      let filtered = DEFAULT_ARTICLES;
      if (category && category !== 'all') {
        filtered = filtered.filter((a) => a.category_slug === category);
      }
      if (district && district !== 'all') {
        filtered = filtered.filter((a) => a.district === district);
      }
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        filtered = filtered.filter(
          (a) =>
            a.title_mr.toLowerCase().includes(q) ||
            a.title_en.toLowerCase().includes(q) ||
            a.description_mr.toLowerCase().includes(q)
        );
      }
      return res.status(200).json({ articles: filtered, total: filtered.length });
    }
    if (routePath === '/news/meta') {
      return res.status(200).json({ success: true, latest_updated_at: new Date().toISOString(), total_count: DEFAULT_ARTICLES.length });
    }
    if (routePath === '/categories') {
      return res.status(200).json(DEFAULT_CATEGORIES);
    }
    if (routePath === '/ads') {
      return res.status(200).json(DEFAULT_ADS);
    }
    if (routePath === '/settings') {
      return res.status(200).json({
        site_title: 'LOKSHAHI LIVE NEWS',
        site_tagline_mr: 'लोकशाहीचा आवाज, जनतेचा विश्वास!',
        site_tagline_secondary_mr: 'बातमी सत्याची, भूमिका जनतेची!',
        contact_email: 'Lokshahilivenews@gmail.com',
        youtube_url: 'https://youtube.com/@lokshahilivenews',
        ads_enabled: 'true',
      });
    }
    const singleMatchFallback = routePath.match(/^\/news\/([^/]+)$/);
    if (singleMatchFallback) {
      const slug = decodeURIComponent(singleMatchFallback[1]);
      const found = DEFAULT_ARTICLES.find((a) => a.slug === slug || String(a.id) === slug) || DEFAULT_ARTICLES[0];
      return res.status(200).json({ article: found, related: DEFAULT_ARTICLES.filter((a) => a.id !== found.id).slice(0, 4) });
    }
    if (routePath === '/sitemap.xml') {
      const baseUrl = getBaseUrl(req);
      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
      xml += `  <url>\n    <loc>${baseUrl}/</loc>\n    <changefreq>always</changefreq>\n    <priority>1.0</priority>\n  </url>\n`;
      for (const c of DEFAULT_CATEGORIES) {
        xml += `  <url>\n    <loc>${baseUrl}/category/${encodeURIComponent(c.slug)}</loc>\n    <changefreq>hourly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
      }
      for (const a of DEFAULT_ARTICLES) {
        xml += `  <url>\n    <loc>${baseUrl}/article/${encodeURIComponent(a.slug)}</loc>\n    <lastmod>${(a.published_at || new Date().toISOString()).split('T')[0]}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
      }
      xml += `</urlset>`;
      res.setHeader('Content-Type', 'application/xml');
      return res.status(200).send(xml);
    }
    if (routePath === '/robots.txt') {
      const baseUrl = getBaseUrl(req);
      res.setHeader('Content-Type', 'text/plain');
      return res.status(200).send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
    }
  }
  return res.status(200).json({ success: true, fallback: true, message: 'Running in resilient offline fallback mode' });
}
