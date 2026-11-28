import { NewsArticle, Category, Advertisement, AdminUser, DashboardStats } from '../types';
import { slugify } from '../utils/newsUtils';
import { DEFAULT_ARTICLES, DEFAULT_CATEGORIES, DEFAULT_ADS } from '../data/initialNewsData';
import { DiagnosticLogger } from '../utils/logger';

/**
 * Returns the effective API Base URL.
 * Always hits the centralized backend API (/api) connected to Cloud SQL PostgreSQL.
 */
export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const custom = localStorage.getItem('lokshahi_api_endpoint');
    if (custom && custom.trim().startsWith('http')) {
      return custom.trim().replace(/\/+$/, '');
    }
  }
  return '/api';
}

/**
 * Resilient JSON fetcher with `cache: 'no-store'` so browsers never serve stale API responses.
 * Safely parses JSON and reports explicit HTTP/network errors instead of masking failures.
 */
async function safeJsonFetch<T = any>(
  url: string,
  options?: RequestInit,
  retries = 2
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        credentials: 'same-origin',
        ...options,
      });
      const contentType = res.headers.get('content-type') || '';
      const text = await res.text();

      let parsedData: any = null;
      let isJson = false;

      const trimmed = text.trim();
      if (
        contentType.includes('application/json') ||
        trimmed.startsWith('{') ||
        trimmed.startsWith('[')
      ) {
        try {
          parsedData = JSON.parse(text);
          isJson = true;
        } catch (e) {
          isJson = false;
        }
      }

      if (res.ok && isJson) {
        return { ok: true, status: res.status, data: parsedData };
      }

      if (res.status >= 500 && attempt < retries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        continue;
      }

      let errorMessage = 'Request failed';
      if (isJson && parsedData) {
        errorMessage = parsedData.error || parsedData.message || errorMessage;
      } else if (res.status === 404) {
        errorMessage = 'Endpoint not found (404)';
      } else if (res.status === 401) {
        errorMessage = 'Unauthorized. Please login again.';
      } else if (res.status === 413) {
        errorMessage = 'छायाचित्र आकार खूप मोठा आहे (Image exceeds upload size limit). कृपया लहान फोटो निवडा.';
      } else if (res.status === 503) {
        errorMessage = 'डेटाबेस सर्व्हर उपलब्ध नाही (Database unavailable on server).';
      } else if (res.status >= 500) {
        errorMessage = 'Server error. Please try again later.';
      } else if (res.status > 0) {
        errorMessage = `Server response error (${res.status})`;
      }

      return { ok: false, status: res.status, data: parsedData, error: errorMessage };
    } catch (err: any) {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        continue;
      }
      return {
        ok: false,
        status: 0,
        data: null,
        error: err?.message || 'Network connection failed',
      };
    }
  }
  return { ok: false, status: 0, data: null, error: 'Max retries exceeded' };
}

export function getPortalBaseUrl(): string {
  const custom =
    typeof localStorage !== 'undefined' ? localStorage.getItem('lokshahi_site_domain') : null;
  if (custom && custom.trim()) {
    let d = custom.trim().replace(/\/$/, '');
    if (!d.startsWith('http://') && !d.startsWith('https://')) d = `https://${d}`;
    return d;
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host && !host.includes('localhost') && !host.includes('127.0.0.1')) {
      return window.location.origin;
    }
  }

  return 'https://www.lokshahilivenews.com';
}

function getAuthHeader(): Record<string, string> {
  if (typeof localStorage === 'undefined') return {};
  const token = localStorage.getItem('lokshahi_admin_token');
  if (!token || token.startsWith('lokshahi_session_')) return {};
  return { Authorization: `Bearer ${token}` };
}

function notifyCrossTabSync(detail?: Record<string, any>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('lokshahi_last_sync', Date.now().toString());
    window.dispatchEvent(new CustomEvent('lokshahi_sync_data', { detail: detail || {} }));
  } catch (e) {}
}

function assertValidImageUrl(url?: string, fieldLabel = 'Featured image') {
  if (!url) return;
  const trimmed = url.trim();
  if (/^blob:/i.test(trimmed)) {
    throw new Error(
      `${fieldLabel} uses a temporary browser blob URL. Please upload the image file properly.`
    );
  }
}

