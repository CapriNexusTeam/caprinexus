import React from 'react';
import { Crown, Sparkles, Flame, Leaf } from 'lucide-react';

export interface CoffeeAvatarStyle {
  id: string;
  name: string;
  tag: string;
  description: string;
  ringBorder: string;
  ringGlow: string;
  badge?: 'crown' | 'leaf' | 'sparkle' | 'flame' | null;
  beanBase: string;
  beanHighlight: string;
  cleftColor: string;
  bgRadial: string;
}

export const COFFEE_AVATAR_STYLES: CoffeeAvatarStyle[] = [
  {
    id: 'ouro',
    name: 'Ouro Imperial',
    tag: 'Especial',
    description: 'Grão de café nobre com anel dourado e acabamento âmbar luminoso.',
    ringBorder: 'border-amber-400',
    ringGlow: 'ring-amber-400/50 shadow-amber-500/20',
    badge: 'crown',
    beanBase: '#602808',
    beanHighlight: '#d97706',
    cleftColor: '#1c0a02',
    bgRadial: 'from-amber-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'rubi',
    name: 'Bourbon Vermelho',
    tag: 'Cereja',
    description: 'Café cereja maduro com anel rubi e tons vinho aveludados.',
    ringBorder: 'border-rose-500',
    ringGlow: 'ring-rose-500/50 shadow-rose-500/20',
    badge: 'sparkle',
    beanBase: '#581020',
    beanHighlight: '#f43f5e',
    cleftColor: '#1e0409',
    bgRadial: 'from-rose-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'caramelo',
    name: 'Caramelo Honey',
    tag: 'Torra Média',
    description: 'Torra média suave com anel bronze caramelo e doçura natural.',
    ringBorder: 'border-amber-600',
    ringGlow: 'ring-amber-600/50 shadow-amber-600/20',
    badge: null,
    beanBase: '#78350f',
    beanHighlight: '#f59e0b',
    cleftColor: '#290f03',
    bgRadial: 'from-amber-900/60 via-slate-950 to-slate-950'
  },
  {
    id: 'espresso',
    name: 'Dark Espresso',
    tag: 'Torra Escura',
    description: 'Espresso intenso com anel índigo moderno e reflexos profundos.',
    ringBorder: 'border-indigo-400',
    ringGlow: 'ring-indigo-400/50 shadow-indigo-500/20',
    badge: null,
    beanBase: '#2e1065',
    beanHighlight: '#818cf8',
    cleftColor: '#0f051d',
    bgRadial: 'from-indigo-950/80 via-slate-950 to-slate-950'
  },
  {
    id: 'organico',
    name: 'Arábica Orgânico',
    tag: 'Sustentável',
    description: 'Café de altitude cultivado com anel esmeralda e folha botânica.',
    ringBorder: 'border-emerald-400',
    ringGlow: 'ring-emerald-400/50 shadow-emerald-500/20',
    badge: 'leaf',
    beanBase: '#064e3b',
    beanHighlight: '#34d399',
    cleftColor: '#022c22',
    bgRadial: 'from-emerald-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'safira',
    name: 'Gourmet Safira',
    tag: 'Microlote',
    description: 'Microlote premiado com anel azul safira reluzente e cristalino.',
    ringBorder: 'border-sky-400',
    ringGlow: 'ring-sky-400/50 shadow-sky-500/20',
    badge: 'sparkle',
    beanBase: '#0c4a6e',
    beanHighlight: '#38bdf8',
    cleftColor: '#041d2d',
    bgRadial: 'from-sky-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'vulcanico',
    name: 'Solo Vulcânico',
    tag: 'Fogo',
    description: 'Grãos de terroir vulcânico com anel laranja magma e notas quentes.',
    ringBorder: 'border-orange-500',
    ringGlow: 'ring-orange-500/50 shadow-orange-500/20',
    badge: 'flame',
    beanBase: '#7c2d12',
    beanHighlight: '#fb923c',
    cleftColor: '#2b0c03',
    bgRadial: 'from-orange-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'ametista',
    name: 'Reserva Imperial',
    tag: 'Púrpura',
    description: 'Edição limitada com anel violeta ametista e notas florais nobres.',
    ringBorder: 'border-purple-400',
    ringGlow: 'ring-purple-400/50 shadow-purple-500/20',
    badge: 'crown',
    beanBase: '#581c87',
    beanHighlight: '#c084fc',
    cleftColor: '#1d0533',
    bgRadial: 'from-purple-950/70 via-slate-950 to-slate-950'
  }
];

export const getUserCoffeeAvatar = (identifier?: string): string => {
  if (!identifier) return 'ouro';
  const clean = identifier.toLowerCase().trim();
  try {
    const saved = localStorage.getItem(`talos_coffee_avatar_${clean}`);
    if (saved && COFFEE_AVATAR_STYLES.some(s => s.id === saved)) {
      return saved;
    }
  } catch {}
  return 'ouro';
};

export const setUserCoffeeAvatar = (identifier: string, styleId: string): void => {
  if (!identifier) return;
  const clean = identifier.toLowerCase().trim();
  try {
    localStorage.setItem(`talos_coffee_avatar_${clean}`, styleId);
    window.dispatchEvent(new Event('talos_avatar_changed'));
  } catch (err) {
    console.warn('Erro ao salvar avatar de café:', err);
  }
};

interface CoffeeBeanVectorProps {
  style: CoffeeAvatarStyle;
  className?: string;
}

export const CoffeeBeanVector: React.FC<CoffeeBeanVectorProps> = ({ style, className = 'w-full h-full' }) => {
  const gradientId = `bean-grad-${style.id}`;
  const highlightId = `bean-high-${style.id}`;

  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id={gradientId} cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor={style.beanHighlight} />
          <stop offset="60%" stopColor={style.beanBase} />
          <stop offset="100%" stopColor={style.cleftColor} />
        </radialGradient>
        <linearGradient id={highlightId} x1="10%" y1="10%" x2="50%" y2="80%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Sombra suave interna */}
      <ellipse cx="24" cy="24" rx="17" ry="14" transform="rotate(-30 24 24)" fill={style.cleftColor} opacity="0.3" />

      {/* Corpo oval do Grão de Café */}
      <path
        d="M13 10 C27 4, 43 14, 40 29 C38 41, 23 44, 11 37 C1 30, 2 15, 13 10 Z"
        fill={`url(#${gradientId})`}
        stroke={style.cleftColor}
        strokeWidth="1"
      />

      {/* Brilho superior suave do grão */}
      <path
        d="M15 12 C24 8, 36 15, 34 25 C31 20, 22 14, 15 12 Z"
        fill={`url(#${highlightId})`}
      />

      {/* Fenda central característica (S-curve natural do café) */}
      <path
        d="M26 8 C23 15, 27 22, 23 30 C20 35, 17 38, 16 40"
        stroke={style.cleftColor}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M26 8 C23 15, 27 22, 23 30 C20 35, 17 38, 16 40"
        stroke={style.beanHighlight}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.6"
      />
    </svg>
  );
};
