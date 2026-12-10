import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  User,
  Smile,
  Scissors,
  Shirt,
  Coffee,
  Shuffle,
  Check,
  RotateCcw,
  X
} from 'lucide-react';
import {
  AvatarConfig,
  AvatarGender,
  AvatarMouth,
  AvatarEyes,
  AvatarEyebrows,
  AvatarFacialHair,
  AvatarEyewear,
  AvatarHairStyle,
  AvatarOutfitStyle,
  AvatarExtra,
  AVATAR_SKIN_TONES,
  AVATAR_BG_TONES,
  AVATAR_HAIR_COLORS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_GLASSES_COLORS,
  DEFAULT_AVATAR_CONFIG
} from '../../types/avatar';
import { createRandomAvatarConfig } from '../../services/avatarStorage';
import AvatarRenderer from './AvatarRenderer';

type StudioTab = 'voce' | 'rosto' | 'cabelo' | 'roupa' | 'extras';

interface AvatarStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentName: string;
  currentConfig: AvatarConfig | null;
  onSave: (avatarConfig: AvatarConfig | null) => void;
}

const STUDIO_TABS: Array<{
  id: StudioTab;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { id: 'voce', label: 'Você', icon: User },
  { id: 'rosto', label: 'Rosto', icon: Smile },
  { id: 'cabelo', label: 'Cabelo', icon: Scissors },
  { id: 'roupa', label: 'Roupa', icon: Shirt },
  { id: 'extras', label: 'Extras', icon: Coffee }
];

const MOUTH_OPTIONS: Array<{ id: AvatarMouth; label: string }> = [
  { id: 'default', label: 'Sorriso' },
  { id: 'serious', label: 'Sério' },
  { id: 'smile', label: 'Sorridente' },
  { id: 'disbelief', label: 'Surpreso' },
  { id: 'twinkle', label: 'Tranquilo' }
];

const EYES_OPTIONS: Array<{ id: AvatarEyes; label: string }> = [
  { id: 'default', label: 'Padrão' },
  { id: 'happy', label: 'Feliz' },
  { id: 'wink', label: 'Piscando' },
  { id: 'squint', label: 'Confiante' }
];

const EYEBROW_OPTIONS: Array<{ id: AvatarEyebrows; label: string }> = [
  { id: 'defaultNatural', label: 'Naturais' },
  { id: 'default', label: 'Clássicas' },
  { id: 'raisedExcitedNatural', label: 'Expressivas' },
  { id: 'flatNatural', label: 'Retas' }
];

const FACIAL_HAIR_OPTIONS: Array<{ id: AvatarFacialHair; label: string }> = [
  { id: 'none', label: 'Nenhuma' },
  { id: 'beardLight', label: 'Barba Curta' },
  { id: 'beardMajestic', label: 'Barba Cheia' },
  { id: 'beardMedium', label: 'Cavanhaque' },
  { id: 'moustacheFancy', label: 'Bigode' }
];

const EYEWEAR_OPTIONS: Array<{ id: AvatarEyewear; label: string }> = [
  { id: 'none', label: 'Nenhum' },
  { id: 'round', label: 'Grau Redondo' },
  { id: 'prescription02', label: 'Grau Quadrado' },
  { id: 'sunglasses', label: 'Óculos de Sol' }
];

const MALE_HAIR_STYLES: Array<{ id: AvatarHairStyle; label: string }> = [
  { id: 'shortFlat', label: 'Curto Clássico' },
  { id: 'theCaesarAndSidePart', label: 'Degradê Lateral' },
  { id: 'shortWaved', label: 'Topete' },
  { id: 'shortCurly', label: 'Cacheado Curto' },
  { id: 'theCaesar', label: 'Raspado' },
  { id: 'shortRound', label: 'Franja' },
  { id: 'shaggy', label: 'Médio Repicado / Shaggy' },
  { id: 'shaggyMullet', label: 'Médio com Franja Lateral' },
  { id: 'straight02', label: 'Longo Solto Masculino' },
  { id: 'bun', label: 'Coque / Preso Masculino' }
];

