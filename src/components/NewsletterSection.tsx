import React, { useState } from 'react';
import { Mail, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { Language } from '../types';
import { subscribeNewsletter } from '../services/api';
import { getT } from '../i18n/translations';

interface NewsletterSectionProps {
  lang: Language;
}

export const NewsletterSection: React.FC<NewsletterSectionProps> = ({ lang }) => {
  const t = getT(lang);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !email.includes('@')) {
      setError(lang === 'mr' ? 'कृपया वैध ई-मेल पत्ता प्रविष्ट करा' : 'Please enter a valid email address');
      return;
    }

    try {
      setLoading(true);
      await subscribeNewsletter(email);
      setSuccess(true);
      setEmail('');
    } catch (err: any) {
      setError(err.message || 'Subscription failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="my-10 bg-gradient-to-r from-[#0737A5] to-blue-900 rounded-2xl p-6 sm:p-10 text-white shadow-xl relative overflow-hidden">
      {/* Decorative background shapes */}
      <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/5 pointer-events-none"></div>
      <div className="absolute -left-12 -bottom-12 w-48 h-48 rounded-full bg-[#ED1018]/15 pointer-events-none"></div>

      <div className="relative z-10 max-w-2xl mx-auto text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-white/10 flex items-center justify-center">
          <Mail className="w-6 h-6 text-white" />
        </div>

        <h3 className="text-2xl sm:text-3xl font-black">
          {t.newsletterTitle}
        </h3>

        <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
          {t.newsletterDesc}
        </p>

        {success ? (
          <div className="bg-emerald-500/20 border border-emerald-400 text-emerald-100 px-4 py-3 rounded-xl flex items-center justify-center gap-2 font-medium">
            <CheckCircle className="w-5 h-5 text-emerald-300 shrink-0" />
            <span>{t.subscribeSuccess}</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 pt-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.emailPlaceholder}
              disabled={loading}
              className="flex-1 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-blue-200 focus:outline-none focus:ring-2 focus:ring-[#ED1018] focus:bg-white/20 transition text-sm"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 rounded-xl bg-[#ED1018] hover:bg-red-700 active:scale-95 text-white font-bold text-sm tracking-wide shadow-md transition flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? t.subscribing : t.subscribeBtn}</span>
            </button>
          </form>
        )}

        {error && (
          <p className="text-xs text-red-200 flex items-center justify-center gap-1">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </p>
        )}

        <p className="text-[11px] text-blue-200/80">
          {lang === 'mr' 
            ? 'आम्ही तुमच्या गोपनीयतेचा आदर करतो. कधीही अनसबस्क्राइब करता येईल.' 
            : 'We respect your privacy. You can unsubscribe at any time with one click.'}
        </p>
      </div>
    </section>
  );
};
