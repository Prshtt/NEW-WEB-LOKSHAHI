import React, { useState, useEffect } from 'react';
import { 
  Clock, Eye, User, Share2, Check, ArrowLeft, 
  MapPin, Tag, Facebook, MessageCircle, Copy,
  ExternalLink, PhoneCall, ShieldCheck, Sparkles, Building2,
  X, ChevronUp, Image as ImageIcon, Loader2,
  ZoomIn, ZoomOut, ChevronLeft, ChevronRight
} from 'lucide-react';
import { NewsArticle, Language, Advertisement } from '../types';
import { DEFAULT_ADS } from '../data/initialNewsData';
import { formatNewsDate } from '../utils/newsUtils';
import { getT } from '../i18n/translations';
import { getPortalBaseUrl, fetchAds, trackAdClick, trackAdImpression, trackArticleView } from '../services/api';
import { 
  getCleanArticleUrl, 
  generateWhatsAppCaption,
  generateBrandedShareBanner,
  ShareFallbackData 
} from '../services/shareService';
import { injectArticleOpenGraphMeta, getAbsoluteImageUrl } from '../utils/metaTags';
import { WhatsAppShareModal } from './WhatsAppShareModal';
import { NewsCard } from './NewsCard';

interface ArticleViewProps {
  article: NewsArticle;
  relatedArticles: NewsArticle[];
  lang: Language;
  onBack: () => void;
  onSelectArticle: (article: NewsArticle) => void;
  onViewCountIncrement?: (articleId: number, newCount: number) => void;
  ads?: Advertisement[];
  adsEnabled?: boolean;
  adsReady?: boolean;
}