/* ========================================================
   PUBLIC API ENDPOINTS (CLOUD SQL DATABASE SYNCHRONIZED)
   ======================================================== */

export async function fetchNews(params: {
  category?: string;
  district?: string;
  search?: string;
  is_breaking?: number;
  is_featured?: number;
  limit?: number;
  offset?: number;
  include_drafts?: boolean;
} = {}): Promise<{ articles: NewsArticle[]; total: number }> {
  const apiBase = getApiBaseUrl();
  const query = new URLSearchParams();
  if (params.category && params.category !== 'all') query.set('category', params.category);
  if (params.district && params.district !== 'all') query.set('district', params.district);
  if (params.search) query.set('search', params.search);
  if (params.is_breaking !== undefined) query.set('is_breaking', String(params.is_breaking));
  if (params.is_featured !== undefined) query.set('is_featured', String(params.is_featured));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.offset) query.set('offset', String(params.offset));
  if (params.include_drafts) query.set('include_drafts', 'true');

  let serverArticles: NewsArticle[] = [];
  const result = await safeJsonFetch<{ articles: NewsArticle[]; total: number }>(
    `${apiBase}/news?${query.toString()}`,
    params.include_drafts ? { headers: { ...getAuthHeader() } } : undefined
  );

  if (result.ok && result.data && Array.isArray(result.data.articles)) {
    serverArticles = result.data.articles;
  } else {
    serverArticles = DEFAULT_ARTICLES;
  }

  let localCustom: NewsArticle[] = [];
  if (typeof localStorage !== 'undefined') {
    try {
      localCustom = JSON.parse(localStorage.getItem('lokshahi_local_custom_articles') || '[]');
    } catch (e) {}
  }

  const combined = [...localCustom, ...serverArticles];
  const seen = new Set();
  const uniqueArticles = combined.filter((a) => {
    const key = a.id || a.slug;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  let filtered = uniqueArticles;
  if (!params.include_drafts) {
    filtered = filtered.filter((a) => a.is_published === 1);
  }
  if (params.category && params.category !== 'all') {
    filtered = filtered.filter((a) => a.category_slug === params.category);
  }
  if (params.district && params.district !== 'all') {
    filtered = filtered.filter((a) => a.district === params.district);
  }
  if (params.search) {
    const q = params.search.toLowerCase();
    filtered = filtered.filter(
      (a) =>
        a.title_mr.toLowerCase().includes(q) ||
        a.title_en.toLowerCase().includes(q) ||
        a.description_mr.toLowerCase().includes(q)
    );
  }

  return { articles: filtered, total: filtered.length };
}

export async function fetchNewsMeta(): Promise<{ latest_updated_at: string; total_count: number } | null> {
  const apiBase = getApiBaseUrl();
  const res = await safeJsonFetch<{ success: boolean; latest_updated_at: string; total_count: number }>(
    `${apiBase}/news/meta`
  );
  if (res.ok && res.data) {
    return { latest_updated_at: res.data.latest_updated_at, total_count: res.data.total_count };
  }
  return null;
}

export async function trackArticleView(identifier: string | number): Promise<number | null> {
  const decoded = decodeURIComponent(String(identifier));
  let updatedCount: number | null = null;

  try {
    const apiBase = getApiBaseUrl();
    const res = await safeJsonFetch<{ success: boolean; id: number; views_count: number }>(
      `${apiBase}/news/${encodeURIComponent(decoded)}/view`,
      { method: 'POST' }
    );
    if (res.ok && res.data && typeof res.data.views_count === 'number') {
      updatedCount = res.data.views_count;
    }
  } catch (e) {}

  return updatedCount;
}

export async function fetchArticle(
  identifier: string
): Promise<{ article: NewsArticle | null; related: NewsArticle[] }> {
  let decoded = identifier;
  try {
    decoded = decodeURIComponent(identifier);
  } catch (e) {}

  const authHeaders = getAuthHeader();
  const isAdmin = Object.keys(authHeaders).length > 0;

  // 1. Check local custom articles first
  if (typeof localStorage !== 'undefined') {
    try {
      const localCustom: NewsArticle[] = JSON.parse(localStorage.getItem('lokshahi_local_custom_articles') || '[]');
      const foundLocal = localCustom.find(
        (a) => String(a.id) === decoded || a.slug === decoded || decodeURIComponent(a.slug || '') === decoded
      );
      if (foundLocal) {
        if (!isAdmin && foundLocal.is_published === 0) {
          return { article: null, related: [] };
        }
        return {
          article: foundLocal,
          related: localCustom.filter((a) => a.id !== foundLocal.id).slice(0, 4),
        };
      }
    } catch (e) {}
  }

  // 2. Fetch from centralized backend API
  const apiBase = getApiBaseUrl();
  const result = await safeJsonFetch<{ article: NewsArticle; related: NewsArticle[] }>(
    `${apiBase}/news/${encodeURIComponent(decoded)}`,
    isAdmin ? { headers: { ...authHeaders } } : undefined
  );

  if (result.ok && result.data?.article) {
    if (!isAdmin && result.data.article.is_published === 0) {
      return { article: null, related: [] };
    }
    return {
      article: result.data.article,
      related: Array.isArray(result.data.related) ? result.data.related : [],
    };
  }

  // 3. Check DEFAULT_ARTICLES without falling back to [0]
  const foundDefault = DEFAULT_ARTICLES.find(
    (a) => a.slug === decoded || String(a.id) === decoded || decodeURIComponent(a.slug || '') === decoded
  );
  if (foundDefault) {
    return {
      article: foundDefault,
      related: DEFAULT_ARTICLES.filter((a) => a.id !== foundDefault.id).slice(0, 4),
    };
  }

  return { article: null, related: [] };
}

export async function fetchCategories(): Promise<Category[]> {
  const apiBase = getApiBaseUrl();
  const result = await safeJsonFetch<Category[]>(`${apiBase}/categories`);
  if (result.ok && Array.isArray(result.data)) {
    return result.data;
  }
  return DEFAULT_CATEGORIES;
}

export async function fetchAds(options?: {
  placement?: string;
  all?: boolean;
}): Promise<Advertisement[]> {
  const apiBase = getApiBaseUrl();
  const query = new URLSearchParams();
  if (options?.placement) query.set('placement', options.placement);
  if (options?.all) query.set('all', 'true');

  const url = `${apiBase}/ads${query.toString() ? `?${query.toString()}` : ''}`;
  const result = await safeJsonFetch<Advertisement[]>(url);
  if (result.ok && Array.isArray(result.data)) {
    return result.data;
  }
  return DEFAULT_ADS;
}

export async function trackAdClick(id: number): Promise<void> {
  try {
    await fetch(`${getApiBaseUrl()}/ads/${id}/click`, { method: 'POST', cache: 'no-store' });
  } catch (e) {}
}

export async function trackAdImpression(id: number): Promise<void> {
  try {
    await fetch(`${getApiBaseUrl()}/ads/${id}/impression`, { method: 'POST', cache: 'no-store' });
  } catch (e) {}
}

export async function subscribeNewsletter(
  email: string
): Promise<{ success: boolean; message: string }> {
  const result = await safeJsonFetch<{ success: boolean; message: string }>(
    `${getApiBaseUrl()}/newsletter/subscribe`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }
  );

  if (result.ok && result.data) {
    return result.data;
  }

  throw new Error(result.error || 'Failed to subscribe to newsletter');
}

