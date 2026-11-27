import React from 'react';

export interface ModuleBannerProps {
  title: string;
  subtitle: string;
  badgeText?: string;
  icon: React.ReactNode;
  themeColor: 'rose' | 'amber' | 'emerald' | 'blue' | 'indigo' | 'violet' | 'teal' | 'orange' | 'cyan' | 'slate';
  backgroundImage?: string;
  solidBackground?: boolean;
  actions?: React.ReactNode;
  onBack?: () => void;
  className?: string;
}

const colorMaps = {
  rose: {
    bg: 'bg-rose-500/15',
    iconBg: 'from-rose-800 to-rose-600',
    iconBorder: 'border-rose-500/30',
    text: 'text-rose-400',
    badge: 'bg-rose-500 text-white',
    defaultImg: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=1400&auto=format&fit=crop'
  },
  amber: {
    bg: 'bg-amber-500/15',
    iconBg: 'from-amber-700 to-amber-500',
    iconBorder: 'border-amber-400/30',
    text: 'text-amber-400',
    badge: 'bg-amber-500 text-slate-950',
    defaultImg: '/roasted_coffee_beans.jpg'
  },
  emerald: {
    bg: 'bg-emerald-500/15',
    iconBg: 'from-emerald-700 to-emerald-500',
    iconBorder: 'border-emerald-400/30',
    text: 'text-emerald-400',
    badge: 'bg-emerald-500 text-white',
    defaultImg: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?q=80&w=1400&auto=format&fit=crop'
  },
  blue: {
    bg: 'bg-blue-500/15',
    iconBg: 'from-blue-700 to-blue-500',
    iconBorder: 'border-blue-400/30',
    text: 'text-blue-400',
    badge: 'bg-blue-500 text-white',
    defaultImg: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=1400&auto=format&fit=crop'
  },
  indigo: {
    bg: 'bg-indigo-500/15',
    iconBg: 'from-indigo-700 to-indigo-500',
    iconBorder: 'border-indigo-400/30',
    text: 'text-indigo-400',
    badge: 'bg-indigo-500 text-white',
    defaultImg: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?q=80&w=1400&auto=format&fit=crop'
  },
  violet: {
    bg: 'bg-violet-500/15',
    iconBg: 'from-violet-700 to-violet-500',
    iconBorder: 'border-violet-400/30',
    text: 'text-violet-400',
    badge: 'bg-violet-500 text-white',
    defaultImg: 'https://images.unsplash.com/photo-1552664730-d307ca884978?q=80&w=1400&auto=format&fit=crop'
  },
  teal: {
    bg: 'bg-teal-500/15',
    iconBg: 'from-teal-700 to-teal-500',
    iconBorder: 'border-teal-400/30',
    text: 'text-teal-400',
    badge: 'bg-teal-500 text-slate-950',
    defaultImg: 'https://images.unsplash.com/photo-1553413077-190dd305871c?q=80&w=1400&auto=format&fit=crop'
  },
  orange: {
    bg: 'bg-orange-500/15',
    iconBg: 'from-orange-700 to-orange-500',
    iconBorder: 'border-orange-400/30',
    text: 'text-orange-400',
    badge: 'bg-orange-500 text-white',
    defaultImg: 'https://images.unsplash.com/photo-1580674285054-bed31e145f59?q=80&w=1400&auto=format&fit=crop'
  },
  cyan: {
    bg: 'bg-cyan-500/15',
    iconBg: 'from-cyan-700 to-cyan-500',
    iconBorder: 'border-cyan-400/30',
    text: 'text-cyan-400',
    badge: 'bg-cyan-500 text-slate-950',
    defaultImg: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?q=80&w=1400&auto=format&fit=crop'
  },
  slate: {
    bg: 'bg-slate-500/15',
    iconBg: 'from-slate-700 to-slate-500',
    iconBorder: 'border-slate-400/30',
    text: 'text-slate-400',
    badge: 'bg-slate-500 text-white',
    defaultImg: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1400&auto=format&fit=crop'
  }
};

export const ModuleBanner: React.FC<ModuleBannerProps> = ({ 
  title, 
  subtitle, 
  badgeText, 
  icon, 
  themeColor, 
  backgroundImage,
  solidBackground = false,
  actions,
  onBack,
  className = ''
}) => {
  const color = colorMaps[themeColor] || colorMaps.slate;
  const bgImg = solidBackground ? '' : (backgroundImage || color.defaultImg);

  return (
    <div className={`relative text-white min-h-[140px] p-5 sm:p-6 lg:p-7 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col justify-center mb-6 shrink-0 ${solidBackground ? 'bg-[#111926]' : ''} ${className}`}>
      {/* Thematic Atmospheric Background Image */}
      {bgImg && (
        <div className="absolute inset-0 z-0 pointer-events-none">
          <img 
            src={bgImg} 
            alt={title} 
            loading="eager"
            decoding="async"
            className="w-full h-full object-cover object-center transform scale-105 opacity-35 transition-opacity duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/85 to-slate-900/80"></div>
          <div className={`absolute inset-0 ${color.bg} mix-blend-overlay`}></div>
        </div>
      )}

      {/* Decorative Glow Blob */}
      {!solidBackground && (
        <div className={`absolute right-0 top-0 w-96 h-96 ${color.bg} rounded-full blur-3xl pointer-events-none -mr-20 -mt-20`}></div>
      )}

      {/* Content Area */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
        <div className="flex items-center gap-4 sm:gap-5 flex-1 min-w-0">
          {onBack ? (
            <button 
              onClick={onBack}
              className="w-12 h-12 rounded-xl bg-slate-800/90 hover:bg-slate-700 flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer shadow-md shrink-0 border border-slate-700"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
            </button>
          ) : (
            <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br ${color.iconBg} flex items-center justify-center text-white shadow-md border ${color.iconBorder} shrink-0`}>
              {icon}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight leading-tight uppercase">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 font-medium leading-relaxed">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        {actions && (
          <div className="flex items-center gap-2.5 self-start lg:self-center shrink-0 flex-wrap">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};
