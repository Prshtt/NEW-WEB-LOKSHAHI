import { NewsArticle, Language } from '../types';
import { stripHtml } from '../utils/newsUtils';
import { getPortalBaseUrl } from './api';

const CANONICAL_DOMAIN = 'https://www.lokshahilivenews.com';
const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029Va6lokshahi';

/**
 * Generates a clean, SEO-friendly, and URL-safe article slug.
 * Removes random characters, encoded garbage, %4%, hishdjkshfhdoshfohhf,
 * malformed Unicode, or duplicate parameters.
 */
export function getCleanArticleSlug(article: Partial<NewsArticle>): string {
  let raw = article.slug || '';

  // Strip query parameters or hash fragments
  raw = raw.split('?')[0].split('#')[0].trim();

  // Decode if URL-encoded
  try {
    if (raw.includes('%')) {
      raw = decodeURIComponent(raw);
    }
  } catch (e) {}

  // Filter out known garbage test patterns
  if (raw.includes('hishdjkshfhdoshfohhf') || raw.includes('%4%') || raw.length < 3) {
    raw = '';
  }

  // Create clean ASCII slug from title_en if available
  if (!raw && article.title_en) {
    raw = article.title_en
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  // Keep valid ASCII or Unicode letter slugs instead of replacing non-ASCII DB slugs with mismatched IDs
  let clean = raw
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}-]/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!clean || clean.length < 3) {
    if (article.id) {
      clean = `lokshahi-news-${article.id}`;
    } else {
      clean = `news-${Date.now()}`;
    }
  }

  return clean;
}

/**
 * Returns the single, clean canonical URL for an article.
 * Example: https://www.lokshahilivenews.com/article/maharashtra-cabinet-major-infrastructure-decisions
 */
export function getCleanArticleUrl(article: Partial<NewsArticle>): string {
  const slug = getCleanArticleSlug(article);
  const base = getPortalBaseUrl();
  return `${base}/article/${encodeURIComponent(slug)}`;
}

/**
 * Generates clean, formatted Marathi WhatsApp caption matching the
 * Pune City Times layout reference:
 * - Headline
 * - 2-3 line description
 * - "सविस्तर वाचा 👇" with article URL exactly once
 * - WhatsApp group / channel join link
 * - Lokshahi Live News signature & Marathi tagline
 */
export function getWhatsAppChannelUrl(): string {
  if (typeof localStorage !== 'undefined') {
    try {
      const stored = localStorage.getItem('lokshahi_site_settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.whatsapp_channel_url || parsed.whatsapp_url) {
          return parsed.whatsapp_channel_url || parsed.whatsapp_url;
        }
      }
    } catch (e) {}
  }
  return WHATSAPP_CHANNEL_URL;
}

/**
 * Generates clean, formatted Marathi WhatsApp caption matching the
 * Pune City Times layout reference screenshot:
 * - 🔥 ...लोकशाही LIVE NEWS ग्राउंड रिपोर्ट...✍️
 * - Headline + ( वाचा सविस्तर) 👇
 * - Article URL in the middle
 * - WhatsApp group / channel join link 👇
 * - WhatsApp channel link
 * - 📰 लोकशाही LIVE NEWS / LOKSHAHI LIVE NEWS signature
 */