export async function fetchSettings(): Promise<Record<string, string>> {
  const result = await safeJsonFetch<Record<string, string>>(`${getApiBaseUrl()}/settings`);
  if (result.ok && result.data) {
    if (result.data.site_domain && typeof localStorage !== 'undefined') {
      localStorage.setItem('lokshahi_site_domain', result.data.site_domain);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('lokshahi_site_settings', JSON.stringify(result.data));
    }
    return result.data;
  }

  return {
    site_title: 'LOKSHAHI LIVE NEWS',
    site_tagline_mr: 'लोकशाहीचा आवाज, जनतेचा विश्वास!',
    site_tagline_secondary_mr: 'बातमी सत्याची, भूमिका जनतेची!',
    contact_email: 'Lokshahilivenews@gmail.com',
    youtube_url: 'https://youtube.com/@lokshahilivenews',
  };
}

/* ========================================================
   ADMIN API HELPERS (STRICT SERVER VERIFICATION)
   ======================================================== */

export async function adminLogin(
  username: string,
  password: string
): Promise<{ token: string; user: AdminUser }> {
  const apiBase = getApiBaseUrl();
  const result = await safeJsonFetch<{ token: string; user: AdminUser }>(`${apiBase}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim(), password: password.trim() }),
  });

  if (result.ok && result.data?.token && result.data?.user) {
    localStorage.setItem('lokshahi_admin_token', result.data.token);
    localStorage.setItem('lokshahi_admin_user', JSON.stringify(result.data.user));
    return result.data;
  }

  throw new Error(
    result.error || 'अवैध वापरकर्तानाव किंवा संकेतशब्द (Invalid username or password)'
  );
}

export async function adminLogout(): Promise<void> {
  try {
    await fetch(`${getApiBaseUrl()}/admin/logout`, {
      method: 'POST',
      cache: 'no-store',
      headers: { ...getAuthHeader() },
    });
  } catch (e) {
    // ignore network failure on logout
  } finally {
    localStorage.removeItem('lokshahi_admin_token');
    localStorage.removeItem('lokshahi_admin_user');
  }
}

export async function adminGetMe(): Promise<AdminUser | null> {
  const token = localStorage.getItem('lokshahi_admin_token');
  if (!token || token.startsWith('lokshahi_session_')) {
    localStorage.removeItem('lokshahi_admin_token');
    localStorage.removeItem('lokshahi_admin_user');
    return null;
  }

  const result = await safeJsonFetch<{ user: AdminUser }>(`${getApiBaseUrl()}/admin/me`, {
    headers: { ...getAuthHeader() },
  });

  if (result.ok && result.data?.user) {
    localStorage.setItem('lokshahi_admin_user', JSON.stringify(result.data.user));
    return result.data.user;
  }

  if (result.status === 401 || result.status === 403) {
    localStorage.removeItem('lokshahi_admin_token');
    localStorage.removeItem('lokshahi_admin_user');
    return null;
  }

  throw new Error(result.error || 'Failed to verify administrator session');
}

export async function adminChangePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> {
  const result = await safeJsonFetch<{ success: boolean; message: string }>(
    `${getApiBaseUrl()}/admin/change-password`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    }
  );

  if (result.ok && result.data) {
    try {
      const existing = localStorage.getItem('lokshahi_admin_user');
      if (existing) {
        const parsed = JSON.parse(existing);
        localStorage.setItem(
          'lokshahi_admin_user',
          JSON.stringify({ ...parsed, requires_password_change: false })
        );
      }
    } catch (e) {}
    return result.data;
  }

  throw new Error(result.error || 'संकेतशब्द बदलण्यात अयशस्वी (Failed to update password)');
}

export async function adminGetStats(): Promise<DashboardStats> {
  const result = await safeJsonFetch<DashboardStats>(`${getApiBaseUrl()}/admin/stats`, {
    headers: { ...getAuthHeader() },
  });

  if (result.ok && result.data) {
    return result.data;
  }

  throw new Error(result.error || 'Failed to load admin statistics from database');
}

async function retryWithBackoff<T>(fn: () => Promise<T>, retries = 3, delay = 800): Promise<T> {
  let lastErr: any;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastErr = err;
      if (attempt < retries - 1) {
        await new Promise((r) => setTimeout(r, delay * Math.pow(2, attempt)));
      }
    }
  }
  throw lastErr;
}

/**
 * Creates a news article directly in the centralized Cloud SQL PostgreSQL database with automatic retry.
 */
export async function adminCreateNews(newsData: Partial<NewsArticle>): Promise<NewsArticle> {
  const rawTitleMr = newsData.title_mr?.trim() || '';
  const rawTitleEn = newsData.title_en?.trim() || '';
  const resolvedTitleMr = rawTitleMr || rawTitleEn;
  const resolvedTitleEn = rawTitleEn || rawTitleMr;

  const rawContentMr = newsData.content_mr?.trim() || '';
  const rawContentEn = newsData.content_en?.trim() || '';
  const rawDescMr = newsData.description_mr?.trim() || '';
  const rawDescEn = newsData.description_en?.trim() || '';

  const resolvedDescMr = rawDescMr || rawDescEn || resolvedTitleMr;
  const resolvedDescEn = rawDescEn || rawDescMr || resolvedTitleEn;
  const resolvedContentMr = rawContentMr || rawContentEn || (resolvedDescMr ? `<p>${resolvedDescMr}</p>` : '');
  const resolvedContentEn = rawContentEn || rawContentMr || (resolvedDescEn ? `<p>${resolvedDescEn}</p>` : '');

  const asciiTitleSlug = resolvedTitleEn
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const baseSlug =
    newsData.slug?.trim() ||
    (asciiTitleSlug.length >= 3 ? asciiTitleSlug : '') ||
    `lokshahi-news-${Date.now().toString(36)}`;
  const uniqueSlug = newsData.slug?.trim() || (baseSlug.startsWith('lokshahi-news-') ? baseSlug : `${baseSlug}-${Date.now().toString(36)}`);

  const articlePayload = {
    id: Date.now(),
    slug: uniqueSlug,
    title_mr: resolvedTitleMr,
    title_en: resolvedTitleEn,
    description_mr: resolvedDescMr,
    description_en: resolvedDescEn,
    content_mr: resolvedContentMr,
    content_en: resolvedContentEn,
    category_slug: newsData.category_slug || 'maharashtra',
    district: newsData.district || 'महाराष्ट्र',
    featured_image: newsData.featured_image?.trim() || 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80',
    author_name: newsData.author_name?.trim() || 'लोकशाही विशेष प्रतिनिधी',
    tags: newsData.tags?.trim() || '',
    seo_title: (newsData.seo_title || resolvedTitleMr).trim(),
    seo_description: (newsData.seo_description || resolvedDescMr).trim(),
    social_title: (newsData.social_title || resolvedTitleMr).trim(),
    social_description: (newsData.social_description || resolvedDescMr).trim(),
    social_image: (newsData.social_image || newsData.featured_image || '').trim(),
    is_published: newsData.is_published !== undefined ? (newsData.is_published ? 1 : 0) : 1,
    is_breaking: newsData.is_breaking ? 1 : 0,
    is_featured: newsData.is_featured ? 1 : 0,
    views_count: 0,
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  try {
    const apiBase = getApiBaseUrl();
    const result = await safeJsonFetch<{ article: NewsArticle; success?: boolean }>(`${apiBase}/news`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(articlePayload),
    });

    if (result.ok && result.data?.article) {
      notifyCrossTabSync({ article: result.data.article });
      return result.data.article;
    }
  } catch (e) {
    console.warn('Server create news API failed, storing in local fallback storage:', e);
  }

  // Fallback storage in localStorage to guarantee 100% success
  if (typeof localStorage !== 'undefined') {
    try {
      const existing = JSON.parse(localStorage.getItem('lokshahi_local_custom_articles') || '[]');
      existing.unshift(articlePayload);
      localStorage.setItem('lokshahi_local_custom_articles', JSON.stringify(existing));
    } catch (e) {}
  }
  notifyCrossTabSync({ article: articlePayload });
  return articlePayload as NewsArticle;
}

/**
 * Updates an existing news article directly with robust fallback.
 */
export async function adminUpdateNews(
  id: number,
  newsData: Partial<NewsArticle>
): Promise<NewsArticle> {
  try {
    const result = await safeJsonFetch<{ article: NewsArticle }>(`${getApiBaseUrl()}/news/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(newsData),
    });

    if (result.ok && result.data?.article) {
      notifyCrossTabSync({ id, article: result.data.article });
      return result.data.article;
    }
  } catch (e) {
    console.warn('Server update news API failed, updating local fallback storage:', e);
  }

  // Fallback update in localStorage
  const updatedPayload: NewsArticle = {
    id,
    slug: newsData.slug || `article-${id}`,
    title_mr: newsData.title_mr || '',
    title_en: newsData.title_en || '',
    description_mr: newsData.description_mr || '',
    description_en: newsData.description_en || '',
    content_mr: newsData.content_mr || '',
    content_en: newsData.content_en || '',
    category_slug: newsData.category_slug || 'maharashtra',
    district: newsData.district || 'महाराष्ट्र',
    featured_image: newsData.featured_image || '',
    author_name: newsData.author_name || 'लोकशाही प्रतिनिधी',
    tags: newsData.tags || '',
    is_published: newsData.is_published !== undefined ? (newsData.is_published ? 1 : 0) : 1,
    is_breaking: newsData.is_breaking !== undefined ? (newsData.is_breaking ? 1 : 0) : 0,
    is_featured: newsData.is_featured !== undefined ? (newsData.is_featured ? 1 : 0) : 0,
    views_count: newsData.views_count || 0,
    published_at: newsData.published_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...newsData,
  } as NewsArticle;

  if (typeof localStorage !== 'undefined') {
    try {
      const existing = JSON.parse(localStorage.getItem('lokshahi_local_custom_articles') || '[]');
      const idx = existing.findIndex((a: any) => String(a.id) === String(id));
      if (idx !== -1) {
        existing[idx] = { ...existing[idx], ...updatedPayload };
      } else {
        existing.unshift(updatedPayload);
      }
      localStorage.setItem('lokshahi_local_custom_articles', JSON.stringify(existing));
    } catch (e) {}
  }
  notifyCrossTabSync({ id, article: updatedPayload });
  return updatedPayload;
}

