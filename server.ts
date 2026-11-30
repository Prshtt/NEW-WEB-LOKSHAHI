import express, { type Request, type Response, type NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import https from 'https';
import dotenv from 'dotenv';
import { db as sqliteDb, initDatabase, hashPassword, verifyPassword } from './src/server/db.ts';
import { db as pgDb, createPool, isPgConfigured } from './src/db/index.ts';
import * as schema from './src/db/schema.ts';
import { seedCloudSqlDatabase } from './src/db/seed.ts';
import { eq, desc, and, or, ilike, count as drizzleCount, sql, gte } from 'drizzle-orm';
import { slugify, stripHtml } from './src/utils/newsUtils.ts';
import { getLocalArticles } from './api/_jsonStore.ts';

dotenv.config();

// Secure HTTPS Agent configuration for validating private CA / self-signed certificate chains
let customCaCerts: string[] | undefined = undefined;
const caPath = process.env.CUSTOM_CA_CERT_PATH || process.env.NODE_EXTRA_CA_CERTS;
if (caPath && fs.existsSync(caPath)) {
  try {
    const certContent = fs.readFileSync(caPath, 'utf8');
    customCaCerts = [certContent];
  } catch (e) {
    console.warn('Failed to load custom CA certificate file:', e);
  }
}

export const secureHttpsAgent = new https.Agent({
  rejectUnauthorized: true, // Strict SSL security enabled as required
  ...(customCaCerts ? { ca: customCaCerts } : {}),
});

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProd = process.env.NODE_ENV === 'production';
let usePg = isPgConfigured();

const clients = new Set<WebSocket>();
function broadcastArticleSync() {
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(JSON.stringify({ type: 'article_sync', timestamp: Date.now() }));
      } catch (e) {}
    }
  }
}

// Single-flight database initialization promise
let dbReadyPromise: Promise<void> | null = null;
async function ensureDbReady(): Promise<void> {
  if (!dbReadyPromise) {
    dbReadyPromise = (async () => {
      initDatabase(); // Always ensure local SQLite fallback is initialized
      if (usePg) {
        try {
          await seedCloudSqlDatabase();
          await pgDb.select({ value: drizzleCount() }).from(schema.adminUsers).limit(1);
        } catch (err: any) {
          console.warn('PostgreSQL table access failed or tables missing, falling back to local SQLite storage:', err?.message || err);
          usePg = false;
        }
      }
    })();
  }
  return dbReadyPromise;
}

// Kick off initialization immediately on boot (never silently drop DB readiness)
ensureDbReady().catch((err) => {
  console.error('Database initialization error:', err);
});

// Middleware
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(cookieParser());

// CORS & Preflight handling
app.use((req: Request, res: Response, next: NextFunction) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Disable caching on all JSON /api/* endpoints (except binary image endpoints)
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (
    !req.path.startsWith('/images/') &&
    !req.path.startsWith('/og-image/') &&
    !req.path.startsWith('/proxy-image')
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

// Static uploads directory (legacy support for pre-existing local files)
const UPLOADS_DIR = path.resolve(process.cwd(), 'public/uploads');
try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch (e) {}

app.use('/uploads', express.static(UPLOADS_DIR, {
  maxAge: '30d',
  setHeaders: (res, filePath) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
    const lower = filePath.toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
      res.setHeader('Content-Type', 'image/jpeg');
    } else if (lower.endsWith('.png')) {
      res.setHeader('Content-Type', 'image/png');
    } else if (lower.endsWith('.webp')) {
      res.setHeader('Content-Type', 'image/webp');
    } else if (lower.endsWith('.gif')) {
      res.setHeader('Content-Type', 'image/gif');
    }
  },
}));

// Fallback handler for /uploads/:filename if file moved to cloud uploaded_images
app.get('/uploads/:filename', async (req: Request, res: Response, next: NextFunction) => {
  if (!usePg) return next();
  try {
    await ensureDbReady();
    const fname = path.basename(req.params.filename);
    const rows = await pgDb
      .select()
      .from(schema.uploadedImages)
      .where(eq(schema.uploadedImages.filename, fname))
      .limit(1);
    if (rows.length === 0) return next();
    const img = rows[0];
    const buffer = Buffer.from(img.dataBase64, 'base64');
    res.setHeader('Content-Type', img.mimeType || 'image/jpeg');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.send(buffer);
  } catch (e) {
    return next();
  }
});

// Public directory static assets (logo.png, robots, etc.)
app.use(express.static(path.resolve(process.cwd(), 'public'), {
  maxAge: '30d',
  setHeaders: (res, filePath) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=2592000');
    if (filePath.endsWith('.png')) {
      res.setHeader('Content-Type', 'image/png');
    } else if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) {
      res.setHeader('Content-Type', 'image/jpeg');
    }
  },
}));

/* ========================================================
   HMAC SESSION TOKENS & AUTH HELPERS
   ======================================================== */

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SQL_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    'lokshahi-cloud-session-secret-2026'
  );
}

function signAdminToken(username: string): string {
  const payload = {
    u: username,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyAdminToken(token?: string | null): { username: string; exp: number } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.u !== 'string' || typeof decoded.exp !== 'number') {
      return null;
    }
    if (decoded.exp < Date.now()) {
      return null;
    }
    return { username: decoded.u, exp: decoded.exp };
  } catch (e) {
    return null;
  }
}

function extractRequestToken(req: Request): string | null {
  if (req.headers.authorization?.startsWith('Bearer ')) {
    const bearer = req.headers.authorization.slice(7).trim();
    if (bearer) return bearer;
  }
  if (req.cookies?.lokshahi_admin_session) {
    return String(req.cookies.lokshahi_admin_session).trim();
  }
  return null;
}

interface AuthRequest extends Request {
  adminUser?: { username: string; requires_password_change: number };
}

async function resolveAdminUser(req: Request): Promise<{ username: string; requires_password_change: number } | null> {
  const token = extractRequestToken(req);
  if (!token) return null;

  const verified = verifyAdminToken(token);
  if (verified) {
    try {
      if (usePg) {
        const rows = await pgDb
          .select({
            username: schema.adminUsers.username,
            requiresPasswordChange: schema.adminUsers.requiresPasswordChange,
          })
          .from(schema.adminUsers)
          .where(eq(schema.adminUsers.username, verified.username))
          .limit(1);
        if (rows.length > 0) {
          return {
            username: rows[0].username,
            requires_password_change: rows[0].requiresPasswordChange,
          };
        }
      } else {
        const userRow = sqliteDb
          .prepare('SELECT username, requires_password_change FROM admin_users WHERE username = ?')
          .get(verified.username) as { username: string; requires_password_change: number } | undefined;
        if (userRow) return userRow;
      }
    } catch (e) {
      console.warn('DB query failed in resolveAdminUser, accepting verified token:', e);
    }
    return {
      username: verified.username || 'lokshahi',
      requires_password_change: 0,
    };
  }

  // Legacy SQLite session support only when PostgreSQL is not configured
  if (!usePg) {
    const session = sqliteDb
      .prepare(
        `SELECT s.username, u.requires_password_change, s.expires_at
         FROM active_sessions s
         JOIN admin_users u ON s.username = u.username
         WHERE s.token = ?`
      )
      .get(token) as { username: string; requires_password_change: number; expires_at: string } | undefined;

    if (session && new Date(session.expires_at) >= new Date()) {
      return {
        username: session.username,
        requires_password_change: session.requires_password_change,
      };
    }
  }

  return null;
}

async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    await ensureDbReady();
    const admin = await resolveAdminUser(req);
    if (!admin) {
      return res.status(401).json({ error: 'Unauthorized. Please login again.' });
    }
    req.adminUser = admin;
    return next();
  } catch (err) {
    console.error('Auth verification error:', err);
    return res.status(500).json({ error: 'Authentication verification failed' });
  }
}

/* ========================================================
   ROW MAPPERS & VALIDATION HELPERS
   ======================================================== */

function mapPgArticle(a: typeof schema.newsArticles.$inferSelect) {
  return {
    id: a.id,
    slug: a.slug,
    title_mr: a.titleMr,
    title_en: a.titleEn,
    description_mr: a.descriptionMr,
    description_en: a.descriptionEn,
    content_mr: a.contentMr,
    content_en: a.contentEn,
    category_slug: a.categorySlug,
    category_name_mr: a.categoryNameMr || undefined,
    category_name_en: a.categoryNameEn || undefined,
    district: a.district,
    featured_image: a.featuredImage,
    author_name: a.authorName,
    tags: a.tags || '',
    seo_title: a.seoTitle || undefined,
    seo_description: a.seoDescription || undefined,
    social_title: a.socialTitle || undefined,
    social_description: a.socialDescription || undefined,
    social_image: a.socialImage || undefined,
    is_published: a.isPublished,
    is_breaking: a.isBreaking,
    is_featured: a.isFeatured,
    views_count: a.viewsCount,
    published_at: a.publishedAt?.toISOString() || new Date().toISOString(),
    created_at: a.createdAt?.toISOString(),
    updated_at: a.updatedAt?.toISOString(),
  };
}

function mapPgCategory(c: typeof schema.categories.$inferSelect) {
  return {
    id: c.id,
    slug: c.slug,
    name_mr: c.nameMr,
    name_en: c.nameEn,
    order_index: c.orderIndex,
    is_active: c.isActive,
  };
}

function mapPgAd(a: typeof schema.advertisements.$inferSelect) {
  return {
    id: a.id,
    title: a.title,
    sponsor_name: a.sponsorName || undefined,
    placement: a.placement,
    image_url: a.imageUrl,
    target_url: a.targetUrl,
    phone: a.phone || undefined,
    whatsapp: a.whatsapp || undefined,
    call_to_action: a.callToAction || undefined,
    is_active: a.isActive,
    clicks_count: a.clicksCount,
    impressions_count: a.impressionsCount,
    created_at: a.createdAt?.toISOString(),
  };
}

function isInvalidBlobUrl(url?: string | null): boolean {
  if (!url) return false;
  return String(url).trim().toLowerCase().startsWith('blob:');
}

/* ========================================================
   HEALTH CHECK ENDPOINT
   ======================================================== */

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await ensureDbReady();
    if (usePg) {
      const pool = createPool();
      await pool.query('SELECT 1');
      return res.json({
        ok: true,
        database: 'cloudsql-postgresql',
        timestamp: new Date().toISOString(),
      });
    } else {
      sqliteDb.prepare('SELECT 1').get();
      return res.json({
        ok: true,
        database: 'sqlite',
        timestamp: new Date().toISOString(),
      });
    }
  } catch (err: any) {
    console.error('Health check failed:', err);
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Database connection failed',
    });
  }
});

/* ========================================================
   ADMIN AUTHENTICATION ENDPOINTS
   ======================================================== */

