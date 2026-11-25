import { pgTable, serial, text, integer, timestamp } from 'drizzle-orm/pg-core';

// Users table (links Firebase Auth UID)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  role: text('role').default('admin').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// Centralized News Articles table
export const newsArticles = pgTable('news_articles', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  titleMr: text('title_mr').notNull(),
  titleEn: text('title_en').notNull(),
  descriptionMr: text('description_mr').notNull(),
  descriptionEn: text('description_en').notNull(),
  contentMr: text('content_mr').notNull(),
  contentEn: text('content_en').notNull(),
  categorySlug: text('category_slug').notNull(),
  categoryNameMr: text('category_name_mr'),
  categoryNameEn: text('category_name_en'),
  district: text('district').default('महाराष्ट्र').notNull(),
  featuredImage: text('featured_image').notNull(),
  authorName: text('author_name').default('लोकशाही विशेष प्रतिनिधी').notNull(),
  tags: text('tags').default(''),
  seoTitle: text('seo_title'),
  seoDescription: text('seo_description'),
  socialTitle: text('social_title'),
  socialDescription: text('social_description'),
  socialImage: text('social_image'),
  isPublished: integer('is_published').default(1).notNull(),
  isBreaking: integer('is_breaking').default(0).notNull(),
  isFeatured: integer('is_featured').default(0).notNull(),
  viewsCount: integer('views_count').default(0).notNull(),
  publishedAt: timestamp('published_at', { withTimezone: true }).defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

// Categories table
export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameMr: text('name_mr').notNull(),
  nameEn: text('name_en').notNull(),
  orderIndex: integer('order_index').default(0).notNull(),
  isActive: integer('is_active').default(1).notNull(),
});

// Advertisements table
export const advertisements = pgTable('advertisements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  sponsorName: text('sponsor_name'),
  placement: text('placement').default('article_middle').notNull(),
  imageUrl: text('image_url').notNull(),
  targetUrl: text('target_url').default('#').notNull(),
  phone: text('phone'),
  whatsapp: text('whatsapp'),
  callToAction: text('call_to_action'),
  isActive: integer('is_active').default(1).notNull(),
  clicksCount: integer('clicks_count').default(0).notNull(),
  impressionsCount: integer('impressions_count').default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// Newsletter Subscribers table
export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  subscribedAt: timestamp('subscribed_at', { withTimezone: true }).defaultNow(),
});

// Website Settings table
export const websiteSettings = pgTable('website_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

// Admin Users table (centralized across all servers/devices)
export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  salt: text('salt').notNull(),
  requiresPasswordChange: integer('requires_password_change').default(1).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

// Uploaded Images table (permanent cloud image storage served via /api/images/:filename)
export const uploadedImages = pgTable('uploaded_images', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull().unique(),
  mimeType: text('mime_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  sizeBytes: integer('size_bytes').default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