export function generateWhatsAppCaption(article: NewsArticle, lang: Language = 'mr'): string {
  const isEnglish = lang === 'en';
  const headline = stripHtml(
    isEnglish ? (article.title_en || article.title_mr) : (article.title_mr || article.title_en)
  );

  const articleUrl = getCleanArticleUrl(article);
  const district = article.district && article.district !== 'महाराष्ट्र' ? article.district : '';
  const locationTag = district ? `[ ${district} ] ` : '';
  const channelUrl = getWhatsAppChannelUrl();

  if (isEnglish) {
    return [
      `🔥 *...LOKSHAHI LIVE NEWS NEWS...* ✍️`,
      ``,
      `*${locationTag}${headline}*`,
      ``,
      `👉 *Read Full Story (سविस्तर वाचा) 👇*`,
      `${articleUrl}`,
      ``,
      `📲 *Click link below to join Lokshahi Live News WhatsApp Channel/Group:* 👇`,
      `${channelUrl}`,
      ``,
      `📰 *LOKSHAHI LIVE NEWS*`,
      `· LOKSHAHI LIVE NEWS`,
      `The Voice of Democracy, Trust of the People!`,
    ].join('\n');
  }

  return [
    `🔥 *...लोकशाही LIVE NEWS बातमी...* ✍️`,
    ``,
    `*${locationTag}${headline}*`,
    ``,
    `👉 *सविस्तर बातमी वाचा (वाचा सविस्तर) 👇*`,
    `${articleUrl}`,
    ``,
    `📲 *लोकशाही LIVE NEWS च्या व्हॉट्सअॅप ग्रुप मध्ये समाविष्ट होण्यासाठी खालील लिंकवर क्लिक करा 👇*`,
    `${channelUrl}`,
    ``,
    `📰 *लोकशाही LIVE NEWS*`,
    `· LOKSHAHI LIVE NEWS`,
    `लोकशाहीचा आवाज, जनतेचा विश्वास!`,
  ].join('\n');
}

/**
 * Helper to wrap text cleanly on HTML5 Canvas with line height
 */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const width = ctx.measureText(testLine).width;

    if (width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

/**
 * Loads an image with CORS handling and fallback to proxy
 */
async function loadSafeImage(imageUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => resolve(img);
    img.onerror = () => {
      // If direct anonymous load failed, try image proxy endpoint
      if (!imageUrl.startsWith('/api/proxy-image') && imageUrl.startsWith('http')) {
        const proxyImg = new Image();
        proxyImg.crossOrigin = 'anonymous';
        proxyImg.onload = () => resolve(proxyImg);
        proxyImg.onerror = () => reject(new Error('Failed to load image even through proxy'));
        proxyImg.src = `/api/proxy-image?url=${encodeURIComponent(imageUrl)}`;
      } else {
        reject(new Error('Image failed to load'));
      }
    };

    img.src = imageUrl;
  });
}

/**
 * Generates an automated, publication-grade branded share banner
 * matching the uploaded Pune City Times reference layout:
 * - 1200 x 675 pixels (16:9 social aspect ratio)
 * - Actual featured news photograph
 * - Top-Left: "लोकशाही LIVE NEWS" brand badge with red-blue styling
 * - Top-Right: District/Location badge (📍 पुणे / 📍 महाराष्ट्र)
 * - Bottom overlay: High contrast dark gradient
 * - Breaking / Special Report badge: "🔥 विशेष बातमी"
 * - Prominent 38-42px bold Marathi headline with high legibility
 * - Bottom hazard/brand ribbon with Marathi tagline: "लोकशाहीचा आवाज, जनतेचा विश्वास!"
 */
