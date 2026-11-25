import crypto from 'crypto';
import { db, createPool, isPgConfigured } from './index.ts';
import {
  categories,
  newsArticles,
  advertisements,
  websiteSettings,
  adminUsers,
} from './schema.ts';
import { DEFAULT_CATEGORIES, DEFAULT_ARTICLES, DEFAULT_ADS } from '../data/initialNewsData.ts';
import { count } from 'drizzle-orm';

export async function ensureCloudSqlTables() {
  if (!isPgConfigured()) return;
  const pool = createPool();
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        name_mr TEXT NOT NULL,
        name_en TEXT NOT NULL,
        order_index INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS news_articles (
        id SERIAL PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        title_mr TEXT NOT NULL,
        title_en TEXT NOT NULL,
        description_mr TEXT NOT NULL,
        description_en TEXT NOT NULL,
        content_mr TEXT NOT NULL,
        content_en TEXT NOT NULL,
        category_slug TEXT NOT NULL,
        category_name_mr TEXT,
        category_name_en TEXT,
        district TEXT NOT NULL DEFAULT 'महाराष्ट्र',
        featured_image TEXT NOT NULL,
        author_name TEXT NOT NULL DEFAULT 'लोकशाही विशेष प्रतिनिधी',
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
    if (String(err?.message || '').includes('permission denied')) {
      console.warn('Notice: Database user lacks DDL creation privileges (permission denied for schema public). Assuming tables are pre-created.');
    } else {
      console.warn('Error creating Cloud SQL tables:', err?.message || err);
    }
  }
}

