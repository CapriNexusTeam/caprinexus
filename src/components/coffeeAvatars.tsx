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
    name: 'Bourbon Amarelo',
    tag: 'Especial',
    description: 'Arábica nobre de colheita seletiva com tons âmbar e torra equilibrada.',
    ringBorder: 'border-amber-400',
    ringGlow: 'ring-amber-400/40 shadow-amber-500/15',
    badge: null,
    beanBase: '#5c2b0c',
    beanHighlight: '#d97706',
    cleftColor: '#1c0a02',
    bgRadial: 'from-amber-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'rubi',
    name: 'Bourbon Vermelho',
    tag: 'Cereja',
    description: 'Café cereja maduro com torra tradicional e perfil encorpado.',
    ringBorder: 'border-rose-500',
    ringGlow: 'ring-rose-500/40 shadow-rose-500/15',
    badge: null,
    beanBase: '#581020',
    beanHighlight: '#f43f5e',
    cleftColor: '#1e0409',
    bgRadial: 'from-rose-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'caramelo',
    name: 'Caramelo Honey',
    tag: 'Torra Média',
    description: 'Processamento honey suave com notas adocicadas de caramelo.',
    ringBorder: 'border-amber-600',
    ringGlow: 'ring-amber-600/40 shadow-amber-600/15',
    badge: null,
    beanBase: '#6d310e',
    beanHighlight: '#f59e0b',
    cleftColor: '#290f03',
    bgRadial: 'from-amber-900/60 via-slate-950 to-slate-950'
  },
  {
    id: 'espresso',
    name: 'Dark Espresso',
    tag: 'Torra Escura',
    description: 'Torra intensa e aromática para extração de espresso consistente.',
    ringBorder: 'border-indigo-400',
    ringGlow: 'ring-indigo-400/40 shadow-indigo-500/15',
    badge: null,
    beanBase: '#251642',
    beanHighlight: '#818cf8',
    cleftColor: '#0c0717',
    bgRadial: 'from-indigo-950/80 via-slate-950 to-slate-950'
  },
  {
    id: 'organico',
    name: 'Arábica Orgânico',
    tag: 'Sustentável',
    description: 'Grãos cultivados em altitude com práticas sustentáveis e torra artesanal.',
    ringBorder: 'border-emerald-400',
    ringGlow: 'ring-emerald-400/40 shadow-emerald-500/15',
    badge: null,
    beanBase: '#133e2b',
    beanHighlight: '#34d399',
    cleftColor: '#051f15',
    bgRadial: 'from-emerald-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'safira',
    name: 'Microlote Safira',
    tag: 'Microlote',
    description: 'Lote selecionado de alta pontuação SCA com torra clara de precisão.',
    ringBorder: 'border-sky-400',
    ringGlow: 'ring-sky-400/40 shadow-sky-500/15',
    badge: null,
    beanBase: '#123e59',
    beanHighlight: '#38bdf8',
    cleftColor: '#051926',
    bgRadial: 'from-sky-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'vulcanico',
    name: 'Solo Vulcânico',
    tag: 'Minerais',
    description: 'Grãos com acidez viva e terroir vulcânico marcante.',
    ringBorder: 'border-orange-500',
    ringGlow: 'ring-orange-500/40 shadow-orange-500/15',
    badge: null,
    beanBase: '#6c2b12',
    beanHighlight: '#fb923c',
    cleftColor: '#250c04',
    bgRadial: 'from-orange-950/70 via-slate-950 to-slate-950'
  },
  {
    id: 'ametista',
    name: 'Reserva Especial',
    tag: 'Edição Única',
    description: 'Colheita especial de grãos densos com notas florais e corpo licoroso.',
    ringBorder: 'border-purple-400',
    ringGlow: 'ring-purple-400/40 shadow-purple-500/15',
    badge: null,
    beanBase: '#431963',
    beanHighlight: '#c084fc',
    cleftColor: '#160721',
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
  const rimLightId = `bean-rim-${style.id}`;

  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        {/* Iluminação volumétrica 3D do corpo do grão torrado */}
        <radialGradient id={gradientId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={style.beanHighlight} />
          <stop offset="45%" stopColor={style.beanBase} />
          <stop offset="100%" stopColor={style.cleftColor} />
        </radialGradient>

        {/* Brilho especular sutil no ombro superior do grão */}
        <linearGradient id={highlightId} x1="20%" y1="10%" x2="50%" y2="60%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        {/* Luz ambiente na curvatura externa */}
        <linearGradient id={rimLightId} x1="80%" y1="20%" x2="20%" y2="90%">
          <stop offset="0%" stopColor={style.beanHighlight} stopOpacity="0.3" />
          <stop offset="100%" stopColor={style.cleftColor} stopOpacity="0.8" />
        </linearGradient>
      </defs>

      {/* Sombra de projeção do grão */}
      <g transform="rotate(-24 24 24)">
        <ellipse cx="24" cy="25" rx="13" ry="18" fill="#000000" opacity="0.35" />

        {/* Corpo anatômico e realista do Grão de Café Arábica */}
        <path
          d="M 24 6.5 C 31.2 7.2, 36.5 14.2, 36.5 24 C 36.5 33.2, 31.2 40.8, 24 41.5 C 16.8 40.8, 11.5 33.2, 11.5 24 C 11.5 14.2, 16.8 7.2, 24 6.5 Z"
          fill={`url(#${gradientId})`}
          stroke={`url(#${rimLightId})`}
          strokeWidth="1.2"
        />

        {/* Brilho especular na curvatura do lóbulo superior */}
        <path
          d="M 23 9 C 18 10.5, 14 16, 14 23 C 14 20, 16 13, 21 10 C 22 9.5, 22.5 9.2, 23 9 Z"
          fill={`url(#${highlightId})`}
        />

        {/* Fenda Central Natural e Orgânica (S-Curve autêntica do Grão de Café) */}
        {/* Sulco profundo da fissura central */}
        <path
          d="M 24 7 C 22.2 13, 21.2 17.5, 24.5 23.5 C 27.2 28.2, 25.8 34, 24 41"
          stroke={style.cleftColor}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Detalhe de vinco interno suave (pergaminho/silverskin) */}
        <path
          d="M 24.6 8 C 22.8 13.8, 22 17.8, 25.1 23.5 C 27.6 28.2, 26.2 34, 24.6 40"
          stroke={style.beanHighlight}
          strokeWidth="0.8"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* Micro-sulco interno para profundidade tátil */}
        <path
          d="M 23.4 9.5 C 21.8 14.5, 21.2 18, 23.8 23 C 25.6 27, 24.5 32, 23.4 38"
          stroke="#000000"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.8"
        />
      </g>
    </svg>
  );
};
