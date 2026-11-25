import React, { useState, useEffect } from 'react';
import { ChevronRight, ChevronLeft, Zap } from 'lucide-react';
import { NewsArticle, Language } from '../types';
import { getT } from '../i18n/translations';

interface BreakingTickerProps {
  breakingArticles: NewsArticle[];
  lang: Language;
  onSelectArticle: (article: NewsArticle) => void;
}

export const BreakingTicker: React.FC<BreakingTickerProps> = ({
  breakingArticles,
  lang,
  onSelectArticle,
}) => {
  const t = getT(lang);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (breakingArticles.length > 0 && currentIndex >= breakingArticles.length) {
      setCurrentIndex(0);
    }
  }, [breakingArticles.length, currentIndex]);

  useEffect(() => {
    if (breakingArticles.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % breakingArticles.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [breakingArticles.length]);

  if (!breakingArticles || breakingArticles.length === 0) return null;

  const safeIndex = currentIndex % breakingArticles.length;
  const current = breakingArticles[safeIndex];
  const title = lang === 'mr' ? current.title_mr : current.title_en;

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + breakingArticles.length) % breakingArticles.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % breakingArticles.length);
  };

  return (
    <div className="bg-[#ED1018] text-white shadow-xs select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
        {/* Live / Breaking Badge */}
        <div className="flex items-center gap-2 shrink-0 bg-black/25 px-2.5 py-1 rounded-sm">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white"></span>
          </span>
          <span className="font-extrabold uppercase tracking-wider text-[11px] sm:text-xs">
            {t.breakingNews}
          </span>
        </div>

        {/* Headline Link */}
        <div
          onClick={() => onSelectArticle(current)}
          className="flex-1 overflow-hidden cursor-pointer hover:underline truncate"
        >
          <span className="font-medium text-white/95 transition-opacity duration-300">
            {title}
          </span>
        </div>

        {/* Navigation Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[11px] text-white/80 hidden sm:inline-block mr-1">
            {safeIndex + 1}/{breakingArticles.length}
          </span>
          <button
            onClick={handlePrev}
            className="p-1 hover:bg-black/20 rounded transition"
            aria-label="Previous breaking news"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={handleNext}
            className="p-1 hover:bg-black/20 rounded transition"
            aria-label="Next breaking news"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