export async function seedCloudSqlDatabase() {
  if (!isPgConfigured()) return;
  try {
    await ensureCloudSqlTables();

    // 1. Seed Categories (and safely preserve 'weather' category if missing)
    try {
      const catCountRes = await db.select({ value: count() }).from(categories);
      const catCount = Number(catCountRes[0]?.value || 0);
      if (catCount === 0) {
        console.log('Seeding categories into Cloud SQL...');
        for (const cat of DEFAULT_CATEGORIES) {
          await db
            .insert(categories)
            .values({
              slug: cat.slug,
              nameMr: cat.name_mr,
              nameEn: cat.name_en,
              orderIndex: cat.order_index,
              isActive: 1,
            })
            .onConflictDoNothing();
        }
      }

      // Ensure 'weather' category from legacy SQLite exists without affecting existing categories
      await db
        .insert(categories)
        .values({
          slug: 'weather',
          nameMr: 'हवामान',
          nameEn: 'Weather',
          orderIndex: 12,
          isActive: 1,
        })
        .onConflictDoNothing();
    } catch (e: any) {
      console.warn('Skipping category seeding (table missing or permission denied):', e?.message || e);
    }

    // 2. Seed News Articles ONLY if empty (never overwrite existing articles)
    try {
      const artCountRes = await db.select({ value: count() }).from(newsArticles);
      const artCount = Number(artCountRes[0]?.value || 0);
      if (artCount === 0) {
        console.log('Seeding news articles into Cloud SQL...');
        for (const a of DEFAULT_ARTICLES) {
          await db
            .insert(newsArticles)
            .values({
              slug: a.slug,
              titleMr: a.title_mr,
              titleEn: a.title_en,
              descriptionMr: a.description_mr,
              descriptionEn: a.description_en,
              contentMr: a.content_mr,
              contentEn: a.content_en,
              categorySlug: a.category_slug,
              categoryNameMr: a.category_name_mr || a.category_slug,
              categoryNameEn: a.category_name_en || a.category_slug,
              district: a.district || 'महाराष्ट्र',
              featuredImage: a.featured_image,
              authorName: a.author_name || 'लोकशाही विशेष प्रतिनिधी',
              tags: a.tags || '',
              seoTitle: a.seo_title || a.title_mr,
              seoDescription: a.seo_description || a.description_mr,
              socialTitle: a.social_title || a.title_mr,
              socialDescription: a.social_description || a.description_mr,
              socialImage: a.social_image || a.featured_image,
              isPublished: a.is_published ?? 1,
              isBreaking: a.is_breaking ?? 0,
              isFeatured: a.is_featured ?? 0,
              viewsCount: a.views_count ?? 120,
              publishedAt: a.published_at ? new Date(a.published_at) : new Date(),
            })
            .onConflictDoNothing();
        }
      }
    } catch (e: any) {
      console.warn('Skipping news articles seeding (table missing or permission denied):', e?.message || e);
    }

    // 3. Seed Advertisements ONLY if empty
    try {
      const adCountRes = await db.select({ value: count() }).from(advertisements);
      const adCount = Number(adCountRes[0]?.value || 0);
      if (adCount === 0) {
        console.log('Seeding advertisements into Cloud SQL...');
        for (const ad of DEFAULT_ADS) {
          await db
            .insert(advertisements)
            .values({
              title: ad.title,
              sponsorName: ad.sponsor_name || '',
              placement: ad.placement || 'article_middle',
              imageUrl: ad.image_url,
              targetUrl: ad.target_url || '#',
              phone: ad.phone || '',
              whatsapp: ad.whatsapp || '',
              callToAction: ad.call_to_action || 'अधिक माहितीसाठी संपर्क करा',
              isActive: ad.is_active ?? 1,
              clicksCount: ad.clicks_count ?? 0,
            })
            .onConflictDoNothing();
        }
      }
    } catch (e: any) {
      console.warn('Skipping advertisements seeding (table missing or permission denied):', e?.message || e);
    }

    // 4. Seed Website Settings (non-destructive)
    try {
      const setRows = [
        { key: 'site_title', value: 'LOKSHAHI LIVE NEWS' },
        { key: 'site_tagline_mr', value: 'लोकशाहीचा आवाज, जनतेचा विश्वास!' },
        { key: 'site_tagline_secondary_mr', value: 'बातमी सत्याची, भूमिका जनतेची!' },
        { key: 'contact_email', value: 'Lokshahilivenews@gmail.com' },
        { key: 'facebook_url', value: 'https://facebook.com/lokshahilivenews' },
        { key: 'instagram_url', value: 'https://instagram.com/lokshahilivenews' },
        { key: 'youtube_url', value: 'https://youtube.com/@lokshahilivenews' },
        { key: 'x_url', value: 'https://x.com/lokshahilivenews' },
        { key: 'whatsapp_url', value: 'https://whatsapp.com/channel/0029Va6lokshahi' },
        { key: 'ads_enabled', value: 'true' },
      ];

      for (const s of setRows) {
        await db
          .insert(websiteSettings)
          .values(s)
          .onConflictDoNothing();
      }
    } catch (e: any) {
      console.warn('Skipping website settings seeding (table missing or permission denied):', e?.message || e);
    }

    // 5. Seed Initial Admin User in Cloud SQL if empty
    try {
      const adminCountRes = await db.select({ value: count() }).from(adminUsers);
      const adminCount = Number(adminCountRes[0]?.value || 0);
      if (adminCount === 0) {
        const adminUsername = process.env.ADMIN_USERNAME || 'lokshahi';
        const adminDefaultPassword = process.env.ADMIN_PASSWORD || 'lokshahi2026';
        const salt = crypto.randomBytes(16).toString('hex');
        const passwordHash = crypto.scryptSync(adminDefaultPassword, salt, 64).toString('hex');
        await db
          .insert(adminUsers)
          .values({
            username: adminUsername,
            passwordHash,
            salt,
            requiresPasswordChange: 1,
          })
          .onConflictDoNothing();
      }
    } catch (e: any) {
      console.warn('Skipping admin user seeding (admin_users table missing or permission denied):', e?.message || e);
    }

    console.log('Cloud SQL database seeding check completed.');
  } catch (err: any) {
    console.warn('Cloud SQL database seeding notice:', err?.message || err);
  }
}
