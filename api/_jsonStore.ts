import fs from 'fs';
import path from 'path';
import { DEFAULT_ARTICLES, DEFAULT_CATEGORIES, DEFAULT_ADS } from '../src/data/initialNewsData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ARTICLES_FILE = path.join(DATA_DIR, 'articles.json');
const IMAGES_FILE = path.join(DATA_DIR, 'uploaded_images.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch (e) {}
}

export function getLocalArticles(): any[] {
  ensureDataDir();
  try {
    if (fs.existsSync(ARTICLES_FILE)) {
      const content = fs.readFileSync(ARTICLES_FILE, 'utf8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {}

  // Initialize with DEFAULT_ARTICLES if missing or empty
  try {
    fs.writeFileSync(ARTICLES_FILE, JSON.stringify(DEFAULT_ARTICLES, null, 2), 'utf8');
  } catch (e) {}
  return [...DEFAULT_ARTICLES];
}

export function saveLocalArticles(articles: any[]) {
  ensureDataDir();
  try {
    fs.writeFileSync(ARTICLES_FILE, JSON.stringify(articles, null, 2), 'utf8');
  } catch (e) {}
}

export function addLocalArticle(articleData: any): any {
  const articles = getLocalArticles();
  const maxId = articles.reduce((max, a) => Math.max(max, Number(a.id) || 0), 0);
  const newArticle = {
    id: maxId + 1,
    views_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    published_at: new Date().toISOString(),
    is_published: 1,
    ...articleData,
  };
  articles.unshift(newArticle);
  saveLocalArticles(articles);
  return newArticle;
}

export function updateLocalArticle(identifier: string | number, updates: any): any | null {
  const articles = getLocalArticles();
  const idx = articles.findIndex((a) => String(a.id) === String(identifier) || a.slug === String(identifier));
  if (idx === -1) return null;
  articles[idx] = {
    ...articles[idx],
    ...updates,
    updated_at: new Date().toISOString(),
  };
  saveLocalArticles(articles);
  return articles[idx];
}

export function deleteLocalArticle(identifier: string | number): boolean {
  const articles = getLocalArticles();
  const filtered = articles.filter((a) => String(a.id) !== String(identifier) && a.slug !== String(identifier));
  if (filtered.length === articles.length) return false;
  saveLocalArticles(filtered);
  return true;
}

export function getLocalImages(): Record<string, { mime_type: string; data_base64: string }> {
  ensureDataDir();
  try {
    if (fs.existsSync(IMAGES_FILE)) {
      const content = fs.readFileSync(IMAGES_FILE, 'utf8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (e) {}
  return {};
}

export function saveLocalImage(filename: string, mime_type: string, data_base64: string) {
  ensureDataDir();
  try {
    const images = getLocalImages();
    images[filename] = { mime_type, data_base64 };
    fs.writeFileSync(IMAGES_FILE, JSON.stringify(images, null, 2), 'utf8');
  } catch (e) {}
}

export function getLocalImage(filename: string): { mime_type: string; data_base64: string } | null {
  const images = getLocalImages();
  return images[filename] || null;
}

export function getLocalCategories(): any[] {
  return DEFAULT_CATEGORIES;
}

export function getLocalAds(): any[] {
  return DEFAULT_ADS;
}
