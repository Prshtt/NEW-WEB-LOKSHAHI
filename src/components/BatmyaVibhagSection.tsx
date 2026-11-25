import React from 'react';
import { 
  Building2, Globe2, Landmark, Film, Trophy, TrendingUp, 
  Cpu, Sprout, GraduationCap, HeartPulse, ArrowRight, Layers,
  Compass, ShieldAlert
} from 'lucide-react';
import { Category, NewsArticle, Language } from '../types';
import { getT } from '../i18n/translations';

interface BatmyaVibhagSectionProps {
  categories: Category[];
  articles: NewsArticle[];
  lang: Language;
  onSelectCategory: (slug: string) => void;
}

const CATEGORY_META: Record<string, {
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgLight: string;
  desc_mr: string;
  desc_en: string;
}> = {
  maharashtra: {
    icon: Building2,
    color: '#0737A5',
    bgLight: 'from-blue-600/10 to-indigo-600/5',
    desc_mr: 'मुंबई, पुणे, नागपूरसह राज्यातील सर्व ३६ जिल्ह्यांतील ताज्या घडामोडी.',
    desc_en: 'Comprehensive ground updates across all 36 districts of Maharashtra.',
  },
  crime: {
    icon: ShieldAlert,
    color: '#DC2626',
    bgLight: 'from-red-600/10 to-rose-600/5',
    desc_mr: 'सायबर गुन्हे, पोलीस तपास, न्यायालयीन घडामोडी आणि विशेष क्राईम रिपोर्ट.',
    desc_en: 'Cyber crime investigations, police clampdowns, forensic briefs, and court proceedings.',
  },
  india: {
    icon: Globe2,
    color: '#ED1018',
    bgLight: 'from-red-600/10 to-orange-600/5',
    desc_mr: 'नवी दिल्ली, राष्ट्रीय राजकारण आणि आंतरराष्ट्रीय घडामोडी.',
    desc_en: 'National headlines, New Delhi updates, and global affairs.',
  },
  politics: {
    icon: Landmark,
    color: '#0F766E',
    bgLight: 'from-teal-600/10 to-emerald-600/5',
    desc_mr: 'विधानसभा, निवडणुका, राजकीय विश्लेषण आणि सडेतोड भूमिका.',
    desc_en: 'Election intelligence, legislative updates, and political debates.',
  },
  entertainment: {
    icon: Film,
    color: '#9333EA',
    bgLight: 'from-purple-600/10 to-pink-600/5',
    desc_mr: 'मराठी चित्रपटसृष्टी, नाटक, बॉलीवूड आणि कला क्षेत्रातील बातम्या.',
    desc_en: 'Marathi cinema, theatrical arts, Bollywood, and celebrity updates.',
  },
  sports: {
    icon: Trophy,
    color: '#EA580C',
    bgLight: 'from-orange-600/10 to-amber-600/5',
    desc_mr: 'क्रिकेट, कुस्ती, कबड्डी आणि आंतरराष्ट्रीय क्रीडा स्पर्धा.',
    desc_en: 'Cricket tournaments, regional wrestling, and global athletic championships.',
  },
  business: {
    icon: TrendingUp,
    color: '#0284C7',
    bgLight: 'from-sky-600/10 to-cyan-600/5',
    desc_mr: 'शेअर बाजार, उद्योग, बँकिंग आणि भारतीय अर्थव्यवस्थेची वाटचाल.',
    desc_en: 'Stock markets, SME industries, commerce, and macro-economics.',
  },
  technology: {
    icon: Cpu,
    color: '#4F46E5',
    bgLight: 'from-indigo-600/10 to-violet-600/5',
    desc_mr: 'कृत्रिम बुद्धिमत्ता (AI), सायबर सुरक्षा, नवे गॅजेट्स आणि टेक स्टार्टअप्स.',
    desc_en: 'Artificial intelligence, gadget reviews, and digital innovation.',
  },
  agriculture: {
    icon: Sprout,
    color: '#16A34A',
    bgLight: 'from-green-600/10 to-lime-600/5',
    desc_mr: 'बाजार भाव, आधुनिक कृषी तंत्रज्ञान, खते, सिंचन आणि शेतकरी प्रश्न.',
    desc_en: 'APMC market yard rates, irrigation, agri-drones, and farmer welfare.',
  },
  education: {
    icon: GraduationCap,
    color: '#D97706',
    bgLight: 'from-amber-600/10 to-yellow-600/5',
    desc_mr: 'दहावी-बारावी निकाल, स्पर्धा परीक्षा, विद्यापीठे आणि करिअर मार्गदर्शन.',
    desc_en: 'Board exams, competitive entrance results, and career insights.',
  },
  health: {
    icon: HeartPulse,
    color: '#E11D48',
    bgLight: 'from-rose-600/10 to-red-600/5',
    desc_mr: 'आरोग्य टिप्स, वैद्यकीय संशोधन, आहार, योग आणि ऋतू बदल काळजी.',
    desc_en: 'Clinical advice, wellness nutrition, yoga, and seasonal immunity tips.',
  },
};

