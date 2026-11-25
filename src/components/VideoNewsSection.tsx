import React, { useState } from 'react';
import { Play, Video, X } from 'lucide-react';
import { Language } from '../types';
import { getT } from '../i18n/translations';

interface VideoNewsSectionProps {
  lang: Language;
}

interface VideoItem {
  id: string;
  youtubeId: string;
  title_mr: string;
  title_en: string;
  duration: string;
  thumbnail: string;
  views: string;
}

const SAMPLE_VIDEOS: VideoItem[] = [
  {
    id: '1',
    youtubeId: 'dQw4w9WgXcQ', // fallback embed
    title_mr: 'लोकशाही विशेष: महाराष्ट्र अर्थसंकल्प आणि ग्रामीण विकासाचा समग्र आढावा',
    title_en: 'Lokshahi Special: Comprehensive Analysis of Maharashtra State Budget & Rural Economy',
    duration: '14:20',
    thumbnail: 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=800&q=80',
    views: '24K',
  },
  {
    id: '2',
    youtubeId: 'dQw4w9WgXcQ',
    title_mr: 'थेट वार्ता: पुणे मेट्रो स्वारगेट ते कात्रज भुयारी मार्गाचे प्रत्यक्ष काम कसे चालले आहे?',
    title_en: 'Ground Report: Construction Progress on Pune Metro Swargate-Katraj Underground Corridor',
    duration: '08:45',
    thumbnail: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=800&q=80',
    views: '18K',
  },
  {
    id: '3',
    youtubeId: 'dQw4w9WgXcQ',
    title_mr: 'कृषी विशेष: आधुनिक ड्रोन फवारणीने शेतकऱ्यांचे उत्पादन कसे वाढेल? तज्ज्ञांची मुलाखत',
    title_en: 'Agri Exclusive: How Agricultural Drones Are Boosting Crop Yields in Maharashtra',
    duration: '11:10',
    thumbnail: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=800&q=80',
    views: '32K',
  },
];

export const VideoNewsSection: React.FC<VideoNewsSectionProps> = ({ lang }) => {
  const t = getT(lang);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  return (
    <section className="my-10 bg-slate-900 text-white rounded-2xl p-5 sm:p-7 shadow-lg border border-slate-800">
      <div className="flex items-center justify-between pb-3 mb-6 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#ED1018] text-white">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black">{t.videoNews}</h2>
            <p className="text-xs text-slate-400">
              {lang === 'mr' ? 'लोकशाही डिजिटल विशेष व्हिडिओ बुलेटिन्स' : 'Lokshahi Digital Exclusive Video Bulletins'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {SAMPLE_VIDEOS.map((video) => {
          const title = lang === 'mr' ? video.title_mr : video.title_en;
          return (
            <div
              key={video.id}
              onClick={() => setActiveVideo(video)}
              className="group cursor-pointer rounded-xl overflow-hidden bg-slate-800/80 border border-slate-700/80 hover:border-red-500 transition-all duration-300"
            >
              <div className="relative aspect-16/9 overflow-hidden">
                <img
                  src={video.thumbnail}
                  alt={title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-[#ED1018] group-hover:scale-110 transition text-white flex items-center justify-center shadow-lg">
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  </div>
                </div>
                <span className="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                  {video.duration}
                </span>
              </div>
              <div className="p-3.5">
                <h4 className="text-sm font-bold text-slate-100 group-hover:text-amber-300 transition line-clamp-2 leading-snug">
                  {title}
                </h4>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                  <span>Lokshahi Live Media</span>
                  <span>{video.views} views</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Video Modal Player */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-3xl bg-slate-900 rounded-2xl overflow-hidden border border-slate-700 shadow-2xl">
            <div className="flex items-center justify-between p-3.5 bg-slate-800/90 border-b border-slate-700">
              <h3 className="text-sm font-bold text-white truncate max-w-[85%]">
                {lang === 'mr' ? activeVideo.title_mr : activeVideo.title_en}
              </h3>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-slate-700"
                aria-label="Close video"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-16/9 w-full bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?autoplay=1`}
                title={lang === 'mr' ? activeVideo.title_mr : activeVideo.title_en}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              ></iframe>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