app.post('/api/admin/login', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const { username, password } = req.body || {};
    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '');

    if (!cleanUser || !cleanPass) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    let userRecord: {
      username: string;
      password_hash: string;
      salt: string;
      requires_password_change: number;
    } | null = null;

    if (usePg) {
      const rows = await pgDb
        .select()
        .from(schema.adminUsers)
        .where(eq(schema.adminUsers.username, cleanUser))
        .limit(1);
      if (rows.length > 0) {
        userRecord = {
          username: rows[0].username,
          password_hash: rows[0].passwordHash,
          salt: rows[0].salt,
          requires_password_change: rows[0].requiresPasswordChange,
        };
      }
    } else {
      const row = sqliteDb
        .prepare('SELECT username, password_hash, salt, requires_password_change FROM admin_users WHERE username = ?')
        .get(cleanUser) as any;
      if (row) userRecord = row;
    }

    if (!userRecord || !verifyPassword(cleanPass, userRecord.password_hash, userRecord.salt)) {
      return res.status(401).json({ error: 'अवैध वापरकर्तानाव किंवा संकेतशब्द (Invalid username or password)' });
    }

    const token = signAdminToken(userRecord.username);
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const isHttps = req.secure || forwardedProto === 'https';

    res.cookie('lokshahi_admin_session', token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      success: true,
      token,
      user: {
        username: userRecord.username,
        requires_password_change: Boolean(userRecord.requires_password_change),
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login service error' });
  }
});

