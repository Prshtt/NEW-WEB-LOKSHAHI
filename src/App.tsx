import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  NewsArticle, Category, Advertisement, Language, Theme 
} from './types';
import { 
  fetchNews, fetchArticle, fetchCategories, fetchAds, fetchSettings, trackAdClick, fetchNewsMeta
} from './services/api';
import { DEFAULT_CATEGORIES, DEFAULT_ARTICLES } from './data/initialNewsData';
import { getT, MAHARASHTRA_DISTRICTS } from './i18n/translations';
import { Header } from './components/Header';
import { BreakingTicker } from './components/BreakingTicker';
import { HeroFeatured } from './components/HeroFeatured';
import { NewsCard } from './components/NewsCard';
import { MaharashtraSection } from './components/MaharashtraSection';
import { CategorySection } from './components/CategorySection';
import { MostReadSection } from './components/MostReadSection';
import { VideoNewsSection } from './components/VideoNewsSection';
import { NewsletterSection } from './components/NewsletterSection';
import { ArticleView } from './components/ArticleView';
import { Footer } from './components/Footer';
import { AdminDashboard } from './components/AdminDashboard';
import { BatmyaVibhagSection } from './components/BatmyaVibhagSection';
import { Loader2, Newspaper, Search, X, MapPin, AlertCircle, RefreshCw } from 'lucide-react';

function isAdminPath(pathname: string, hash: string = ''): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean === '/admin' || clean.startsWith('/admin/') || hash === '#admin';
}

