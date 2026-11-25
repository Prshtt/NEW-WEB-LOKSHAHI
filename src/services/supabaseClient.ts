import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { NewsArticle, Category, Advertisement } from '../types';
import { DEFAULT_ARTICLES, DEFAULT_CATEGORIES } from '../data/initialNewsData';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

const STORAGE_KEY = 'lokshahi_supabase_config';

// Look for environment variables first, then stored config
export function getStoredSupabaseConfig(): SupabaseConfig | null {
  const envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  const envKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';

  if (envUrl && envKey && !envUrl.includes('YOUR_SUPABASE')) {
    return { url: envUrl.trim(), anonKey: envKey.trim() };
  }

  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.url && parsed?.anonKey) {
          return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
        }
      }
    } catch (e) {
      // ignore
    }
  }

  return null;
}

export function saveSupabaseConfig(url: string, anonKey: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() }));
    // Reset cached instance
    cachedClient = null;
  }
}

export function clearSupabaseConfig(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY);
    cachedClient = null;
  }
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;

  const config = getStoredSupabaseConfig();
  if (!config || !config.url || !config.anonKey) {
    return null;
  }

  try {
    cachedClient = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    return cachedClient;
  } catch (err) {
    console.error('Failed to create Supabase client:', err);
    return null;
  }
}

export function isSupabaseActive(): boolean {
  return getSupabaseClient() !== null;
}

/**
 * Test connectivity with Supabase project and check table readiness
 */
export async function testSupabaseConnection(url?: string, key?: string): Promise<{
  connected: boolean;
  message: string;
  tablesReady?: boolean;
}> {
  try {
    const testUrl = url || getStoredSupabaseConfig()?.url;
    const testKey = key || getStoredSupabaseConfig()?.anonKey;

    if (!testUrl || !testKey) {
      return { connected: false, message: 'Supabase URL किंवा Anon Key उपलब्ध नाही (Credentials missing)' };
    }

    const client = createClient(testUrl, testKey);

    // Test query news_articles
    const { data, error } = await client.from('news_articles').select('id').limit(1);

    if (error) {
      if (error.code === '42P01') {
        // Relation does not exist - connected, but tables need creation
        return {
          connected: true,
          tablesReady: false,
          message: 'Supabase शी कनेक्ट झाले, पण tables अद्याप तयार केलेले नाहीत. खालील SQL स्क्रिप्ट चालवा.',
        };
      }
      return {
        connected: false,
        message: `Supabase एरर: ${error.message} (${error.code || 'unknown'})`,
      };
    }

    return {
      connected: true,
      tablesReady: true,
      message: 'Supabase PostgreSQL क्लाउड डेटाबेसशी यशस्वीरीत्या कनेक्ट झाले! सर्व डिव्हाइसेस सिंक आहेत.',
    };
  } catch (e: any) {
    return {
      connected: false,
      message: `कनेक्शन अयशस्वी: ${e?.message || 'अज्ञात एरर'}`,
    };
  }
}

/**
 * Seeds initial Marathi & English news data into Supabase if empty
 */
export async function seedSupabaseIfEmpty(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    // Check if news_articles has data
    const { count, error } = await client
      .from('news_articles')
      .select('*', { count: 'exact', head: true });

    if (error) {
      console.warn('Supabase check error:', error);
      return false;
    }

    if (count === 0 || count === null) {
      console.log('Seeding initial news data into Supabase...');

      // Seed categories first
      const catsToInsert = DEFAULT_CATEGORIES.map((c) => ({
        slug: c.slug,
        name_mr: c.name_mr,
        name_en: c.name_en,
        order_index: c.order_index,
        is_active: 1,
      }));
      await client.from('categories').upsert(catsToInsert, { onConflict: 'slug' });

      // Seed articles
      const articlesToInsert = DEFAULT_ARTICLES.map((a) => ({
        slug: a.slug,
        title_mr: a.title_mr,
        title_en: a.title_en,
        description_mr: a.description_mr,
        description_en: a.description_en,
        content_mr: a.content_mr,
        content_en: a.content_en,
        category_slug: a.category_slug,
        district: a.district || 'महाराष्ट्र',
        featured_image: a.featured_image,
        author_name: a.author_name || 'लोकशाही विशेष प्रतिनिधी',
        tags: a.tags || '',
        seo_title: a.seo_title || a.title_mr,
        seo_description: a.seo_description || a.description_mr,
        social_title: a.social_title || a.title_mr,
        social_description: a.social_description || a.description_mr,
        social_image: a.social_image || a.featured_image,
        is_published: 1,
        is_breaking: a.is_breaking || 0,
        is_featured: a.is_featured || 0,
        views_count: a.views_count || 100,
        published_at: a.published_at || new Date().toISOString(),
      }));

      const { error: insertErr } = await client.from('news_articles').insert(articlesToInsert);
      if (insertErr) {
        console.error('Failed to seed articles:', insertErr);
        return false;
      }

      // Seed default advertisements
      const adsToInsert = [
        {
          title: 'Lokshahi Live Mobile App Download',
          sponsor_name: 'लोकशाही डिजिटल',
          placement: 'top_banner',
          image_url: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1200&q=80',
          target_url: 'https://lokshahilivenews.com/app',
          is_active: 1,
          clicks_count: 42,
        },
        {
          title: 'Maharashtra Agri Business Fair 2026',
          sponsor_name: 'महाराष्ट्र कृषी विकास मंच',
          placement: 'sidebar',
          image_url: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80',
          target_url: 'https://lokshahilivenews.com/agri-fair',
          phone: '020-25678900',
          whatsapp: '919876543210',
          call_to_action: 'नोंदणी करा',
          is_active: 1,
          clicks_count: 19,
        },
        {
          title: 'पुणे गोल्ड & सिल्व्हर ज्वेलर्स - १००% हॉलमार्क दागिने व खास सवलत!',
          sponsor_name: 'पुणे गोल्ड & सिल्व्हर ज्वेलर्स',
          placement: 'article_middle',
          image_url: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1200&q=80',
          target_url: 'https://www.lokshahilivenews.com',
          phone: '+91 98220 12345',
          whatsapp: '919822012345',
          call_to_action: 'कॉल करा / WhatsApp चौकशी',
          is_active: 1,
          clicks_count: 64,
        },
      ];
      await client.from('advertisements').insert(adsToInsert);
      console.log('Successfully seeded initial news into Supabase!');
      return true;
    }
    return true;
  } catch (e) {
    console.error('Error during Supabase seeding:', e);
    return false;
  }
}