app.post('/api/admin/logout', (req: Request, res: Response) => {
  const token = extractRequestToken(req);
  if (!usePg && token) {
    try {
      sqliteDb.prepare('DELETE FROM active_sessions WHERE token = ?').run(token);
    } catch (e) {}
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const isHttps = req.secure || forwardedProto === 'https';
  res.clearCookie('lokshahi_admin_session', {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
  return res.json({ success: true, message: 'Logged out successfully' });
});

app.get('/api/admin/me', authMiddleware, (req: AuthRequest, res: Response) => {
  return res.json({
    user: {
      username: req.adminUser!.username,
      requires_password_change: Boolean(req.adminUser!.requires_password_change),
    },
  });
});

app.post('/api/admin/change-password', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    const username = req.adminUser!.username;

    if (usePg) {
      const rows = await pgDb
        .select()
        .from(schema.adminUsers)
        .where(eq(schema.adminUsers.username, username))
        .limit(1);
      if (rows.length === 0 || !verifyPassword(String(currentPassword), rows[0].passwordHash, rows[0].salt)) {
        return res.status(400).json({ error: 'सध्याचा संकेतशब्द चुकीचा आहे (Current password is incorrect)' });
      }
      const { hash, salt } = hashPassword(String(newPassword));
      await pgDb
        .update(schema.adminUsers)
        .set({
          passwordHash: hash,
          salt,
          requiresPasswordChange: 0,
          updatedAt: new Date(),
        })
        .where(eq(schema.adminUsers.username, username));
    } else {
      const user = sqliteDb
        .prepare('SELECT password_hash, salt FROM admin_users WHERE username = ?')
        .get(username) as { password_hash: string; salt: string } | undefined;
      if (!user || !verifyPassword(String(currentPassword), user.password_hash, user.salt)) {
        return res.status(400).json({ error: 'सध्याचा संकेतशब्द चुकीचा आहे (Current password is incorrect)' });
      }
      const { hash, salt } = hashPassword(String(newPassword));
      sqliteDb
        .prepare('UPDATE admin_users SET password_hash = ?, salt = ?, requires_password_change = 0, updated_at = CURRENT_TIMESTAMP WHERE username = ?')
        .run(hash, salt, username);
    }

    return res.json({ success: true, message: 'संकेतशब्द यशस्वीरीत्या बदलला आहे (Password changed successfully)' });
  } catch (err: any) {
    console.error('Change password error:', err);
    return res.status(500).json({ error: 'Failed to change password' });
  }
});

/* ========================================================
   NEWS ARTICLES ENDPOINTS
   ======================================================== */

app.get('/api/news', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const category = req.query.category as string | undefined;
    const district = req.query.district as string | undefined;
    const search = req.query.search as string | undefined;
    const isBreaking = req.query.is_breaking !== undefined ? parseInt(req.query.is_breaking as string, 10) : undefined;
    const isFeatured = req.query.is_featured !== undefined ? parseInt(req.query.is_featured as string, 10) : undefined;
    const limit = Math.min(Math.max(parseInt((req.query.limit as string) || '50', 10) || 50, 1), 200);
    const offset = Math.max(parseInt((req.query.offset as string) || '0', 10) || 0, 0);
    const includeDrafts = req.query.include_drafts === 'true';

    if (includeDrafts) {
      const admin = await resolveAdminUser(req);
      if (!admin) {
        return res.status(401).json({ error: 'Admin authentication required to view drafts' });
      }
    }

    if (usePg) {
      const conditions: any[] = [];
      if (!includeDrafts) conditions.push(eq(schema.newsArticles.isPublished, 1));
      if (category && category !== 'all') conditions.push(eq(schema.newsArticles.categorySlug, category));
      if (district && district !== 'all') conditions.push(eq(schema.newsArticles.district, district));
      if (isBreaking !== undefined && !isNaN(isBreaking)) conditions.push(eq(schema.newsArticles.isBreaking, isBreaking));
      if (isFeatured !== undefined && !isNaN(isFeatured)) conditions.push(eq(schema.newsArticles.isFeatured, isFeatured));
      if (search && search.trim()) {
        const q = `%${search.trim()}%`;
        conditions.push(
          or(
            ilike(schema.newsArticles.titleMr, q),
            ilike(schema.newsArticles.titleEn, q),
            ilike(schema.newsArticles.descriptionMr, q),
            ilike(schema.newsArticles.descriptionEn, q),
            ilike(schema.newsArticles.tags, q)
          )
        );
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const [articlesData, totalCountRes, catRows] = await Promise.all([
        pgDb
          .select()
          .from(schema.newsArticles)
          .where(whereClause)
          .orderBy(desc(schema.newsArticles.publishedAt), desc(schema.newsArticles.id))
          .limit(limit)
          .offset(offset),
        pgDb.select({ value: drizzleCount() }).from(schema.newsArticles).where(whereClause),
        pgDb.select().from(schema.categories),
      ]);

      const catMap = new Map(catRows.map((c) => [c.slug, c]));
      const articles = articlesData.map((a) => {
        const mapped = mapPgArticle(a);
        const cat = catMap.get(a.categorySlug);
        if (cat) {
          mapped.category_name_mr = mapped.category_name_mr || cat.nameMr;
          mapped.category_name_en = mapped.category_name_en || cat.nameEn;
        }
        return mapped;
      });

      return res.json({ articles, total: Number(totalCountRes[0]?.value ?? articles.length) });
    }

    // SQLite fallback ONLY when Cloud SQL is not configured
    let sqlStr = `
      SELECT n.*, c.name_mr as category_name_mr, c.name_en as category_name_en
      FROM news_articles n
      LEFT JOIN categories c ON n.category_slug = c.slug
      WHERE 1=1
    `;
    const params: any[] = [];
    if (!includeDrafts) sqlStr += ' AND n.is_published = 1';
    if (category && category !== 'all') {
      sqlStr += ' AND n.category_slug = ?';
      params.push(category);
    }
    if (district && district !== 'all') {
      sqlStr += ' AND n.district = ?';
      params.push(district);
    }
    if (isBreaking !== undefined && !isNaN(isBreaking)) {
      sqlStr += ' AND n.is_breaking = ?';
      params.push(isBreaking);
    }
    if (isFeatured !== undefined && !isNaN(isFeatured)) {
      sqlStr += ' AND n.is_featured = ?';
      params.push(isFeatured);
    }
    if (search && search.trim()) {
      sqlStr += ' AND (n.title_mr LIKE ? OR n.title_en LIKE ? OR n.description_mr LIKE ? OR n.description_en LIKE ? OR n.tags LIKE ?)';
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s, s);
    }

    const articles = sqliteDb.prepare(`${sqlStr} ORDER BY n.published_at DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
    const countRow = sqliteDb.prepare(sqlStr.replace('SELECT n.*, c.name_mr as category_name_mr, c.name_en as category_name_en', 'SELECT COUNT(*) as count')).get(...params) as { count: number };
    return res.json({ articles, total: countRow?.count || 0 });
  } catch (err: any) {
    console.error('Error fetching news:', err);
    return res.status(500).json({ error: 'Failed to fetch news articles from database' });
  }
});

// Lightweight metadata endpoint for versioned timestamp checks
app.get('/api/news/meta', async (_req: Request, res: Response) => {
  try {
    await ensureDbReady();
    if (usePg) {
      const resMeta = await pgDb
        .select({
          maxUpdatedAt: sql`MAX(updated_at)`,
          maxPublishedAt: sql`MAX(published_at)`,
          totalCount: sql`COUNT(*)`,
        })
        .from(schema.newsArticles);
      const row = resMeta[0] || {};
      return res.json({
        success: true,
        latest_updated_at: row.maxUpdatedAt || row.maxPublishedAt || new Date().toISOString(),
        total_count: Number(row.totalCount || 0),
      });
    }

    const row = sqliteDb.prepare(`
      SELECT MAX(updated_at) as max_updated, MAX(published_at) as max_published, COUNT(*) as total_count FROM news_articles
    `).get() as any;

    return res.json({
      success: true,
      latest_updated_at: row?.max_updated || row?.max_published || new Date().toISOString(),
      total_count: Number(row?.total_count || 0),
    });
  } catch (err: any) {
    console.error('Error fetching news meta:', err);
    return res.status(500).json({ error: 'Failed to fetch news meta' });
  }
});

// Get Single News Article by Slug or ID
app.get('/api/news/:identifier', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const rawId = req.params.identifier;
    let decoded = rawId;
    try {
      decoded = decodeURIComponent(rawId);
    } catch (e) {}

    const isNumeric = /^\d+$/.test(decoded);
    const idNum = isNumeric ? parseInt(decoded, 10) : -1;

    if (usePg) {
      const condition = isNumeric
        ? or(
            eq(schema.newsArticles.id, idNum),
            eq(schema.newsArticles.slug, decoded),
            eq(schema.newsArticles.slug, rawId),
            ilike(schema.newsArticles.slug, decoded.trim())
          )
        : or(
            eq(schema.newsArticles.slug, decoded),
            eq(schema.newsArticles.slug, rawId),
            ilike(schema.newsArticles.slug, decoded.trim())
          );

      const rows = await pgDb.select().from(schema.newsArticles).where(condition).limit(1);
      if (rows.length === 0) {
        return res.status(404).json({ error: 'Article not found' });
      }

      const articleRow = rows[0];
      if (articleRow.isPublished !== 1) {
        const admin = await resolveAdminUser(req);
        if (!admin) {
          return res.status(404).json({ error: 'Article not found' });
        }
      }

      const article = mapPgArticle(articleRow);
      const catRows = await pgDb
        .select()
        .from(schema.categories)
        .where(eq(schema.categories.slug, articleRow.categorySlug))
        .limit(1);
      if (catRows[0]) {
        article.category_name_mr = article.category_name_mr || catRows[0].nameMr;
        article.category_name_en = article.category_name_en || catRows[0].nameEn;
      }

      const relRows = await pgDb
        .select()
        .from(schema.newsArticles)
        .where(
          and(
            eq(schema.newsArticles.isPublished, 1),
            eq(schema.newsArticles.categorySlug, articleRow.categorySlug),
            sql`${schema.newsArticles.id} != ${articleRow.id}`
          )
        )
        .orderBy(desc(schema.newsArticles.publishedAt))
        .limit(4);

      const related = relRows.map(mapPgArticle);
      return res.json({ article, related });
    }

    // SQLite fallback when PG not configured
    const article = sqliteDb
      .prepare(
        `SELECT n.*, c.name_mr as category_name_mr, c.name_en as category_name_en
         FROM news_articles n
         LEFT JOIN categories c ON n.category_slug = c.slug
         WHERE n.slug = ? OR n.slug = ? OR n.id = ? OR LOWER(n.slug) = LOWER(?)`
      )
      .get(rawId, decoded, decoded, decoded.trim()) as any;

    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    if (article.is_published !== 1) {
      const admin = await resolveAdminUser(req);
      if (!admin) {
        return res.status(404).json({ error: 'Article not found' });
      }
    }

    const related = sqliteDb
      .prepare(
        `SELECT id, slug, title_mr, title_en, description_mr, description_en, featured_image,
                category_slug, published_at, views_count, district
         FROM news_articles
         WHERE is_published = 1 AND id != ? AND category_slug = ?
         ORDER BY published_at DESC
         LIMIT 4`
      )
      .all(article.id, article.category_slug);

    return res.json({ article, related });
  } catch (err: any) {
    console.error('Error fetching single article:', err);
    return res.status(500).json({ error: 'Failed to load article' });
  }
});

// Track View Endpoint
app.post('/api/news/:identifier/view', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const rawId = req.params.identifier;
    let decoded = rawId;
    try {
      decoded = decodeURIComponent(rawId);
    } catch (e) {}

    const isNumeric = /^\d+$/.test(decoded);
    const idNum = isNumeric ? parseInt(decoded, 10) : -1;

    if (usePg) {
      const condition = isNumeric
        ? or(eq(schema.newsArticles.id, idNum), eq(schema.newsArticles.slug, decoded), eq(schema.newsArticles.slug, rawId))
        : or(eq(schema.newsArticles.slug, decoded), eq(schema.newsArticles.slug, rawId));

      const rows = await pgDb
        .update(schema.newsArticles)
        .set({ viewsCount: sql`${schema.newsArticles.viewsCount} + 1` })
        .where(condition)
        .returning({ id: schema.newsArticles.id, viewsCount: schema.newsArticles.viewsCount });

      if (rows.length === 0) {
        return res.status(404).json({ error: 'Article not found' });
      }
      return res.json({ success: true, id: rows[0].id, views_count: rows[0].viewsCount });
    }

    const sqliteRow = sqliteDb
      .prepare('SELECT id, views_count FROM news_articles WHERE (slug = ? OR slug = ? OR id = ?)')
      .get(rawId, decoded, decoded) as any;

    if (!sqliteRow) {
      return res.status(404).json({ error: 'Article not found' });
    }
    sqliteDb.prepare('UPDATE news_articles SET views_count = views_count + 1 WHERE id = ?').run(sqliteRow.id);
    return res.json({ success: true, id: sqliteRow.id, views_count: sqliteRow.views_count + 1 });
  } catch (err: any) {
    console.error('Error tracking view:', err);
    return res.status(500).json({ error: 'Failed to track view' });
  }
});

function parseBoolFlag(val: any): boolean {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s === '1' || s === 'true' || s === 'yes';
  }
  return false;
}

function makeAsciiNewsSlug(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Create News Article (Admin)
app.post('/api/news', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const {
      title_mr,
      title_en,
      description_mr,
      description_en,
      content_mr,
      content_en,
      category_slug,
      district,
      featured_image,
      author_name,
      tags,
      seo_title,
      seo_description,
      social_title,
      social_description,
      social_image,
      is_published,
      is_breaking,
      is_featured,
    } = req.body || {};

    const cleanTitleMr = String(title_mr || '').trim();
    const cleanTitleEn = String(title_en || '').trim();
    const resolvedTitleMr = cleanTitleMr || cleanTitleEn;
    const resolvedTitleEn = cleanTitleEn || cleanTitleMr;

    const cleanCategorySlug = String(category_slug || '').trim() || 'maharashtra';
    const cleanFeaturedImage = String(featured_image || '').trim();
    const cleanSocialImage = String(social_image || '').trim();
    const cleanDescMr = String(description_mr || '').trim();
    const cleanDescEn = String(description_en || '').trim();
    const cleanContentMr = String(content_mr || '').trim();
    const cleanContentEn = String(content_en || '').trim();

    if (!resolvedTitleMr) {
      return res.status(400).json({ error: 'बातमीचे मुख्य शीर्षक अनिवार्य आहे (Article headline is required)' });
    }

    const plainContentMr = stripHtml(cleanContentMr);
    const plainContentEn = stripHtml(cleanContentEn);
    const plainDescMr = stripHtml(cleanDescMr);
    const plainDescEn = stripHtml(cleanDescEn);

    if (!plainContentMr && !plainDescMr && !plainContentEn && !plainDescEn) {
      return res.status(400).json({ error: 'बातमीचा तपशील किंवा संक्षिप्त माहिती प्रविष्ट करा (Article summary or body content is required)' });
    }

    if (!cleanFeaturedImage || isInvalidBlobUrl(cleanFeaturedImage)) {
      return res.status(400).json({ error: 'वैध बातमी छायाचित्र आवश्यक आहे; तात्पुरती blob URL स्वीकारली जाणार नाही (A valid persisted image URL is required)' });
    }

    if (cleanSocialImage && isInvalidBlobUrl(cleanSocialImage)) {
      return res.status(400).json({ error: 'सोशल मीडिया फोटो URL वैध नाही (Invalid blob URL for social preview image)' });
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

    const requestedSlug = req.body?.slug ? slugify(String(req.body.slug)) : '';
    const asciiCandidate = makeAsciiNewsSlug(resolvedTitleEn);
    const baseSlug =
      requestedSlug ||
      (asciiCandidate.length >= 3 ? asciiCandidate : '') ||
      `lokshahi-news-${Date.now().toString(36)}`;

    const isPub = is_published === undefined ? 1 : (parseBoolFlag(is_published) ? 1 : 0);
    const isBrk = parseBoolFlag(is_breaking) ? 1 : 0;
    const isFeat = parseBoolFlag(is_featured) ? 1 : 0;

    if (usePg) {
      // Duplicate submission prevention (same title + category within 15 seconds)
      const recentCutoff = new Date(Date.now() - 15000);
      const dupCheck = await pgDb
        .select()
        .from(schema.newsArticles)
        .where(
          and(
            eq(schema.newsArticles.titleMr, resolvedTitleMr),
            eq(schema.newsArticles.categorySlug, cleanCategorySlug),
            gte(schema.newsArticles.createdAt, recentCutoff)
          )
        )
        .limit(1);

      if (dupCheck.length > 0) {
        return res.status(200).json({
          success: true,
          article: mapPgArticle(dupCheck[0]),
        });
      }

      // Unique slug generation
      let uniqueSlug = baseSlug;
      const existingSlug = await pgDb
        .select({ id: schema.newsArticles.id })
        .from(schema.newsArticles)
        .where(eq(schema.newsArticles.slug, uniqueSlug))
        .limit(1);

      if (existingSlug.length > 0) {
        uniqueSlug = `${baseSlug}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
      }

      // Resolve category Marathi & English names
      const catRows = await pgDb
        .select()
        .from(schema.categories)
        .where(eq(schema.categories.slug, cleanCategorySlug))
        .limit(1);
      const catNameMr = catRows[0]?.nameMr || cleanCategorySlug;
      const catNameEn = catRows[0]?.nameEn || cleanCategorySlug;

      const insertedRows = await pgDb
        .insert(schema.newsArticles)
        .values({
          slug: uniqueSlug,
          titleMr: resolvedTitleMr,
          titleEn: resolvedTitleEn,
          descriptionMr: resolvedDescMr,
          descriptionEn: resolvedDescEn,
          contentMr: resolvedContentMr,
          contentEn: resolvedContentEn,
          categorySlug: cleanCategorySlug,
          categoryNameMr: catNameMr,
          categoryNameEn: catNameEn,
          district: String(district || 'महाराष्ट्र').trim(),
          featuredImage: cleanFeaturedImage,
          authorName: String(author_name || 'लोकशाही प्रतिनिधी').trim(),
          tags: String(tags || '').trim(),
          seoTitle: String(seo_title || resolvedTitleMr).trim(),
          seoDescription: String(seo_description || resolvedDescMr || resolvedTitleMr).trim(),
          socialTitle: String(social_title || '').trim(),
          socialDescription: String(social_description || '').trim(),
          socialImage: cleanSocialImage || cleanFeaturedImage,
          isPublished: isPub,
          isBreaking: isBrk,
          isFeatured: isFeat,
          viewsCount: 0,
          publishedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      if (insertedRows.length === 0) {
        return res.status(500).json({ error: 'Database did not confirm article insertion' });
      }

      broadcastArticleSync();
      return res.status(201).json({ success: true, article: mapPgArticle(insertedRows[0]) });
    }

    // SQLite fallback
    let uniqueSlug = baseSlug;
    const existingSlug = sqliteDb.prepare('SELECT id FROM news_articles WHERE slug = ?').get(uniqueSlug);
    if (existingSlug) {
      uniqueSlug = `${baseSlug}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const info = sqliteDb
      .prepare(
        `INSERT INTO news_articles (
          slug, title_mr, title_en, description_mr, description_en, content_mr, content_en,
          category_slug, district, featured_image, author_name, tags, seo_title, seo_description,
          social_title, social_description, social_image,
          is_published, is_breaking, is_featured, published_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, CURRENT_TIMESTAMP
        )`
      )
      .run(
        uniqueSlug,
        resolvedTitleMr,
        resolvedTitleEn,
        resolvedDescMr,
        resolvedDescEn,
        resolvedContentMr,
        resolvedContentEn,
        cleanCategorySlug,
        String(district || 'महाराष्ट्र').trim(),
        cleanFeaturedImage,
        String(author_name || 'लोकशाही प्रतिनिधी').trim(),
        String(tags || '').trim(),
        String(seo_title || resolvedTitleMr).trim(),
        String(seo_description || resolvedDescMr).trim(),
        String(social_title || '').trim(),
        String(social_description || '').trim(),
        cleanSocialImage || cleanFeaturedImage,
        isPub,
        isBrk,
        isFeat
      );

    const created = sqliteDb.prepare('SELECT * FROM news_articles WHERE id = ?').get(info.lastInsertRowid);
    broadcastArticleSync();
    return res.status(201).json({ success: true, article: created });
  } catch (err: any) {
    console.error('Error creating article:', err);
    return res.status(500).json({ error: err?.message || 'Failed to save article in database' });
  }
});

// Update News Article (Admin)
app.put('/api/news/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const idParam = req.params.id;
    let decodedParam = idParam;
    try {
      decodedParam = decodeURIComponent(idParam);
    } catch (e) {}
    const isNum = /^\d+$/.test(decodedParam);
    const idNum = isNum ? parseInt(decodedParam, 10) : -1;

    const body = req.body || {};
    if (body.title_mr !== undefined && !String(body.title_mr).trim() && (!body.title_en || !String(body.title_en).trim())) {
      return res.status(400).json({ error: 'Marathi headline cannot be empty' });
    }
    if (body.title_en !== undefined && !String(body.title_en).trim() && (!body.title_mr || !String(body.title_mr).trim())) {
      return res.status(400).json({ error: 'English headline cannot be empty' });
    }
    if (body.featured_image !== undefined && (!String(body.featured_image).trim() || isInvalidBlobUrl(body.featured_image))) {
      return res.status(400).json({ error: 'A valid non-blob featured image URL is required' });
    }
    if (body.social_image !== undefined && isInvalidBlobUrl(body.social_image)) {
      return res.status(400).json({ error: 'Social preview image cannot be a blob URL' });
    }

    if (usePg) {
      const condition = isNum
        ? or(eq(schema.newsArticles.id, idNum), eq(schema.newsArticles.slug, decodedParam))
        : eq(schema.newsArticles.slug, decodedParam);

      const existingRows = await pgDb.select().from(schema.newsArticles).where(condition).limit(1);
      if (existingRows.length === 0) {
        return res.status(404).json({ error: 'Article not found' });
      }
      const existing = existingRows[0];

      const updateValues: any = { updatedAt: new Date() };
      const nextTitleMr = body.title_mr !== undefined ? (String(body.title_mr).trim() || String(body.title_en || existing.titleMr).trim()) : existing.titleMr;
      const nextTitleEn = body.title_en !== undefined ? (String(body.title_en).trim() || String(body.title_mr || existing.titleEn).trim()) : existing.titleEn;
      if (body.title_mr !== undefined || body.title_en !== undefined) {
        updateValues.titleMr = nextTitleMr;
        updateValues.titleEn = nextTitleEn;
      }
      if (body.description_mr !== undefined) updateValues.descriptionMr = String(body.description_mr).trim() || nextTitleMr;
      if (body.description_en !== undefined) updateValues.descriptionEn = String(body.description_en).trim() || nextTitleEn;
      if (body.content_mr !== undefined) updateValues.contentMr = String(body.content_mr).trim() || existing.contentMr;
      if (body.content_en !== undefined) updateValues.contentEn = String(body.content_en).trim() || existing.contentEn;
      if (body.category_slug !== undefined) {
        const cleanCat = String(body.category_slug).trim();
        updateValues.categorySlug = cleanCat;
        const catRows = await pgDb
          .select()
          .from(schema.categories)
          .where(eq(schema.categories.slug, cleanCat))
          .limit(1);
        if (catRows[0]) {
          updateValues.categoryNameMr = catRows[0].nameMr;
          updateValues.categoryNameEn = catRows[0].nameEn;
        }
      }
      if (body.district !== undefined) updateValues.district = String(body.district).trim();
      if (body.featured_image !== undefined) updateValues.featuredImage = String(body.featured_image).trim();
      if (body.author_name !== undefined) updateValues.authorName = String(body.author_name).trim();
      if (body.tags !== undefined) updateValues.tags = String(body.tags).trim();
      if (body.seo_title !== undefined) updateValues.seoTitle = String(body.seo_title).trim();
      if (body.seo_description !== undefined) updateValues.seoDescription = String(body.seo_description).trim();
      if (body.social_title !== undefined) updateValues.socialTitle = String(body.social_title).trim();
      if (body.social_description !== undefined) updateValues.socialDescription = String(body.social_description).trim();
      if (body.social_image !== undefined) updateValues.socialImage = String(body.social_image).trim();
      if (body.is_published !== undefined) {
        const nextPub = parseBoolFlag(body.is_published) ? 1 : 0;
        updateValues.isPublished = nextPub;
        if (nextPub === 1 && existing.isPublished === 0) {
          updateValues.publishedAt = new Date();
        }
      }
      if (body.is_breaking !== undefined) updateValues.isBreaking = parseBoolFlag(body.is_breaking) ? 1 : 0;
      if (body.is_featured !== undefined) updateValues.isFeatured = parseBoolFlag(body.is_featured) ? 1 : 0;

      const rows = await pgDb
        .update(schema.newsArticles)
        .set(updateValues)
        .where(eq(schema.newsArticles.id, existing.id))
        .returning();
      broadcastArticleSync();
      return res.json({ success: true, article: mapPgArticle(rows[0]) });
    }

    const existing = sqliteDb
      .prepare('SELECT * FROM news_articles WHERE id = ? OR slug = ?')
      .get(decodedParam, decodedParam) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Article not found' });
    }

    const nextPubSqlite = body.is_published !== undefined ? (parseBoolFlag(body.is_published) ? 1 : 0) : existing.is_published;
    const shouldRefreshPublishedAt = nextPubSqlite === 1 && existing.is_published === 0;

    sqliteDb
      .prepare(
        `UPDATE news_articles SET
          title_mr = ?, title_en = ?, description_mr = ?, description_en = ?,
          content_mr = ?, content_en = ?, category_slug = ?, district = ?,
          featured_image = ?, author_name = ?, tags = ?, seo_title = ?, seo_description = ?,
          social_title = ?, social_description = ?, social_image = ?,
          is_published = ?, is_breaking = ?, is_featured = ?,
          published_at = ${shouldRefreshPublishedAt ? 'CURRENT_TIMESTAMP' : 'published_at'},
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`
      )
      .run(
        body.title_mr !== undefined ? (String(body.title_mr).trim() || String(body.title_en || existing.title_mr).trim()) : existing.title_mr,
        body.title_en !== undefined ? (String(body.title_en).trim() || String(body.title_mr || existing.title_en).trim()) : existing.title_en,
        body.description_mr !== undefined ? String(body.description_mr).trim() : existing.description_mr,
        body.description_en !== undefined ? String(body.description_en).trim() : existing.description_en,
        body.content_mr !== undefined ? String(body.content_mr).trim() : existing.content_mr,
        body.content_en !== undefined ? String(body.content_en).trim() : existing.content_en,
        body.category_slug !== undefined ? String(body.category_slug).trim() : existing.category_slug,
        body.district !== undefined ? String(body.district).trim() : existing.district,
        body.featured_image !== undefined ? String(body.featured_image).trim() : existing.featured_image,
        body.author_name !== undefined ? String(body.author_name).trim() : existing.author_name,
        body.tags !== undefined ? String(body.tags).trim() : existing.tags,
        body.seo_title !== undefined ? String(body.seo_title).trim() : existing.seo_title,
        body.seo_description !== undefined ? String(body.seo_description).trim() : existing.seo_description,
        body.social_title !== undefined ? String(body.social_title).trim() : (existing.social_title || ''),
        body.social_description !== undefined ? String(body.social_description).trim() : (existing.social_description || ''),
        body.social_image !== undefined ? String(body.social_image).trim() : (existing.social_image || existing.featured_image || ''),
        nextPubSqlite,
        body.is_breaking !== undefined ? (parseBoolFlag(body.is_breaking) ? 1 : 0) : existing.is_breaking,
        body.is_featured !== undefined ? (parseBoolFlag(body.is_featured) ? 1 : 0) : existing.is_featured,
        existing.id
      );

    const updated = sqliteDb.prepare('SELECT * FROM news_articles WHERE id = ?').get(existing.id);
    broadcastArticleSync();
    return res.json({ success: true, article: updated });
  } catch (err: any) {
    console.error('Error updating article:', err);
    return res.status(500).json({ error: err?.message || 'Failed to update article' });
  }
});

// Toggle Article Published Status (Admin)
app.patch('/api/news/:id/status', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const { id } = req.params;
    const status = parseBoolFlag(req.body?.is_published) ? 1 : 0;
    const isNum = /^\d+$/.test(id);
    const idNum = isNum ? parseInt(id, 10) : -1;

    if (usePg) {
      const condition = isNum
        ? or(eq(schema.newsArticles.id, idNum), eq(schema.newsArticles.slug, id))
        : eq(schema.newsArticles.slug, id);

      const existingRows = await pgDb
        .select({ id: schema.newsArticles.id, isPublished: schema.newsArticles.isPublished })
        .from(schema.newsArticles)
        .where(condition)
        .limit(1);

      if (existingRows.length === 0) {
        return res.status(404).json({ error: 'Article not found' });
      }

      const updateFields: any = { isPublished: status, updatedAt: new Date() };
      if (status === 1 && existingRows[0].isPublished === 0) {
        updateFields.publishedAt = new Date();
      }

      const rows = await pgDb
        .update(schema.newsArticles)
        .set(updateFields)
        .where(eq(schema.newsArticles.id, existingRows[0].id))
        .returning({ id: schema.newsArticles.id, isPublished: schema.newsArticles.isPublished });

      broadcastArticleSync();
      return res.json({ success: true, is_published: rows[0].isPublished });
    }

    const existing = sqliteDb.prepare('SELECT id, is_published FROM news_articles WHERE id = ? OR slug = ?').get(id, id) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Article not found' });
    }
    const refreshPub = status === 1 && existing.is_published === 0;
    sqliteDb
      .prepare(`UPDATE news_articles SET is_published = ?, ${refreshPub ? 'published_at = CURRENT_TIMESTAMP, ' : ''}updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .run(status, existing.id);
    broadcastArticleSync();
    return res.json({ success: true, is_published: status });
  } catch (err: any) {
    console.error('Error toggling article status:', err);
    return res.status(500).json({ error: 'Failed to update article status' });
  }
});

// Delete News Article (Admin)
app.delete('/api/news/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const { id } = req.params;
    const isNum = /^\d+$/.test(id);
    const idNum = isNum ? parseInt(id, 10) : -1;

    if (usePg) {
      const condition = isNum
        ? or(eq(schema.newsArticles.id, idNum), eq(schema.newsArticles.slug, id))
        : eq(schema.newsArticles.slug, id);

      const deleted = await pgDb
        .delete(schema.newsArticles)
        .where(condition)
        .returning({ id: schema.newsArticles.id });

      if (deleted.length === 0) {
        return res.status(404).json({ error: 'Article not found' });
      }
      broadcastArticleSync();
      return res.json({ success: true, message: 'Article deleted successfully' });
    }

    const info = sqliteDb.prepare('DELETE FROM news_articles WHERE id = ? OR slug = ?').run(id, id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Article not found' });
    }
    broadcastArticleSync();
    return res.json({ success: true, message: 'Article deleted successfully' });
  } catch (err: any) {
    console.error('Error deleting article:', err);
    return res.status(500).json({ error: 'Failed to delete article' });
  }
});

