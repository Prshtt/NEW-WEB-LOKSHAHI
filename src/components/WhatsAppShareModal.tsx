import React, { useState } from 'react';
import { X, MessageCircle, Download, Copy, Check, ExternalLink, Sparkles, AlertCircle } from 'lucide-react';
import { ShareFallbackData } from '../services/shareService';

interface WhatsAppShareModalProps {
  data: ShareFallbackData | null;
  isOpen: boolean;
  onClose: () => void;
}

export const WhatsAppShareModal: React.FC<WhatsAppShareModalProps> = ({
  data,
  isOpen,
  onClose,
}) => {
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [downloading, setDownloading] = useState(false);

  if (!isOpen || !data) return null;

  const handleCopyCaption = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(data.caption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2500);
    }
  };

  const handleCopyUrl = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(data.articleUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    }
  };

  const openExternalUrl = (url: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadBanner = () => {
    try {
      setDownloading(true);
      const link = document.createElement('a');
      link.href = data.bannerDataUrl;
      link.download = data.bannerFile.name || `lokshahi-news-banner.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      openExternalUrl(data.bannerDataUrl);
    } finally {
      setTimeout(() => setDownloading(false), 1000);
    }
  };

  const handleOpenWhatsApp = () => {
    const encoded = encodeURIComponent(data.caption);
    openExternalUrl(`https://api.whatsapp.com/send?text=${encoded}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between p-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#25D366] text-white">
              <MessageCircle className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>WhatsApp शेअर पर्याय</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold">
                  Lokshahi Live
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                खालील बॅनर डाऊनलोड करून किंवा मजकूर कॉपी करून व्हॉट्सॲपवर पाठवा
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4">
          {/* Branded Banner Preview */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#ED1018]" />
                तयार झालेला अधिकृत लोकशाही न्यूज बॅनर:
              </span>
              <button
                type="button"
                onClick={handleDownloadBanner}
                className="text-xs font-bold text-[#0737A5] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading ? 'डाऊनलोड होत आहे...' : 'बॅनर जतन करा'}</span>
              </button>
            </div>

            <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-md group">
              <img
                src={data.bannerDataUrl}
                alt={data.headline}
                className="w-full h-auto object-cover"
              />
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {/* 1. Open WhatsApp */}
            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs shadow-md transition cursor-pointer active:scale-95"
            >
              <MessageCircle className="w-4 h-4 fill-white" />
              <span>WhatsApp वर उघडा</span>
            </button>

            {/* 2. Download Image */}
            <button
              type="button"
              onClick={handleDownloadBanner}
              disabled={downloading}
              className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-xs shadow-md transition cursor-pointer active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'डाऊनलोड...' : 'बॅनर डाउनलोड करा'}</span>
            </button>

            {/* 3. Copy Caption */}
            <button
              type="button"
              onClick={handleCopyCaption}
              className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition cursor-pointer active:scale-95"
            >
              {copiedCaption ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCaption ? 'कॉपी झाले!' : 'मजकूर कॉपी करा'}</span>
            </button>
          </div>

          {/* Clean Article URL Display */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[10px] font-bold uppercase text-slate-500">
                अधिकृत बातमी लिंक (Clean Canonical URL):
              </span>
              <span className="block text-xs font-mono text-[#0737A5] dark:text-blue-400 truncate font-semibold">
                {data.articleUrl}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0 cursor-pointer"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Caption Preview Box (Exactly like Pune City Times screenshot) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                WhatsApp वर जाणारा संदेश (Caption Preview):
              </span>
              <button
                type="button"
                onClick={handleCopyCaption}
                className="text-xs font-bold text-emerald-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                {copiedCaption ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCaption ? 'कॉपी झाले!' : 'कॉपी करा'}</span>
              </button>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0b141a] text-[#e9edef] font-sans text-xs whitespace-pre-wrap leading-relaxed border border-slate-800 max-h-48 overflow-y-auto selection:bg-emerald-900">
              {data.caption}
            </div>
          </div>

          {/* Helpful Tip */}
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <p>
              <strong>उत्कृष्ट शेअर पद्धत:</strong> वरील <strong>"बॅनर डाउनलोड करा"</strong> बटणावर क्लिक करा, नंतर व्हॉट्सॲपवर जाऊन हा फोटो आणि वरील मजकूर एकत्र पाठवा. यामुळे वाचकांना एकाच मेसेजमध्ये फोटो आणि बातमीचा संपूर्ण तपशील मिळतो!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
