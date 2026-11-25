import React from 'react';
import { ArrowRight } from 'lucide-react';
import { NewsArticle, Language } from '../types';
import { NewsCard } from './NewsCard';
import { getT } from '../i18n/translations';

interface CategorySectionProps {
  title: string;
  categorySlug: string;
  articles: NewsArticle[];
  lang: Language;
  onSelectArticle: (article: NewsArticle) => void;
  onViewAll?: (slug: string) => void;
  accentColor?: string;
  layout?: 'grid' | 'lead-and-list';
}

export const CategorySection: React.FC<CategorySectionProps> = ({
  title,
  categorySlug,
  articles,
  lang,
  onSelectArticle,
  onViewAll,
  accentColor = '#0737A5',
  layout = 'grid',
}) => {
  const t = getT(lang);

  if (!articles || articles.length === 0) return null;

  const leadArticle = articles[0];
  const listArticles = articles.slice(1, 4);

  return (
    <section className="my-10">
      {/* Section Header */}
      <div className="flex items-center justify-between pb-3 mb-6 border-b-2 border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <span 
            className="w-2.5 h-6 rounded-xs"
            style={{ backgroundColor: accentColor }}
          ></span>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100">
            {title}
          </h2>
        </div>

        {onViewAll && (
          <button
            onClick={() => onViewAll(categorySlug)}
            className="text-xs font-bold flex items-center gap-1 text-[#0737A5] dark:text-blue-400 hover:text-[#ED1018] dark:hover:text-red-400 transition"
          >
            <span>{lang === 'mr' ? 'अधिक पहा' : 'View More'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {layout === 'lead-and-list' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <NewsCard
              article={leadArticle}
              lang={lang}
              onSelect={onSelectArticle}
              variant="vertical"
            />
          </div>
          <div className="lg:col-span-5 space-y-3 flex flex-col justify-between">
            {listArticles.map((art) => (
              <NewsCard
                key={art.id}
                article={art}
                lang={lang}
                onSelect={onSelectArticle}
                variant="compact"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {articles.slice(0, 3).map((article) => (
            <NewsCard
              key={article.id}
              article={article}
              lang={lang}
              onSelect={onSelectArticle}
            />
          ))}
        </div>
      )}
    </section>
  );
};
