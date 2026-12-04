import type { IncomingMessage, ServerResponse } from 'http';
import { Pool, type PoolConfig } from 'pg';
import crypto from 'crypto';

export interface VercelRequest extends IncomingMessage {
  query?: Record<string, string | string[]>;
  body?: any;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
}

export interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: any) => void;
  send: (data: any) => void;
  redirect?: (statusOrUrl: any, url?: string) => void;
}

declare global {
  var _vercelPgPool: Pool | undefined;
  var _vercelSchemaReady: Promise<void> | undefined;
  var _fallbackUploadedImages: Map<string, { mime_type: string; data_base64: string }> | undefined;
}

export function isPgConfigured(): boolean {
  return Boolean(
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.DATABASE_URL ||
    (process.env.SQL_HOST && process.env.SQL_USER)
  );
}

export function getPgPool(): Pool | null {
  if (!isPgConfigured()) return null;
  if (!global._vercelPgPool) {
    // For Neon on Vercel: prefer POSTGRES_URL (transaction-mode pgbouncer) over
    // NON_POOLING URL which is session-mode and limited to 15 concurrent connections.
    // Strip ALL query params from the URL so pg uses the ssl config object instead
    // of the pgbouncer/sslmode params that pg cannot parse.
    const connStr = process.env.POSTGRES_URL ||
                    process.env.POSTGRES_URL_NON_POOLING ||
                    process.env.DATABASE_URL;
    let config: PoolConfig;

    if (connStr) {
      const isLocal =
        connStr.includes('localhost') ||
        connStr.includes('127.0.0.1') ||
        connStr.includes('sslmode=disable');
      // Strip ALL query params — pg doesn't understand pgbouncer=true or sslmode
      const cleanUrl = isLocal ? connStr : connStr.replace(/\?.*$/, '');
      config = {
        connectionString: cleanUrl,
        // max:1 is recommended for serverless (each instance is short-lived)
        max: 1,
        connectionTimeoutMillis: 15000,
        ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
      };
    } else {
      const host = process.env.SQL_HOST;
      const isTcpRemote =
        !!host &&
        !host.startsWith('/') &&
        host !== 'localhost' &&
        host !== '127.0.0.1' &&
        process.env.SQL_SSL !== 'false';
      config = {
        host,
        port: process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        max: 5,
        connectionTimeoutMillis: 12000,
        ...(isTcpRemote ? { ssl: { rejectUnauthorized: false, checkServerIdentity: () => undefined } } : {}),
      };
    }

    global._vercelPgPool = new Pool(config);
    global._vercelPgPool.on('error', (err: any) => {
      if (err?.message?.includes('Connection terminated unexpectedly') || err?.code === 'ECONNRESET') {
        console.warn('Notice: Idle SQL connection closed by database server (will auto-reconnect).');
      } else {
        console.error('Unexpected error on idle SQL pool client:', err);
      }
    });
  }
  return global._vercelPgPool;
}