export async function generateBrandedShareBanner(
  article: NewsArticle,
  lang: Language = 'mr'
): Promise<{ file: File; blob: Blob; dataUrl: string }> {
  const width = 1200;
  const height = 675;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  // 1. Base dark background
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  // 2. Draw Featured Photo
  const photoUrl = article.featured_image || 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80';
  try {
    const img = await loadSafeImage(photoUrl);

    // Calculate aspect cover
    const imgAspect = img.width / img.height;
    const canvasAspect = width / height;

    let renderW = width;
    let renderH = height;
    let offsetX = 0;
    let offsetY = 0;

    if (imgAspect > canvasAspect) {
      renderH = height;
      renderW = height * imgAspect;
      offsetX = (width - renderW) / 2;
    } else {
      renderW = width;
      renderH = width / imgAspect;
      offsetY = (height - renderH) / 2;
    }

    ctx.drawImage(img, offsetX, offsetY, renderW, renderH);
  } catch (e) {
    // Elegant stylized fallback gradient if image fails
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0737A5');
    grad.addColorStop(1, '#ED1018');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // 3. Top subtle vignette
  const topGrad = ctx.createLinearGradient(0, 0, 0, 180);
  topGrad.addColorStop(0, 'rgba(0,0,0,0.75)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, 180);

  // 4. Bottom Deep Gradient for Headline Legibility (Matches reference screenshot)
  const bottomGrad = ctx.createLinearGradient(0, height * 0.45, 0, height);
  bottomGrad.addColorStop(0, 'rgba(0,0,0,0)');
  bottomGrad.addColorStop(0.35, 'rgba(9, 13, 24, 0.85)');
  bottomGrad.addColorStop(0.7, 'rgba(9, 13, 24, 0.98)');
  bottomGrad.addColorStop(1, 'rgba(9, 13, 24, 1.0)');
  ctx.fillStyle = bottomGrad;
  ctx.fillRect(0, height * 0.45, width, height * 0.55);

  // 5. TOP-LEFT: Lokshahi Live News Brand Card (Matches Pune City Times logo box in reference)
  const boxX = 35;
  const boxY = 30;
  const boxW = 280;
  const boxH = 68;
  const boxR = 10;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  // White card background
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, boxR);
  ctx.fill();

  // Top Red & Blue Accent Stripes
  ctx.fillStyle = '#ED1018';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW / 2, 5, [boxR, 0, 0, 0]);
  ctx.fill();

  ctx.fillStyle = '#0737A5';
  ctx.beginPath();
  ctx.roundRect(boxX + boxW / 2, boxY, boxW / 2, 5, [0, boxR, 0, 0]);
  ctx.fill();
  ctx.restore();

  // Brand Name Typography
  ctx.fillStyle = '#ED1018';
  ctx.font = 'bold 22px "Noto Sans Devanagari", "Mukta", sans-serif';
  ctx.fillText('लोकशाही', boxX + 16, boxY + 36);

  ctx.fillStyle = '#0737A5';
  ctx.font = 'black 20px "Arial Black", "Montserrat", sans-serif';
  ctx.fillText('LIVE NEWS', boxX + 115, boxY + 36);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 11px "Noto Sans Devanagari", sans-serif';
  ctx.fillText('सत्य बातमी • जनतेचा आवाज', boxX + 16, boxY + 56);

  // 6. TOP-RIGHT: Location / District Badge (Matches 📍 बिबवेवाडी badge in reference)
  const locationText = `📍 ${article.district || 'महाराष्ट्र'}`;
  ctx.font = 'bold 18px "Noto Sans Devanagari", sans-serif';
  const locWidth = ctx.measureText(locationText).width;
  const locPillW = locWidth + 30;
  const locPillH = 44;
  const locX = width - locPillW - 35;
  const locY = 35;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  ctx.fillStyle = '#ED1018';
  ctx.beginPath();
  ctx.roundRect(locX, locY, locPillW, locPillH, 22);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(locationText, locX + 15, locY + 28);

  // 7. BREAKING / SPECIAL REPORT BADGE (Above headline, matches "जिलेटिन जप्त!" in reference)
  const isCrime = article.category_slug === 'crime';
  const isBreaking = article.is_breaking === 1;
  const tagText = isCrime 
    ? '🚨 गुन्हेगारी विशेष वृत्त' 
    : (isBreaking ? '🔥 ब्रेकिंग न्यूज' : '📰 विशेष बातमी');

  const tagX = 40;
  const tagY = height - 260;
  ctx.font = 'black 16px "Noto Sans Devanagari", sans-serif';
  const tagW = ctx.measureText(tagText).width + 24;
  const tagH = 34;

  ctx.fillStyle = '#ED1018';
  ctx.beginPath();
  ctx.roundRect(tagX, tagY, tagW, tagH, 6);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.fillText(tagText, tagX + 12, tagY + 23);

  // 8. LARGE MARATHI HEADLINE (Matches bold headline in reference)
  const headline = stripHtml(
    lang === 'en' ? (article.title_en || article.title_mr) : (article.title_mr || article.title_en)
  );

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px "Noto Sans Devanagari", "Mukta", sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  const maxHeadlineWidth = width - 80;
  const lines = wrapCanvasText(ctx, headline, maxHeadlineWidth).slice(0, 3);
  let textY = tagY + 68;

  for (let i = 0; i < lines.length; i++) {
    // If last line has more text, add ellipsis
    let lineToPrint = lines[i];
    if (i === 2 && lines.length > 3) {
      lineToPrint += '...';
    }

    // Yellow accent color for first line to draw eye (matches reference yellow highlights)
    if (i === 0) {
      ctx.fillStyle = '#FDE047'; // Bright News Yellow
    } else {
      ctx.fillStyle = '#FFFFFF';
    }

    ctx.fillText(lineToPrint, tagX, textY);
    textY += 48;
  }
  ctx.restore();

  // 9. BOTTOM BRANDED RIBBON & TAGLINE (Matches yellow/red bottom footer in reference)
  const ribbonH = 46;
  const ribbonY = height - ribbonH;

  // Blue & Red dual ribbon
  ctx.fillStyle = '#0737A5';
  ctx.fillRect(0, ribbonY, width * 0.65, ribbonH);

  ctx.fillStyle = '#ED1018';
  ctx.fillRect(width * 0.65, ribbonY, width * 0.35, ribbonH);

  // Diagonal slash divider
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(width * 0.65 - 10, ribbonY + ribbonH);
  ctx.lineTo(width * 0.65 + 10, ribbonY);
  ctx.lineTo(width * 0.65 + 16, ribbonY);
  ctx.lineTo(width * 0.65 - 4, ribbonY + ribbonH);
  ctx.fill();

  // Left Tagline in Blue section
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "Noto Sans Devanagari", sans-serif';
  ctx.fillText('लोकशाही LIVE NEWS • लोकशाहीचा आवाज, जनतेचा विश्वास!', 35, ribbonY + 29);

  // Right Official Domain in Red section
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px "Montserrat", sans-serif';
  ctx.fillText('www.lokshahilivenews.com', width * 0.67 + 10, ribbonY + 29);

  // 10. Export to Blob and File
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

  const cleanSlug = getCleanArticleSlug(article);
  const blob: Blob = await new Promise((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.92));
  const file = new File([blob], `lokshahi-${cleanSlug}.jpg`, { type: 'image/jpeg' });

  return { file, blob, dataUrl };
}