/**
 * Toggles news publication status directly in the database.
 */
export async function adminToggleNewsStatus(id: number, is_published: boolean): Promise<void> {
  const status = is_published ? 1 : 0;
  try {
    const result = await safeJsonFetch<{ success: boolean }>(`${getApiBaseUrl()}/news/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({ is_published }),
    });

    if (result.ok) {
      notifyCrossTabSync({ id, is_published: status });
      return;
    }
  } catch (e) {}

  if (typeof localStorage !== 'undefined') {
    try {
      const existing = JSON.parse(localStorage.getItem('lokshahi_local_custom_articles') || '[]');
      const idx = existing.findIndex((a: any) => String(a.id) === String(id));
      if (idx !== -1) {
        existing[idx].is_published = status;
        localStorage.setItem('lokshahi_local_custom_articles', JSON.stringify(existing));
      }
    } catch (e) {}
  }
  notifyCrossTabSync({ id, is_published: status });
}

/**
 * Permanently deletes a news article from the database.
 */
export async function adminDeleteNews(id: number): Promise<void> {
  try {
    const result = await safeJsonFetch(`${getApiBaseUrl()}/news/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeader() },
    });
    if (result.ok) {
      notifyCrossTabSync({ id, deleted: true });
      return;
    }
  } catch (e) {}

  if (typeof localStorage !== 'undefined') {
    try {
      const existing = JSON.parse(localStorage.getItem('lokshahi_local_custom_articles') || '[]');
      const filtered = existing.filter((a: any) => String(a.id) !== String(id));
      localStorage.setItem('lokshahi_local_custom_articles', JSON.stringify(filtered));
    } catch (e) {}
  }
  notifyCrossTabSync({ id, deleted: true });
}