const FEMALE_HAIR_STYLES: Array<{ id: AvatarHairStyle; label: string }> = [
  { id: 'straight01', label: 'Longo Liso' },
  { id: 'straight02', label: 'Longo Liso Repartido' },
  { id: 'longButNotTooLong', label: 'Longo Ondulado' },
  { id: 'curvy', label: 'Ondulado Solto' },
  { id: 'miaWallace', label: 'Médio Reto' },
  { id: 'bob', label: 'Chanel Clássico' },
  { id: 'curly', label: 'Cacheado Natural' },
  { id: 'bigHair', label: 'Volumoso em Camadas' },
  { id: 'bun', label: 'Coque Alto' }
];

const OUTFIT_STYLES: Array<{ id: AvatarOutfitStyle; label: string }> = [
  { id: 'shirtCrewNeck', label: 'Camiseta Gola Careca' },
  { id: 'shirtVNeck', label: 'Camiseta Gola V' },
  { id: 'hoodie', label: 'Moletom com Capuz' },
  { id: 'blazerAndShirt', label: 'Camisa Social / Blazer' },
  { id: 'collarAndSweater', label: 'Suéter' },
  { id: 'overall', label: 'Jardineira' }
];

const EXTRA_OPTIONS: Array<{ id: AvatarExtra; label: string }> = [
  { id: 'none', label: 'Nenhum' },
  { id: 'cafe', label: 'Xícara de Café' },
  { id: 'capacete', label: 'Capacete' },
  { id: 'cracha', label: 'Crachá' },
  { id: 'headset', label: 'Headset' }
];