/* ========================================================
   CATEGORIES ENDPOINTS
   ======================================================== */

app.get('/api/categories', async (_req: Request, res: Response) => {
  try {
    await ensureDbReady();
    if (usePg) {
      const cats = await pgDb
        .select()
        .from(schema.categories)
        .where(eq(schema.categories.isActive, 1))
        .orderBy(schema.categories.orderIndex);
      return res.json(cats.map(mapPgCategory));
    }
    const categories = sqliteDb.prepare('SELECT * FROM categories WHERE is_active = 1 ORDER BY order_index ASC').all();
    return res.json(categories);
  } catch (err: any) {
    console.error('Error fetching categories:', err);
    return res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

app.post('/api/categories', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const { name_mr, name_en, slug, order_index } = req.body || {};
    if (!name_mr || !name_en) {
      return res.status(400).json({ error: 'Marathi and English names are required' });
    }

    const categorySlug = slugify(slug || name_en || name_mr) || `cat-${Date.now()}`;
    const orderVal = Number(order_index) || 99;

    if (usePg) {
      const existing = await pgDb
        .select()
        .from(schema.categories)
        .where(eq(schema.categories.slug, categorySlug))
        .limit(1);
      if (existing.length > 0) {
        return res.status(409).json({ error: 'Category slug already exists' });
      }

      const inserted = await pgDb
        .insert(schema.categories)
        .values({
          slug: categorySlug,
          nameMr: String(name_mr).trim(),
          nameEn: String(name_en).trim(),
          orderIndex: orderVal,
          isActive: 1,
        })
        .returning();

      if (inserted.length === 0) {
        return res.status(500).json({ error: 'Failed to confirm category creation' });
      }
      return res.status(201).json(mapPgCategory(inserted[0]));
    }

    const info = sqliteDb
      .prepare('INSERT INTO categories (slug, name_mr, name_en, order_index, is_active) VALUES (?, ?, ?, ?, 1)')
      .run(categorySlug, String(name_mr).trim(), String(name_en).trim(), orderVal);
    const created = sqliteDb.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json(created);
  } catch (err: any) {
    console.error('Category create error:', err);
    return res.status(500).json({ error: err?.message || 'Failed to create category' });
  }
});

app.put('/api/categories/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const { id } = req.params;
    const { name_mr, name_en, slug, order_index, is_active } = req.body || {};
    const isNum = /^\d+$/.test(id);
    const idNum = isNum ? parseInt(id, 10) : -1;
    const activeVal = is_active !== undefined ? (is_active ? 1 : 0) : 1;

    if (usePg) {
      const condition = isNum ? eq(schema.categories.id, idNum) : eq(schema.categories.slug, id);
      const rows = await pgDb
        .update(schema.categories)
        .set({
          nameMr: name_mr,
          nameEn: name_en,
          slug,
          orderIndex: order_index || 0,
          isActive: activeVal,
        })
        .where(condition)
        .returning();
      if (rows.length === 0) {
        return res.status(404).json({ error: 'Category not found' });
      }
      return res.json(mapPgCategory(rows[0]));
    }

    const info = sqliteDb
      .prepare('UPDATE categories SET name_mr = ?, name_en = ?, slug = ?, order_index = ?, is_active = ? WHERE id = ? OR slug = ?')
      .run(name_mr, name_en, slug, order_index || 0, activeVal, id, id);
    if (info.changes === 0) return res.status(404).json({ error: 'Category not found' });
    const updated = sqliteDb.prepare('SELECT * FROM categories WHERE id = ? OR slug = ?').get(id, id);
    return res.json(updated);
  } catch (err: any) {
    console.error('Category update error:', err);
    return res.status(500).json({ error: 'Failed to update category' });
  }
});