export const BatmyaVibhagSection: React.FC<BatmyaVibhagSectionProps> = ({
  categories,
  articles,
  lang,
  onSelectCategory,
}) => {
  const t = getT(lang);

  return (
    <section id="batmya-vibhag" className="my-12 py-8 px-4 sm:px-6 rounded-3xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
      {/* Section Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0737A5] text-white flex items-center justify-center shadow-xs">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#ED1018] bg-red-100 dark:bg-red-950/80 px-2 py-0.5 rounded">
                CATEGORIES DIRECTORY
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 mt-0.5">
              {t.batmyaVibhag}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.batmyaVibhagDesc}
            </p>
          </div>
        </div>

        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 shadow-2xs self-start sm:self-auto">
          {categories.length} {lang === 'mr' ? 'प्रमुख वृत्त विभाग' : 'Editorial Beats'}
        </span>
      </div>

      {/* Grid of 10 Distinct News Beats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {categories.map((cat) => {
          const meta = CATEGORY_META[cat.slug] || {
            icon: Compass,
            color: '#0737A5',
            bgLight: 'from-blue-600/10 to-indigo-600/5',
            desc_mr: 'ताज्या घडामोडी आणि विशेष वृत्तांत.',
            desc_en: 'Breaking news and feature reports.',
          };
          const Icon = meta.icon;
          const name = lang === 'mr' ? cat.name_mr : cat.name_en;
          const beatDesc = lang === 'mr' ? meta.desc_mr : meta.desc_en;
          
          const beatArticles = articles.filter((a) => a.category_slug === cat.slug);
          const latestArticle = beatArticles[0];

          return (
            <div
              key={cat.slug}
              onClick={() => onSelectCategory(cat.slug)}
              className="group cursor-pointer rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0737A5] dark:hover:border-blue-500 p-4 transition-all duration-300 hover:shadow-lg flex flex-col justify-between"
            >
              <div>
                {/* Top Row: Icon + Article Count */}
                <div className="flex items-center justify-between mb-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-xs group-hover:scale-110 transition-transform duration-300"
                    style={{ backgroundColor: meta.color }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                    {beatArticles.length} {lang === 'mr' ? 'बातम्या' : 'Stories'}
                  </span>
                </div>

                {/* Beat Name */}
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0737A5] dark:group-hover:text-blue-400 transition-colors">
                  {name}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {beatDesc}
                </p>
              </div>

              {/* Latest Headline Teaser */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                {latestArticle ? (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium line-clamp-1 italic mb-2">
                    "{lang === 'mr' ? latestArticle.title_mr : latestArticle.title_en}"
                  </p>
                ) : null}
                <div className="flex items-center justify-between text-xs font-bold text-[#0737A5] dark:text-blue-400 group-hover:text-[#ED1018] dark:group-hover:text-red-400 transition-colors">
                  <span>{t.exploreBeat}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
