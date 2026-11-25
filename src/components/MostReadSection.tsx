import React from 'react';
import { Flame, Eye, ArrowRight } from 'lucide-react';
import { NewsArticle, Language } from '../types';
import { formatNewsDate } from '../utils/newsUtils';
import { getT } from '../i18n/translations';

interface MostReadSectionProps {
  articles: NewsArticle[];
  lang: Language;
  onSelectArticle: (article: NewsArticle) => void;
}

export const MostReadSection: React.FC<MostReadSectionProps> = ({
  articles,
  lang,
  onSelectArticle,
}) => {
  const t = getT(lang);

  // Sort by views_count descending
  const topArticles = [...articles]
    .sort((a, b) => (b.views_count || 0) - (a.views_count || 0))
    .slice(0, 5);

  if (topArticles.length === 0) return null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
      <div className="flex items-center gap-2 pb-3 mb-4 border-b-2 border-[#ED1018]">
        <div className="p-1 rounded bg-red-100 dark:bg-red-950/80 text-[#ED1018]">
          <Flame className="w-5 h-5 fill-current" />
        </div>
        <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
          {t.mostRead}
        </h3>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {topArticles.map((article, idx) => {
          const title = lang === 'mr' ? article.title_mr : article.title_en;
          const cat = lang === 'mr' 
            ? (article.category_name_mr || article.category_slug) 
            : (article.category_name_en || article.category_slug);

          return (
            <div
              key={article.id}
              onClick={() => onSelectArticle(article)}
              className="py-3.5 first:pt-0 last:pb-0 group cursor-pointer flex items-start gap-3"
            >
              {/* Ranking Number Badge */}
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center font-extrabold text-sm ${
                idx === 0 
                  ? 'bg-[#ED1018] text-white shadow-xs' 
                  : idx === 1 
                  ? 'bg-[#0737A5] text-white' 
                  : idx === 2 
                  ? 'bg-amber-500 text-white' 
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}>
                {idx + 1}
              </span>

              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0737A5] dark:text-blue-400">
                  {cat}
                </span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0737A5] dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug mt-0.5">
                  {title}
                </h4>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                  <span>{formatNewsDate(article.published_at, lang)}</span>
                  <span className="flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                    <Eye className="w-3 h-3 text-red-500" />
                    {(article.views_count || 0).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