export interface ShareFallbackData {
  bannerDataUrl: string;
  bannerFile: File;
  caption: string;
  articleUrl: string;
  headline: string;
}

/**
 * WhatsApp Article Sharing
 * Directly opens WhatsApp with the article URL at the top and formatted caption.
 * WhatsApp automatically fetches the Open Graph metadata and displays the rich
 * thumbnail banner card at the top of the chat message without sending a separate photo.
 */
export async function shareArticleToWhatsApp(
  article: NewsArticle,
  lang: Language = 'mr',
  onShowFallback?: (data: ShareFallbackData) => void
): Promise<{ success: boolean; sharedNative: boolean }> {
  const caption = generateWhatsAppCaption(article, lang);
  const headline = lang === 'en' ? (article.title_en || article.title_mr) : (article.title_mr || article.title_en);
  const articleUrl = getCleanArticleUrl(article);
  const encodedText = encodeURIComponent(caption);

  if (typeof window !== 'undefined') {
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const whatsappUrl = isMobile
      ? `whatsapp://send?text=${encodedText}`
      : `https://api.whatsapp.com/send?text=${encodedText}`;

    // Try Web Share API with caption (which already contains the single canonical URL)
    if (isMobile && typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: headline,
          text: caption,
        });
        return { success: true, sharedNative: true };
      } catch (err: any) {
        if (err.name === 'AbortError') {
          return { success: false, sharedNative: false };
        }
        // Fallback to direct WhatsApp URL below
      }
    }

    const triggerExternalAnchor = (url: string) => {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };

    if (isMobile) {
      window.location.href = whatsappUrl;
      setTimeout(() => {
        if (document.hasFocus()) {
          triggerExternalAnchor(`https://api.whatsapp.com/send?text=${encodedText}`);
        }
      }, 800);
    } else {
      triggerExternalAnchor(`https://api.whatsapp.com/send?text=${encodedText}`);
    }

    return { success: true, sharedNative: false };
  }

  return { success: true, sharedNative: false };
}

// Re-export dynamic Open Graph meta tag generator and injector helpers
export {
  injectArticleOpenGraphMeta,
  generateArticleOpenGraphTags,
  getAbsoluteImageUrl,
  type MetaTagOptions,
  type GeneratedMetaItem,
} from '../utils/metaTags';