app.delete('/api/categories/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const { id } = req.params;
    const isNum = /^\d+$/.test(id);
    const idNum = isNum ? parseInt(id, 10) : -1;

    if (usePg) {
      const condition = isNum ? eq(schema.categories.id, idNum) : eq(schema.categories.slug, id);
      const deleted = await pgDb.delete(schema.categories).where(condition).returning({ id: schema.categories.id });
      if (deleted.length === 0) {
        return res.status(404).json({ error: 'Category not found' });
      }
      return res.json({ success: true, message: 'Category deleted' });
    }

    const info = sqliteDb.prepare('DELETE FROM categories WHERE id = ? OR slug = ?').run(id, id);
    if (info.changes === 0) return res.status(404).json({ error: 'Category not found' });
    return res.json({ success: true, message: 'Category deleted' });
  } catch (err: any) {
    console.error('Category delete error:', err);
    return res.status(500).json({ error: 'Failed to delete category' });
  }
});

/* ========================================================
   ADVERTISEMENTS ENDPOINTS (CUSTOM PAID LOCAL ADS)
   ======================================================== */

app.get('/api/ads', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const placement = req.query.placement as string | undefined;
    const includeInactive = req.query.all === 'true';

    if (!includeInactive) {
      if (usePg) {
        const flagRows = await pgDb
          .select()
          .from(schema.websiteSettings)
          .where(eq(schema.websiteSettings.key, 'ads_enabled'))
          .limit(1);
        const flagVal = flagRows[0]?.value;
        if (flagVal === 'false' || flagVal === '0') {
          return res.json([]);
        }
      } else {
        const flagRow = sqliteDb
          .prepare("SELECT value FROM website_settings WHERE key = 'ads_enabled'")
          .get() as { value: string } | undefined;
        if (flagRow?.value === 'false' || flagRow?.value === '0') {
          return res.json([]);
        }
      }
    }

    if (usePg) {
      const conditions: any[] = [];
      if (!includeInactive) conditions.push(eq(schema.advertisements.isActive, 1));
      if (placement) conditions.push(eq(schema.advertisements.placement, placement));

      const rows = conditions.length > 0
        ? await pgDb.select().from(schema.advertisements).where(and(...conditions)).orderBy(desc(schema.advertisements.createdAt))
        : await pgDb.select().from(schema.advertisements).orderBy(desc(schema.advertisements.createdAt));

      return res.json(rows.map(mapPgAd));
    }

    let sqlQuery = 'SELECT * FROM advertisements WHERE 1=1';
    const params: any[] = [];
    if (!includeInactive) sqlQuery += ' AND is_active = 1';
    if (placement) {
      sqlQuery += ' AND placement = ?';
      params.push(placement);
    }
    sqlQuery += ' ORDER BY id DESC';
    return res.json(sqliteDb.prepare(sqlQuery).all(...params));
  } catch (err: any) {
    console.error('Error fetching ads:', err);
    return res.status(500).json({ error: 'Failed to fetch advertisements' });
  }
});

app.post('/api/ads', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const {
      title,
      sponsor_name,
      placement,
      image_url,
      target_url,
      phone,
      whatsapp,
      call_to_action,
      is_active,
    } = req.body || {};

    if (!title || !image_url || isInvalidBlobUrl(image_url)) {
      return res.status(400).json({ error: 'जाहिरातीचे नाव आणि वैध छायाचित्र आवश्यक आहे (Title and valid image URL are required)' });
    }

    const activeVal = is_active === false || is_active === 0 ? 0 : 1;

    if (usePg) {
      const inserted = await pgDb
        .insert(schema.advertisements)
        .values({
          title: String(title).trim(),
          sponsorName: String(sponsor_name || '').trim() || 'स्थानिक प्रायोजक',
          placement: placement || 'article_middle',
          imageUrl: String(image_url).trim(),
          targetUrl: String(target_url || '#').trim() || '#',
          phone: String(phone || '').trim(),
          whatsapp: String(whatsapp || '').trim(),
          callToAction: String(call_to_action || '').trim() || 'अधिक माहितीसाठी संपर्क करा',
          isActive: activeVal,
          clicksCount: 0,
          impressionsCount: 0,
        })
        .returning();

      if (inserted.length === 0) {
        return res.status(500).json({ error: 'Failed to confirm advertisement creation' });
      }
      return res.status(201).json(mapPgAd(inserted[0]));
    }

    const info = sqliteDb
      .prepare(
        `INSERT INTO advertisements (
          title, sponsor_name, placement, image_url, target_url,
          phone, whatsapp, call_to_action, is_active, clicks_count, impressions_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`
      )
      .run(
        String(title).trim(),
        String(sponsor_name || '').trim() || 'स्थानिक प्रायोजक',
        placement || 'article_middle',
        String(image_url).trim(),
        String(target_url || '#').trim() || '#',
        String(phone || '').trim(),
        String(whatsapp || '').trim(),
        String(call_to_action || '').trim() || 'अधिक माहितीसाठी संपर्क करा',
        activeVal
      );
    const created = sqliteDb.prepare('SELECT * FROM advertisements WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json(created);
  } catch (err: any) {
    console.error('Error creating advertisement:', err);
    return res.status(500).json({ error: 'Failed to publish advertisement' });
  }
});

app.put('/api/ads/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const idNum = parseInt(req.params.id, 10);
    if (isNaN(idNum)) {
      return res.status(400).json({ error: 'Invalid advertisement ID' });
    }
    const {
      title,
      sponsor_name,
      placement,
      image_url,
      target_url,
      phone,
      whatsapp,
      call_to_action,
      is_active,
    } = req.body || {};

    if (image_url && isInvalidBlobUrl(image_url)) {
      return res.status(400).json({ error: 'Invalid blob URL for ad banner image' });
    }
    const activeVal = is_active ? 1 : 0;

    if (usePg) {
      const rows = await pgDb
        .update(schema.advertisements)
        .set({
          title,
          sponsorName: sponsor_name || '',
          placement: placement || 'article_middle',
          imageUrl: image_url,
          targetUrl: target_url || '#',
          phone: phone || '',
          whatsapp: whatsapp || '',
          callToAction: call_to_action || '',
          isActive: activeVal,
        })
        .where(eq(schema.advertisements.id, idNum))
        .returning();

      if (rows.length === 0) {
        return res.status(404).json({ error: 'Advertisement not found' });
      }
      return res.json({ success: true, ad: mapPgAd(rows[0]) });
    }

    const info = sqliteDb
      .prepare(
        `UPDATE advertisements SET
          title = ?, sponsor_name = ?, placement = ?, image_url = ?,
          target_url = ?, phone = ?, whatsapp = ?, call_to_action = ?, is_active = ?
        WHERE id = ?`
      )
      .run(
        title,
        sponsor_name || '',
        placement || 'article_middle',
        image_url,
        target_url || '#',
        phone || '',
        whatsapp || '',
        call_to_action || '',
        activeVal,
        idNum
      );
    if (info.changes === 0) return res.status(404).json({ error: 'Advertisement not found' });
    const updated = sqliteDb.prepare('SELECT * FROM advertisements WHERE id = ?').get(idNum);
    return res.json({ success: true, ad: updated });
  } catch (err: any) {
    console.error('Error updating ad:', err);
    return res.status(500).json({ error: 'Failed to update advertisement' });
  }
});

