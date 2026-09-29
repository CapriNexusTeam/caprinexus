import React from 'react';

export interface CoffeeAvatarStyle {
  id: string;
  name: string;
  tag: string;
  description: string;
  ringBorder: string;
  ringGlow: string;
  bgRadial: string;
  photoUrl: string;
  bgPosition: string;
  bgSize: string;
  imgFilter?: string;
  beanBase?: string;
  beanHighlight?: string;
  cleftColor?: string;
}

export const COFFEE_AVATAR_STYLES: CoffeeAvatarStyle[] = [
  {
    id: 'inteiro',
    name: 'Grão Inteiro',
    tag: 'Torrado Inteiro',
    description: 'Grão arábica nobre inteiro selecionado, com torra média homogênea e fenda natural.',
    ringBorder: 'border-amber-400',
    ringGlow: 'ring-amber-400/40 shadow-amber-500/20',
    bgRadial: 'from-amber-950/70 via-slate-950 to-slate-950',
    photoUrl: '/roasted_coffee_beans.jpg',
    bgPosition: '50% 50%',
    bgSize: '360%',
    imgFilter: 'contrast(1.1) brightness(1.05)'
  },
  {
    id: 'partido',
    name: 'Grão pela Metade',
    tag: 'Pela Metade',
    description: 'Grão de café partido revelando a densidade interna e torra artesanal equilibrada.',
    ringBorder: 'border-rose-400',
    ringGlow: 'ring-rose-400/40 shadow-rose-500/20',
    bgRadial: 'from-rose-950/70 via-slate-950 to-slate-950',
    photoUrl: '/roasted_coffee_beans.jpg',
    bgPosition: '28% 42%',
    bgSize: '380%',
    imgFilter: 'contrast(1.15) brightness(1.02)'
  },
  {
    id: 'verde',
    name: 'Grão Verde',
    tag: 'Verde / Cru',
    description: 'Grão cru natural de altitude antes da torra, preservando a pureza vegetal da lavoura.',
    ringBorder: 'border-emerald-400',
    ringGlow: 'ring-emerald-400/40 shadow-emerald-500/20',
    bgRadial: 'from-emerald-950/70 via-slate-950 to-slate-950',
    photoUrl: '/roasted_coffee_beans.jpg',
    bgPosition: '72% 56%',
    bgSize: '360%',
    imgFilter: 'hue-rotate(95deg) saturate(1.5) brightness(1.15) contrast(1.1)'
  },
  {
    id: 'torrado',
    name: 'Grão Torra Escura',
    tag: 'Torra Escura',
    description: 'Torra escura e aromática com óleos essenciais na superfície para extração consistente.',
    ringBorder: 'border-indigo-400',
    ringGlow: 'ring-indigo-400/40 shadow-indigo-500/20',
    bgRadial: 'from-indigo-950/80 via-slate-950 to-slate-950',
    photoUrl: '/roasted_coffee_beans.jpg',
    bgPosition: '44% 68%',
    bgSize: '380%',
    imgFilter: 'brightness(0.68) contrast(1.4) saturate(0.9)'
  }
];

const LEGACY_STYLE_MAP: Record<string, string> = {
  ouro: 'inteiro',
  caramelo: 'inteiro',
  rubi: 'partido',
  safira: 'partido',
  organico: 'verde',
  ametista: 'verde',
  espresso: 'torrado',
  vulcanico: 'torrado'
};

export const getUserCoffeeAvatar = (identifier?: string): string => {
  if (!identifier) return 'inteiro';
  const clean = identifier.toLowerCase().trim();
  try {
    const saved = localStorage.getItem(`talos_coffee_avatar_${clean}`);
    if (saved) {
      if (COFFEE_AVATAR_STYLES.some(s => s.id === saved)) return saved;
      if (LEGACY_STYLE_MAP[saved]) return LEGACY_STYLE_MAP[saved];
    }
  } catch {}
  return 'inteiro';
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

// Fallback visual vector se necessário
export const CoffeeBeanVector: React.FC<CoffeeBeanVectorProps> = ({ style, className = 'w-full h-full' }) => {
  return (
    <div 
      className={`w-full h-full rounded-full bg-cover bg-no-repeat ${className}`}
      style={{
        backgroundImage: `url('${style.photoUrl}')`,
        backgroundPosition: style.bgPosition,
        backgroundSize: style.bgSize,
        filter: style.imgFilter || 'none'
      }}
    />
  );
};
