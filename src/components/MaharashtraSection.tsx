import React, { useState } from 'react';
import { MapPin, ChevronRight } from 'lucide-react';
import { NewsArticle, Language } from '../types';
import { MAHARASHTRA_DISTRICTS, getT } from '../i18n/translations';
import { NewsCard } from './NewsCard';

interface MaharashtraSectionProps {
  articles: NewsArticle[];
  lang: Language;
  onSelectArticle: (article: NewsArticle) => void;
  onViewAllDistrict?: (district: string) => void;
}

export const MaharashtraSection: React.FC<MaharashtraSectionProps> = ({
  articles,
  lang,
  onSelectArticle,
}) => {
  const t = getT(lang);
  const [selectedDistrict, setSelectedDistrict] = useState<string>('all');

  // Filter articles by district
  const filteredArticles = selectedDistrict === 'all'
    ? articles
    : articles.filter((a) => a.district === selectedDistrict);

  return (
    <section className="my-10 bg-gradient-to-b from-blue-50/50 to-transparent dark:from-slate-900/40 dark:to-transparent p-4 sm:p-6 rounded-2xl border border-blue-100 dark:border-slate-800">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-[#0737A5] text-white">
              <MapPin className="w-5 h-5" />
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100">
              {t.maharashtraNews}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'mr' ? 'महाराष्ट्रातील सर्व प्रमुख जिल्ह्यांतील ताज्या घडामोडी' : 'Latest district news and breaking updates from across Maharashtra'}
          </p>
        </div>

        {/* Selected count info */}
        <span className="text-xs text-[#0737A5] dark:text-blue-400 font-semibold bg-white dark:bg-slate-800 px-3 py-1.5 rounded-full border border-blue-200 dark:border-slate-700 shadow-2xs self-start sm:self-auto">
          {filteredArticles.length} {lang === 'mr' ? 'बातम्या' : 'Stories'}
        </span>
      </div>

      {/* District Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-6">
        {MAHARASHTRA_DISTRICTS.map((dist) => {
          const isSelected = selectedDistrict === dist.id;
          const label = lang === 'mr' ? dist.name_mr : dist.name_en;
          return (
            <button
              key={dist.id}
              onClick={() => setSelectedDistrict(dist.id)}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-[#0737A5] text-white shadow-sm ring-2 ring-blue-300 dark:ring-blue-800'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-[#0737A5] hover:text-[#0737A5]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Articles Grid */}
      {filteredArticles.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            {lang === 'mr' 
              ? `${selectedDistrict} जिल्ह्यासाठी सध्या कोणतीही बातमी उपलब्ध नाही.`
              : `No news currently available for ${selectedDistrict} district.`}
          </p>
          <button
            onClick={() => setSelectedDistrict('all')}
            className="mt-3 px-4 py-1.5 text-xs font-bold bg-[#0737A5] text-white rounded-md"
          >
            {lang === 'mr' ? 'सर्व जिल्हे पहा' : 'View All Districts'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredArticles.slice(0, 6).map((article) => (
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