export const ArticleView: React.FC<ArticleViewProps> = ({
  article,
  relatedArticles,
  lang,
  onBack,
  onSelectArticle,
  onViewCountIncrement,
  ads: propAds,
  adsEnabled = true,
  adsReady = true,
}) => {
  const t = getT(lang);
  const [copied, setCopied] = useState(false);
  const [isShareDrawerOpen, setIsShareDrawerOpen] = useState(false);
  const [generatingBanner, setGeneratingBanner] = useState(false);
  const [shareFallback, setShareFallback] = useState<ShareFallbackData | null>(null);
  const [viewsCount, setViewsCount] = useState<number>(article.views_count || 0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);



  // Track scroll reading progress within ArticleView
  useEffect(() => {
    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        const currentProgress = (window.scrollY / totalHeight) * 100;
        setScrollProgress(Math.min(100, Math.max(0, currentProgress)));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const canShowAds = adsEnabled && (adsReady || (propAds && propAds.length > 0));

  // Active Ads Pool (syncs with propAds, fetched ads, and DEFAULT_ADS fallback ONLY when ads are enabled)
  const [activeAdsPool, setActiveAdsPool] = useState<Advertisement[]>(() => {
    if (!adsEnabled) return [];
    if (propAds && propAds.length > 0) {
      const active = propAds.filter((a) => a.is_active !== 0);
      if (active.length > 0) return active;
    }
    return adsReady ? DEFAULT_ADS : [];
  });

  // Re-fetch / sync latest active ads dynamically when ads are enabled
  useEffect(() => {
    let isMounted = true;
    if (!adsEnabled) {
      setActiveAdsPool([]);
      return () => { isMounted = false; };
    }

    if (propAds && propAds.length > 0) {
      const active = propAds.filter((a) => a.is_active !== 0);
      if (active.length > 0) {
        setActiveAdsPool(active);
      }
    } else if (adsReady) {
      setActiveAdsPool(DEFAULT_ADS);
    }

    fetchAds().then((fetched) => {
      if (!isMounted || !adsEnabled) return;
      if (fetched && fetched.length > 0) {
        const active = fetched.filter((a) => a.is_active !== 0);
        if (active.length > 0) {
          setActiveAdsPool(active);
        }
      }
    }).catch(() => {});

    return () => { isMounted = false; };
  }, [propAds, adsEnabled, adsReady]);

  // Deterministic seed for article-specific rotation
  const articleSeed = React.useMemo(() => {
    if (typeof article.id === 'number' && !isNaN(article.id)) {
      return Math.abs(article.id);
    }
    const str = article.slug || String(article.title_en || 'news');
    return Math.abs(str.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0));
  }, [article.id, article.slug, article.title_en]);

  // Dynamically calculate distinct middle ad and 3 end-of-article gallery ads
  const { middleAd, galleryAds } = React.useMemo(() => {
    if (!canShowAds) {
      return { middleAd: undefined, galleryAds: [] as Advertisement[] };
    }
    const pool = activeAdsPool.length > 0 ? activeAdsPool : DEFAULT_ADS;
    const poolLen = pool.length;

    // Pick middle ad rotated by article seed
    const middleIdx = poolLen > 0 ? articleSeed % poolLen : 0;
    const chosenMiddle = pool[middleIdx] || pool[0];

    // Pick all active gallery ads/photos for the photo gallery at the end of the article (no 3-frame limit)
    const selectedGallery: Advertisement[] = pool.filter((a) => a.placement === 'article_gallery' || a.placement === 'gallery');
    if (selectedGallery.length === 0) {
      for (let offset = 1; offset < poolLen && selectedGallery.length < 6; offset++) {
        const candidate = pool[(middleIdx + offset) % poolLen];
        if (candidate && candidate.id !== chosenMiddle.id && !selectedGallery.some((g) => g.id === candidate.id)) {
          selectedGallery.push(candidate);
        }
      }
    }

    return { middleAd: chosenMiddle, galleryAds: selectedGallery };
  }, [canShowAds, activeAdsPool, articleSeed]);

  // Track impressions for the chosen ads
  useEffect(() => {
    if (!canShowAds) return;
    if (middleAd?.id) {
      trackAdImpression(middleAd.id);
    }
    galleryAds.forEach((ad) => {
      if (ad?.id) trackAdImpression(ad.id);
    });
  }, [canShowAds, middleAd?.id, galleryAds]);

  // Lightbox keyboard navigation
  useEffect(() => {
    if (lightboxIndex === null || !galleryAds) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : galleryAds.length - 1));
        setZoomLevel(1);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev !== null && prev < galleryAds.length - 1 ? prev + 1 : 0));
        setZoomLevel(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, galleryAds]);

  const onViewCountIncrementRef = React.useRef(onViewCountIncrement);
  useEffect(() => {
    onViewCountIncrementRef.current = onViewCountIncrement;
  }, [onViewCountIncrement]);

  const articleKey = String(article.id || article.slug || '');
  const lastTrackedArticleRef = React.useRef<string>('');
  const lastScrolledArticleRef = React.useRef<string>('');

  // Automatically track view once per opened article & refresh view count without resetting scroll
  useEffect(() => {
    setViewsCount(article.views_count || 0);
  }, [article.views_count]);

  useEffect(() => {
    if (!articleKey || lastTrackedArticleRef.current === articleKey) return;
    lastTrackedArticleRef.current = articleKey;

    let isMounted = true;
    trackArticleView(article.slug || article.id).then((newCount) => {
      if (isMounted && typeof newCount === 'number' && newCount > 0) {
        setViewsCount(newCount);
        if (onViewCountIncrementRef.current) {
          onViewCountIncrementRef.current(article.id, newCount);
        }
      }
    }).catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [articleKey, article.id, article.slug]);

  const title = lang === 'mr' ? article.title_mr : article.title_en;
  const description = lang === 'mr' ? article.description_mr : article.description_en;
  const content = lang === 'mr' ? article.content_mr : article.content_en;
  const categoryName = lang === 'mr' 
    ? (article.category_name_mr || article.category_slug) 
    : (article.category_name_en || article.category_slug);

  const baseUrl = getPortalBaseUrl();
  const articleUrl = getCleanArticleUrl(article);

  // Display cover photo in UI (supports relative /api/images/..., data:image/..., and https:// URLs)
  const fallbackNewsImg = 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80';
  const rawFeatured = article.featured_image && !/^blob:/i.test(article.featured_image.trim()) ? article.featured_image.trim() : '';
  const rawSocial = article.social_image && !/^blob:/i.test(article.social_image.trim()) ? article.social_image.trim() : '';
  const rawCoverImage = rawSocial || rawFeatured || '';
  let coverPhotoUrl = rawCoverImage;
  if (!coverPhotoUrl) {
    coverPhotoUrl = '/logo.png';
  } else if (
    !coverPhotoUrl.startsWith('http://') &&
    !coverPhotoUrl.startsWith('https://') &&
    !coverPhotoUrl.startsWith('data:') &&
    !coverPhotoUrl.startsWith('/')
  ) {
    coverPhotoUrl = `/${coverPhotoUrl}`;
  }
  const featuredDisplayUrl = rawFeatured
    ? (rawFeatured.startsWith('http://') || rawFeatured.startsWith('https://') || rawFeatured.startsWith('data:') || rawFeatured.startsWith('/') ? rawFeatured : `/${rawFeatured}`)
    : coverPhotoUrl;

  // Open Graph HTTPS cover URL used by WhatsApp & social crawlers
  const ogCoverImageUrl = getAbsoluteImageUrl(
    rawCoverImage,
    `${baseUrl}/logo.png`,
    article.slug || article.id
  );

  // Keep share drawer closed on article change without forcing unwanted automatic scrolling
  useEffect(() => {
    setIsShareDrawerOpen(false);
  }, [articleKey]);

  // Dynamically inject Open Graph meta tags into document head
  useEffect(() => {
    const cleanupMeta = injectArticleOpenGraphMeta(article, lang);
    return () => {
      cleanupMeta();
    };
  }, [
    article.id,
    article.slug,
    article.title_mr,
    article.title_en,
    article.description_mr,
    article.description_en,
    article.featured_image,
    article.social_image,
    article.social_title,
    article.social_description,
    article.updated_at,
    lang,
  ]);

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(articleUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = articleUrl;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      // ignore clipboard errors
    }
  };

  // Automatically construct dedicated WhatsApp, Facebook, and X share links
  const whatsAppShareDeepLink = React.useMemo(() => {
    const text = generateWhatsAppCaption(article, lang);
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
  }, [article, lang]);

  const facebookShareUrl = React.useMemo(() => {
    return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(articleUrl)}`;
  }, [articleUrl]);

  const xShareUrl = React.useMemo(() => {
    const tweetText = `${title}\n\n#LokshahiLiveNews #Maharashtra #News`;
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(articleUrl)}`;
  }, [title, articleUrl]);

  const handleOpenBannerModal = async () => {
    try {
      setGeneratingBanner(true);
      const { file, dataUrl } = await generateBrandedShareBanner(article, lang);
      const caption = generateWhatsAppCaption(article, lang);
      setShareFallback({
        bannerDataUrl: dataUrl,
        bannerFile: file,
        caption,
        articleUrl,
        headline: title,
      });
    } catch (e) {
      // Fallback safely
    } finally {
      setGeneratingBanner(false);
    }
  };

  // Check if content contains rich HTML tags from editor (e.g. bold, colored text, highlights, lists)
  const isHtml = /<[a-z][\s\S]*>/i.test(content || '');
  
  // Prepare split content for injecting middle advertisement
  let firstHtmlPart = '';
  let secondHtmlPart = '';
  let firstParas: string[] = [];
  let secondParas: string[] = [];

  if (isHtml) {
    const rawContent = content || '';
    const pSplit = rawContent.split(/<\/p>/i);
    if (pSplit.length > 2) {
      const mid = Math.ceil(pSplit.length / 2);
      firstHtmlPart = pSplit.slice(0, mid).join('</p>') + '</p>';
      secondHtmlPart = pSplit.slice(mid).join('</p>');
    } else {
      const divSplit = rawContent.split(/<\/div>/i);
      if (divSplit.length > 2) {
        const mid = Math.ceil(divSplit.length / 2);
        firstHtmlPart = divSplit.slice(0, mid).join('</div>') + '</div>';
        secondHtmlPart = divSplit.slice(mid).join('</div>');
      } else {
        firstHtmlPart = rawContent;
        secondHtmlPart = '';
      }
    }
  } else {
    const allParas = (content || '').split('\n').filter((p) => p.trim().length > 0);
    if (allParas.length > 1) {
      const mid = Math.ceil(allParas.length / 2);
      firstParas = allParas.slice(0, mid);
      secondParas = allParas.slice(mid);
    } else {
      firstParas = allParas;
      secondParas = [];
    }
  }

  return (
    <article className="max-w-4xl mx-auto py-6 px-4 sm:px-6 pb-24 relative">
      {/* Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-slate-200/40 dark:bg-slate-800/40 pointer-events-none">
        <div 
          className="h-full bg-gradient-to-r from-[#ED1018] via-amber-500 to-[#0737A5] transition-all duration-75 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Back button */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#0737A5] dark:text-blue-400 hover:underline mb-6 group cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition" />
        <span>{t.backToHome}</span>
      </button>

      {/* Category & Live Badges */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="bg-[#0737A5] text-white text-xs font-bold px-3 py-1 rounded-sm shadow-xs">
          {categoryName}
        </span>
        {article.is_breaking === 1 && (
          <span className="bg-[#ED1018] text-white text-xs font-bold px-2.5 py-1 rounded-sm flex items-center gap-1.5 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-white"></span>
            LIVE
          </span>
        )}
        {article.district && (
          <span className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-sm">
            <MapPin className="w-3.5 h-3.5 text-red-500" />
            <span>{article.district}</span>
          </span>
        )}
      </div>

      {/* Main Headline */}
      <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-slate-100 leading-tight sm:leading-snug mb-4">
        {title}
      </h1>

      {/* Standfirst / Short Description */}
      {description && (
        <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 font-medium leading-relaxed mb-6 border-l-4 border-[#ED1018] pl-4 py-1 italic bg-slate-50 dark:bg-slate-900/60 rounded-r-md">
          {description}
        </p>
      )}

      {/* Author, Date & View Counter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-3.5 border-y border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-6">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950 text-[#0737A5] dark:text-blue-400 flex items-center justify-center font-bold">
              <User className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold leading-none">{article.author_name}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{t.author}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200 dark:border-slate-700">
            <Clock className="w-4 h-4 text-slate-400" />
            <span>{formatNewsDate(article.published_at, lang)}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
            <Eye className="w-4 h-4 text-blue-600" />
            <span>{(viewsCount || 0).toLocaleString()} {t.views}</span>
          </span>
        </div>
      </div>

      {/* Featured Image & Banner Watermark */}
      <div className="relative rounded-2xl overflow-hidden shadow-lg bg-slate-200 dark:bg-slate-800 mb-6 group">
        <div className="aspect-16/10 max-h-[520px] w-full overflow-hidden">
          <img
            src={featuredDisplayUrl}
            alt={title}
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.fallbackApplied) return;
              img.dataset.fallbackApplied = '1';
              img.src = fallbackNewsImg;
            }}
            className="w-full h-full object-cover group-hover:scale-102 transition duration-500"
          />
        </div>
        {/* Overlay Banner Watermark */}
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3.5 sm:p-4 flex items-center justify-between text-white text-xs">
          <div className="flex items-center gap-2">
            <span className="font-black tracking-wider text-xs sm:text-sm text-white drop-shadow-md">
              <span className="text-red-500">लोकशाही</span> LIVE NEWS
            </span>
            <span className="hidden sm:inline-block text-white/70">|</span>
            <span className="hidden sm:inline-block text-white/80 font-medium">Lokshahilivenews.com</span>
          </div>
        </div>
      </div>

      {/* Social Sharing Bar with WhatsApp, Facebook, Twitter, and Photo Download */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-8">
        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <Share2 className="w-4 h-4 text-[#0737A5]" />
          {t.shareArticle}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {/* Dedicated Share on WhatsApp Button */}
          <a
            href={whatsAppShareDeepLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs sm:text-sm font-bold shadow-xs hover:shadow-md active:scale-95 transition cursor-pointer"
            title="Share on WhatsApp (व्हॉट्सॲपवर शेअर करा)"
          >
            <MessageCircle className="w-4 h-4 fill-white shrink-0" />
            <span>Share on WhatsApp</span>
          </a>

          {/* Facebook */}
          <a
            href={facebookShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1877F2] hover:bg-blue-700 text-white text-xs font-bold shadow-xs active:scale-95 transition cursor-pointer"
            title="Facebook वर शेअर करा"
          >
            <Facebook className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Facebook</span>
          </a>

          {/* Twitter / X */}
          <a
            href={xShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black hover:bg-slate-900 text-white text-xs font-bold shadow-xs active:scale-95 transition cursor-pointer"
            title="X (Twitter) वर शेअर करा"
          >
            <span className="text-xs font-black">𝕏</span>
            <span className="hidden sm:inline">X</span>
          </a>

          {/* Copy Link */}
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold active:scale-95 transition cursor-pointer"
            title="बातमीची लिंक कॉपी करा"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t.linkCopied : t.copyLink}</span>
          </button>
        </div>
      </div>

      {/* Full Article Content with Custom Middle Advertisement Injected */}
      <div className="article-rendered-content max-w-none text-base sm:text-lg leading-relaxed text-slate-800 dark:text-slate-200 font-normal">
        {/* First Half of Article */}
        {isHtml ? (
          <div dangerouslySetInnerHTML={{ __html: firstHtmlPart }} className="space-y-4" />
        ) : (
          <div className="space-y-5">
            {firstParas.map((p, idx) => (
              <p key={idx} className="leading-relaxed">{p}</p>
            ))}
          </div>
        )}

        {/* ----------------- CUSTOM PAID LOCAL ADVERTISEMENT SECTION (MIDDLE OF ARTICLE) ----------------- */}
        {canShowAds && (
        <div className="my-8 rounded-2xl overflow-hidden border-2 border-amber-400/80 dark:border-amber-500/50 bg-gradient-to-b from-amber-50/70 via-white to-slate-50 dark:from-amber-950/20 dark:via-[#161a22] dark:to-slate-900 shadow-md p-4 sm:p-6 transition">
          {/* Ad Header Banner */}
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-amber-200 dark:border-amber-800/60 text-xs">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full font-bold bg-amber-400 text-slate-950 text-[11px] uppercase tracking-wider flex items-center gap-1 shadow-xs">
                <Sparkles className="w-3 h-3 text-slate-950" />
                <span>{lang === 'mr' ? 'प्रायोजित स्थानिक जाहिरात' : 'Sponsored Local Ad'}</span>
              </span>
              {middleAd?.sponsor_name && (
                <span className="font-semibold text-slate-700 dark:text-slate-300 hidden sm:inline-flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  {middleAd.sponsor_name}
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 italic">
              {lang === 'mr' ? 'स्थानिक व्यवसाय जाहिरात' : 'Verified Local Partner'}
            </span>
          </div>

          {middleAd ? (
            <div>
              {/* Ad Banner Image */}
              <div className="relative rounded-xl overflow-hidden shadow-md bg-slate-200 dark:bg-slate-800 group mb-4">
                <a
                  href={middleAd.target_url || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackAdClick(middleAd.id)}
                  className="block relative overflow-hidden"
                >
                  <img
                    src={middleAd.image_url}
                    alt={middleAd.title}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied) return;
                      img.dataset.fallbackApplied = '1';
                      img.src = '/logo.png';
                    }}
                    className="w-full max-h-80 object-cover group-hover:scale-102 transition duration-500"
                  />
                </a>
              </div>

              {/* Title & Advertiser Name */}
              <div className="mb-4">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 leading-snug">
                  {middleAd.title}
                </h3>
                {middleAd.sponsor_name && (
                  <p className="text-xs sm:text-sm font-semibold text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{middleAd.sponsor_name}</span>
                  </p>
                )}
              </div>

              {/* Interactive Call-To-Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {middleAd.phone && (
                  <a
                    href={`tel:${middleAd.phone.replace(/[^0-9+]/g, '')}`}
                    onClick={() => trackAdClick(middleAd.id)}
                    className="px-4 py-2.5 rounded-xl bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md transition transform active:scale-95"
                  >
                    <PhoneCall className="w-4 h-4 text-amber-300" />
                    <span>{middleAd.phone} (कॉल करा)</span>
                  </a>
                )}

                {middleAd.whatsapp && (
                  <a
                    href={`https://wa.me/${middleAd.whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                      `नमस्कार! मी लोकशाही न्यूजवरील '${middleAd.title}' जाहिरातीसंदर्भात संपर्क करत आहे.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackAdClick(middleAd.id)}
                    className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md transition transform active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4 fill-white" />
                    <span>WhatsApp चौकशी करा</span>
                  </a>
                )}

                {middleAd.target_url && middleAd.target_url !== '#' && (
                  <a
                    href={middleAd.target_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackAdClick(middleAd.id)}
                    className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs sm:text-sm flex items-center gap-2 transition"
                  >
                    <span>{middleAd.call_to_action || (lang === 'mr' ? 'अधिक माहिती' : 'Visit Website')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ) : (
            /* High-converting Fallback when no active ad is uploaded yet */
            <div className="text-center py-4 px-2 sm:px-6">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 mb-1.5">
                {lang === 'mr' ? 'तुमच्या स्थानिक व्यवसायाची जाहिरात येथे करा!' : 'Advertise Your Local Business Here!'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto mb-4 leading-relaxed">
                {lang === 'mr'
                  ? 'स्थानिक ग्राहकांपर्यंत थेट पोहोचण्यासाठी प्रत्येक बातमीच्या मध्यभागी आपली सशुल्क जाहिरात प्रसिद्ध करा. आजच आमच्या जाहिरात विभागाशी संपर्क साधा.'
                  : 'Reach thousands of local readers directly in the middle of breaking news stories. Contact our advertising desk today.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href="https://wa.me/919876543210?text=%E0%A4%A8%E0%A4%AE%E0%A4%B8%E0%A5%8D%E0%A4%95%E0%A4%BE%E0%A4%B0!%20%E0%A4%AE%E0%A4%B2%E0%A4%BE%20%E0%A4%B2%E0%A5%8B%E0%A4%95%E0%A4%B6%E0%A4%BE%E0%A4%B9%E0%A5%80%20%E0%A4%A8%E0%A5%8D%E0%A4%AF%E0%A5%82%E0%A4%9C%E0%A4%B5%E0%A4%B0%20%E0%A4%AE%E0%A4%A7%E0%A5%8D%E0%A4%AF-%E0%A4%AC%E0%A4%BE%E0%A4%A4%E0%A4%AE%E0%A5%80%20%E0%A4%B8%E0%A5%8D%E0%A4%A5%E0%A4%BE%E0%A4%A8%E0%A4%BF%E0%A4%95%20%E0%A4%9C%E0%A4%BE%E0%A4%B9%E0%A4%BF%E0%A4%B0%E0%A4%BE%E0%A4%A4%20%E0%A4%A6%E0%A5%8D%E0%A4%AF%E0%A4%BE%E0%A4%AF%E0%A4%9A%E0%A5%80%20%E0%A4%86%E0%A4%B9%E0%A5%87."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs flex items-center gap-2 shadow-xs transition"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>WhatsApp वर जाहिरात चौकशी</span>
                </a>
                <a
                  href="tel:+919876543210"
                  className="px-4 py-2 rounded-xl bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-xs flex items-center gap-2 shadow-xs transition"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>कॉल करा: +91 98765 43210</span>
                </a>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Second Half of Article */}
        {isHtml ? (
          secondHtmlPart && <div dangerouslySetInnerHTML={{ __html: secondHtmlPart }} className="space-y-4" />
        ) : (
          secondParas.length > 0 && (
            <div className="space-y-5">
              {secondParas.map((p, idx) => (
                <p key={idx} className="leading-relaxed">{p}</p>
              ))}
            </div>
          )
        )}
      </div>

      {/* Tags */}
      {article.tags && (
        <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <Tag className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-bold text-slate-500 uppercase mr-1">Tags:</span>
          {article.tags.split(',').map((tag, idx) => (
            <span
              key={idx}
              className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-100 transition"
            >
              #{tag.trim()}
            </span>
          ))}
        </div>
      )}

      {/* Bottom Article Share Panel & Cover Preview */}
      <section
        aria-label="Share this article"
        className="mt-8 p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={coverPhotoUrl}
              alt={title}
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.fallbackApplied) return;
                img.dataset.fallbackApplied = '1';
                img.src = fallbackNewsImg;
              }}
              className="w-20 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-200 dark:bg-slate-800"
            />
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0737A5] dark:text-blue-400 uppercase tracking-wide">
                <Share2 className="w-3.5 h-3.5" />
                <span>{lang === 'mr' ? 'ही बातमी शेअर करा' : 'Share This Story'}</span>
              </span>
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm line-clamp-2 mt-0.5">
                {title}
              </h4>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsShareDrawerOpen(true)}
            className="self-start sm:self-center inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white text-xs font-bold shadow-xs transition cursor-pointer shrink-0"
          >
            <ChevronUp className="w-4 h-4" />
            <span>{lang === 'mr' ? 'शेअर ड्रॉवर उघडा' : 'Open Share Drawer'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          {/* WhatsApp */}
          <a
            href={whatsAppShareDeepLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold shadow-xs transition active:scale-95"
            title="Share on WhatsApp"
          >
            <MessageCircle className="w-4 h-4 fill-white shrink-0" />
            <span>WhatsApp</span>
          </a>

          {/* Facebook */}
          <a
            href={facebookShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#1877F2] hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition active:scale-95"
            title="Share on Facebook"
          >
            <Facebook className="w-4 h-4 shrink-0" />
            <span>Facebook</span>
          </a>

          {/* X (Twitter) */}
          <a
            href={xShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition active:scale-95"
            title="Share on X"
          >
            <span className="text-sm font-black leading-none">𝕏</span>
            <span>X</span>
          </a>

          {/* Copy to Clipboard */}
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold shadow-xs transition cursor-pointer active:scale-95"
            title={t.copyLink}
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
            <span>{copied ? t.linkCopied : t.copyLink}</span>
          </button>
        </div>
      </section>

      {/* Editorial Disclaimer */}
      <div className="mt-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        <p>
          <strong>लोकशाही Live News डिस्क्लेमर:</strong> लेखात व्यक्त केलेली मते ही लेखकाची वैयक्तिक मते असू शकतात. लोकशाही लाईव्ह न्यूज निष्पक्ष आणि वस्तुनिष्ठ पत्रकारितेसाठी कटिबद्ध आहे. कोणत्याही बातमीसंदर्भात अभिप्राय नोंदवण्यासाठी Lokshahilivenews@gmail.com वर संपर्क साधावा.
        </p>
      </div>

      {/* ----------------- PHOTO GALLERY AT THE END OF ARTICLE ----------------- */}
      {canShowAds && galleryAds && galleryAds.length > 0 && (
        <section className="my-10 p-5 sm:p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          {/* Section Header */}
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0737A5] text-white flex items-center justify-center font-bold shadow-xs shrink-0">
                <ImageIcon className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
                  <span>{lang === 'mr' ? 'फोटो गॅलरी व विशेष जाहिराती' : 'Photo Gallery & Uploaded Ads'}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'mr' ? 'या बातमीखाली प्रकाशित छायाचित्रे व प्रायोजित जाहिराती' : 'Photos and sponsored ads published below the article'}
                </p>
              </div>
            </div>
          </div>

          {/* Gallery Grid (Dynamically renders all uploaded photo ads with Lightbox zoom/modal trigger) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {galleryAds.map((ad, idx) => (
              <div
                key={`${ad.id}-${idx}`}
                onClick={() => {
                  setLightboxIndex(idx);
                  setZoomLevel(1);
                }}
                className="group relative rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs hover:shadow-md transition cursor-pointer"
              >
                <div className="block aspect-4/3 w-full overflow-hidden bg-slate-200 dark:bg-slate-800 relative">
                  <img
                    src={ad.image_url}
                    alt={ad.title}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied) return;
                      img.dataset.fallbackApplied = '1';
                      img.src = '/logo.png';
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-80 group-hover:opacity-90 transition" />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold bg-black/75 text-amber-300 uppercase tracking-wide backdrop-blur-xs">
                    {lang === 'mr' ? 'प्रायोजित' : 'Sponsored'}
                  </span>
                  <div className="absolute bottom-2 left-3 right-3 text-white flex items-center justify-between">
                    <div className="truncate pr-2">
                      <p className="text-xs font-bold truncate">{ad.title}</p>
                      <span className="text-[10px] text-blue-300 flex items-center gap-1 mt-0.5">
                        <span>{lang === 'mr' ? 'झूम करून पहा (Lightbox)' : 'Click to zoom'}</span>
                      </span>
                    </div>
                    {ad.target_url && ad.target_url !== '#' && (
                      <a
                        href={ad.target_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          trackAdClick(ad.id);
                        }}
                        className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs shrink-0"
                        title={lang === 'mr' ? 'लिंक उघडा' : 'Open Link'}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Related News Section */}
      {relatedArticles && relatedArticles.length > 0 && (
        <div className="mt-12 pt-8 border-t-2 border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="w-2.5 h-6 bg-[#ED1018] rounded-xs"></span>
              <span>{t.relatedNews}</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {relatedArticles.map((rel) => (
              <NewsCard
                key={rel.id}
                article={rel}
                lang={lang}
                onSelect={onSelectArticle}
              />
            ))}
          </div>
        </div>
      )}

      {/* WhatsApp Sharing Fallback & Branded Cover Banner Modal */}
      <WhatsAppShareModal
        data={shareFallback}
        isOpen={!!shareFallback}
        onClose={() => setShareFallback(null)}
      />

      {/* Sticky Bottom Share Drawer Dock Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#101318]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIsShareDrawerOpen(true)}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
          >
            <img
              src={coverPhotoUrl}
              alt={title}
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.fallbackApplied) return;
                img.dataset.fallbackApplied = '1';
                img.src = fallbackNewsImg;
              }}
              className="w-10 h-7 rounded object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#0737A5] dark:text-blue-400 flex items-center gap-1">
                <Share2 className="w-3 h-3" />
                <span>{lang === 'mr' ? 'शेअर ड्रॉवर' : 'Share Drawer'}</span>
                <ChevronUp className="w-3.5 h-3.5 group-hover:-translate-y-0.5 transition" />
              </p>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[180px] sm:max-w-xs">
                {title}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={whatsAppShareDeepLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold shadow-xs active:scale-95 transition"
              aria-label="Share on WhatsApp"
            >
              <MessageCircle className="w-4 h-4 fill-white shrink-0" />
              <span className="hidden xs:inline sm:inline">WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition cursor-pointer"
              aria-label="Copy link"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span className="hidden sm:inline">{copied ? t.linkCopied : t.copyLink}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsShareDrawerOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white text-xs font-bold transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{lang === 'mr' ? 'शेअर' : 'Share'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Bottom Slide-Up Share Drawer */}
      {isShareDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center p-0 sm:p-4"
          onClick={() => setIsShareDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Article Share Drawer"
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-5 animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle & Drawer Header */}
            <div className="space-y-3">
              <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto sm:hidden" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-[#0737A5] dark:text-blue-400 flex items-center justify-center">
                    <Share2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                      {lang === 'mr' ? 'बातमी शेअर करा' : 'Share Article'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'mr' ? 'व्हॉट्सॲप, फेसबुक, X किंवा कॉपी लिंक निवडा' : 'Share cover preview & link via your preferred platform'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsShareDrawerOpen(false)}
                  className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                  aria-label="Close share drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Live Article Cover Photo Link Preview Card */}
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 shadow-xs">
              <div className="aspect-[1200/630] max-h-48 w-full overflow-hidden bg-slate-200 dark:bg-slate-800 relative">
                <img
                  src={coverPhotoUrl}
                  alt={title}
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied) return;
                    img.dataset.fallbackApplied = '1';
                    img.src = fallbackNewsImg;
                  }}
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2 right-2 bg-black/75 text-white text-[10px] font-semibold px-2 py-0.5 rounded flex items-center gap-1">
                  <ImageIcon className="w-3 h-3 text-emerald-400" />
                  <span>{lang === 'mr' ? 'बातमी कव्हर फोटो संलग्न' : 'Cover Photo Attached'}</span>
                </span>
              </div>
              <div className="p-3 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {ogCoverImageUrl ? 'www.lokshahilivenews.com' : 'Lokshahi Live News'}
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                  {title}
                </p>
                {description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                    {description}
                  </p>
                )}
              </div>
            </div>

            {/* 4 Share Action Buttons: WhatsApp, Facebook, X, Copy-to-Clipboard */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* WhatsApp */}
              <a
                href={whatsAppShareDeepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs shadow-sm transition active:scale-95"
              >
                <MessageCircle className="w-5 h-5 fill-white" />
                <span>WhatsApp</span>
              </a>

              {/* Facebook */}
              <a
                href={facebookShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-[#1877F2] hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition active:scale-95"
              >
                <Facebook className="w-5 h-5" />
                <span>Facebook</span>
              </a>

              {/* X */}
              <a
                href={xShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-black hover:bg-slate-800 text-white font-bold text-xs shadow-sm transition active:scale-95"
              >
                <span className="text-base font-black leading-none h-5 flex items-center">𝕏</span>
                <span>X</span>
              </a>

              {/* Copy to Clipboard */}
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold text-xs shadow-sm transition cursor-pointer active:scale-95"
              >
                {copied ? <Check className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
                <span>{copied ? t.linkCopied : t.copyLink}</span>
              </button>
            </div>

            {/* Canonical URL Bar + Optional Cover Banner Download */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 min-w-0">
                <span className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                  {articleUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="text-xs font-bold text-[#0737A5] dark:text-blue-400 shrink-0 cursor-pointer"
                >
                  {copied ? t.linkCopied : 'Copy'}
                </button>
              </div>
              <button
                type="button"
                onClick={handleOpenBannerModal}
                disabled={generatingBanner}
                className="px-3.5 py-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition cursor-pointer shrink-0"
              >
                {generatingBanner ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                <span>{lang === 'mr' ? 'कव्हर बॅनर डाउनलोड' : 'Cover Banner'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal Overlay with Zoom & Navigation Controls */}
      {lightboxIndex !== null && galleryAds && galleryAds[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-4 select-none animate-fadeIn"
          onClick={() => setLightboxIndex(null)}
        >
          {/* Top Control Bar */}
          <div
            className="absolute top-4 left-4 right-4 flex items-center justify-between text-white z-10 px-4 py-2.5 bg-slate-900/90 backdrop-blur-md rounded-xl border border-slate-700/60 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold font-mono">
                {lightboxIndex + 1} / {galleryAds.length}
              </span>
              <p className="text-sm font-bold text-slate-100 truncate max-w-xs sm:max-w-md">
                {galleryAds[lightboxIndex].title}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Zoom Out */}
              <button
                type="button"
                onClick={() => setZoomLevel((prev) => Math.max(1, prev - 0.25))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono text-slate-300 w-12 text-center">
                {Math.round(zoomLevel * 100)}%
              </span>
              {/* Zoom In */}
              <button
                type="button"
                onClick={() => setZoomLevel((prev) => Math.min(2.5, prev + 0.25))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {/* Reset Zoom */}
              <button
                type="button"
                onClick={() => setZoomLevel(1)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer"
              >
                Reset
              </button>
              {/* Close Button */}
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                className="p-2 rounded-lg bg-red-600/80 hover:bg-red-600 text-white transition ml-2 cursor-pointer"
                title="Close Lightbox (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Main Image Container */}
          <div
            className="relative w-full h-full flex items-center justify-center overflow-auto p-12"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Previous Button */}
            {galleryAds.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : galleryAds.length - 1));
                  setZoomLevel(1);
                }}
                className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-slate-800/90 hover:bg-blue-600 text-white transition z-10 shadow-xl border border-slate-700 cursor-pointer"
                title="Previous Image (Left Arrow)"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* Next Button */}
            {galleryAds.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) => (prev !== null && prev < galleryAds.length - 1 ? prev + 1 : 0));
                  setZoomLevel(1);
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-slate-800/90 hover:bg-blue-600 text-white transition z-10 shadow-xl border border-slate-700 cursor-pointer"
                title="Next Image (Right Arrow)"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}

            {/* Active Image with Zoom */}
            <div className="max-w-5xl max-h-[75vh] flex items-center justify-center overflow-hidden transition-transform duration-200">
              <img
                src={galleryAds[lightboxIndex].image_url}
                alt={galleryAds[lightboxIndex].title}
                style={{ transform: `scale(${zoomLevel})` }}
                className="max-h-[72vh] max-w-[85vw] object-contain rounded-xl shadow-2xl transition-transform duration-200"
              />
            </div>
          </div>

          {/* Bottom Footer Info & External Link */}
          <div
            className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row items-center justify-between text-white z-10 px-6 py-3 bg-slate-900/95 backdrop-blur-md rounded-xl border border-slate-700/60 shadow-xl gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-sm font-bold">{galleryAds[lightboxIndex].title}</p>
              {galleryAds[lightboxIndex].sponsor_name && (
                <p className="text-xs text-slate-400 mt-0.5">
                  {lang === 'mr' ? 'प्रायोजक: ' : 'Sponsor: '}
                  {galleryAds[lightboxIndex].sponsor_name}
                </p>
              )}
            </div>

            {galleryAds[lightboxIndex].target_url && galleryAds[lightboxIndex].target_url !== '#' && (
              <a
                href={galleryAds[lightboxIndex].target_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackAdClick(galleryAds[lightboxIndex].id)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 shadow-md transition cursor-pointer"
              >
                <span>{lang === 'mr' ? 'सविस्तर लिंक उघडा' : 'Open Sponsor Link'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}
    </article>
  );
};
