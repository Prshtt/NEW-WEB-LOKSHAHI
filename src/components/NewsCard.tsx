import React from 'react';
import { Eye, Clock, MapPin, ArrowRight } from 'lucide-react';
import { NewsArticle, Language } from '../types';
import { formatNewsDate } from '../utils/newsUtils';
import { getT } from '../i18n/translations';
import { getCleanArticleUrl } from '../services/shareService';

interface NewsCardProps {
  article: NewsArticle;
  lang: Language;
  onSelect: (article: NewsArticle) => void;
  variant?: 'vertical' | 'horizontal' | 'compact';
}

const FALLBACK_NEWS_IMAGE =
  'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80';

function safeImgSrc(src?: string): string {
  if (!src || /^blob:/i.test(src.trim())) return FALLBACK_NEWS_IMAGE;
  return src;
}

function handleImgError(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = '1';
  img.src = FALLBACK_NEWS_IMAGE;
}

export const NewsCard: React.FC<NewsCardProps> = ({
  article,
  lang,
  onSelect,
  variant = 'vertical',
}) => {
  const t = getT(lang);
  const [isLoaded, setIsLoaded] = React.useState(false);
  const title = lang === 'mr' ? article.title_mr : article.title_en;
  const description = lang === 'mr' ? article.description_mr : article.description_en;
  const categoryName = lang === 'mr' 
    ? (article.category_name_mr || article.category_slug) 
    : (article.category_name_en || article.category_slug);
  const imgSrc = safeImgSrc(article.featured_image);
  const articleUrl = getCleanArticleUrl(article);

  if (variant === 'compact') {
    return (
      <a 
        href={articleUrl}
        onClick={(e) => { e.preventDefault(); onSelect(article); }}
        className="group flex items-start gap-3 p-2.5 rounded-lg bg-white dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 hover:border-[#0737A5] dark:hover:border-blue-500 cursor-pointer transition shadow-2xs block"
      >
        <div className="relative w-20 h-16 shrink-0 rounded overflow-hidden bg-slate-200 dark:bg-slate-700">
          <img
            src={imgSrc}
            alt={title}
            onError={handleImgError}
            onLoad={() => setIsLoaded(true)}
            className={`w-full h-full object-cover group-hover:scale-105 transition duration-300 ${isLoaded ? 'blur-0 opacity-100' : 'blur-sm opacity-60 scale-105'}`}
            loading="lazy"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase text-[#0737A5] dark:text-blue-400">
              {categoryName}
            </span>
            <span className="text-[10px] text-slate-400">
              {formatNewsDate(article.published_at, lang)}
            </span>
          </div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-[#0737A5] dark:group-hover:text-blue-400 transition leading-snug">
            {title}
          </h4>
        </div>
      </a>
    );
  }

  if (variant === 'horizontal') {
    return (
      <a
        href={articleUrl}
        onClick={(e) => { e.preventDefault(); onSelect(article); }}
        className="group flex flex-col sm:flex-row gap-4 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0737A5] dark:hover:border-blue-500 hover:shadow-md cursor-pointer transition block"
      >
        <div className="sm:w-1/3 aspect-16/10 rounded-lg overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800 relative">
          <img
            src={imgSrc}
            alt={title}
            onError={handleImgError}
            onLoad={() => setIsLoaded(true)}
            className={`w-full h-full object-cover group-hover:scale-105 transition duration-500 ${isLoaded ? 'blur-0 opacity-100' : 'blur-sm opacity-60 scale-105'}`}
            loading="lazy"
          />
          {article.district && article.district !== 'महाराष्ट्र' && (
            <span className="absolute bottom-2 left-2 bg-black/70 backdrop-blur-xs text-white text-[10px] px-2 py-0.5 rounded flex items-center gap-1 font-medium">
              <MapPin className="w-2.5 h-2.5 text-red-400" />
              {article.district}
            </span>
          )}
        </div>
        <div className="flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 dark:bg-blue-950/70 text-[#0737A5] dark:text-blue-300">
                {categoryName}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatNewsDate(article.published_at, lang)}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0737A5] dark:group-hover:text-blue-400 transition line-clamp-2 leading-snug mb-2">
              {title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
              {description}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              <span>{(article.views_count || 0).toLocaleString()} {t.views}</span>
            </span>
            <span className="font-semibold text-[#0737A5] dark:text-blue-400 flex items-center gap-1 group-hover:translate-x-0.5 transition">
              {t.readMore} <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </a>
    );
  }

  // Vertical card (default)
  return (
    <a
      href={articleUrl}
      onClick={(e) => { e.preventDefault(); onSelect(article); }}
      className="group flex flex-col rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0737A5] dark:hover:border-blue-500 hover:shadow-lg transition-all duration-300 cursor-pointer block"
    >
      <div className="relative aspect-16/10 overflow-hidden bg-slate-200 dark:bg-slate-800">
        <img
          src={imgSrc}
          alt={title}
          onError={handleImgError}
          onLoad={() => setIsLoaded(true)}
          className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${isLoaded ? 'blur-0 opacity-100' : 'blur-sm opacity-60 scale-105'}`}
          loading="lazy"
        />
        <div className="absolute top-2 left-2 flex gap-1">
          <span className="bg-[#0737A5] text-white text-[11px] font-bold px-2.5 py-0.5 rounded shadow-xs">
            {categoryName}
          </span>
          {article.is_breaking === 1 && (
            <span className="bg-[#ED1018] text-white text-[11px] font-bold px-2 py-0.5 rounded shadow-xs animate-pulse">
              LIVE
            </span>
          )}
        </div>
        {article.district && article.district !== 'महाराष्ट्र' && (
          <span className="absolute bottom-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[10px] px-2 py-0.5 rounded flex items-center gap-1 font-medium">
            <MapPin className="w-2.5 h-2.5 text-red-400" />
            {article.district}
          </span>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatNewsDate(article.published_at, lang)}</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0737A5] dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug mb-2">
            {title}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {description}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <Eye className="w-3.5 h-3.5" />
            <span>{(article.views_count || 0).toLocaleString()}</span>
          </span>
          <span className="font-semibold text-[#0737A5] dark:text-blue-400 flex items-center gap-1 group-hover:translate-x-1 transition">
            {t.readMore} <ArrowRight className="w-3 h-3" />
          </span>
        </div>
      </div>
    </a>
  );
};
