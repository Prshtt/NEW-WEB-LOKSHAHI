import React from 'react';
import { Clock, Eye, Sparkles, TrendingUp, Flame } from 'lucide-react';
import { NewsArticle, Language } from '../types';
import { formatNewsDate } from '../utils/newsUtils';
import { getT } from '../i18n/translations';

interface HeroFeaturedProps {
  mainArticle: NewsArticle;
  sideArticles: NewsArticle[];
  lang: Language;
  onSelectArticle: (article: NewsArticle) => void;
}

const FALLBACK_HERO_IMAGE =
  'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80';

function safeHeroImgSrc(src?: string): string {
  if (!src || /^blob:/i.test(src.trim())) return FALLBACK_HERO_IMAGE;
  return src;
}

function handleHeroImgError(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = '1';
  img.src = FALLBACK_HERO_IMAGE;
}

export const HeroFeatured: React.FC<HeroFeaturedProps> = ({
  mainArticle,
  sideArticles,
  lang,
  onSelectArticle,
}) => {
  const t = getT(lang);

  if (!mainArticle) return null;

  const mainTitle = lang === 'mr' ? mainArticle.title_mr : mainArticle.title_en;
  const mainDesc = lang === 'mr' ? mainArticle.description_mr : mainArticle.description_en;
  const mainCat = lang === 'mr' 
    ? (mainArticle.category_name_mr || mainArticle.category_slug) 
    : (mainArticle.category_name_en || mainArticle.category_slug);

  return (
    <section className="my-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Large Hero Card (7 columns) */}
        <div
          onClick={() => onSelectArticle(mainArticle)}
          className="lg:col-span-7 group cursor-pointer relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md flex flex-col justify-end min-h-[360px] sm:min-h-[460px]"
        >
          {/* Background Image with Dark Vignette */}
          <img
            src={safeHeroImgSrc(mainArticle.featured_image)}
            alt={mainTitle}
            onError={handleHeroImgError}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 brightness-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent"></div>

          {/* Hero Content Overlay */}
          <div className="relative z-10 p-5 sm:p-8 text-white space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[#ED1018] text-white text-xs font-black uppercase tracking-wider px-3 py-1 rounded-sm shadow-md flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 fill-white" />
                {t.featuredNews}
              </span>
              <span className="bg-[#0737A5] text-white text-xs font-semibold px-2.5 py-1 rounded-sm">
                {mainCat}
              </span>
              <span className="text-xs text-slate-300 flex items-center gap-1 ml-auto">
                <Clock className="w-3.5 h-3.5" />
                {formatNewsDate(mainArticle.published_at, lang)}
              </span>
            </div>

            <h1 className="text-xl sm:text-3xl font-extrabold text-white leading-tight sm:leading-snug group-hover:text-amber-300 transition-colors">
              {mainTitle}
            </h1>

            <p className="text-sm sm:text-base text-slate-200 line-clamp-2 sm:line-clamp-3 leading-relaxed">
              {mainDesc}
            </p>

            <div className="pt-2 flex items-center justify-between text-xs text-slate-300">
              <span>{mainArticle.author_name}</span>
              <span className="flex items-center gap-1">
                <Eye className="w-4 h-4" />
                <span>{(mainArticle.views_count || 0).toLocaleString()} {t.views}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Beside it: 3 Smaller News Cards (5 columns) */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#ED1018]" />
              <span>{lang === 'mr' ? 'विशेष वृत्तांत' : 'Top Highlights'}</span>
            </h2>
          </div>

          <div className="space-y-3 flex-1 flex flex-col justify-between">
            {sideArticles.slice(0, 3).map((article) => {
              const title = lang === 'mr' ? article.title_mr : article.title_en;
              const cat = lang === 'mr' 
                ? (article.category_name_mr || article.category_slug) 
                : (article.category_name_en || article.category_slug);

              return (
                <div
                  key={article.id}
                  onClick={() => onSelectArticle(article)}
                  className="group flex gap-4 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0737A5] dark:hover:border-blue-500 hover:shadow-md cursor-pointer transition-all duration-200"
                >
                  <div className="relative w-28 sm:w-32 aspect-4/3 rounded-lg overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800">
                    <img
                      src={safeHeroImgSrc(article.featured_image)}
                      alt={title}
                      onError={handleHeroImgError}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      loading="lazy"
                    />
                  </div>
                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                      <span className="inline-block text-[11px] font-bold text-[#0737A5] dark:text-blue-400 mb-1">
                        {cat}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0737A5] dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                        {title}
                      </h3>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                      <span>{formatNewsDate(article.published_at, lang)}</span>
                      <span className="flex items-center gap-0.5">
                        <Eye className="w-3 h-3" />
                        {(article.views_count || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