export const AvatarStudioModal: React.FC<AvatarStudioModalProps> = ({
  isOpen,
  onClose,
  currentName,
  currentConfig,
  onSave
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('voce');
  const [draftConfig, setDraftConfig] = useState<AvatarConfig | null>(currentConfig);

  useEffect(() => {
    if (!isOpen) return;
    setDraftConfig(currentConfig ? { ...currentConfig } : null);
    setActiveTab('voce');
  }, [isOpen, currentConfig]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeStudioConfig: AvatarConfig = draftConfig || DEFAULT_AVATAR_CONFIG;
  const activeTabInfo = STUDIO_TABS.find(t => t.id === activeTab) || STUDIO_TABS[0];

  const updateField = <K extends keyof AvatarConfig>(key: K, value: AvatarConfig[K]) => {
    setDraftConfig(prev => ({
      ...(prev || DEFAULT_AVATAR_CONFIG),
      [key]: value
    }));
  };

  const handleSelectGender = (gender: AvatarGender) => {
    setDraftConfig(prev => {
      const base = prev || DEFAULT_AVATAR_CONFIG;
      const isMaleHair = MALE_HAIR_STYLES.some(h => h.id === base.hair);
      const isFemHair = FEMALE_HAIR_STYLES.some(h => h.id === base.hair);
      let nextHair = base.hair;
      let nextFacialHair = base.facialHair;
      let nextEyebrows = base.eyebrows;
      if (gender === 'feminino') {
        if (!isFemHair) nextHair = 'longButNotTooLong';
        nextFacialHair = 'none';
        if (!nextEyebrows || nextEyebrows === 'defaultNatural') nextEyebrows = 'default';
      } else {
        if (!isMaleHair) nextHair = 'shortFlat';
        if (!nextEyebrows || nextEyebrows === 'default') nextEyebrows = 'defaultNatural';
      }
      return {
        ...base,
        gender,
        hair: nextHair,
        eyebrows: nextEyebrows,
        facialHair: nextFacialHair
      };
    });
  };

  const handleSurpriseMe = () => {
    const targetGender = draftConfig?.gender || DEFAULT_AVATAR_CONFIG.gender;
    setDraftConfig(createRandomAvatarConfig(targetGender));
  };

  const handleRestoreDefault = () => {
    setDraftConfig(null);
  };

  const handleConfirmSave = () => {
    onSave(draftConfig);
    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-studio-title"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        {/* Cabeçalho Fixo */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-slate-900">
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              ESTÚDIO CAPRINEXUS
            </span>
            <h2 id="avatar-studio-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
              Monte seu personagem
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar estúdio de avatar"
            className="w-9 h-9 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Corpo Interno com Scroll Independente */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Coluna Esquerda: Prévia */}
            <div className="lg:col-span-5 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col items-center gap-4">
              <div className="w-full flex items-center justify-between gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-full bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold uppercase tracking-wider border border-indigo-200 dark:border-indigo-800">
                  ETAPA: {activeTabInfo.label.toUpperCase()}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase tracking-wider">
                  PRÉVIA DO AVATAR
                </span>
              </div>

              <div className="py-2 flex flex-col items-center gap-3">
                <AvatarRenderer
                  config={draftConfig}
                  name={currentName}
                  sizeClass="w-40 h-40 sm:w-44 sm:h-44 text-4xl"
                  className="ring-4 ring-white dark:ring-slate-900 shadow-lg"
                />
                <div className="text-center">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {currentName || 'Usuário'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {draftConfig
                      ? `Avatar ${draftConfig.gender === 'feminino' ? 'Feminino' : 'Masculino'} ativo`
                      : 'Usando avatar padrão do sistema'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSurpriseMe}
                className="w-full h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <Shuffle size={15} />
                <span>Surpreenda-me</span>
              </button>
            </div>

            {/* Coluna Direita: Opções */}
            <div className="lg:col-span-7 flex flex-col gap-4 min-w-0 pb-4">
              {/* 5 Abas */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-x-auto">
                {STUDIO_TABS.map(tab => {
                  const Icon = tab.icon;
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 min-w-[78px] px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700/80'
                      }`}
                    >
                      <Icon size={14} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Aba 1: Você */}
              {activeTab === 'voce' && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Estilo / Gênero
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {([
                        { id: 'masculino' as AvatarGender, label: 'Masculino', previewHair: 'shortFlat' as AvatarHairStyle },
                        { id: 'feminino' as AvatarGender, label: 'Feminino', previewHair: 'longButNotTooLong' as AvatarHairStyle }
                      ]).map(opt => {
                        const selected = Boolean(draftConfig) && activeStudioConfig.gender === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectGender(opt.id)}
                            className={`relative p-3 rounded-xl border flex items-center gap-3 transition-all cursor-pointer ${
                              selected
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-800/50'
                            }`}
                          >
                            <AvatarRenderer
                              config={{
                                ...activeStudioConfig,
                                gender: opt.id,
                                hair: opt.previewHair,
                                facialHair: opt.id === 'feminino' ? 'none' : activeStudioConfig.facialHair
                              }}
                              sizeClass="w-12 h-12"
                            />
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{opt.label}</span>
                            {selected && (
                              <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                      Tom de Pele
                    </p>
                    <div className="flex items-center flex-wrap gap-3">
                      {AVATAR_SKIN_TONES.map(tone => {
                        const selected = Boolean(draftConfig) && activeStudioConfig.skinTone === tone.hex;
                        return (
                          <button
                            key={tone.id}
                            type="button"
                            onClick={() => updateField('skinTone', tone.hex)}
                            aria-label={tone.label}
                            title={tone.label}
                            className={`relative w-11 h-11 rounded-full border border-black/15 flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                              selected
                                ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-105'
                                : 'hover:scale-105'
                            }`}
                            style={{ backgroundColor: tone.hex }}
                          >
                            {selected && (
                              <span className="w-5 h-5 rounded-full bg-indigo-600/90 text-white flex items-center justify-center shadow-sm">
                                <Check size={12} strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Fundo do Medalhão
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {AVATAR_BG_TONES.map(bg => {
                        const selected = Boolean(draftConfig) && activeStudioConfig.bgTone === bg.hex;
                        return (
                          <button
                            key={bg.id}
                            type="button"
                            onClick={() => updateField('bgTone', bg.hex)}
                            className={`relative p-2.5 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer ${
                              selected
                                ? 'border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                            }`}
                          >
                            <span className="w-7 h-7 rounded-full border border-black/15 shrink-0" style={{ backgroundColor: bg.hex }} />
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-left leading-tight">
                              {bg.label}
                            </span>
                            {selected && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Aba 2: Rosto */}
              {activeTab === 'rosto' && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Expressões da Boca
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {MOUTH_OPTIONS.map(opt => {
                        const selected = Boolean(draftConfig) && activeStudioConfig.mouth === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateField('mouth', opt.id)}
                            className={`relative p-2.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                              selected
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                            }`}
                          >
                            {selected && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                            <AvatarRenderer config={{ ...activeStudioConfig, mouth: opt.id }} sizeClass="w-12 h-12" />
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center leading-tight">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Olhos
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {EYES_OPTIONS.map(opt => {
                        const selected = Boolean(draftConfig) && activeStudioConfig.eyes === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateField('eyes', opt.id)}
                            className={`relative p-2.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                              selected
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                            }`}
                          >
                            {selected && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                            <AvatarRenderer config={{ ...activeStudioConfig, eyes: opt.id }} sizeClass="w-12 h-12" />
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center leading-tight">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Sobrancelhas
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {EYEBROW_OPTIONS.map(opt => {
                        const currentEyebrow =
                          activeStudioConfig.eyebrows ||
                          (activeStudioConfig.gender === 'feminino' ? 'default' : 'defaultNatural');
                        const selected = Boolean(draftConfig) && currentEyebrow === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateField('eyebrows', opt.id)}
                            className={`relative p-2.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                              selected
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                            }`}
                          >
                            {selected && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                            <AvatarRenderer config={{ ...activeStudioConfig, eyebrows: opt.id }} sizeClass="w-12 h-12" />
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center leading-tight">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {activeStudioConfig.gender !== 'feminino' && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        Barba e Bigode
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {FACIAL_HAIR_OPTIONS.map(opt => {
                          const selected = Boolean(draftConfig) && activeStudioConfig.facialHair === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => updateField('facialHair', opt.id)}
                              className={`relative p-2.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                                selected
                                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                              }`}
                            >
                              {selected && (
                                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                  <Check size={10} strokeWidth={3} />
                                </span>
                              )}
                              <AvatarRenderer config={{ ...activeStudioConfig, facialHair: opt.id }} sizeClass="w-12 h-12" />
                              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center leading-tight">
                                {opt.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Óculos
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {EYEWEAR_OPTIONS.map(opt => {
                        const selected = Boolean(draftConfig) && activeStudioConfig.eyewear === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateField('eyewear', opt.id)}
                            className={`relative p-2.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                              selected
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                            }`}
                          >
                            {selected && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                            <AvatarRenderer config={{ ...activeStudioConfig, eyewear: opt.id }} sizeClass="w-12 h-12" />
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center leading-tight">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {activeStudioConfig.eyewear !== 'none' && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                        Cor dos Óculos
                      </p>
                      <div className="flex items-center flex-wrap gap-3">
                        {AVATAR_GLASSES_COLORS.map(color => {
                          const currentGlassesColor = (activeStudioConfig.glassesColor || '#262E33').toUpperCase();
                          const selected = Boolean(draftConfig) && currentGlassesColor === color.hex.toUpperCase();
                          return (
                            <button
                              key={color.id}
                              type="button"
                              onClick={() => updateField('glassesColor', color.hex)}
                              aria-label={color.label}
                              title={color.label}
                              className={`relative w-10 h-10 rounded-full border border-black/15 flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                                selected
                                  ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-105'
                                  : 'hover:scale-105'
                              }`}
                              style={{ backgroundColor: color.hex }}
                            >
                              {selected && (
                                <span className="w-5 h-5 rounded-full bg-indigo-600/90 text-white flex items-center justify-center shadow-sm">
                                  <Check size={12} strokeWidth={3} />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Aba 3: Cabelo */}
              {activeTab === 'cabelo' && (
                <div className="space-y-4">
                  {(activeStudioConfig.gender === 'feminino'
                    ? [
                        { title: 'Cabelos Femininos', list: FEMALE_HAIR_STYLES },
                        { title: 'Cabelos Masculinos', list: MALE_HAIR_STYLES }
                      ]
                    : [
                        { title: 'Cabelos Masculinos', list: MALE_HAIR_STYLES },
                        { title: 'Cabelos Femininos', list: FEMALE_HAIR_STYLES }
                      ]
                  ).map(group => (
                    <div key={group.title}>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        {group.title}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {group.list.map(opt => {
                          const selected = Boolean(draftConfig) && activeStudioConfig.hair === opt.id;
                          return (
                            <button
                              key={`${group.title}-${opt.id}`}
                              type="button"
                              onClick={() => updateField('hair', opt.id)}
                              className={`relative p-2.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                                selected
                                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                              }`}
                            >
                              {selected && (
                                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                  <Check size={10} strokeWidth={3} />
                                </span>
                              )}
                              <AvatarRenderer config={{ ...activeStudioConfig, hair: opt.id }} sizeClass="w-12 h-12" />
                              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center leading-tight">
                                {opt.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Cor do Cabelo
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {AVATAR_HAIR_COLORS.map(color => {
                        const selected = Boolean(draftConfig) && activeStudioConfig.hairColor === color.hex;
                        return (
                          <button
                            key={color.id}
                            type="button"
                            onClick={() => updateField('hairColor', color.hex)}
                            className={`relative p-2.5 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                              selected
                                ? 'border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                            }`}
                          >
                            <span className="w-6 h-6 rounded-full border border-black/15 shrink-0" style={{ backgroundColor: color.hex }} />
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-left leading-tight">
                              {color.label}
                            </span>
                            {selected && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Aba 4: Roupa */}
              {activeTab === 'roupa' && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Modelos de Roupa
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {OUTFIT_STYLES.map(opt => {
                        const selected = Boolean(draftConfig) && activeStudioConfig.outfit === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateField('outfit', opt.id)}
                            className={`relative p-2.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                              selected
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                            }`}
                          >
                            {selected && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                            <AvatarRenderer config={{ ...activeStudioConfig, outfit: opt.id }} sizeClass="w-12 h-12" />
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center leading-tight">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Cores da Roupa
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {AVATAR_OUTFIT_COLORS.map(color => {
                        const selected = Boolean(draftConfig) && activeStudioConfig.outfitColor === color.hex;
                        return (
                          <button
                            key={color.id}
                            type="button"
                            onClick={() => updateField('outfitColor', color.hex)}
                            className={`relative p-2.5 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                              selected
                                ? 'border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                            }`}
                          >
                            <span className="w-6 h-6 rounded-full border border-black/15 shrink-0" style={{ backgroundColor: color.hex }} />
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-left leading-tight">
                              {color.label}
                            </span>
                            {selected && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Aba 5: Extras */}
              {activeTab === 'extras' && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Badge Opcional no Canto do Avatar
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {EXTRA_OPTIONS.map(opt => {
                      const selected = Boolean(draftConfig) && activeStudioConfig.extra === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateField('extra', opt.id)}
                          className={`relative p-3 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                            selected
                              ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                          }`}
                        >
                          {selected && (
                            <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                              <Check size={10} strokeWidth={3} />
                            </span>
                          )}
                          <AvatarRenderer config={{ ...activeStudioConfig, extra: opt.id }} sizeClass="w-12 h-12" />
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center leading-tight">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Rodapé Fixo */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRestoreDefault}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Restaurar Padrão</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              Salvar Avatar
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
};

export default AvatarStudioModal;