app.patch('/api/ads/:id/status', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const idNum = parseInt(req.params.id, 10);
    if (isNaN(idNum)) return res.status(400).json({ error: 'Invalid advertisement ID' });
    const status = req.body?.is_active ? 1 : 0;

    if (usePg) {
      const rows = await pgDb
        .update(schema.advertisements)
        .set({ isActive: status })
        .where(eq(schema.advertisements.id, idNum))
        .returning({ id: schema.advertisements.id, isActive: schema.advertisements.isActive });
      if (rows.length === 0) return res.status(404).json({ error: 'Advertisement not found' });
      return res.json({ success: true, is_active: rows[0].isActive });
    }

    const info = sqliteDb.prepare('UPDATE advertisements SET is_active = ? WHERE id = ?').run(status, idNum);
    if (info.changes === 0) return res.status(404).json({ error: 'Advertisement not found' });
    return res.json({ success: true, is_active: status });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to toggle ad status' });
  }
});

app.delete('/api/ads/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const idNum = parseInt(req.params.id, 10);
    if (isNaN(idNum)) return res.status(400).json({ error: 'Invalid advertisement ID' });

    if (usePg) {
      const deleted = await pgDb
        .delete(schema.advertisements)
        .where(eq(schema.advertisements.id, idNum))
        .returning({ id: schema.advertisements.id });
      if (deleted.length === 0) return res.status(404).json({ error: 'Advertisement not found' });
      return res.json({ success: true, message: 'Advertisement deleted' });
    }

    const info = sqliteDb.prepare('DELETE FROM advertisements WHERE id = ?').run(idNum);
    if (info.changes === 0) return res.status(404).json({ error: 'Advertisement not found' });
    return res.json({ success: true, message: 'Advertisement deleted' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to delete advertisement' });
  }
});

app.post('/api/ads/:id/click', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const idNum = parseInt(req.params.id, 10);
    if (isNaN(idNum)) return res.status(400).json({ success: false });

    if (usePg) {
      await pgDb
        .update(schema.advertisements)
        .set({ clicksCount: sql`${schema.advertisements.clicksCount} + 1` })
        .where(eq(schema.advertisements.id, idNum));
    } else {
      sqliteDb.prepare('UPDATE advertisements SET clicks_count = clicks_count + 1 WHERE id = ?').run(idNum);
    }
    return res.json({ success: true });
  } catch (err) {
    return res.json({ success: false });
  }
});

app.post('/api/ads/:id/impression', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const idNum = parseInt(req.params.id, 10);
    if (isNaN(idNum)) return res.status(400).json({ success: false });

    if (usePg) {
      await pgDb
        .update(schema.advertisements)
        .set({ impressionsCount: sql`${schema.advertisements.impressionsCount} + 1` })
        .where(eq(schema.advertisements.id, idNum));
    } else {
      sqliteDb.prepare('UPDATE advertisements SET impressions_count = COALESCE(impressions_count, 0) + 1 WHERE id = ?').run(idNum);
    }
    return res.json({ success: true });
  } catch (err) {
    return res.json({ success: false });
  }
});

/* ========================================================
   NEWSLETTER SUBSCRIPTION
   ======================================================== */

app.post('/api/newsletter/subscribe', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const { email } = req.body || {};
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    if (usePg) {
      await pgDb.insert(schema.newsletterSubscribers).values({ email: normalizedEmail }).onConflictDoNothing();
    } else {
      sqliteDb.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').run(normalizedEmail);
    }
    return res.json({ success: true, message: 'ई-मेल वर्गणी यशस्वीरीत्या नोंदवली गेली आहे!' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Subscription failed' });
  }
});

app.get('/api/newsletter/subscribers', authMiddleware, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    if (usePg) {
      const rows = await pgDb
        .select()
        .from(schema.newsletterSubscribers)
        .orderBy(desc(schema.newsletterSubscribers.subscribedAt));
      return res.json(
        rows.map((r) => ({
          id: r.id,
          email: r.email,
          subscribed_at: r.subscribedAt?.toISOString(),
        }))
      );
    }
    const subscribers = sqliteDb.prepare('SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC').all();
    return res.json(subscribers);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to load subscribers' });
  }
});

/* ========================================================
   WEBSITE SETTINGS
   ======================================================== */

app.get('/api/settings', async (_req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const settings: Record<string, string> = {};
    if (usePg) {
      const pgRows = await pgDb.select().from(schema.websiteSettings);
      for (const r of pgRows) settings[r.key] = r.value;
      return res.json(settings);
    }
    const rows = sqliteDb.prepare('SELECT key, value FROM website_settings').all() as { key: string; value: string }[];
    for (const r of rows) settings[r.key] = r.value;
    return res.json(settings);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to load settings' });
  }
});

app.post('/api/settings', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const settings = req.body || {};

    if (usePg) {
      for (const [key, val] of Object.entries(settings)) {
        await pgDb
          .insert(schema.websiteSettings)
          .values({ key, value: String(val), updatedAt: new Date() })
          .onConflictDoUpdate({
            target: schema.websiteSettings.key,
            set: { value: String(val), updatedAt: new Date() },
          });
      }
      broadcastArticleSync();
      return res.json({ success: true, message: 'Settings saved' });
    }

    const upsert = sqliteDb.prepare(`
      INSERT INTO website_settings (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
    `);
    const runAll = sqliteDb.transaction((obj: Record<string, string>) => {
      for (const [key, val] of Object.entries(obj)) upsert.run(key, String(val));
    });
    runAll(settings);
    broadcastArticleSync();
    return res.json({ success: true, message: 'Settings saved' });
  } catch (err: any) {
    console.error('Settings save error:', err);
    return res.status(500).json({ error: 'Failed to save settings' });
  }
});

/* ========================================================
   ADMIN DASHBOARD STATS
   ======================================================== */

app.get('/api/admin/stats', authMiddleware, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    if (usePg) {
      const [allArticles, cats, subCountRes] = await Promise.all([
        pgDb.select().from(schema.newsArticles).orderBy(desc(schema.newsArticles.createdAt)),
        pgDb.select().from(schema.categories).orderBy(schema.categories.orderIndex),
        pgDb.select({ value: drizzleCount() }).from(schema.newsletterSubscribers),
      ]);

      const totalArticles = allArticles.length;
      const publishedArticles = allArticles.filter((a) => a.isPublished === 1).length;
      const draftsCount = totalArticles - publishedArticles;
      const totalViews = allArticles.reduce((acc, a) => acc + (a.viewsCount || 0), 0);

      const recentArticles = allArticles.slice(0, 10).map((a) => ({
        id: a.id,
        slug: a.slug,
        title_mr: a.titleMr,
        title_en: a.titleEn,
        category_slug: a.categorySlug,
        is_published: a.isPublished,
        views_count: a.viewsCount,
        published_at: a.publishedAt?.toISOString(),
      }));

      const categoryStats = cats
        .map((c) => ({
          name_mr: c.nameMr,
          name_en: c.nameEn,
          count: allArticles.filter((a) => a.categorySlug === c.slug).length,
        }))
        .sort((a, b) => b.count - a.count);

      return res.json({
        totalArticles,
        publishedArticles,
        draftArticles: draftsCount,
        totalViews,
        totalSubscribers: Number(subCountRes[0]?.value || 0),
        recentArticles,
        categoryStats,
      });
    }

    const total = sqliteDb.prepare('SELECT COUNT(*) as count FROM news_articles').get() as { count: number };
    const published = sqliteDb.prepare('SELECT COUNT(*) as count FROM news_articles WHERE is_published = 1').get() as { count: number };
    const drafts = sqliteDb.prepare('SELECT COUNT(*) as count FROM news_articles WHERE is_published = 0').get() as { count: number };
    const views = sqliteDb.prepare('SELECT COALESCE(SUM(views_count), 0) as total FROM news_articles').get() as { total: number };
    const subscribers = sqliteDb.prepare('SELECT COUNT(*) as count FROM newsletter_subscribers').get() as { count: number };

    const recent = sqliteDb
      .prepare('SELECT id, slug, title_mr, title_en, category_slug, is_published, views_count, published_at FROM news_articles ORDER BY created_at DESC LIMIT 10')
      .all();

    const categoryStats = sqliteDb
      .prepare(
        `SELECT c.name_mr, c.name_en, COUNT(n.id) as count
         FROM categories c
         LEFT JOIN news_articles n ON c.slug = n.category_slug
         GROUP BY c.slug
         ORDER BY count DESC`
      )
      .all();

    return res.json({
      totalArticles: total.count,
      publishedArticles: published.count,
      draftArticles: drafts.count,
      totalViews: views.total,
      totalSubscribers: subscribers.count,
      recentArticles: recent,
      categoryStats,
    });
  } catch (err: any) {
    console.error('Stats load error:', err);
    return res.status(500).json({ error: 'Failed to load dashboard statistics' });
  }
});

/* ========================================================
   PERSISTENT CLOUD IMAGE UPLOAD & SERVING
   ======================================================== */

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

app.post('/api/upload', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ensureDbReady();
    const { imageBase64, filename } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'Image data is required' });
    }

    let mimeType = 'image/jpeg';
    let rawBase64 = imageBase64.trim();

    const matches = rawBase64.match(/^data:([A-Za-z0-9\/+.-]+);base64,(.+)$/);
    if (matches && matches.length === 3) {
      const detectedMime = matches[1].toLowerCase();
      if (!ALLOWED_IMAGE_MIMES[detectedMime]) {
        return res.status(400).json({ error: `Unsupported image type (${detectedMime}). Allowed: JPG, PNG, WEBP, GIF.` });
      }
      mimeType = detectedMime === 'image/jpg' ? 'image/jpeg' : detectedMime;
      rawBase64 = matches[2];
    } else if (rawBase64.startsWith('data:')) {
      return res.status(400).json({ error: 'Invalid image data format. Only valid image uploads are accepted.' });
    }

    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.length === 0) {
      return res.status(400).json({ error: 'Uploaded image file is empty' });
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      return res.status(400).json({ error: 'Image exceeds maximum 5 MB upload size' });
    }

    const ext = ALLOWED_IMAGE_MIMES[mimeType] || 'jpg';
    const uniqueId = crypto.randomBytes(6).toString('hex');
    const safeName = filename
      ? String(filename).replace(/[^a-zA-Z0-9-]/g, '_').replace(/\.[^/.]+$/, '').slice(0, 40) || 'lokshahi'
      : 'lokshahi';
    const finalFilename = `${safeName}-${Date.now()}-${uniqueId}.${ext}`;

    let imageUrl = '';
    try {
      if (usePg) {
        const inserted = await pgDb
          .insert(schema.uploadedImages)
          .values({
            filename: finalFilename,
            mimeType,
            dataBase64: rawBase64,
            sizeBytes: buffer.length,
          })
          .onConflictDoNothing()
          .returning({ id: schema.uploadedImages.id, filename: schema.uploadedImages.filename });

        if (inserted.length > 0) {
          imageUrl = `/api/images/${finalFilename}`;
        }
      }
    } catch (dbInsErr) {
      console.warn('DB upload warning, falling back to local file storage:', dbInsErr);
    }

    if (!imageUrl) {
      fs.writeFileSync(path.join(UPLOADS_DIR, finalFilename), buffer);
      imageUrl = `/uploads/${finalFilename}`;
    }
    return res.status(201).json({
      success: true,
      url: imageUrl,
      localUrl: imageUrl,
      filename: finalFilename,
      size: buffer.length,
    });
  } catch (err: any) {
    console.error('Image upload failed:', err);
    return res.status(500).json({ error: err?.message || 'Failed to upload image to cloud storage' });
  }
});

