import React, { useState } from 'react';
import { 
  Search, Moon, Sun, Globe, Menu, X, ShieldAlert,
  Youtube, Facebook, Instagram, Share2, PhoneCall, Layers
} from 'lucide-react';
import { Category, Language, Theme } from '../types';
import { getT } from '../i18n/translations';

interface HeaderProps {
  categories: Category[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  lang: Language;
  onToggleLang: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenAdmin: () => void;
  onGoHome: () => void;
  onOpenBatmyaVibhag?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  searchQuery,
  onSearchChange,
  onOpenAdmin,
  onGoHome,
  onOpenBatmyaVibhag,
}) => {
  const t = getT(lang);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const socialLinks = {
    facebook: 'https://www.facebook.com/share/1KDrsyD1Tq/',
    instagram: 'https://www.instagram.com/lokshahi_live_news?dmpr=MXE3amdoYXpjMzl4Nw==',
    youtube: 'https://youtube.com',
    x: 'https://x.com',
    whatsapp: 'https://whatsapp.com',
  };

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-[#101318] border-b border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
      {/* Top Bar: Date, Tagline, Socials & Utility Controls */}
      <div className="bg-slate-100 dark:bg-[#0c0e12] border-b border-slate-200 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-300 py-1.5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          {/* Tagline / Date */}
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#0737A5] dark:text-blue-400">
              {lang === 'mr' ? 'लोकशाहीचा आवाज, जनतेचा विश्वास!' : 'The Voice of Democracy, Trust of the People!'}
            </span>
            <span className="hidden md:inline-block text-slate-400">|</span>
            <span className="hidden md:inline-block text-slate-500 dark:text-slate-400">
              {new Date().toLocaleDateString(lang === 'mr' ? 'mr-IN' : 'en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
          </div>

          {/* Social Icons & Admin Link */}
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden sm:flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
              <a href={socialLinks.facebook} target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 transition" aria-label="Facebook">
                <Facebook className="w-3.5 h-3.5" />
              </a>
              <a href={socialLinks.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-pink-600 transition" aria-label="Instagram">
                <Instagram className="w-3.5 h-3.5" />
              </a>
              <a href={socialLinks.youtube} target="_blank" rel="noopener noreferrer" className="hover:text-red-600 transition" aria-label="YouTube">
                <Youtube className="w-3.5 h-3.5" />
              </a>
              <a href={socialLinks.whatsapp} target="_blank" rel="noopener noreferrer" className="hover:text-emerald-500 transition" aria-label="WhatsApp">
                <Share2 className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="h-3 w-px bg-slate-300 dark:bg-slate-700 hidden sm:block"></div>

            {/* Language Toggle */}
            <button
              onClick={onToggleLang}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-[#0737A5] font-semibold transition"
              title="Change Language"
            >
              <Globe className="w-3.5 h-3.5 text-[#0737A5] dark:text-blue-400" />
              <span>{lang === 'mr' ? 'English' : 'मराठी'}</span>
            </button>

            {/* Dark/Light Mode */}
            <button
              onClick={onToggleTheme}
              className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition"
              title={theme === 'dark' ? t.themeLight : t.themeDark}
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {/* Admin Portal Button */}
            <button
              onClick={onOpenAdmin}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#0737A5] text-white hover:bg-blue-800 text-xs font-medium transition shadow-xs"
              title="Admin Editorial Login"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.adminPortal}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Header Row: Logo & Search */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <div className="flex items-center gap-3 cursor-pointer" onClick={onGoHome}>
          <img
            src="/logo.png"
            alt="Lokshahi Live News"
            className="h-11 sm:h-14 w-auto object-contain drop-shadow-xs"
            onError={(e) => {
              // fallback if needed
              (e.target as HTMLImageElement).src = '/assets/aistudio/file_0000000095408211b0745fdc07c675be_648ba354.png';
            }}
          />
          <div className="hidden lg:block border-l-2 border-red-500 pl-3">
            <p className="text-xs font-bold text-[#0737A5] dark:text-blue-400 tracking-wider uppercase">
              LOKSHAHILIVENEWS.COM
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.secondaryTagline}
            </p>
          </div>
        </div>

        {/* Search Bar on Desktop */}
        <div className="hidden md:flex items-center flex-1 max-w-md ml-6">
          <div className="relative w-full">
            <input
              type="search"
              name="lokshahi_site_search"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-4 py-2 text-sm rounded-full bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0737A5] transition"
            />
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Mobile Buttons: Search & Hamburger */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className="p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle search"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6 text-[#ED1018]" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Search Dropdown */}
      {isSearchOpen && (
        <div className="md:hidden px-4 pb-3 pt-1 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
          <div className="relative w-full">
            <input
              type="search"
              name="lokshahi_mobile_search"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              autoFocus
              className="w-full pl-9 pr-8 py-2 text-sm rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0737A5]"
            />
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-3 top-2 text-xs p-1 text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      )}

      {/* Category Navigation Bar (Always visible on all screens with horizontal scroll) */}
      <nav className="bg-[#0737A5] text-white shadow-md block border-t border-blue-900/40">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-6">
          <div className="flex items-center space-x-1 sm:space-x-1.5 lg:space-x-2 overflow-x-auto scrollbar-none py-1.5 text-xs sm:text-sm">
            {/* Home Link */}
            <button
              onClick={() => {
                onSelectCategory('all');
                onGoHome();
              }}
              className={`px-3 py-2 text-sm font-bold tracking-wide rounded-md transition whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-[#ED1018] text-white shadow-sm'
                  : 'text-white/90 hover:bg-white/15'
              }`}
            >
              {t.home}
            </button>

            {/* बातम्या विभाग (News Beats Directory) Button */}
            <button
              onClick={() => {
                if (onOpenBatmyaVibhag) {
                  onOpenBatmyaVibhag();
                }
              }}
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-bold tracking-wide rounded-md transition whitespace-nowrap bg-amber-400 hover:bg-amber-300 text-slate-900 shadow-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
              title={lang === 'mr' ? 'सर्व बातम्या विभाग पहा' : 'View all news beats'}
            >
              <Layers className="w-3.5 h-3.5 text-slate-900" />
              <span>{lang === 'mr' ? 'बातम्या विभाग' : 'News Beats'}</span>
            </button>
            {categories.map((cat) => {
              const name = lang === 'mr' ? cat.name_mr : cat.name_en;
              const isActive = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  onClick={() => onSelectCategory(cat.slug)}
                  className={`px-3 py-2 text-sm font-semibold rounded-md transition whitespace-nowrap ${
                    isActive
                      ? 'bg-[#ED1018] text-white shadow-sm'
                      : 'text-white/90 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  {name}
                </button>
              );
            })}

            {/* English/Marathi Toggle in Nav */}
            <button
              onClick={onToggleLang}
              className="ml-auto px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded bg-white/20 hover:bg-white/30 text-white transition whitespace-nowrap"
            >
              {lang === 'mr' ? 'English News' : 'मराठी बातम्या'}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Menu Drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101318] px-4 py-3 space-y-2 max-h-[80vh] overflow-y-auto">
          <button
            onClick={() => {
              onSelectCategory('all');
              onGoHome();
              setIsMobileMenuOpen(false);
            }}
            className={`w-full text-left px-3 py-2.5 rounded-md font-bold text-sm ${
              selectedCategory === 'all'
                ? 'bg-[#ED1018] text-white'
                : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.home}
          </button>
          <button
            onClick={() => {
              setIsMobileMenuOpen(false);
              if (onOpenBatmyaVibhag) {
                onOpenBatmyaVibhag();
              }
            }}
            className="w-full text-left px-3 py-2.5 rounded-md font-bold text-sm bg-amber-400 hover:bg-amber-300 text-slate-900 flex items-center justify-between"
          >
            <span>{lang === 'mr' ? 'बातम्या विभाग (सर्व विभाग)' : 'All News Beats'}</span>
            <Layers className="w-4 h-4 text-slate-900" />
          </button>
          {categories.map((cat) => {
            const name = lang === 'mr' ? cat.name_mr : cat.name_en;
            const isActive = selectedCategory === cat.slug;
            return (
              <button
                key={cat.slug}
                onClick={() => {
                  onSelectCategory(cat.slug);
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-md font-semibold text-sm ${
                  isActive
                    ? 'bg-[#0737A5] text-white'
                    : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {name}
              </button>
            );
          })}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex justify-between items-center">
              <button
                onClick={() => {
                  onToggleLang();
                  setIsMobileMenuOpen(false);
                }}
                className="flex items-center gap-2 text-sm font-semibold text-[#0737A5] dark:text-blue-400"
              >
                <Globe className="w-4 h-4" />
                <span>{lang === 'mr' ? 'Switch to English' : 'मराठीत वाचा'}</span>
              </button>

              <button
                onClick={onToggleTheme}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
                <span>{theme === 'dark' ? t.themeLight : t.themeDark}</span>
              </button>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                onClick={() => {
                  onOpenAdmin();
                  setIsMobileMenuOpen(false);
                }}
                className="text-xs font-semibold px-3 py-1.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                {t.adminPortal}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
