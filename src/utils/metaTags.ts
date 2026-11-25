import { NewsArticle, Language } from '../types';
import { stripHtml } from './newsUtils';
import { getCleanArticleUrl } from '../services/shareService';

export const CANONICAL_SITE_DOMAIN = 'https://www.lokshahilivenews.com';
export const DEFAULT_SITE_NAME = 'Lokshahi Live News';
export const DEFAULT_SITE_NAME_MR = 'लोकशाही LIVE NEWS';
export const DEFAULT_TAGLINE_MR = 'लोकशाहीचा आवाज, जनतेचा विश्वास!';
export const DEFAULT_FALLBACK_IMAGE = 'https://www.lokshahilivenews.com/logo.png';

export interface MetaTagOptions {
  siteName?: string;
  fallbackImage?: string;
  siteUrl?: string;
}

export interface GeneratedMetaItem {
  keyType: 'property' | 'name';
  keyName: string;
  content: string;
}

/**
 * Resolves any image URL to a full, valid HTTPS URL suitable for
 * WhatsApp, Facebook, Twitter, and other Open Graph scrapers.
 * WhatsApp requires absolute HTTPS URLs for preview generation.
 */
export function getAbsoluteImageUrl(
  imageUrl?: string,
  fallback: string = DEFAULT_FALLBACK_IMAGE,
  articleIdentifier?: string | number
): string {
  if (!imageUrl || typeof imageUrl !== 'string' || imageUrl.trim() === '') {
    return fallback;
  }

  const trimmed = imageUrl.trim();

  // Determine base URL: prefer CANONICAL_SITE_DOMAIN, or fallback to current origin if in browser
  let base = CANONICAL_SITE_DOMAIN;
  if (typeof window !== 'undefined' && window.location?.origin && !window.location.origin.includes('localhost')) {
    base = window.location.origin;
  }

  // Data URLs cannot be crawled by WhatsApp/Facebook directly — serve them via /api/og-image/:slug
  if (trimmed.startsWith('data:image/')) {
    if (articleIdentifier !== undefined && articleIdentifier !== '') {
      return `${base}/api/og-image/${encodeURIComponent(String(articleIdentifier))}`;
    }
    return fallback;
  }

  // If already absolute with protocol
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }

  // Protocol relative
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }

  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${cleanPath}`;
}

/**
 * Infers image MIME type from image URL extension or data URI header
 */
function getImageMimeType(url: string, rawSource?: string): string {
  if (rawSource && rawSource.startsWith('data:image/')) {
    const match = rawSource.match(/^data:(image\/[a-zA-Z0-9+.-]+);/);
    if (match && match[1]) {
      return match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    }
    return 'image/jpeg';
  }
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

/**
 * Pure generator that constructs all Open Graph, Twitter, and Article
 * metadata descriptors for a specific article.
 */
export function generateArticleOpenGraphTags(
  article: Partial<NewsArticle>,
  lang: Language = 'mr',
  options: MetaTagOptions = {}
): {
  tags: GeneratedMetaItem[];
  title: string;
  description: string;
  imageUrl: string;
  articleUrl: string;
  siteName: string;
} {
  const isEnglish = lang === 'en';
  const siteName = options.siteName || (isEnglish ? DEFAULT_SITE_NAME : `${DEFAULT_SITE_NAME_MR} - Lokshahi Live News`);

  // Title: prefer social_title > seo_title > title_mr/en
  const rawTitle = isEnglish
    ? (article.social_title || article.seo_title || article.title_en || article.title_mr || '')
    : (article.social_title || article.seo_title || article.title_mr || article.title_en || '');
  const cleanTitle = stripHtml(rawTitle);
  const pageTitle = cleanTitle ? `${cleanTitle} | ${DEFAULT_SITE_NAME_MR}` : DEFAULT_SITE_NAME_MR;

  // Description: prefer social_description > seo_description > description_mr/en
  const rawDesc = isEnglish
    ? (article.social_description || article.seo_description || article.description_en || article.description_mr || '')
    : (article.social_description || article.seo_description || article.description_mr || article.description_en || '');
  const cleanDesc = stripHtml(rawDesc) || (isEnglish ? 'Read breaking news and updates on Lokshahi Live News.' : `${cleanTitle} - ${DEFAULT_TAGLINE_MR}`);

  // Image: prefer social_image > featured_image > fallback
  const rawImage = article.social_image || article.featured_image || options.fallbackImage || DEFAULT_FALLBACK_IMAGE;
  const articleIdOrSlug = article.slug || article.id;
  const imageUrl = getAbsoluteImageUrl(rawImage, options.fallbackImage || DEFAULT_FALLBACK_IMAGE, articleIdOrSlug);
  const imageType = getImageMimeType(imageUrl, rawImage);

  // Article URL
  const articleUrl = getCleanArticleUrl(article);

  // Category and dates
  const category = isEnglish
    ? (article.category_name_en || article.category_name_mr || article.category_slug || 'News')
    : (article.category_name_mr || article.category_name_en || article.category_slug || 'बातमी');

  const publishedTime = article.published_at || article.created_at || new Date().toISOString();
  const modifiedTime = article.updated_at || publishedTime;
  const author = article.author_name || (isEnglish ? 'Lokshahi Live News Team' : 'लोकशाही लाईव्ह न्यूज टीम');

  const tags: GeneratedMetaItem[] = [
    // Standard Open Graph tags (Essential for WhatsApp, Facebook, LinkedIn)
    { keyType: 'property', keyName: 'og:site_name', content: siteName },
    { keyType: 'property', keyName: 'og:type', content: 'article' },
    { keyType: 'property', keyName: 'og:title', content: cleanTitle || pageTitle },
    { keyType: 'property', keyName: 'og:description', content: cleanDesc },
    { keyType: 'property', keyName: 'og:url', content: articleUrl },
    { keyType: 'property', keyName: 'og:image', content: imageUrl },
    { keyType: 'property', keyName: 'og:image:secure_url', content: imageUrl },
    { keyType: 'property', keyName: 'og:image:type', content: imageType },
    { keyType: 'property', keyName: 'og:image:width', content: '1200' },
    { keyType: 'property', keyName: 'og:image:height', content: '630' },
    { keyType: 'property', keyName: 'og:image:alt', content: cleanTitle },
    { keyType: 'property', keyName: 'og:locale', content: isEnglish ? 'en_IN' : 'mr_IN' },
    { keyType: 'property', keyName: 'og:locale:alternate', content: isEnglish ? 'mr_IN' : 'en_IN' },

    // Article Specific Open Graph tags
    { keyType: 'property', keyName: 'article:published_time', content: publishedTime },
    { keyType: 'property', keyName: 'article:modified_time', content: modifiedTime },
    { keyType: 'property', keyName: 'article:section', content: category },
    { keyType: 'property', keyName: 'article:author', content: author },

    // Twitter / X Card tags
    { keyType: 'name', keyName: 'twitter:card', content: 'summary_large_image' },
    { keyType: 'name', keyName: 'twitter:title', content: cleanTitle || pageTitle },
    { keyType: 'name', keyName: 'twitter:description', content: cleanDesc },
    { keyType: 'name', keyName: 'twitter:image', content: imageUrl },
    { keyType: 'name', keyName: 'twitter:image:alt', content: cleanTitle },
  ];

  return {
    tags,
    title: pageTitle,
    description: cleanDesc,
    imageUrl,
    articleUrl,
    siteName,
  };
}

/**
 * Dynamically generates and injects Open Graph meta tags, canonical link,
 * and JSON-LD schema into document.head for the given article.
 *
 * Designed specifically so WhatsApp previews, Facebook, Twitter, and other
 * social sharing agents reliably pick up the featured image, title, and site name.
 *
 * @returns A cleanup function that removes or resets the tags on unmount.
 */
export function injectArticleOpenGraphMeta(
  article: Partial<NewsArticle>,
  lang: Language = 'mr',
  options: MetaTagOptions = {}
): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  const { tags, title, description, imageUrl, articleUrl, siteName } = generateArticleOpenGraphTags(
    article,
    lang,
    options
  );

  // 1. Update Document Title
  const previousTitle = document.title;
  document.title = title;

  // 2. Helper to set or update meta tag
  const setMetaTag = (attrName: 'property' | 'name', attrVal: string, contentVal: string) => {
    let el = document.querySelector(`meta[${attrName}="${attrVal}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attrName, attrVal);
      el.setAttribute('data-article-og', 'true');
      document.head.appendChild(el);
    }
    el.setAttribute('content', contentVal);
  };

  // 3. Update Standard Meta Description
  let descMeta = document.querySelector('meta[name="description"]');
  if (!descMeta) {
    descMeta = document.createElement('meta');
    descMeta.setAttribute('name', 'description');
    descMeta.setAttribute('data-article-og', 'true');
    document.head.appendChild(descMeta);
  }
  descMeta.setAttribute('content', description);

  // 4. Update Canonical Link
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    canonical.setAttribute('data-article-og', 'true');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', articleUrl);

  // 5. Inject/Update all Open Graph & Twitter meta tags
  for (const item of tags) {
    setMetaTag(item.keyType, item.keyName, item.content);
  }

  // 6. Inject/Update Schema.org JSON-LD structured data for Google / WhatsApp
  const schemaId = 'article-structured-data-jsonld';
  let schemaScript = document.getElementById(schemaId) as HTMLScriptElement | null;
  if (!schemaScript) {
    schemaScript = document.createElement('script');
    schemaScript.id = schemaId;
    schemaScript.type = 'application/ld+json';
    schemaScript.setAttribute('data-article-og', 'true');
    document.head.appendChild(schemaScript);
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    'headline': title,
    'description': description,
    'image': [imageUrl],
    'datePublished': article.published_at || article.created_at || new Date().toISOString(),
    'dateModified': article.updated_at || article.published_at || new Date().toISOString(),
    'author': {
      '@type': 'Person',
      'name': article.author_name || 'Lokshahi Live News Team',
    },
    'publisher': {
      '@type': 'NewsMediaOrganization',
      'name': siteName,
      'url': CANONICAL_SITE_DOMAIN,
      'logo': {
        '@type': 'ImageObject',
        'url': `${CANONICAL_SITE_DOMAIN}/logo.png`,
      },
    },
    'mainEntityOfPage': {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
  };

  schemaScript.textContent = JSON.stringify(jsonLd);

  // Cleanup handler when component unmounts or navigates away
  return () => {
    // Restore default site title
    document.title = 'Lokshahi Live News | लोकशाही LIVE NEWS - लोकशाहीचा आवाज, जनतेचा विश्वास!';

    // Remove article-specific injected elements
    const elementsToRemove = document.querySelectorAll('[data-article-og="true"]');
    elementsToRemove.forEach((el) => {
      try {
        el.remove();
      } catch (e) {}
    });

    // Reset canonical to home if on main page
    const existingCanonical = document.querySelector('link[rel="canonical"]');
    if (existingCanonical) {
      existingCanonical.setAttribute('href', CANONICAL_SITE_DOMAIN);
    }
  };
}