/**
 * Upload an image to Supabase Storage bucket 'news-images'
 * Returns the permanent, public HTTPS CDN URL
 */
export async function uploadImageToSupabase(
  imageBase64: string,
  filename?: string
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    // Parse base64
    let mimeType = 'image/jpeg';
    let rawBase64 = imageBase64;
    const match = imageBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (match) {
      mimeType = match[1];
      rawBase64 = match[2];
    }

    // Convert base64 to Uint8Array
    const binary = atob(rawBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
    const cleanFilename = filename 
      ? `${Date.now()}-${filename.replace(/[^a-zA-Z0-9.-]/g, '_')}`
      : `news-${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${ext}`;

    const filePath = `articles/${cleanFilename}`;

    const { data, error } = await client.storage
      .from('news-images')
      .upload(filePath, bytes, {
        contentType: mimeType,
        cacheControl: '31536000',
        upsert: true,
      });

    if (error) {
      console.warn('Supabase storage upload error:', error.message);
      return null;
    }

    // Get public URL
    const { data: publicData } = client.storage.from('news-images').getPublicUrl(filePath);
    if (publicData?.publicUrl) {
      return publicData.publicUrl;
    }

    return null;
  } catch (err) {
    console.error('Failed to upload image to Supabase:', err);
    return null;
  }
}

/**
 * Supabase SQL setup script for user to copy-paste into Supabase SQL Editor
 */
export const SUPABASE_SETUP_SQL = `-- ========================================================
-- LOKSHAHI LIVE NEWS (lokshahilivenews.com)
-- SUPABASE POSTGRESQL CLOUD DATABASE SCHEMA & POLICIES
-- Run this in your Supabase SQL Editor (1-click run)
-- ========================================================

-- 1. News Articles Table
CREATE TABLE IF NOT EXISTS public.news_articles (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title_mr TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_mr TEXT NOT NULL,
  description_en TEXT NOT NULL,
  content_mr TEXT NOT NULL,
  content_en TEXT NOT NULL,
  category_slug TEXT NOT NULL,
  district TEXT DEFAULT 'महाराष्ट्र',
  featured_image TEXT NOT NULL,
  author_name TEXT DEFAULT 'लोकशाही प्रतिनिधी',
  tags TEXT DEFAULT '',
  seo_title TEXT,
  seo_description TEXT,
  social_title TEXT,
  social_description TEXT,
  social_image TEXT,
  is_published INTEGER DEFAULT 1,
  is_breaking INTEGER DEFAULT 0,
  is_featured INTEGER DEFAULT 0,
  views_count INTEGER DEFAULT 0,
  published_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Categories Table
CREATE TABLE IF NOT EXISTS public.categories (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_mr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  order_index INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Advertisements Table (Custom Paid Local Ads)
CREATE TABLE IF NOT EXISTS public.advertisements (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  sponsor_name TEXT DEFAULT 'स्थानिक प्रायोजक',
  placement TEXT DEFAULT 'article_middle',
  image_url TEXT NOT NULL,
  target_url TEXT DEFAULT '#',
  phone TEXT DEFAULT '',
  whatsapp TEXT DEFAULT '',
  call_to_action TEXT DEFAULT 'अधिक माहितीसाठी संपर्क करा',
  is_active INTEGER DEFAULT 1,
  clicks_count INTEGER DEFAULT 0,
  impressions_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Website Settings Table
CREATE TABLE IF NOT EXISTS public.website_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Newsletter Subscribers Table
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  subscribed_at TIMESTAMPTZ DEFAULT NOW(),
  is_active INTEGER DEFAULT 1
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.news_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advertisements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Create Open Read & Write Policies for Lokshahi News Portal
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public select articles') THEN
    CREATE POLICY "Allow public select articles" ON public.news_articles FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public insert articles') THEN
    CREATE POLICY "Allow public insert articles" ON public.news_articles FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public update articles') THEN
    CREATE POLICY "Allow public update articles" ON public.news_articles FOR UPDATE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public delete articles') THEN
    CREATE POLICY "Allow public delete articles" ON public.news_articles FOR DELETE USING (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public categories') THEN
    CREATE POLICY "Allow public categories" ON public.categories FOR ALL USING (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public ads') THEN
    CREATE POLICY "Allow public ads" ON public.advertisements FOR ALL USING (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public settings') THEN
    CREATE POLICY "Allow public settings" ON public.website_settings FOR ALL USING (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public newsletter') THEN
    CREATE POLICY "Allow public newsletter" ON public.newsletter_subscribers FOR ALL USING (true);
  END IF;
END $$;

-- Enable Realtime for instant synchronization across devices
ALTER PUBLICATION supabase_realtime ADD TABLE public.news_articles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.advertisements;
`;