function extractArticleSlug(pathname: string, search: string = '', hash: string = ''): string {
  if (pathname.startsWith('/article/')) {
    const raw = pathname.replace(/^\/article\//, '').replace(/\/+$/, '');
    if (raw) {
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  if (search) {
    const params = new URLSearchParams(search);
    const qArt = params.get('__article') || params.get('article') || params.get('slug');
    if (qArt) {
      try {
        return decodeURIComponent(qArt);
      } catch {
        return qArt;
      }
    }
  }
  if (hash && hash.startsWith('#/article/')) {
    const raw = hash.replace('#/article/', '').replace(/\/+$/, '');
    if (raw) {
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return '';
}

function extractCategorySlug(pathname: string, search: string = ''): string {
  if (pathname.startsWith('/category/')) {
    const raw = pathname.replace(/^\/category\//, '').replace(/\/+$/, '');
    if (raw) {
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  if (search) {
    const params = new URLSearchParams(search);
    const qCat = params.get('category');
    if (qCat) return qCat;
  }
  return 'all';
}

export default function App() {
  // Localization & Theme Preferences
  const [lang, setLang] = useState<Language>(() => {
    return (localStorage.getItem('lokshahi_lang') as Language) || 'mr';
  });

  const [theme, setTheme] = useState<Theme>(() => {
    return (localStorage.getItem('lokshahi_theme') as Theme) || 'light';
  });

  // Portal State - Synchronized live from centralized Cloud SQL database
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [allArticles, setAllArticles] = useState<NewsArticle[]>(() => {
    try {
      const cached = localStorage.getItem('lokshahi_all_articles');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((a: any) => a.is_published === 1);
        }
      }
    } catch {}
    return DEFAULT_ARTICLES.filter((a) => a.is_published === 1);
  });
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [adsEnabled, setAdsEnabled] = useState<boolean>(() => {
    try {
      const cached = localStorage.getItem('lokshahi_site_settings');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.ads_enabled === 'false' || parsed?.ads_enabled === '0') {
          return false;
        }
      }
    } catch {}
    return true;
  });
  const [settingsLoaded, setSettingsLoaded] = useState<boolean>(false);
  const [loadingNews, setLoadingNews] = useState<boolean>(false);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [articleError, setArticleError] = useState<string | null>(null);

  // View & Filtering State
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return extractCategorySlug(window.location.pathname, window.location.search);
    }
    return 'all';
  });
  const [categoryDistrict, setCategoryDistrict] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Initial article resolution: instant lookup from preloaded, default articles, or localStorage cache
  const [currentArticle, setCurrentArticle] = useState<NewsArticle | null>(() => {
    if (typeof window !== 'undefined') {
      const slug = extractArticleSlug(window.location.pathname, window.location.search, window.location.hash);
      if (slug) {
        const preloaded = (window as any).__PRELOADED_ARTICLE__;
        if (preloaded && preloaded.title_mr) {
          return preloaded as NewsArticle;
        }
        const found = DEFAULT_ARTICLES.find(
          (a) => a.slug === slug || String(a.id) === slug || encodeURIComponent(a.slug) === slug
        );
        if (found) return found as NewsArticle;

        try {
          const cached = localStorage.getItem('lokshahi_all_articles');
          if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed)) {
              const cachedFound = parsed.find(
                (a) => a.slug === slug || String(a.id) === slug || encodeURIComponent(a.slug) === slug
              );
              if (cachedFound) return cachedFound as NewsArticle;
            }
          }
        } catch {}
      }
    }
    return null;
  });
  const [loadingArticle, setLoadingArticle] = useState<boolean>(false);
  const [relatedArticles, setRelatedArticles] = useState<NewsArticle[]>([]);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return isAdminPath(window.location.pathname, window.location.hash);
    }
    return false;
  });
  const preAdminUrlRef = useRef<string>('/');
  const fetchSeqRef = useRef<number>(0);

  const t = getT(lang);

  // Synchronize view count increment across current article and live feed state
  const handleViewCountIncrement = useCallback((articleId: number, newCount: number) => {
    setCurrentArticle((prev) => {
      if (prev && prev.id === articleId) {
        return { ...prev, views_count: newCount };
      }
      return prev;
    });

    setAllArticles((prev) =>
      prev.map((a) => (a.id === articleId ? { ...a, views_count: newCount } : a))
    );
  }, []);

  // Sync Theme with DOM documentElement
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }
    localStorage.setItem('lokshahi_theme', theme);
  }, [theme]);

  // Persist Language
  useEffect(() => {
    localStorage.setItem('lokshahi_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  // Disable browser automatic scroll restoration on navigation history
  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Track explicit user click interactions to gate any programmatic scroll actions
  const isUserInteractionRef = useRef(false);
  useEffect(() => {
    const handleUserClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.closest('button') || target.closest('a') || target.closest('article') || target.closest('[role="button"]'))) {
        isUserInteractionRef.current = true;
        setTimeout(() => {
          isUserInteractionRef.current = false;
        }, 150);
      }
    };
    window.addEventListener('click', handleUserClick, { capture: true });
    return () => {
      window.removeEventListener('click', handleUserClick, { capture: true });
    };
  }, []);

  // Toggle Language
  const toggleLanguage = () => {
    setLang((prev) => (prev === 'mr' ? 'en' : 'mr'));
  };

  // Toggle Theme
  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Background & Initial Data Fetch from Centralized Database
  const loadPortalData = useCallback(async () => {
    const reqSeq = ++fetchSeqRef.current;
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const slug = extractArticleSlug(pathname, search, hash);
    const isArticleRoute = Boolean(slug);

    try {
      const [catsRes, newsRes, adsRes, settingsRes, articleRes] = await Promise.allSettled([
        fetchCategories(),
        fetchNews({ limit: 100 }),
        fetchAds(),
        fetchSettings(),
        slug ? fetchArticle(slug) : Promise.resolve(null),
      ]);

      if (reqSeq !== fetchSeqRef.current) return;

      if (catsRes.status === 'fulfilled' && catsRes.value.length > 0) {
        setCategories(catsRes.value);
      }

      if (newsRes.status === 'fulfilled' && Array.isArray(newsRes.value.articles)) {
        setAllArticles(newsRes.value.articles.filter((a) => a.is_published === 1));
        setPortalError(null);
      } else if (newsRes.status === 'rejected') {
        setPortalError(newsRes.reason?.message || 'Unable to load latest news from database');
      }

      let resolvedAdsEnabled = true;
      if (settingsRes.status === 'fulfilled' && settingsRes.value) {
        const flag = settingsRes.value.ads_enabled;
        resolvedAdsEnabled = flag !== 'false' && flag !== '0';
        setAdsEnabled(resolvedAdsEnabled);
      }
      setSettingsLoaded(true);

      if (!resolvedAdsEnabled) {
        setAds([]);
      } else if (adsRes.status === 'fulfilled' && Array.isArray(adsRes.value)) {
        setAds(adsRes.value);
      }

      if (isAdminPath(pathname, hash)) {
        setIsAdminOpen(true);
      } else if (isArticleRoute) {
        if (typeof window !== 'undefined' && extractArticleSlug(window.location.pathname, window.location.search, window.location.hash) !== slug) {
          return;
        }
        if (articleRes.status === 'fulfilled') {
          setArticleError(null);
          const detail = articleRes.value;
          const fallbackFromFeed =
            newsRes.status === 'fulfilled' && Array.isArray(newsRes.value.articles)
              ? newsRes.value.articles.find((a) => a.slug === slug || String(a.id) === slug)
              : undefined;
          const resolvedArt = detail?.article || fallbackFromFeed || null;

          if (resolvedArt) {
            setCurrentArticle((prev) => {
              if (
                prev &&
                prev.id === resolvedArt.id &&
                prev.slug === resolvedArt.slug &&
                prev.updated_at === resolvedArt.updated_at &&
                prev.title_mr === resolvedArt.title_mr &&
                prev.title_en === resolvedArt.title_en &&
                prev.content_mr === resolvedArt.content_mr &&
                prev.content_en === resolvedArt.content_en &&
                prev.featured_image === resolvedArt.featured_image &&
                prev.views_count === resolvedArt.views_count &&
                prev.is_published === resolvedArt.is_published
              ) {
                return prev;
              }
              return resolvedArt;
            });
            setRelatedArticles(detail?.related || []);
          } else {
            const preloaded = (window as any).__PRELOADED_ARTICLE__ as NewsArticle | undefined;
            setCurrentArticle((prev) => {
              if (prev && (prev.slug === slug || String(prev.id) === slug)) {
                return prev;
              }
              if (preloaded && (preloaded.slug === slug || String(preloaded.id) === slug)) {
                return preloaded;
              }
              return null;
            });
          }
        } else {
          setCurrentArticle((prev) => {
            if (!prev) {
              setArticleError(articleRes.reason?.message || 'बातमी लोड करण्यात अडचण आली (Failed to load article)');
            }
            return prev;
          });
        }
      }
    } finally {
      if (reqSeq === fetchSeqRef.current) {
        setLoadingNews(false);
        setLoadingArticle(false);
      }
    }
  }, []);

  const lastMetaRef = useRef<{ latest_updated_at: string; total_count: number } | null>(null);

  useEffect(() => {
    loadPortalData();

    // Multi-tab sync across browser windows
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === 'lokshahi_last_sync') {
        loadPortalData();
      }
    };
    window.addEventListener('storage', handleStorageSync);

    // Same-tab custom sync event (dispatched on admin publish / update / delete)
    const handleCustomSync = () => {
      loadPortalData();
    };
    window.addEventListener('lokshahi_sync_data', handleCustomSync);

    // Listen to browser popstate (back/forward navigation)
    const handlePopState = async () => {
      const pathname = window.location.pathname;
      const hash = window.location.hash;

      if (isAdminPath(pathname, hash)) {
        setIsAdminOpen(true);
        return;
      }

      setIsAdminOpen(false);
      setArticleError(null);

      const slug = extractArticleSlug(pathname, window.location.search, window.location.hash);
      if (slug) {
        let alreadyShowingSame = false;
        setCurrentArticle((prev) => {
          if (prev && (prev.slug === slug || String(prev.id) === slug)) {
            alreadyShowingSame = true;
            return prev;
          }
          return null;
        });
        if (alreadyShowingSame) {
          return;
        }

        delete (window as any).__PRELOADED_ARTICLE__;
        setLoadingArticle(true);
        try {
          const detail = await fetchArticle(slug);
          if (detail && detail.article) {
            setCurrentArticle(detail.article);
            setRelatedArticles(detail.related || []);
          } else {
            setCurrentArticle(null);
            setRelatedArticles([]);
          }
        } catch (e: any) {
          setCurrentArticle(null);
          setArticleError(e?.message || 'Failed to load article');
        } finally {
          setLoadingArticle(false);
        }
      } else if (pathname.startsWith('/category/')) {
        delete (window as any).__PRELOADED_ARTICLE__;
        const catSlug = extractCategorySlug(pathname, window.location.search);
        setCurrentArticle(null);
        setLoadingArticle(false);
        setSearchQuery('');
        setCategoryDistrict('all');
        setSelectedCategory(catSlug || 'all');
      } else {
        delete (window as any).__PRELOADED_ARTICLE__;
        setCurrentArticle(null);
        setLoadingArticle(false);
        setSelectedCategory('all');
        setCategoryDistrict('all');
        setSearchQuery('');
      }
    };

    window.addEventListener('popstate', handlePopState);

    // Document visibility revalidation (re-syncs latest news when user switches back to tab or mobile screen unlocks)
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadPortalData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Background polling with versioned timestamp check (only performs full reload if remote data changed)
    const syncInterval = setInterval(async () => {
      try {
        const meta = await fetchNewsMeta();
        if (meta) {
          const last = lastMetaRef.current;
          if (!last || last.latest_updated_at !== meta.latest_updated_at || last.total_count !== meta.total_count) {
            lastMetaRef.current = meta;
            loadPortalData();
          }
        }
      } catch (e) {}
    }, 15000);

    // WebSocket Client Connection with Heartbeat for instant cross-device push updates
    let ws: WebSocket | null = null;
    let reconnectTimeout: any = null;
    let pingInterval: any = null;

    const connectWs = () => {
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws`;
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
          pingInterval = setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'ping' }));
            }
          }, 30000);
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'article_sync') {
              loadPortalData();
            }
          } catch (e) {}
        };

        ws.onclose = () => {
          if (pingInterval) clearInterval(pingInterval);
          reconnectTimeout = setTimeout(connectWs, 5000);
        };

        ws.onerror = () => {
          if (ws) ws.close();
        };
      } catch (e) {
        reconnectTimeout = setTimeout(connectWs, 5000);
      }
    };

    connectWs();

    return () => {
      window.removeEventListener('storage', handleStorageSync);
      window.removeEventListener('lokshahi_sync_data', handleCustomSync);
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(syncInterval);
      if (ws) ws.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (pingInterval) clearInterval(pingInterval);
    };
  }, [loadPortalData]);

  // Robust interaction-aware navigation function using window.history.pushState with scrollRestoration: manual
  const navigateWithScrollControl = useCallback((url: string, resetScroll = false) => {
    if (typeof window === 'undefined') return;
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (window.location.pathname + window.location.search + window.location.hash !== url) {
      window.history.pushState(null, '', url);
    }
    if (resetScroll && isUserInteractionRef.current) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  // Handle Article Selection
  const handleSelectArticle = async (article: NewsArticle) => {
    const targetSlug = article.slug || String(article.id);
    delete (window as any).__PRELOADED_ARTICLE__;
    setArticleError(null);
    setSearchQuery('');
    navigateWithScrollControl(`/article/${encodeURIComponent(targetSlug)}`, true);
    setCurrentArticle(article);
    setLoadingArticle(true);
    try {
      const detail = await fetchArticle(targetSlug);
      if (typeof window !== 'undefined' && extractArticleSlug(window.location.pathname, window.location.search, window.location.hash) !== targetSlug) {
        return;
      }
      if (detail && detail.article) {
        setCurrentArticle(detail.article);
        setRelatedArticles(detail.related || []);
      }
    } catch (e: any) {
      setRelatedArticles([]);
    } finally {
      setLoadingArticle(false);
    }
  };

  // Handle Category Selection with Clean Routing
  const handleSelectCategory = useCallback((slug: string) => {
    delete (window as any).__PRELOADED_ARTICLE__;
    setArticleError(null);
    setSelectedCategory(slug);
    setCategoryDistrict('all');
    setCurrentArticle(null);
    setLoadingArticle(false);
    setSearchQuery('');
    const targetUrl = slug === 'all' ? '/' : `/category/${encodeURIComponent(slug)}`;
    navigateWithScrollControl(targetUrl, true);
  }, [navigateWithScrollControl]);

  // Return to Homepage
  const handleGoHome = () => {
    delete (window as any).__PRELOADED_ARTICLE__;
    setArticleError(null);
    setCurrentArticle(null);
    setLoadingArticle(false);
    setSelectedCategory('all');
    setCategoryDistrict('all');
    setSearchQuery('');
    navigateWithScrollControl('/', true);
  };

  // Open Batmya Vibhag (News Departments Hub)
  const handleOpenBatmyaVibhag = () => {
    setCurrentArticle(null);
    setSelectedCategory('all');
    setCategoryDistrict('all');
    setSearchQuery('');
    navigateWithScrollControl('/#batmya-vibhag', true);
  };

  // Open Admin Dashboard
  const handleOpenAdmin = () => {
    if (typeof window !== 'undefined' && !isAdminPath(window.location.pathname, window.location.hash)) {
      preAdminUrlRef.current = window.location.pathname + window.location.search + window.location.hash;
      navigateWithScrollControl('/admin', false);
    }
    setIsAdminOpen(true);
  };

  // Close Admin Dashboard
  const handleCloseAdmin = () => {
    setIsAdminOpen(false);
    if (typeof window !== 'undefined' && isAdminPath(window.location.pathname, window.location.hash)) {
      const target = preAdminUrlRef.current && !isAdminPath(preAdminUrlRef.current) ? preAdminUrlRef.current : '/';
      window.history.pushState(null, '', target);
    }
  };

  // Strictly filter only Active / Published news for public viewing
  const publicArticles = allArticles.filter((a) => a.is_published === 1);
  const breakingArticles = publicArticles.filter((a) => a.is_breaking === 1);
  const featuredArticles = publicArticles.filter((a) => a.is_featured === 1);
  const heroMainArticle = featuredArticles[0] || publicArticles[0];
  const defaultFeaturedSides = featuredArticles.filter((a) => a.id !== heroMainArticle?.id).slice(0, 3);
  const heroMainTime = heroMainArticle?.published_at ? new Date(heroMainArticle.published_at).getTime() : 0;
  const newerFreshArticles = publicArticles
    .filter((a) => {
      if (a.id === heroMainArticle?.id) return false;
      if (defaultFeaturedSides.some((f) => f.id === a.id)) return false;
      const artTime = a.published_at ? new Date(a.published_at).getTime() : 0;
      return artTime > heroMainTime;
    })
    .slice(0, 2);
  const heroSideArticles = newerFreshArticles.length > 0
    ? [...newerFreshArticles, ...defaultFeaturedSides].slice(0, 3)
    : defaultFeaturedSides.length >= 2
    ? defaultFeaturedSides
    : publicArticles.filter((a) => a.id !== heroMainArticle?.id).slice(0, 3);

  // Category specific slices
  const maharashtraArticles = publicArticles.filter((a) => a.category_slug === 'maharashtra' || a.district !== 'महाराष्ट्र');
  const politicsArticles = publicArticles.filter((a) => a.category_slug === 'politics');
  const crimeArticles = publicArticles.filter((a) => a.category_slug === 'crime');
  const sportsArticles = publicArticles.filter((a) => a.category_slug === 'sports');
  const entertainmentArticles = publicArticles.filter((a) => a.category_slug === 'entertainment');
  const businessArticles = publicArticles.filter((a) => a.category_slug === 'business' || a.category_slug === 'technology');
  const agriArticles = publicArticles.filter((a) => a.category_slug === 'agriculture' || a.category_slug === 'education');
  const indiaArticles = publicArticles.filter((a) => a.category_slug === 'india');

  // Search Results
  const searchResults = searchQuery.trim()
    ? publicArticles.filter((a) => {
        const q = searchQuery.toLowerCase().trim();
        return (
          (a.title_mr || '').toLowerCase().includes(q) ||
          (a.title_en || '').toLowerCase().includes(q) ||
          (a.description_mr || '').toLowerCase().includes(q) ||
          (a.description_en || '').toLowerCase().includes(q) ||
          (a.district && a.district.toLowerCase().includes(q)) ||
          (a.tags && a.tags.toLowerCase().includes(q))
        );
      })
    : [];

  // Filter by selected single category + district
  const categoryArticles = selectedCategory !== 'all'
    ? publicArticles.filter((a) => {
        if (a.category_slug !== selectedCategory) return false;
        if (categoryDistrict !== 'all' && a.district !== categoryDistrict) return false;
        return true;
      })
    : [];

  const topAd = adsEnabled ? ads.find((a) => a.placement === 'top_banner') : undefined;
  const sidebarAd = adsEnabled ? ads.find((a) => a.placement === 'sidebar') : undefined;
  const isArticlePathRoute = typeof window !== 'undefined' && Boolean(extractArticleSlug(window.location.pathname, window.location.search, window.location.hash));

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#101318] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      
      {/* 1. Header with official logo, navigation, search, and switches */}
      <Header
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={handleSelectCategory}
        lang={lang}
        onToggleLang={toggleLanguage}
        theme={theme}
        onToggleTheme={toggleTheme}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          if (isAdminOpen) return;
          setSearchQuery(q);
          if (q.trim() !== '') {
            setCurrentArticle(null);
            setLoadingArticle(false);
            if (typeof window !== 'undefined' && extractArticleSlug(window.location.pathname, window.location.search, window.location.hash)) {
              window.history.pushState(null, '', '/');
            }
          }
        }}
        onOpenAdmin={handleOpenAdmin}
        onGoHome={handleGoHome}
        onOpenBatmyaVibhag={handleOpenBatmyaVibhag}
      />

      {/* 2. Live News Breaking Ticker */}
      {breakingArticles.length > 0 && (
        <BreakingTicker
          breakingArticles={breakingArticles}
          lang={lang}
          onSelectArticle={handleSelectArticle}
        />
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 w-full">
        
        {/* View Mode 1: Single Article Page */}
        {currentArticle && (
          <>
            <ArticleView
              article={currentArticle}
              relatedArticles={relatedArticles}
              lang={lang}
              onBack={handleGoHome}
              onSelectArticle={handleSelectArticle}
              onViewCountIncrement={handleViewCountIncrement}
              ads={adsEnabled ? ads : []}
              adsEnabled={adsEnabled}
              adsReady={settingsLoaded}
            />
            {/* Every page includes Batmya Vibhag, Video Bulletins & Newsletter */}
            <BatmyaVibhagSection
              categories={categories}
              articles={publicArticles}
              lang={lang}
              onSelectCategory={handleSelectCategory}
            />
            <VideoNewsSection lang={lang} />
            <NewsletterSection lang={lang} />
          </>
        )}

        {/* View Mode 1b: Loading Shared / Direct Article */}
        {loadingArticle && !currentArticle && isArticlePathRoute && (
          <div className="py-24 text-center max-w-md mx-auto">
            <Loader2 className="w-10 h-10 animate-spin text-[#ED1018] mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">
              {lang === 'mr' ? 'बातमी लोड होत आहे...' : 'Loading Article...'}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              {lang === 'mr' ? 'कृपया प्रतीक्षा करा, बातमी उघडत आहे.' : 'Please wait a moment.'}
            </p>
          </div>
        )}

        {/* View Mode 1c: Article Load Error (Network/Server Failure) */}
        {!loadingArticle && !currentArticle && articleError && isArticlePathRoute && (
          <div className="py-16 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
              {lang === 'mr' ? 'बातमी लोड करताना अडचण आली' : 'Unable to Load Article'}
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mb-6 text-sm">{articleError}</p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => {
                  setLoadingArticle(true);
                  setArticleError(null);
                  loadPortalData();
                }}
                className="px-5 py-2.5 rounded-lg bg-[#ED1018] hover:bg-red-700 text-white font-bold text-sm shadow-md transition inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{lang === 'mr' ? 'पुन्हा प्रयत्न करा' : 'Retry'}</span>
              </button>
              <button
                onClick={handleGoHome}
                className="px-5 py-2.5 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-sm shadow-md transition cursor-pointer"
              >
                {lang === 'mr' ? 'मुख्यपृष्ठावर जा' : 'Back to Home'}
              </button>
            </div>
          </div>
        )}

        {/* View Mode 1d: Article Route Requested but Not Found */}
        {!loadingArticle && !currentArticle && !articleError && isArticlePathRoute && (
          <div className="py-16 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-950/60 text-[#ED1018] flex items-center justify-center">
              <Newspaper className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
              बातमी सापडली नाही (Article Not Found)
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mb-6 text-sm">
              आपण शोधत असलेली बातमी उपलब्ध नाही किंवा हलवली गेली आहे.
            </p>
            <button
              onClick={handleGoHome}
              className="px-6 py-2.5 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-sm shadow-md transition cursor-pointer"
            >
              मुख्यपृष्ठावर जा (Back to Home)
            </button>
          </div>
        )}

        {/* Portal Feed Loading / Error / Empty States */}
        {!currentArticle && !isArticlePathRoute && loadingNews && publicArticles.length === 0 && !portalError && (
          <div className="py-24 text-center max-w-md mx-auto">
            <Loader2 className="w-10 h-10 animate-spin text-[#0737A5] mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">
              {lang === 'mr' ? 'ताज्या बातम्या लोड होत आहेत...' : 'Loading Latest News...'}
            </h3>
          </div>
        )}

        {!currentArticle && !isArticlePathRoute && portalError && publicArticles.length === 0 && (
          <div className="py-16 text-center max-w-lg mx-auto my-8 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
            <AlertCircle className="w-10 h-10 text-[#ED1018] mx-auto mb-3" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
              {lang === 'mr' ? 'डेटाबेसशी संपर्क होऊ शकला नाही' : 'Failed to Load News Feed'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">{portalError}</p>
            <button
              onClick={() => {
                setLoadingNews(true);
                setPortalError(null);
                loadPortalData();
              }}
              className="px-6 py-2.5 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{lang === 'mr' ? 'पुन्हा प्रयत्न करा' : 'Retry'}</span>
            </button>
          </div>
        )}

        {!currentArticle && !isArticlePathRoute && !loadingNews && !portalError && publicArticles.length === 0 && (
          <div className="py-16 text-center max-w-lg mx-auto my-8 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
            <Newspaper className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
              {lang === 'mr' ? 'सध्या कोणत्याही बातम्या उपलब्ध नाहीत' : 'No Published Articles Yet'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
              {lang === 'mr' ? 'लवकरच ताज्या घडामोडी प्रसिद्ध केल्या जातील.' : 'Check back shortly for breaking news updates.'}
            </p>
            <button
              onClick={() => {
                setLoadingNews(true);
                loadPortalData();
              }}
              className="px-5 py-2 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{lang === 'mr' ? 'रिफ्रेश करा' : 'Refresh'}</span>
            </button>
          </div>
        )}

        {/* View Mode 2: Search Results */}
        {!currentArticle && searchQuery.trim() !== '' && (
          <div className="my-8">
            <div className="flex items-center justify-between pb-3 mb-6 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Search className="w-5 h-5 text-[#0737A5]" />
                <h2 className="text-xl sm:text-2xl font-black">
                  {t.searchResultsFor} "{searchQuery}"
                </h2>
              </div>
              <button
                onClick={() => setSearchQuery('')}
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 transition flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear Search</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column (8 cols): Search Results */}
              <div className="lg:col-span-8">
                {searchResults.length === 0 ? (
                  <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-500 text-sm mb-3">{t.noNewsFound}</p>
                    <button
                      onClick={() => setSearchQuery('')}
                      className="px-4 py-2 rounded-lg bg-[#0737A5] text-white text-xs font-bold cursor-pointer"
                    >
                      {t.allNews}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {searchResults.map((art) => (
                      <NewsCard
                        key={art.id}
                        article={art}
                        lang={lang}
                        onSelect={handleSelectArticle}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column (4 cols): Most Read & Sidebar */}
              <div className="lg:col-span-4 space-y-6">
                <MostReadSection
                  articles={publicArticles}
                  lang={lang}
                  onSelectArticle={handleSelectArticle}
                />
                {sidebarAd && (
                  <div className="rounded-xl overflow-hidden shadow-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <a
                      href={sidebarAd.target_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackAdClick(sidebarAd.id)}
                      className="block relative group"
                    >
                      <img
                        src={sidebarAd.image_url}
                        alt={sidebarAd.title}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackApplied) return;
                          img.dataset.fallbackApplied = '1';
                          img.src = '/logo.png';
                        }}
                        className="w-full h-48 object-cover"
                      />
                      <span className="absolute top-2 right-2 bg-black/60 text-white text-[9px] uppercase px-1.5 py-0.5 rounded">
                        {t.advertisement}
                      </span>
                    </a>
                  </div>
                )}
              </div>
            </div>

            <BatmyaVibhagSection
              categories={categories}
              articles={publicArticles}
              lang={lang}
              onSelectCategory={handleSelectCategory}
            />
            <VideoNewsSection lang={lang} />
            <NewsletterSection lang={lang} />
          </div>
        )}

        {/* View Mode 3: Specific Category Feed (Rich Page Layout) */}
        {!currentArticle && !isArticlePathRoute && searchQuery.trim() === '' && selectedCategory !== 'all' && !(loadingNews && publicArticles.length === 0) && (
          <div className="my-8">
            {/* Category Header Banner */}
            <div className="p-6 rounded-2xl bg-gradient-to-r from-blue-900 via-[#0737A5] to-blue-800 text-white shadow-md mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300 mb-1 inline-block">
                  {lang === 'mr' ? 'लोकशाही वृत्त विभाग' : 'News Beat'}
                </span>
                <h1 className="text-2xl sm:text-4xl font-black">
                  {(lang === 'mr' 
                    ? categories.find(c => c.slug === selectedCategory)?.name_mr 
                    : categories.find(c => c.slug === selectedCategory)?.name_en) || selectedCategory}
                </h1>
                <p className="text-xs text-blue-100 mt-1">
                  {categoryArticles.length} {lang === 'mr' ? 'महत्त्वाच्या बातम्या उपलब्ध' : 'Verified stories available'}
                </p>
              </div>

              <button
                onClick={handleGoHome}
                className="self-start sm:self-auto px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer backdrop-blur-xs"
              >
                <span>← {t.backToHome}</span>
              </button>
            </div>

            {/* Optional District Filter Tabs on Category page */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-3 mb-6">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1 shrink-0">
                <MapPin className="w-3.5 h-3.5 text-red-500" />
                <span>{lang === 'mr' ? 'जिल्हा:' : 'District:'}</span>
              </span>
              {MAHARASHTRA_DISTRICTS.slice(0, 8).map((dist) => {
                const isSelected = categoryDistrict === dist.id;
                const label = lang === 'mr' ? dist.name_mr : dist.name_en;
                return (
                  <button
                    key={dist.id}
                    onClick={() => setCategoryDistrict(dist.id)}
                    className={`px-3 py-1 text-xs font-bold rounded-full transition whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#0737A5] text-white shadow-xs ring-2 ring-blue-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Two-Column Layout: Left (Articles) & Right (Sidebar with Most Read) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8">
                {categoryArticles.length === 0 ? (
                  <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-500 text-sm mb-4">{t.noNewsFound}</p>
                    <button
                      onClick={() => setCategoryDistrict('all')}
                      className="px-4 py-2 rounded-lg bg-[#0737A5] text-white text-xs font-bold cursor-pointer"
                    >
                      {lang === 'mr' ? 'सर्व जिल्हे दाखवा' : 'Show All Districts'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Lead story if available */}
                    {categoryArticles[0] && (
                      <NewsCard
                        article={categoryArticles[0]}
                        lang={lang}
                        onSelect={handleSelectArticle}
                        variant="horizontal"
                      />
                    )}
                    {/* Grid of remaining stories */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                      {categoryArticles.slice(1).map((art) => (
                        <NewsCard
                          key={art.id}
                          article={art}
                          lang={lang}
                          onSelect={handleSelectArticle}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Sidebar: Most Read, Ad, Newsroom */}
              <div className="lg:col-span-4 space-y-6">
                <MostReadSection
                  articles={publicArticles}
                  lang={lang}
                  onSelectArticle={handleSelectArticle}
                />

                {sidebarAd && (
                  <div className="rounded-xl overflow-hidden shadow-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <a
                      href={sidebarAd.target_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackAdClick(sidebarAd.id)}
                      className="block relative group"
                    >
                      <img
                        src={sidebarAd.image_url}
                        alt={sidebarAd.title}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackApplied) return;
                          img.dataset.fallbackApplied = '1';
                          img.src = '/logo.png';
                        }}
                        className="w-full h-48 object-cover"
                      />
                      <span className="absolute top-2 right-2 bg-black/60 text-white text-[9px] uppercase px-1.5 py-0.5 rounded">
                        {t.advertisement}
                      </span>
                    </a>
                  </div>
                )}

                <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-900 to-[#0737A5] text-white space-y-3 shadow-md">
                  <div className="flex items-center gap-2">
                    <Newspaper className="w-5 h-5 text-amber-300" />
                    <h4 className="font-bold text-sm">बातमी द्या, आवाज व्हा!</h4>
                  </div>
                  <p className="text-xs text-blue-100 leading-relaxed">
                    {lang === 'mr'
                      ? 'आपल्या परिसरातील अन्याय, विकासकामे किंवा महत्त्वाची बातमी आमच्या संपादकीय कक्षास थेट पाठवा.'
                      : 'Report news tips, investigative insights, or public grievances directly to our 24x7 newsroom desk.'}
                  </p>
                  <a
                    href="mailto:Lokshahilivenews@gmail.com"
                    className="inline-block px-3.5 py-1.5 rounded-lg bg-white text-[#0737A5] hover:bg-blue-50 font-bold text-xs transition"
                  >
                    Lokshahilivenews@gmail.com
                  </a>
                </div>
              </div>
            </div>

            {/* Batmya Vibhag (News Departments Directory) on Category Page */}
            <BatmyaVibhagSection
              categories={categories}
              articles={publicArticles}
              lang={lang}
              onSelectCategory={handleSelectCategory}
            />

            {/* Video Bulletins & Newsletter on Category Page */}
            <VideoNewsSection lang={lang} />
            <NewsletterSection lang={lang} />
          </div>
        )}

        {/* View Mode 4: Complete Homepage */}
        {!currentArticle && !isArticlePathRoute && searchQuery.trim() === '' && selectedCategory === 'all' && publicArticles.length > 0 && (
          <>
            {/* A. Hero Section (7:5 Split) */}
            {heroMainArticle && (
              <HeroFeatured
                mainArticle={heroMainArticle}
                sideArticles={heroSideArticles}
                lang={lang}
                onSelectArticle={handleSelectArticle}
              />
            )}

            {/* Top Advertisement Banner */}
            {topAd && (
              <div className="my-6 rounded-xl overflow-hidden shadow-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <a
                  href={topAd.target_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackAdClick(topAd.id)}
                  className="block relative group"
                >
                  <img
                    src={topAd.image_url}
                    alt={topAd.title}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied) return;
                      img.dataset.fallbackApplied = '1';
                      img.src = '/logo.png';
                    }}
                    className="w-full h-24 sm:h-32 object-cover"
                  />
                  <span className="absolute top-2 right-2 bg-black/60 text-white text-[9px] uppercase px-1.5 py-0.5 rounded">
                    {t.advertisement}
                  </span>
                </a>
              </div>
            )}

            {/* C. Maharashtra District-wise News Section */}
            <MaharashtraSection
              articles={maharashtraArticles.length > 0 ? maharashtraArticles : publicArticles}
              lang={lang}
              onSelectArticle={handleSelectArticle}
            />

            {/* Homepage Two-Column Layout: Left (Main Feeds) & Right (Sidebar) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 my-8">
              
              {/* Left Column (8 columns): Categorized News Blocks */}
              <div className="lg:col-span-8 space-y-10">
                
                {/* B. Latest News Feed */}
                <div>
                  <div className="flex items-center justify-between pb-3 mb-6 border-b-2 border-[#ED1018]">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-6 bg-[#ED1018] rounded-xs"></span>
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100">
                        {t.latestNews}
                      </h2>
                    </div>
                  </div>
                  <div className="space-y-4">
                    {publicArticles.slice(0, 6).map((art) => (
                      <NewsCard
                        key={art.id}
                        article={art}
                        lang={lang}
                        onSelect={handleSelectArticle}
                        variant="horizontal"
                      />
                    ))}
                  </div>
                </div>

                {/* E. Political News */}
                {politicsArticles.length > 0 && (
                  <CategorySection
                    title={t.politicsNews}
                    categorySlug="politics"
                    articles={politicsArticles}
                    lang={lang}
                    onSelectArticle={handleSelectArticle}
                    onViewAll={handleSelectCategory}
                    accentColor="#0737A5"
                    layout="grid"
                  />
                )}

                {/* Crime News Section (गुन्हेगारी आणि विशेष तपास) */}
                {crimeArticles.length > 0 && (
                  <CategorySection
                    title={t.crimeNews || (lang === 'mr' ? 'गुन्हेगारी आणि विशेष तपास' : 'Crime & Investigation')}
                    categorySlug="crime"
                    articles={crimeArticles}
                    lang={lang}
                    onSelectArticle={handleSelectArticle}
                    onViewAll={handleSelectCategory}
                    accentColor="#DC2626"
                    layout="grid"
                  />
                )}

                {/* D. India News */}
                {indiaArticles.length > 0 && (
                  <CategorySection
                    title={t.indiaNews}
                    categorySlug="india"
                    articles={indiaArticles}
                    lang={lang}
                    onSelectArticle={handleSelectArticle}
                    onViewAll={handleSelectCategory}
                    accentColor="#ED1018"
                    layout="grid"
                  />
                )}

                {/* H. Business & Technology */}
                {businessArticles.length > 0 && (
                  <CategorySection
                    title={t.businessTech}
                    categorySlug="business"
                    articles={businessArticles}
                    lang={lang}
                    onSelectArticle={handleSelectArticle}
                    onViewAll={handleSelectCategory}
                    accentColor="#0284C7"
                    layout="lead-and-list"
                  />
                )}

                {/* I. Agriculture & Education */}
                {agriArticles.length > 0 && (
                  <CategorySection
                    title={t.agriEducation}
                    categorySlug="agriculture"
                    articles={agriArticles}
                    lang={lang}
                    onSelectArticle={handleSelectArticle}
                    onViewAll={handleSelectCategory}
                    accentColor="#059669"
                    layout="grid"
                  />
                )}

                {/* G. Sports News */}
                {sportsArticles.length > 0 && (
                  <CategorySection
                    title={t.sportsNews}
                    categorySlug="sports"
                    articles={sportsArticles}
                    lang={lang}
                    onSelectArticle={handleSelectArticle}
                    onViewAll={handleSelectCategory}
                    accentColor="#EA580C"
                    layout="grid"
                  />
                )}

                {/* F. Entertainment News */}
                {entertainmentArticles.length > 0 && (
                  <CategorySection
                    title={t.entertainmentNews}
                    categorySlug="entertainment"
                    articles={entertainmentArticles}
                    lang={lang}
                    onSelectArticle={handleSelectArticle}
                    onViewAll={handleSelectCategory}
                    accentColor="#9333EA"
                    layout="grid"
                  />
                )}

                {/* Dynamic Sections for Additional / Custom Categories (Health, Weather, Admin-Created Beats) */}
                {categories
                  .filter(
                    (cat) =>
                      !['maharashtra', 'politics', 'crime', 'india', 'business', 'technology', 'agriculture', 'education', 'sports', 'entertainment'].includes(cat.slug) &&
                      publicArticles.some((a) => a.category_slug === cat.slug)
                  )
                  .map((cat) => (
                    <CategorySection
                      key={cat.slug}
                      title={lang === 'mr' ? cat.name_mr : cat.name_en}
                      categorySlug={cat.slug}
                      articles={publicArticles.filter((a) => a.category_slug === cat.slug)}
                      lang={lang}
                      onSelectArticle={handleSelectArticle}
                      onViewAll={handleSelectCategory}
                      accentColor="#0737A5"
                      layout="grid"
                    />
                  ))}
              </div>

              {/* Right Sidebar (4 columns) */}
              <div className="lg:col-span-4 space-y-6">
                
                {/* J. Most Read News ranking */}
                <MostReadSection
                  articles={publicArticles}
                  lang={lang}
                  onSelectArticle={handleSelectArticle}
                />

                {/* Sidebar Ad Placement */}
                {sidebarAd && (
                  <div className="rounded-xl overflow-hidden shadow-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <a
                      href={sidebarAd.target_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackAdClick(sidebarAd.id)}
                      className="block relative group"
                    >
                      <img
                        src={sidebarAd.image_url}
                        alt={sidebarAd.title}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackApplied) return;
                          img.dataset.fallbackApplied = '1';
                          img.src = '/logo.png';
                        }}
                        className="w-full h-48 object-cover"
                      />
                      <span className="absolute top-2 right-2 bg-black/60 text-white text-[9px] uppercase px-1.5 py-0.5 rounded">
                        {t.advertisement}
                      </span>
                    </a>
                  </div>
                )}

                {/* Editorial Callout Card */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-900 to-[#0737A5] text-white space-y-3 shadow-md">
                  <div className="flex items-center gap-2">
                    <Newspaper className="w-5 h-5 text-amber-300" />
                    <h4 className="font-bold text-sm">बातमी द्या, आवाज व्हा!</h4>
                  </div>
                  <p className="text-xs text-blue-100 leading-relaxed">
                    {lang === 'mr'
                      ? 'आपल्या परिसरातील अन्याय, विकासकामे किंवा महत्त्वाची बातमी आमच्या संपादकीय कक्षास थेट पाठवा.'
                      : 'Report news tips, investigative insights, or public grievances directly to our 24x7 newsroom desk.'}
                  </p>
                  <a
                    href="mailto:Lokshahilivenews@gmail.com"
                    className="inline-block px-3.5 py-1.5 rounded-lg bg-white text-[#0737A5] hover:bg-blue-50 font-bold text-xs transition"
                  >
                    Lokshahilivenews@gmail.com
                  </a>
                </div>
              </div>
            </div>

            {/* बातम्या विभाग - Complete News Beats Directory */}
            <BatmyaVibhagSection
              categories={categories}
              articles={publicArticles}
              lang={lang}
              onSelectCategory={handleSelectCategory}
            />

            {/* K. Video News Bulletins Section */}
            <VideoNewsSection lang={lang} />

            {/* L. Newsletter Subscription Section */}
            <NewsletterSection lang={lang} />
          </>
        )}
      </main>

      {/* 9. Multi-Column Footer */}
      <Footer
        categories={categories}
        lang={lang}
        onSelectCategory={handleSelectCategory}
        onGoHome={handleGoHome}
        onOpenAdmin={handleOpenAdmin}
      />

      {/* 7. Admin Editorial Dashboard Modal */}
      {isAdminOpen && (
        <AdminDashboard
          categories={categories}
          lang={lang}
          onClose={handleCloseAdmin}
          onNewsUpdated={loadPortalData}
        />
      )}
    </div>
  );
}
