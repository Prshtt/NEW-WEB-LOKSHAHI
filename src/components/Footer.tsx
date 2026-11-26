import React, { useState } from 'react';
import { 
  Mail, MapPin, Phone, Facebook, Instagram, 
  Youtube, Share2, Shield, Heart, X 
} from 'lucide-react';
import { Category, Language } from '../types';
import { getT } from '../i18n/translations';

interface FooterProps {
  categories: Category[];
  lang: Language;
  onSelectCategory: (slug: string) => void;
  onGoHome: () => void;
  onOpenAdmin: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  categories,
  lang,
  onSelectCategory,
  onGoHome,
  onOpenAdmin,
}) => {
  const t = getT(lang);
  const [activeModal, setActiveModal] = useState<string | null>(null);

  const socialLinks = {
    facebook: 'https://www.facebook.com/share/1KDrsyD1Tq/',
    instagram: 'https://www.instagram.com/lokshahi_live_news?dmpr=MXE3amdoYXpjMzl4Nw==',
    youtube: 'https://youtube.com',
    x: 'https://x.com',
    whatsapp: 'https://whatsapp.com',
  };

  return (
    <footer className="bg-slate-900 text-slate-300 pt-12 pb-8 border-t border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10 pb-12 border-b border-slate-800">
          {/* Column 1: Brand Info */}
          <div className="space-y-4">
            <div className="cursor-pointer inline-block" onClick={onGoHome}>
              <img
                src="/logo.png"
                alt="Lokshahi Live News"
                className="h-12 w-auto object-contain brightness-110"
              />
            </div>
            <p className="text-sm font-bold text-red-500">
              {t.tagline}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {lang === 'mr'
                ? 'लोकशाही लाईव्ह न्यूज हे महाराष्ट्रातील अग्रगण्य डिजिटल वृत्तपत्र आहे. सत्य, पारदर्शकता आणि जनहिताच्या बातम्या पोहोचवणे हेच आमचे प्रथम कर्तव्य आहे.'
                : 'Lokshahi Live News is Maharashtra’s leading digital news destination, bringing truthful, verified and citizen-first journalism.'}
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a href={socialLinks.facebook} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-slate-800 hover:bg-blue-600 flex items-center justify-center text-white transition" aria-label="Facebook">
                <Facebook className="w-4 h-4" />
              </a>
              <a href={socialLinks.instagram} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-slate-800 hover:bg-pink-600 flex items-center justify-center text-white transition" aria-label="Instagram">
                <Instagram className="w-4 h-4" />
              </a>
              <a href={socialLinks.youtube} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-slate-800 hover:bg-red-600 flex items-center justify-center text-white transition" aria-label="YouTube">
                <Youtube className="w-4 h-4" />
              </a>
              <a href={socialLinks.whatsapp} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-slate-800 hover:bg-emerald-600 flex items-center justify-center text-white transition" aria-label="WhatsApp">
                <Share2 className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Column 2: Important Links */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider border-l-3 border-[#ED1018] pl-2">
              {t.quickLinks}
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button onClick={onGoHome} className="hover:text-white transition">
                  {t.home}
                </button>
              </li>
              <li>
                <button onClick={() => setActiveModal('about')} className="hover:text-white transition">
                  {t.aboutUs}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setActiveModal('contact')} className="hover:text-white transition cursor-pointer">
                  {t.contactUs}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setActiveModal('ethics')} className="hover:text-white transition cursor-pointer">
                  {t.codesOfEthics}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setActiveModal('privacy')} className="hover:text-white transition cursor-pointer">
                  {t.privacyPolicy}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setActiveModal('terms')} className="hover:text-white transition cursor-pointer">
                  {t.termsConditions}
                </button>
              </li>
              <li>
                <button onClick={onOpenAdmin} className="text-amber-400 hover:underline transition">
                  {t.adminPortal}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: News Categories */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider border-l-3 border-[#0737A5] pl-2">
              {lang === 'mr' ? 'बातम्या विभाग' : 'News Categories'}
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {categories.slice(0, 10).map((cat) => (
                <button
                  key={cat.slug}
                  onClick={() => onSelectCategory(cat.slug)}
                  className="text-left text-slate-400 hover:text-white transition truncate"
                >
                  • {lang === 'mr' ? cat.name_mr : cat.name_en}
                </button>
              ))}
            </div>
          </div>

          {/* Column 4: Contact Information */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider border-l-3 border-[#ED1018] pl-2">
              {t.contactInfo}
            </h4>
            <div className="space-y-2.5 text-xs text-slate-400">
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <a href="mailto:Lokshahilivenews@gmail.com" className="hover:text-white transition">
                  Lokshahilivenews@gmail.com
                </a>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <a href="tel:+917020708718" className="hover:text-white transition">
                  +91 70207 08718
                </a>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <span>
                  {lang === 'mr' 
                    ? 'पुणे, महाराष्ट्र, भारत' 
                    : 'Pune, Maharashtra, India'}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <button
                  type="button"
                  onClick={() => setActiveModal('ethics')}
                  className="hover:text-white transition text-left cursor-pointer"
                >
                  {t.codesOfEthics}
                </button>
              </div>
            </div>

            <div className="pt-3">
              <span className="text-[11px] block font-semibold text-slate-300 mb-1">
                {lang === 'mr' ? 'अधिकृत डिजिटल आवृत्ती' : 'Official Digital Edition'}
              </span>
              <span className="inline-block bg-slate-800 text-slate-300 text-[10px] font-mono px-2 py-1 rounded border border-slate-700">
                Lokshahilivenews.com
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Copyright */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            © 2026 <strong className="text-slate-300">Lokshahi Live News</strong>. {t.rightsReserved}.
          </p>
          <p className="flex items-center gap-1">
            <span>{t.secondaryTagline}</span>
          </p>
        </div>
      </div>

      {/* Info Modals for About, Contact, Privacy, Terms */}
      {activeModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative border border-slate-200 dark:border-slate-800 max-h-[85vh] overflow-y-auto">
            <button
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>

            {activeModal === 'about' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-[#0737A5] dark:text-blue-400">
                  {lang === 'mr' ? 'आमच्याबद्दल - लोकशाही LIVE NEWS' : 'About Us - Lokshahi Live News'}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {lang === 'mr'
                    ? 'लोकशाही LIVE NEWS हे महाराष्ट्रातील वाचकांसाठी २४ तास विश्‍वासार्ह, वस्तुनिष्ठ आणि सडेतोड बातम्या देणारे आघाडीचे डिजिटल वृत्तपत्र आहे. शेतकरी, कामगार, विद्यार्थी, तरुण आणि सर्वसामान्यांचे प्रश्न शासन दरबारी मांडणे आणि लोकशाहीच्या मूल्यांचे रक्षण करणे हेच आमचे उद्दिष्ट आहे.'
                    : 'Lokshahi Live News is a premier bilingual digital news organization dedicated to bringing objective, verified, and impactful investigative journalism to readers across Maharashtra and India.'}
                </p>
                <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg text-xs space-y-1">
                  <p><strong>वेबसाइट:</strong> Lokshahilivenews.com</p>
                  <p><strong>ई-मेल:</strong> Lokshahilivenews@gmail.com</p>
                  <p><strong>दूरध्वनी:</strong> +91 70207 08718</p>
                  <p><strong>पत्ता:</strong> पुणे, महाराष्ट्र, भारत</p>
                  <p><strong>घोषवाक्य:</strong> लोकशाहीचा आवाज, जनतेचा विश्वास!</p>
                </div>
              </div>
            )}

            {activeModal === 'contact' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-[#ED1018]">
                  {lang === 'mr' ? 'संपर्क साधा' : 'Contact Editorial Desk'}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {lang === 'mr'
                    ? 'आपल्या परिसरातील बातम्या, व्हिडिओ, पत्रकार परिषद किंवा जाहिरातींसाठी आमच्याशी थेट संपर्क साधा:'
                    : 'For news tips, press releases, editorial inquiries, or digital advertisements, please connect with us:'}
                </p>
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-2 text-sm">
                  <p><strong>Email:</strong> Lokshahilivenews@gmail.com</p>
                  <p><strong>Phone:</strong> +91 70207 08718</p>
                  <p><strong>Location:</strong> Pune, Maharashtra, India</p>
                  <p><strong>Official Portal:</strong> Lokshahilivenews.com</p>
                </div>
              </div>
            )}

            {activeModal === 'privacy' && (
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-[#0737A5]">
                  {t.privacyPolicy}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Lokshahi Live News values your privacy. We do not sell or lease user contact data to third parties. Newsletter subscriptions are handled securely and used solely for journalistic digest deliveries.
                </p>
              </div>
            )}

            {activeModal === 'terms' && (
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-[#0737A5]">
                  {t.termsConditions}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  All articles, images, and brand assets published on Lokshahilivenews.com are copyrighted by Lokshahi Live News. Re-distribution without explicit attribution or editorial authorization is prohibited.
                </p>
              </div>
            )}

            {activeModal === 'ethics' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-[#0737A5] dark:text-blue-400 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#ED1018] shrink-0" />
                  <span>
                    {lang === 'mr'
                      ? 'पत्रकारिता आचारसंहिता (Codes of Ethics)'
                      : 'Journalistic Codes of Ethics'}
                  </span>
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'mr'
                    ? 'लोकशाही LIVE NEWS भारतीय पत्रकारिता मूल्ये, डिजिटल मीडिया नैतिकता आणि वाचकांप्रती जबाबदारी यांचे काटेकोर पालन करते:'
                    : 'Lokshahi Live News adheres strictly to ethical journalism standards, editorial independence, and digital publishing accountability:'}
                </p>
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <p>
                    <strong className="text-slate-900 dark:text-white">
                      {lang === 'mr' ? '१. सत्यता आणि तथ्य पडताळणी: ' : '1. Truth & Fact Verification: '}
                    </strong>
                    {lang === 'mr'
                      ? 'प्रत्येक बातमी, छायाचित्र आणि माहिती प्रसिद्ध करण्यापूर्वी विश्वसनीय स्रोतांकडून खात्री केली जाते. अफवा किंवा असत्य माहितीस कोणतेही स्थान नाही.'
                      : 'Every report, visual, and statement is verified through credible primary sources before publication. Misinformation and unverified claims are strictly avoided.'}
                  </p>
                  <p>
                    <strong className="text-slate-900 dark:text-white">
                      {lang === 'mr' ? '२. निष्पक्षता व स्वतंत्र संपादकीय भूमिका: ' : '2. Fairness & Impartiality: '}
                    </strong>
                    {lang === 'mr'
                      ? 'कोणत्याही राजकीय, आर्थिक किंवा वैयक्तिक दबावाशिवाय सर्व बाजूंची मते संतुलितपणे मांडली जातात; जाहिरात आणि बातमी यांत स्पष्ट फरक ठेवला जातो.'
                      : 'Stories present balanced perspectives free from political or commercial influence, with clear separation between editorial coverage and sponsored content.'}
                  </p>
                  <p>
                    <strong className="text-slate-900 dark:text-white">
                      {lang === 'mr' ? '३. संवेदनशीलता व गोपनीयता: ' : '3. Privacy & Human Dignity: '}
                    </strong>
                    {lang === 'mr'
                      ? 'अल्पवयीन, पीडित व्यक्ती आणि संवेदनशील प्रकरणांच्या बातम्या देताना कायदेशीर व नैतिक गोपनीयतेचे पूर्ण संरक्षण केले जाते.'
                      : 'We uphold strict privacy protections and sensitivity when reporting on minors, victims, or vulnerable communities.'}
                  </p>
                  <p>
                    <strong className="text-slate-900 dark:text-white">
                      {lang === 'mr' ? '४. तक्रार निवारण व दुरुस्ती: ' : '4. Corrections & Grievance Desk: '}
                    </strong>
                    {lang === 'mr'
                      ? 'कोणत्याही बातमीत तथ्यात्मक चूक आढळल्यास ती तात्काळ पारदर्शकपणे दुरुस्त केली जाते. तक्रारी व स्पष्टीकरणासाठी संपर्क: Lokshahilivenews@gmail.com'
                      : 'Confirmed factual errors are corrected promptly and transparently. Editorial grievances may be sent to Lokshahilivenews@gmail.com.'}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-right">
              <button
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-lg bg-[#0737A5] text-white text-xs font-bold"
              >
                {lang === 'mr' ? 'बंद करा' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