export async function ensureVercelSchema(pool: Pool): Promise<void> {
  if (!global._vercelSchemaReady) {
    const p = (async () => {
      const check = await pool.query(`
        SELECT
          to_regclass('public.admin_users') AS admin_tbl,
          to_regclass('public.uploaded_images') AS img_tbl,
          to_regclass('public.news_articles') AS news_tbl
      `);
      // Always patch missing columns (safe with IF NOT EXISTS / IF NOT EXISTS semantics)
      try {
        await pool.query(`
            ALTER TABLE public.news_articles ADD COLUMN IF NOT EXISTS category_name_mr TEXT;
            ALTER TABLE public.news_articles ADD COLUMN IF NOT EXISTS category_name_en TEXT;
            ALTER TABLE public.news_articles ADD COLUMN IF NOT EXISTS seo_title TEXT;
            ALTER TABLE public.news_articles ADD COLUMN IF NOT EXISTS seo_description TEXT;
            ALTER TABLE public.news_articles ADD COLUMN IF NOT EXISTS social_title TEXT;
            ALTER TABLE public.news_articles ADD COLUMN IF NOT EXISTS social_description TEXT;
            ALTER TABLE public.news_articles ADD COLUMN IF NOT EXISTS social_image TEXT;
        `);
      } catch (_: any) { /* table may not exist yet, that is fine */ }

      if (!check.rows[0]?.admin_tbl || !check.rows[0]?.img_tbl || !check.rows[0]?.news_tbl) {
        try {
          await pool.query(`
            CREATE TABLE IF NOT EXISTS news_articles (
              id SERIAL PRIMARY KEY,
              slug TEXT UNIQUE NOT NULL,
              title_mr TEXT NOT NULL,
              title_en TEXT NOT NULL DEFAULT '',
              description_mr TEXT NOT NULL DEFAULT '',
              description_en TEXT NOT NULL DEFAULT '',
              content_mr TEXT NOT NULL DEFAULT '',
              content_en TEXT NOT NULL DEFAULT '',
              category_slug TEXT NOT NULL DEFAULT 'maharashtra',
              category_name_mr TEXT,
              category_name_en TEXT,
              district TEXT NOT NULL DEFAULT 'महाराष्ट्र',
              featured_image TEXT NOT NULL DEFAULT '',
              author_name TEXT NOT NULL DEFAULT 'लोकशाही प्रतिनिधी',
              tags TEXT DEFAULT '',
              seo_title TEXT,
              seo_description TEXT,
              social_title TEXT,
              social_description TEXT,
              social_image TEXT,
              is_published INTEGER NOT NULL DEFAULT 1,
              is_breaking INTEGER NOT NULL DEFAULT 0,
              is_featured INTEGER NOT NULL DEFAULT 0,
              views_count INTEGER NOT NULL DEFAULT 0,
              published_at TIMESTAMPTZ DEFAULT NOW(),
              created_at TIMESTAMPTZ DEFAULT NOW(),
              updated_at TIMESTAMPTZ DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS categories (
              id SERIAL PRIMARY KEY,
              slug TEXT UNIQUE NOT NULL,
              name_mr TEXT NOT NULL,
              name_en TEXT NOT NULL DEFAULT '',
              order_index INTEGER NOT NULL DEFAULT 0,
              is_active INTEGER NOT NULL DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS advertisements (
              id SERIAL PRIMARY KEY,
              title TEXT NOT NULL,
              sponsor_name TEXT,
              placement TEXT NOT NULL DEFAULT 'article_middle',
              image_url TEXT NOT NULL,
              target_url TEXT NOT NULL DEFAULT '#',
              phone TEXT,
              whatsapp TEXT,
              call_to_action TEXT,
              is_active INTEGER NOT NULL DEFAULT 1,
              clicks_count INTEGER NOT NULL DEFAULT 0,
              impressions_count INTEGER NOT NULL DEFAULT 0,
              created_at TIMESTAMPTZ DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS newsletter_subscribers (
              id SERIAL PRIMARY KEY,
              email TEXT UNIQUE NOT NULL,
              subscribed_at TIMESTAMPTZ DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS website_settings (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL,
              updated_at TIMESTAMPTZ DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS admin_users (
              id SERIAL PRIMARY KEY,
              username TEXT UNIQUE NOT NULL,
              password_hash TEXT NOT NULL,
              salt TEXT NOT NULL,
              requires_password_change INTEGER NOT NULL DEFAULT 1,
              created_at TIMESTAMPTZ DEFAULT NOW(),
              updated_at TIMESTAMPTZ DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS uploaded_images (
              id SERIAL PRIMARY KEY,
              filename TEXT UNIQUE NOT NULL,
              mime_type TEXT NOT NULL,
              data_base64 TEXT NOT NULL,
              size_bytes INTEGER NOT NULL DEFAULT 0,
              created_at TIMESTAMPTZ DEFAULT NOW()
            );
          `);
        } catch (err: any) {
          console.warn('Skipping runtime DDL in Vercel handler:', err?.message || err);
        }
      }
      const countRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM admin_users');
      if ((countRes.rows[0]?.cnt || 0) === 0) {
        const username = process.env.ADMIN_USERNAME || 'lokshahi';
        const pass = process.env.ADMIN_PASSWORD || 'lokshahi2026';
        const salt = crypto.randomBytes(16).toString('hex');
        const hash = crypto.scryptSync(pass, salt, 64).toString('hex');
        await pool.query(
          `INSERT INTO admin_users (username, password_hash, salt, requires_password_change)
           VALUES ($1, $2, $3, 1) ON CONFLICT (username) DO NOTHING`,
          [username, hash, salt]
        );
      }
    })();
    // If schema init fails, clear the cache so the next request retries instead of
    // permanently blocking all DB operations on this instance with a rejected Promise.
    global._vercelSchemaReady = p.catch((err) => {
      global._vercelSchemaReady = undefined;
      throw err;
    });
  }
  return global._vercelSchemaReady;
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const verifyHash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(verifyHash, 'hex'));
}

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SQL_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    'lokshahi-cloud-session-secret-2026'
  );
}

export function signAdminToken(username: string): string {
  const payload = {
    u: username,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyAdminToken(token?: string | null): { username: string; exp: number } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.u !== 'string' || typeof decoded.exp !== 'number') return null;
    if (decoded.exp < Date.now()) return null;
    return { username: decoded.u, exp: decoded.exp };
  } catch {
    return null;
  }
}

export function extractTokenFromReq(req: VercelRequest): string | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader === 'string') {
    const match = cookieHeader.match(/(?:^|;\s*)lokshahi_admin_session=([^;]+)/);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return null;
}

export async function resolveVercelAdmin(
  req: VercelRequest,
  pool: Pool
): Promise<{ username: string; requires_password_change: number } | null> {
  const token = extractTokenFromReq(req);
  const verified = verifyAdminToken(token);
  if (!verified) return null;
  await ensureVercelSchema(pool);
  const res = await pool.query(
    'SELECT username, requires_password_change FROM admin_users WHERE username = $1 LIMIT 1',
    [verified.username]
  );
  return res.rows[0] || null;
}

export async function parseJsonBody(req: VercelRequest): Promise<any> {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function slugifyText(text: string): string {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function stripHtmlTags(str?: string | null): string {
  if (!str) return '';
  return String(str)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function queryWithRetry(pool: Pool, text: string, params?: any[]): Promise<any> {
  try {
    return await pool.query(text, params);
  } catch (err: any) {
    const isTerminated =
      err?.message?.includes('Connection terminated unexpectedly') ||
      err?.code === 'ECONNRESET' ||
      err?.message?.includes('closed') ||
      err?.message?.includes('timeout');

    if (isTerminated) {
      console.warn('SQL connection lost or terminated unexpectedly. Re-establishing connection pool and retrying query...');
      try {
        if (global._vercelPgPool) {
          try {
            await global._vercelPgPool.end();
          } catch (e) {}
          global._vercelPgPool = undefined;
          global._vercelSchemaReady = undefined;
        }
        const freshPool = getPgPool();
        if (freshPool) {
          return await freshPool.query(text, params);
        }
      } catch (retryErr) {
        console.error('Failed to re-establish SQL pool during retry:', retryErr);
      }
    }
    throw err;
  }
}