// Serve permanently stored image bytes by filename from Cloud SQL
app.get('/api/images/:filename', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const fname = path.basename(req.params.filename);

    if (usePg) {
      const rows = await pgDb
        .select()
        .from(schema.uploadedImages)
        .where(eq(schema.uploadedImages.filename, fname))
        .limit(1);

      if (rows.length > 0) {
        const img = rows[0];
        const buffer = Buffer.from(img.dataBase64, 'base64');
        res.setHeader('Content-Type', img.mimeType || 'image/jpeg');
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Access-Control-Allow-Origin', '*');
        return res.send(buffer);
      }
    }

    const localFile = path.join(UPLOADS_DIR, fname);
    if (fs.existsSync(localFile)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.sendFile(localFile);
    }

    return res.status(404).json({ error: 'Image not found' });
  } catch (err: any) {
    console.error('Image serve error:', err);
    return res.status(500).json({ error: 'Failed to serve image' });
  }
});

// Image Proxy with permissive CORS for HTML5 Canvas branded banner generation
app.get('/api/proxy-image', async (req: Request, res: Response) => {
  const imageUrl = req.query.url as string;
  if (!imageUrl) {
    return res.status(400).send('Missing url parameter');
  }
  try {
    const parsed = new URL(imageUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).send('Invalid protocol');
    }
    const response = await fetch(imageUrl);
    if (!response.ok) {
      return res.status(response.status).send('Failed to fetch image');
    }
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    const buffer = Buffer.from(await response.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(buffer);
  } catch (err: any) {
    return res.status(500).send('Proxy error: ' + err.message);
  }
});

/* ========================================================
   CANONICAL DOMAIN & OPEN GRAPH METADATA HELPERS
   ======================================================== */

let viteDevServer: any = null;

async function getCanonicalBaseUrlAsync(req?: Request): Promise<string> {
  if (req) {
    const host = req.get('host') || '';
    if (host) {
      const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || req.protocol || 'https';
      return `${proto}://${host}`;
    }
  }

  try {
    if (usePg) {
      const rows = await pgDb
        .select({ value: schema.websiteSettings.value })
        .from(schema.websiteSettings)
        .where(eq(schema.websiteSettings.key, 'site_domain'))
        .limit(1);
      if (rows[0]?.value && rows[0].value.trim().startsWith('http')) {
        return rows[0].value.trim().replace(/\/+$/, '');
      }
    } else {
      const row = sqliteDb.prepare("SELECT value FROM website_settings WHERE key = 'site_domain'").get() as { value: string } | undefined;
      if (row && row.value && row.value.trim().startsWith('http')) {
        return row.value.trim().replace(/\/+$/, '');
      }
    }
  } catch (e) {}

  if (process.env.CANONICAL_DOMAIN) {
    return process.env.CANONICAL_DOMAIN.trim().replace(/\/+$/, '');
  }

  return 'https://www.lokshahilivenews.com';
}

export function formatAbsoluteImageUrl(
  imageUrl: string | undefined,
  baseUrl: string,
  articleIdentifier?: string | number
): { url: string; mimeType: string } {
  let finalUrl = imageUrl ? imageUrl.trim() : '';

  if (finalUrl.startsWith('data:image/')) {
    const mimeMatch = finalUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);/);
    const rawMime = mimeMatch?.[1]?.toLowerCase() || 'image/jpeg';
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const resolved = articleIdentifier
      ? `${baseUrl}/api/og-image/${encodeURIComponent(String(articleIdentifier))}`
      : `${baseUrl}/logo.png`;
    return { url: resolved, mimeType };
  }

  if (!finalUrl || finalUrl.startsWith('blob:')) {
    finalUrl = `${baseUrl}/logo.png`;
  } else if (finalUrl.startsWith('//')) {
    finalUrl = `https:${finalUrl}`;
  } else if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
    finalUrl = `${baseUrl}${finalUrl.startsWith('/') ? '' : '/'}${finalUrl}`;
  }

  if (finalUrl.startsWith('http://') && !finalUrl.includes('localhost') && !finalUrl.includes('127.0.0.1')) {
    finalUrl = finalUrl.replace('http://', 'https://');
  }

  let mimeType = 'image/jpeg';
  const cleanPath = finalUrl.split('?')[0].toLowerCase();
  if (cleanPath.endsWith('.png')) mimeType = 'image/png';
  else if (cleanPath.endsWith('.webp')) mimeType = 'image/webp';
  else if (cleanPath.endsWith('.gif')) mimeType = 'image/gif';
  else if (cleanPath.endsWith('.svg')) mimeType = 'image/svg+xml';

  return { url: finalUrl, mimeType };
}