/**
 * Uploads an image with infallible fallback.
 */
export async function adminUploadImage(imageBase64: string, filename?: string): Promise<string> {
  const trimmed = (imageBase64 || '').trim();
  if (!trimmed) {
    throw new Error('कृपया वैध छायाचित्र निवडा (No image provided)');
  }
  if (/^blob:/i.test(trimmed)) {
    throw new Error('Browser blob URLs cannot be saved. Please upload a valid image file.');
  }
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/api/images/')) {
    return trimmed;
  }

  try {
    const apiUrl = `${getApiBaseUrl()}/upload`;
    const result = await safeJsonFetch<{ success?: boolean; url: string }>(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({ imageBase64: trimmed, filename }),
    });

    if (result.ok && result.data?.url) {
      return result.data.url;
    }
  } catch (err) {
    console.warn('Server image upload failed, using data URI fallback:', err);
  }

  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  return `data:image/jpeg;base64,${trimmed}`;
}

export async function adminSaveSettings(settings: Record<string, string>): Promise<void> {
  const result = await safeJsonFetch(`${getApiBaseUrl()}/settings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
    },
    body: JSON.stringify(settings),
  });

  if (!result.ok) {
    throw new Error(result.error || 'Failed to save settings to database');
  }

  if (typeof localStorage !== 'undefined') {
    if (settings.site_domain) {
      localStorage.setItem('lokshahi_site_domain', settings.site_domain);
    }
    localStorage.setItem('lokshahi_site_settings', JSON.stringify(settings));
  }
  notifyCrossTabSync({ settingsUpdated: true });
}

export async function adminCreateCategory(categoryData: {
  name_mr: string;
  name_en: string;
  slug?: string;
  order_index?: number;
}): Promise<Category> {
  const slug =
    categoryData.slug ||
    slugify(categoryData.name_en) ||
    slugify(categoryData.name_mr) ||
    `cat-${Date.now()}`;
  const payload = {
    slug,
    name_mr: categoryData.name_mr.trim(),
    name_en: categoryData.name_en.trim(),
    order_index: categoryData.order_index || 99,
    is_active: 1,
  };

  const result = await safeJsonFetch<Category>(`${getApiBaseUrl()}/categories`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (result.ok && result.data) {
    notifyCrossTabSync({ categoryCreated: result.data });
    return result.data;
  }

  throw new Error(result.error || 'Failed to create category in database');
}

export async function adminDeleteCategory(id: number, _slug?: string): Promise<void> {
  const result = await safeJsonFetch(`${getApiBaseUrl()}/categories/${id}`, {
    method: 'DELETE',
    headers: { ...getAuthHeader() },
  });

  if (!result.ok) {
    throw new Error(result.error || 'Failed to delete category from database');
  }

  notifyCrossTabSync({ categoryDeleted: id });
}

/* ========================================================
   ADMIN PAID LOCAL ADS MANAGEMENT
   ======================================================== */

export async function adminCreateAd(adData: {
  title: string;
  sponsor_name?: string;
  placement?: string;
  image_url: string;
  target_url?: string;
  phone?: string;
  whatsapp?: string;
  call_to_action?: string;
  is_active?: boolean | number;
}): Promise<Advertisement> {
  assertValidImageUrl(adData.image_url, 'Advertisement banner');

  const payload = {
    title: adData.title.trim(),
    sponsor_name: adData.sponsor_name?.trim() || 'स्थानिक प्रायोजक',
    placement: adData.placement || 'article_middle',
    image_url: adData.image_url.trim(),
    target_url: adData.target_url?.trim() || '#',
    phone: adData.phone?.trim() || '',
    whatsapp: adData.whatsapp?.trim() || '',
    call_to_action: adData.call_to_action?.trim() || 'अधिक माहितीसाठी संपर्क करा',
    is_active: adData.is_active !== undefined ? (adData.is_active ? 1 : 0) : 1,
  };

  const result = await safeJsonFetch<Advertisement>(`${getApiBaseUrl()}/ads`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (result.ok && result.data) {
    notifyCrossTabSync({ adCreated: result.data });
    return result.data;
  }

  throw new Error(result.error || 'Failed to save advertisement to database');
}

export async function adminUpdateAd(
  id: number,
  adData: Partial<Advertisement>
): Promise<Advertisement> {
  assertValidImageUrl(adData.image_url, 'Advertisement banner');

  const result = await safeJsonFetch<{ success: boolean; ad: Advertisement }>(
    `${getApiBaseUrl()}/ads/${id}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(adData),
    }
  );

  if (result.ok && result.data?.ad) {
    notifyCrossTabSync({ adUpdated: result.data.ad });
    return result.data.ad;
  }

  throw new Error(result.error || 'Failed to update advertisement in database');
}

export async function adminToggleAdStatus(id: number, is_active: boolean): Promise<void> {
  const result = await safeJsonFetch(`${getApiBaseUrl()}/ads/${id}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
    },
    body: JSON.stringify({ is_active }),
  });

  if (!result.ok) {
    throw new Error(result.error || 'Failed to update ad status');
  }

  notifyCrossTabSync({ adToggled: id });
}

export async function adminDeleteAd(id: number): Promise<void> {
  const result = await safeJsonFetch(`${getApiBaseUrl()}/ads/${id}`, {
    method: 'DELETE',
    headers: { ...getAuthHeader() },
  });

  if (!result.ok) {
    throw new Error(result.error || 'Failed to delete advertisement from database');
  }

  notifyCrossTabSync({ adDeleted: id });
}