export function escapeHtmlAttr(str: string | undefined | null): string {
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

export function generateArticleMetaBlock(article: any, req: Request, baseUrl: string): {
  pageTitle: string;
  metaBlock: string;
  articleUrl: string;
  imageUrl: string;
} {
  const articleUrl = `${baseUrl}/article/${encodeURIComponent(article.slug)}`;
  const lang = (req.query.lang as string) || req.cookies?.lokshahi_lang || 'mr';
  const isEnglish = String(lang).toLowerCase().startsWith('en');

  const headline = isEnglish
    ? (article.social_title || article.title_en || article.title_mr)
    : (article.social_title || article.title_mr || article.title_en);

  const rawDescription = isEnglish
    ? (article.social_description || article.description_en || article.description_mr)
    : (article.social_description || article.description_mr || article.description_en);

  const cleanHeadline = stripHtml(headline);
  const cleanDescription = stripHtml(rawDescription) || cleanHeadline;

  const pageTitle = isEnglish
    ? `${cleanHeadline} | Lokshahi Live News`
    : `${cleanHeadline} | लोकशाही LIVE NEWS`;

  const chosenImage = (article.social_image && String(article.social_image).trim()) || article.featured_image;
  const { url: fullImageUrl, mimeType: imageMimeType } = formatAbsoluteImageUrl(
    chosenImage,
    baseUrl,
    article.slug || article.id
  );

  const escapedTitle = escapeHtmlAttr(cleanHeadline);
  const escapedPageTitle = escapeHtmlAttr(pageTitle);
  const escapedDescription = escapeHtmlAttr(cleanDescription);
  const escapedImageAlt = escapeHtmlAttr(cleanHeadline);

  const sectionName = escapeHtmlAttr(
    isEnglish ? (article.category_name_en || article.category_slug) : (article.category_name_mr || article.category_slug)
  );
  const authorName = escapeHtmlAttr(
    article.author_name || (isEnglish ? 'Lokshahi Live Special Correspondent' : 'लोकशाही विशेष प्रतिनिधी')
  );
  const pubDate = article.published_at ? new Date(article.published_at).toISOString() : new Date().toISOString();

  const metaBlock = `
    <!-- META_TAGS_START -->
    <title>${escapedPageTitle}</title>
    <meta name="description" content="${escapedDescription}" />
    <link rel="canonical" href="${articleUrl}" />

    <!-- Open Graph / WhatsApp / Facebook Share Metadata -->
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Lokshahi Live News" />
    <meta property="og:title" content="${escapedTitle}" />
    <meta property="og:description" content="${escapedDescription}" />
    <meta property="og:image" content="${fullImageUrl}" />
    <meta property="og:image:secure_url" content="${fullImageUrl}" />
    <meta property="og:image:alt" content="${escapedImageAlt}" />
    <meta property="og:image:type" content="${imageMimeType}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:url" content="${articleUrl}" />
    <meta property="og:locale" content="${isEnglish ? 'en_IN' : 'mr_IN'}" />
    <meta property="og:locale:alternate" content="${isEnglish ? 'mr_IN' : 'en_IN'}" />

    <meta property="article:published_time" content="${pubDate}" />
    <meta property="article:section" content="${sectionName}" />
    <meta property="article:author" content="${authorName}" />

    <!-- Twitter / X Metadata -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapedTitle}" />
    <meta name="twitter:description" content="${escapedDescription}" />
    <meta name="twitter:image" content="${fullImageUrl}" />
    <meta name="twitter:image:alt" content="${escapedImageAlt}" />
    <!-- META_TAGS_END -->`;

  return { pageTitle, metaBlock, articleUrl, imageUrl: fullImageUrl };
}

export function injectArticleMetaIntoHtml(html: string, metaBlock: string): string {
  if (html.includes('<!-- META_TAGS_START -->') && html.includes('<!-- META_TAGS_END -->')) {
    return html.replace(/<!-- META_TAGS_START -->[\s\S]*?<!-- META_TAGS_END -->/, metaBlock.trim());
  }

  const cleaned = html
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\s+name=["']description["'][^>]*>/gi, '')
    .replace(/<link\s+rel=["']canonical["'][^>]*>/gi, '')
    .replace(/<meta\s+property=["']og:[^"']*["'][^>]*>/gi, '')
    .replace(/<meta\s+property=["']article:[^"']*["'][^>]*>/gi, '')
    .replace(/<meta\s+name=["']twitter:[^"']*["'][^>]*>/gi, '');

  if (cleaned.includes('<head>')) {
    return cleaned.replace('<head>', `<head>\n${metaBlock}`);
  }
  return `${metaBlock}\n${cleaned}`;
}

function serializePreloadedArticle(article: any): string {
  return JSON.stringify(article)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

async function findArticleForSsr(rawSlug: string): Promise<any | null> {
  let decodedSlug = rawSlug;
  try {
    decodedSlug = decodeURIComponent(rawSlug);
  } catch (e) {}

  const isNum = /^\d+$/.test(decodedSlug);
  const idNum = isNum ? parseInt(decodedSlug, 10) : -1;

  let article: any = null;

  if (usePg) {
    try {
      const condition = isNum
        ? or(eq(schema.newsArticles.id, idNum), eq(schema.newsArticles.slug, decodedSlug), eq(schema.newsArticles.slug, rawSlug))
        : or(eq(schema.newsArticles.slug, decodedSlug), eq(schema.newsArticles.slug, rawSlug));

      const rows = await pgDb.select().from(schema.newsArticles).where(condition).limit(1);
      if (rows.length > 0) {
        article = mapPgArticle(rows[0]);
        const catRows = await pgDb
          .select()
          .from(schema.categories)
          .where(eq(schema.categories.slug, rows[0].categorySlug))
          .limit(1);
        if (catRows[0]) {
          article.category_name_mr = article.category_name_mr || catRows[0].nameMr;
          article.category_name_en = article.category_name_en || catRows[0].nameEn;
        }
      }
    } catch (e) {}
  }

  if (!article) {
    try {
      article = sqliteDb
        .prepare(
          `SELECT n.*, c.name_mr as category_name_mr, c.name_en as category_name_en
           FROM news_articles n
           LEFT JOIN categories c ON n.category_slug = c.slug
           WHERE n.slug = ? OR n.slug = ? OR n.id = ?`
        )
        .get(rawSlug, decodedSlug, decodedSlug) || null;
    } catch (e) {}
  }

  if (!article) {
    try {
      const localArticles = getLocalArticles();
      article = localArticles.find(
        (a) => String(a.id) === String(decodedSlug) || a.slug === decodedSlug || a.slug === rawSlug
      ) || null;
    } catch (e) {}
  }

  return article;
}

// Social Preview Metadata Debugger (JSON)
app.get('/api/og-preview/:slug', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const article = await findArticleForSsr(req.params.slug);
    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    const baseUrl = await getCanonicalBaseUrlAsync(req);
    const { pageTitle, metaBlock, articleUrl, imageUrl } = generateArticleMetaBlock(article, req, baseUrl);
    return res.json({
      success: true,
      article: {
        id: article.id,
        slug: article.slug,
        title_mr: article.title_mr,
        title_en: article.title_en,
        featured_image: article.featured_image,
        social_image: article.social_image,
      },
      meta: {
        pageTitle,
        canonicalUrl: articleUrl,
        imageUrl,
      },
      rawMetaHtml: metaBlock.trim(),
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to generate OG preview' });
  }
});

// Serve Article Cover Photo for WhatsApp / Social Crawlers
app.get('/api/og-image/:slug', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const article = await findArticleForSsr(req.params.slug);
    const chosenImage = article ? ((article.social_image && String(article.social_image).trim()) || article.featured_image) : undefined;

    if (chosenImage && chosenImage.startsWith('data:image/')) {
      const matches = chosenImage.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const mime = matches[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : matches[1].toLowerCase();
        const buffer = Buffer.from(matches[2], 'base64');
        res.setHeader('Content-Type', mime);
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
        res.setHeader('Access-Control-Allow-Origin', '*');
        return res.send(buffer);
      }
    }

    // Serve directly from uploaded_images table when URL references /api/images/
    if (chosenImage && chosenImage.includes('/api/images/')) {
      const fname = path.basename(chosenImage.split('/api/images/').pop()!.split('?')[0]);
      if (usePg && fname) {
        const imgRows = await pgDb
          .select()
          .from(schema.uploadedImages)
          .where(eq(schema.uploadedImages.filename, fname))
          .limit(1);
        if (imgRows.length > 0) {
          const buffer = Buffer.from(imgRows[0].dataBase64, 'base64');
          res.setHeader('Content-Type', imgRows[0].mimeType || 'image/jpeg');
          res.setHeader('Content-Length', String(buffer.length));
          res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
          res.setHeader('Access-Control-Allow-Origin', '*');
          return res.send(buffer);
        }
      }
    }

    if (chosenImage && (chosenImage.startsWith('http://') || chosenImage.startsWith('https://'))) {
      if (chosenImage.includes('/uploads/')) {
        const fname = path.basename(chosenImage.split('/uploads/').pop()!.split('?')[0]);
        const localFile = path.join(UPLOADS_DIR, fname);
        if (fs.existsSync(localFile)) {
          return res.sendFile(localFile);
        }
      }
      return res.redirect(302, chosenImage);
    }

    if (chosenImage && chosenImage.startsWith('/uploads/')) {
      const fname = path.basename(chosenImage.split('?')[0]);
      const localFile = path.join(UPLOADS_DIR, fname);
      if (fs.existsSync(localFile)) {
        return res.sendFile(localFile);
      }
    }

    const fallbackLogo = path.resolve(process.cwd(), 'public/logo.png');
    if (fs.existsSync(fallbackLogo)) {
      return res.sendFile(fallbackLogo);
    }
    const baseUrl = await getCanonicalBaseUrlAsync(req);
    return res.redirect(302, `${baseUrl}/logo.png`);
  } catch (err) {
    const fallbackLogo = path.resolve(process.cwd(), 'public/logo.png');
    if (fs.existsSync(fallbackLogo)) {
      return res.sendFile(fallbackLogo);
    }
    return res.status(404).end();
  }
});

// JSON fallback for unknown /api/* endpoints (never return HTML)
app.all('/api/*', (req: Request, res: Response) => {
  return res.status(404).json({ error: `API endpoint ${req.method} ${req.path} not found` });
});

/* ========================================================
   SEO: SITEMAP.XML & ROBOTS.TXT
   ======================================================== */

app.get('/sitemap.xml', async (req: Request, res: Response) => {
  try {
    await ensureDbReady();
    const baseUrl = await getCanonicalBaseUrlAsync(req);
    let articles: { slug: string; updated_at?: string; published_at?: string }[] = [];
    let categoriesList: { slug: string }[] = [];

    if (usePg) {
      const [pgArts, pgCats] = await Promise.all([
        pgDb
          .select({ slug: schema.newsArticles.slug, updatedAt: schema.newsArticles.updatedAt, publishedAt: schema.newsArticles.publishedAt })
          .from(schema.newsArticles)
          .where(eq(schema.newsArticles.isPublished, 1))
          .orderBy(desc(schema.newsArticles.publishedAt))
          .limit(1000),
        pgDb.select({ slug: schema.categories.slug }).from(schema.categories).where(eq(schema.categories.isActive, 1)),
      ]);
      articles = pgArts.map((a) => ({
        slug: a.slug,
        updated_at: a.updatedAt?.toISOString().split('T')[0],
        published_at: a.publishedAt?.toISOString().split('T')[0],
      }));
      categoriesList = pgCats;
    } else {
      articles = sqliteDb
        .prepare('SELECT slug, updated_at, published_at FROM news_articles WHERE is_published = 1 ORDER BY published_at DESC LIMIT 1000')
        .all() as any[];
      categoriesList = sqliteDb.prepare('SELECT slug FROM categories WHERE is_active = 1').all() as any[];
    }

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
    xml += `  <url>\n    <loc>${baseUrl}/</loc>\n    <changefreq>always</changefreq>\n    <priority>1.0</priority>\n  </url>\n`;

    for (const cat of categoriesList) {
      xml += `  <url>\n    <loc>${baseUrl}/category/${encodeURIComponent(cat.slug)}</loc>\n    <changefreq>hourly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
    }

    for (const art of articles) {
      const modDate = art.updated_at ? art.updated_at.split(' ')[0] : art.published_at ? art.published_at.split(' ')[0] : '2026-11-01';
      xml += `  <url>\n    <loc>${baseUrl}/article/${encodeURIComponent(art.slug)}</loc>\n    <lastmod>${modDate}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
    }

    xml += `</urlset>`;
    res.header('Content-Type', 'application/xml');
    return res.send(xml);
  } catch (err) {
    return res.status(500).send('Failed to build sitemap');
  }
});

app.get('/robots.txt', async (req: Request, res: Response) => {
  const baseUrl = await getCanonicalBaseUrlAsync(req);
  const text = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
  res.header('Content-Type', 'text/plain');
  return res.send(text);
});

/* ========================================================
   SSR ARTICLE ROUTE WITH OPEN GRAPH & SAFE PRELOAD
   ======================================================== */

app.get(['/article/:slug', '/article/:slug/'], async (req: Request, res: Response, next: NextFunction) => {
  try {
    await ensureDbReady();
    const article = await findArticleForSsr(req.params.slug);
    const adminUser = await resolveAdminUser(req);
    const isAdmin = Boolean(adminUser);

    const indexPath = isProd
      ? path.resolve(process.cwd(), 'dist/index.html')
      : path.resolve(process.cwd(), 'index.html');

    if (!fs.existsSync(indexPath)) {
      return next();
    }

    let html = fs.readFileSync(indexPath, 'utf-8');
    let statusCode = 200;

    if (article && (article.is_published === 1 || isAdmin)) {
      const baseUrl = await getCanonicalBaseUrlAsync(req);
      const { metaBlock } = generateArticleMetaBlock(article, req, baseUrl);
      html = injectArticleMetaIntoHtml(html, metaBlock);
      html = html.replace(
        '</head>',
        `<script>window.__PRELOADED_ARTICLE__ = ${serializePreloadedArticle(article)};</script>\n</head>`
      );
    } else {
      // Serve HTTP 200 SPA shell with noindex so reverse proxies/CDNs never replace with 404.html redirect to '/'
      statusCode = 200;
      const notFoundMeta = `<!-- META_TAGS_START -->
    <title>बातमी सापडली नाही | Lokshahi Live News</title>
    <meta name="description" content="आपण शोधत असलेली बातमी उपलब्ध नाही किंवा हलवली गेली आहे." />
    <meta name="robots" content="noindex, nofollow" />
    <!-- META_TAGS_END -->`;
      html = injectArticleMetaIntoHtml(html, notFoundMeta);
    }

    if (!isProd && viteDevServer) {
      try {
        html = await viteDevServer.transformIndexHtml(req.originalUrl, html);
      } catch (viteErr) {
        console.error('Vite index transform error:', viteErr);
      }
    }

    res.header('Content-Type', 'text/html; charset=utf-8');
    res.header('Cache-Control', 'no-cache, must-revalidate');
    return res.status(statusCode).send(html);
  } catch (err) {
    console.error('Article SSR Error:', err);
    return next();
  }
});

// Admin & Category Route Direct Refresh Handler
app.get(['/admin', '/admin/', '/admin/*', '/category/:slug', '/category/:slug/'], (req: Request, res: Response, next: NextFunction) => {
  if (!isProd) {
    return next();
  }
  const indexPath = path.resolve(process.cwd(), 'dist/index.html');
  if (fs.existsSync(indexPath)) {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    return res.sendFile(indexPath);
  }
  return next();
});

/* ========================================================
   VITE DEV MIDDLEWARE / STATIC ASSETS SERVING
   ======================================================== */

async function startServer() {
  await ensureDbReady();

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    viteDevServer = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(viteDevServer.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lokshahi Live News server running on http://0.0.0.0:${PORT} (DB: ${usePg ? 'Cloud SQL PostgreSQL' : 'SQLite'})`);
  });

  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws) => {
    clients.add(ws);
    ws.send(JSON.stringify({ type: 'welcome', message: 'Connected to Lokshahi Live Sync WebSocket' }));

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
          return;
        }
      } catch (e) {}
    });

    ws.on('close', () => {
      clients.delete(ws);
    });
  });

  const heartbeatInterval = setInterval(() => {
    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      } else {
        clients.delete(client);
      }
    }
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
