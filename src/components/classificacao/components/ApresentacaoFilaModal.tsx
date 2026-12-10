import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { GuiaRebeneficio, ProducaoApontamento } from '../types';
import { fetchCollectionFromTurso } from '../../../services/tursoService';
import { 
  formatarDataBr, 
  getHojeStr, 
  somarDias, 
  calcularFilaAtualSacas,
  calcularMediaProducao30DiasOficial,
  obterAspectoBadgeStyle 
} from '../calculations';
import { TalosBrainLogo } from '../../TalosBrainLogo';
import { 
  TrendingUp, 
  Layers, 
  Clock, 
  ListOrdered, 
  PlayCircle, 
  AlertTriangle, 
  X
} from 'lucide-react';

interface ApresentacaoFilaModalProps {
  isOpen: boolean;
  onClose: () => void;
  guias: GuiaRebeneficio[];
  apontamentos?: ProducaoApontamento[];
  onRefreshData?: () => Promise<void> | void;
  tituloPainel?: string;
  tvLabel?: string;
  themeColor?: 'amber' | 'cyan' | 'emerald';
}

/**
 * Normaliza o nome do cliente garantindo estritamente a grafia CAPRICORNIO sem acento no "O"
 */
function normalizarCliente(nome?: string): string {
  if (!nome || nome.trim() === '') return 'CAPRICORNIO';
  const limpo = nome.trim();
  if (/capric[oó]rnio/i.test(limpo)) {
    return 'CAPRICORNIO';
  }
  return limpo.toUpperCase();
}

/**
 * Componente de texto dinâmico (Marquee):
 * Quando o texto ultrapassar a largura disponível do card, movimenta suavemente
 * da esquerda para a direita, pausa nas extremidades e repete a animação.
 */
interface MarqueeTextProps {
  text: string;
  className?: string;
  style?: React.CSSProperties;
}

const MarqueeText: React.FC<MarqueeTextProps> = ({ text, className = '', style }) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLSpanElement>(null);
  const [shouldAnimate, setShouldAnimate] = React.useState(false);
  const [overflowPixels, setOverflowPixels] = React.useState(0);

  React.useEffect(() => {
    const el = containerRef.current;
    const content = contentRef.current;
    if (!el || !content) return;

    const measure = () => {
      const containerW = el.clientWidth;
      const contentW = content.scrollWidth;
      if (contentW > containerW + 4) {
        setShouldAnimate(true);
        setOverflowPixels(contentW - containerW + 14);
      } else {
        setShouldAnimate(false);
        setOverflowPixels(0);
      }
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  const durationSec = Math.max(4.5, overflowPixels / 20);

  return (
    <div ref={containerRef} className="overflow-hidden w-full relative min-w-0">
      <span
        ref={contentRef}
        className={`inline-block whitespace-nowrap will-change-transform ${className}`}
        style={{
          ...style,
          ...(shouldAnimate
            ? {
                animation: `marqueeGlide ${durationSec}s ease-in-out infinite alternate`,
                ['--marquee-dist' as any]: `-${overflowPixels}px`
              }
            : {})
        }}
      >
        {text}
      </span>
    </div>
  );
};

/**
 * Componente de Observação Dinâmica (Vertical):
 * Exibe o texto completo da observação com quebra de linha automática.
 * Se a altura do conteúdo ultrapassar a altura máxima disponível, ativa uma
 * animação vertical suave (subindo e descendo alternadamente), pausando nas
 * extremidades para permitir leitura completa sem alterar o tamanho do bloco.
 */
interface DynamicObservationTextProps {
  text: string;
  className?: string;
}

const DynamicObservationText: React.FC<DynamicObservationTextProps> = ({ text, className = '' }) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [shouldAnimate, setShouldAnimate] = React.useState(false);
  const [overflowPixels, setOverflowPixels] = React.useState(0);

  React.useEffect(() => {
    const el = containerRef.current;
    const content = contentRef.current;
    if (!el || !content) return;

    const measure = () => {
      const containerH = el.clientHeight;
      const contentH = content.scrollHeight;
      if (contentH > containerH + 3) {
        setShouldAnimate(true);
        setOverflowPixels(contentH - containerH + 6);
      } else {
        setShouldAnimate(false);
        setOverflowPixels(0);
      }
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    ro.observe(content);
    return () => ro.disconnect();
  }, [text]);

  const durationSec = Math.max(5, overflowPixels / 10);

  return (
    <div ref={containerRef} className={`overflow-hidden w-full h-full relative min-h-0 ${!shouldAnimate ? 'flex items-center justify-center' : ''}`}>
      <div
        ref={contentRef}
        className={`w-full text-xs sm:text-sm lg:text-base text-slate-100 font-medium leading-relaxed break-words will-change-transform text-center ${className}`}
        style={
          shouldAnimate
            ? {
                animation: `marqueeGlideVertical ${durationSec}s ease-in-out infinite alternate`,
                ['--marquee-vdist' as any]: `-${overflowPixels}px`
              }
            : undefined
        }
      >
        {text}
      </div>
    </div>
  );
};

export const ApresentacaoFilaModal: React.FC<ApresentacaoFilaModalProps> = ({
  isOpen,
  onClose,
  guias: propGuias,
  apontamentos: propApontamentos = [],
  onRefreshData,
  tituloPainel,
  tvLabel,
  themeColor = 'amber'
}) => {
  const [guias, setGuias] = useState<GuiaRebeneficio[]>(propGuias);
  const [apontamentos, setApontamentos] = useState<ProducaoApontamento[]>(propApontamentos);
  const isSyncingRef = useRef(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  // Escala automática proporcional para compensar zoom do navegador (110%, 125%, 150%)
  // e resoluções com menor altura/largura, mantendo o layout uniforme e sem cortes
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      document.body.dataset.presentationMode = 'true';
    } else {
      delete document.body.dataset.presentationMode;
    }
    return () => {
      delete document.body.dataset.presentationMode;
    };
  }, [isOpen]);

  useEffect(() => {
    setGuias(propGuias);
  }, [propGuias]);

  useEffect(() => {
    setApontamentos(propApontamentos);
  }, [propApontamentos]);

  // Polling silencioso em tempo real no Turso (6s) + foco/visibilidade + evento intra-aba
  useEffect(() => {
    if (!isOpen) return;

    let active = true;

    const syncSilentlyFromTurso = async () => {
      if (!active || isSyncingRef.current) return;
      isSyncingRef.current = true;
      try {
        if (onRefreshData) {
          await onRefreshData();
        } else {
          const [tursoGuias, tursoApontamentos] = await Promise.all([
            fetchCollectionFromTurso<GuiaRebeneficio>('rebeneficio_guias'),
            fetchCollectionFromTurso<ProducaoApontamento>('rebeneficio_producao')
          ]);
          if (!active) return;
          if (Array.isArray(tursoGuias) && tursoGuias.length > 0) {
            setGuias(tursoGuias);
          }
          if (Array.isArray(tursoApontamentos) && tursoApontamentos.length > 0) {
            setApontamentos(tursoApontamentos);
          }
        }
      } catch {
        // Atualização silenciosa sem interromper o Painel TV
      } finally {
        isSyncingRef.current = false;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncSilentlyFromTurso();
      }
    };

    const handleFocusOrCustom = () => {
      void syncSilentlyFromTurso();
    };

    void syncSilentlyFromTurso();
    const intervalId = window.setInterval(() => {
      void syncSilentlyFromTurso();
    }, 5000);

    window.addEventListener('focus', handleFocusOrCustom);
    window.addEventListener('capri:rebeneficio-updated', handleFocusOrCustom);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusOrCustom);
      window.removeEventListener('capri:rebeneficio-updated', handleFocusOrCustom);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isOpen, onRefreshData]);

  // Função centralizada para fechar com saída suave de tela cheia
  const handleClose = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onClose();
  };

  // Ao abrir o modo apresentação, entrar diretamente em Fullscreen na TV/Monitor e marcar estado global
  useEffect(() => {
    if (isOpen) {
      document.body.dataset.modoApresentacao = 'true';
      sessionStorage.setItem('talos_modo_apresentacao', 'true');
      window.dispatchEvent(new CustomEvent('talos_modo_apresentacao_change', { detail: { isOpen: true } }));

      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else {
      delete document.body.dataset.modoApresentacao;
      sessionStorage.removeItem('talos_modo_apresentacao');
      window.dispatchEvent(new CustomEvent('talos_modo_apresentacao_change', { detail: { isOpen: false } }));
    }

    return () => {
      delete document.body.dataset.modoApresentacao;
      sessionStorage.removeItem('talos_modo_apresentacao');
      window.dispatchEvent(new CustomEvent('talos_modo_apresentacao_change', { detail: { isOpen: false } }));
    };
  }, [isOpen]);

  // Sincronização estrita de saída da tela cheia:
  // No navegador, a tecla ESC aciona nativamente a saída de fullscreen pelo navegador.
  // Escutamos o evento 'fullscreenchange' para que o ESC feche o Modo Apresentação
  // exatamente com o mesmo comportamento do botão 'X'.
  useEffect(() => {
    if (!isOpen) return;

    let hasBeenInFullscreen = Boolean(document.fullscreenElement);

    const handleFullscreenChange = () => {
      if (document.fullscreenElement) {
        hasBeenInFullscreen = true;
      } else {
        // Se saiu do fullscreen (ex: o usuário pressionou ESC no teclado)
        // Fecha o modo de apresentação por completo, espelhando o clique no 'X'
        if (hasBeenInFullscreen) {
          onClose();
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, [isOpen, onClose]);

  // Cálculo de escala responsiva automática para neutralizar distorções causadas por zoom
  useEffect(() => {
    if (!isOpen) return;

    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        const targetWidth = 1600;
        const targetHeight = 920;

        const scaleX = window.innerWidth / targetWidth;
        const scaleY = window.innerHeight / targetHeight;

        const calculated = Math.min(scaleX, scaleY);
        if (calculated < 1) {
          setScale(Math.max(0.67, Math.min(1, Math.round(calculated * 100) / 100)));
        } else {
          setScale(1);
        }
      } else {
        setScale(1);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isOpen]);

  // Relógio em tempo real a cada segundo
  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  // Tecla ESC para fechar modo apresentação (em fase de captura)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen]);

  // Bloqueio de scroll no body durante a exibição da tela cheia
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  // 1. Produção Média Diária Oficial — Últimos 30 Dias Corridos
  const metricas30Dias = useMemo(() => {
    return calcularMediaProducao30DiasOficial(apontamentos, 800, guias);
  }, [apontamentos, guias]);

  const producaoMedia30Dias = metricas30Dias.mediaDiaria;

  // 2. Fila atual e guias ativas organizadas ESTRITAMENTE em ordem crescente de posição (#ordem)
  // Espelho em tempo real da sequência real do sistema
  const filaAtualSacas = useMemo(() => calcularFilaAtualSacas(guias), [guias]);
  const guiasAtivas = useMemo(() => {
    return guias
      .filter(g => g.status === 'Pendente' || g.status === 'Em execução' || g.status === 'Pausado')
      .sort((a, b) => {
        const ordA = typeof a.ordem === 'number' && !isNaN(a.ordem) ? a.ordem : 999999;
        const ordB = typeof b.ordem === 'number' && !isNaN(b.ordem) ? b.ordem : 999999;
        if (ordA !== ordB) return ordA - ordB;
        return (a.criadoEm || '').localeCompare(b.criadoEm || '');
      });
  }, [guias]);

  const guiasPendentes = useMemo(() => guiasAtivas.filter(g => g.status === 'Pendente'), [guiasAtivas]);
  const guiasEmExecucao = useMemo(() => guiasAtivas.filter(g => g.status === 'Em execução'), [guiasAtivas]);

  // Transição automática dinâmica caso haja múltiplas guias em execução (ex: máquinas operando em paralelo)
  const [activeExecIndex, setActiveExecIndex] = useState(0);

  useEffect(() => {
    if (guiasEmExecucao.length <= 1) {
      setActiveExecIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setActiveExecIndex(prev => (prev + 1) % guiasEmExecucao.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [guiasEmExecucao.length]);

  // Guia em execução atual (prioridade para a selecionada/rotacionada em 'Em execução', senão primeira ativa da fila)
  const guiaPrincipalExecucao = useMemo(() => {
    if (guiasEmExecucao.length > 0) {
      return guiasEmExecucao[activeExecIndex % guiasEmExecucao.length];
    }
    return guiasAtivas.length > 0 ? guiasAtivas[0] : null;
  }, [guiasEmExecucao, guiasAtivas, activeExecIndex]);

  // Posição sequencial relativa na fila ativa (1 a N), espelhando o painel principal
  const posicaoPrincipal = useMemo(() => {
    if (!guiaPrincipalExecucao) return 1;
    const foundIndex = guiasAtivas.findIndex(g => g.id === guiaPrincipalExecucao.id);
    return foundIndex !== -1 ? foundIndex + 1 : 1;
  }, [guiaPrincipalExecucao, guiasAtivas]);

  const isRealmenteEmExecucao = guiasEmExecucao.length > 0;
  const isLimparLinhaExecucao = Boolean(guiaPrincipalExecucao?.necessarioLimparLinha);

  // Informação de RFA da guia em execução (se houver certificado RFA ou menção de RFA)
  const rfaInfo = useMemo(() => {
    if (!guiaPrincipalExecucao) return null;
    const cert = guiaPrincipalExecucao.certificado?.trim();
    if (cert && cert !== '-' && cert.toLowerCase() !== 'convencional') {
      return cert;
    }
    const obs = guiaPrincipalExecucao.observacoes || '';
    const matchRfa = obs.match(/\b(RFA[^\s,;.]*)/i);
    if (matchRfa) {
      return matchRfa[1].toUpperCase();
    }
    return null;
  }, [guiaPrincipalExecucao]);

  // 3. Capacidade Comprometida — Quantidade de Dias de Produção
  const diasParaZerarFila = useMemo(() => {
    if (producaoMedia30Dias <= 0) return 0;
    return Math.round((filaAtualSacas / producaoMedia30Dias) * 10) / 10;
  }, [filaAtualSacas, producaoMedia30Dias]);

  const dataFilaLivre = useMemo(() => {
    return somarDias(getHojeStr(), diasParaZerarFila);
  }, [diasParaZerarFila]);

  if (!isOpen) return null;

  // Formatação de data completa (Dia da semana, data e ano) com visual aumentado para TV
  const diaSemana = currentTime.toLocaleDateString('pt-BR', { weekday: 'long' });
  const diaSemanaCap = diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1);
  const dataExtenso = currentTime.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  const horaFormatada = currentTime.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  const totalGuias = guiasAtivas.length;
  const gridColsClass = totalGuias <= 4
    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'
    : totalGuias <= 8
    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-4'
    : totalGuias <= 16
    ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5'
    : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-5';

  const isCyanTheme = themeColor === 'cyan';
  const isEmeraldTheme = themeColor === 'emerald';

  const relogioColorClass = isCyanTheme
    ? 'text-cyan-400 drop-shadow-[0_0_14px_rgba(6,182,212,0.4)]'
    : isEmeraldTheme
    ? 'text-emerald-400 drop-shadow-[0_0_14px_rgba(16,185,129,0.4)]'
    : 'text-amber-400 drop-shadow-[0_0_14px_rgba(245,158,11,0.4)]';

  const card1BorderClass = isCyanTheme
    ? 'border-cyan-500/40 shadow-cyan-500/5'
    : isEmeraldTheme
    ? 'border-emerald-500/40 shadow-emerald-500/5'
    : 'border-amber-500/40 shadow-amber-500/5';

  const card1TextColor = isCyanTheme
    ? 'text-cyan-400'
    : isEmeraldTheme
    ? 'text-emerald-400'
    : 'text-amber-400';

  const card2HoverBorder = isCyanTheme
    ? 'hover:border-cyan-500/30'
    : isEmeraldTheme
    ? 'hover:border-emerald-500/30'
    : 'hover:border-amber-500/30';

  const card2IconColor = isCyanTheme
    ? 'text-cyan-500'
    : isEmeraldTheme
    ? 'text-emerald-500'
    : 'text-amber-500';

  const card2TextColor = isCyanTheme
    ? 'text-cyan-400'
    : isEmeraldTheme
    ? 'text-emerald-400'
    : 'text-amber-400';

  const cardGuiaNormalClass = isCyanTheme
    ? 'bg-slate-950/90 border-2 border-cyan-500/80 hover:border-cyan-400 text-slate-200 shadow-md shadow-cyan-500/10'
    : isEmeraldTheme
    ? 'bg-slate-950/90 border-2 border-emerald-500/80 hover:border-emerald-400 text-slate-200 shadow-md shadow-emerald-500/10'
    : 'bg-slate-950/90 border-2 border-amber-500/80 hover:border-amber-400 text-slate-200 shadow-md shadow-amber-500/10';

  const cardGuiaNormalNumeroColor = isCyanTheme
    ? 'text-cyan-400'
    : isEmeraldTheme
    ? 'text-emerald-400'
    : 'text-amber-400';

  const cardGuiaNormalStatusColor = isCyanTheme
    ? 'text-cyan-400/90'
    : isEmeraldTheme
    ? 'text-emerald-400/90'
    : 'text-amber-400/90';

  const cardGuiaNormalBorderTop = isCyanTheme
    ? 'border-cyan-500/20'
    : isEmeraldTheme
    ? 'border-emerald-500/20'
    : 'border-amber-500/20';

  const modalContent = (
    <div className="fixed inset-0 z-[999999] bg-slate-950 text-slate-100 w-screen h-screen max-w-none max-h-none overflow-y-auto overflow-x-hidden flex flex-col justify-between p-2.5 sm:p-4 lg:p-5 xl:p-6 pb-8 sm:pb-6 lg:pb-6 select-none font-sans">
      {/* Container 100% Fullscreen sem largura máxima fixa com ajuste de escala anti-zoom */}
      <div 
        className="relative z-10 w-full min-h-full flex flex-col gap-2.5 sm:gap-3"
        style={scale < 1 ? ({ zoom: scale } as React.CSSProperties) : undefined}
      >
        {/* =========================================================================
            BARRA SUPERIOR FIXA NO TOPO COM FUNDO TOTALMENTE UNIFORME:
            Sem caixas de desfoque parciais ou recortes atrás do logotipo
            ========================================================================= */}
        <div className="sticky top-0 z-30 w-full pb-2 bg-slate-950 border-b border-slate-800/80 lg:border-b-0 shrink-0 flex flex-col gap-1.5 sm:gap-2">
          {/* =========================================================================
              1. CABEÇALHO COM DISTRIBUIÇÃO BALANCEADA:
                 - Canto Esquerdo: Logotipo + CAPRI NEXUS + Tempo Real
                 - Centro: Data por extenso
                 - Canto Direito: Horário em Destaque + Botão de Fechar ('X')
              ========================================================================= */}
          <header className="flex flex-col md:grid md:grid-cols-12 items-center justify-between gap-1.5 sm:gap-2 md:gap-3 pb-1.5 lg:pb-2 lg:border-b lg:border-slate-800/80 shrink-0">
            {/* Canto Esquerdo: Identidade Visual CAPRI NEXUS + TEMPO REAL */}
            <div className="w-full md:col-span-4 flex items-center justify-between md:justify-start gap-2 sm:gap-4 min-w-0">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <TalosBrainLogo className="h-8 w-8 sm:h-10 sm:w-10 lg:h-12 lg:w-12 shrink-0 select-none talos-brain-living drop-shadow-[0_0_16px_rgba(245,158,11,0.35)]" />
                <span className="talos-brand-gradient text-xl sm:text-2xl lg:text-4xl xl:text-5xl font-black tracking-wider uppercase whitespace-nowrap leading-none">
                  CAPRI NEXUS
                </span>
                <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 text-xs font-bold tracking-wider uppercase shrink-0 select-none">
                  <span className="relative flex items-center justify-center w-2.5 h-2.5 shrink-0 overflow-visible">
                    <span className="animate-ping absolute inline-flex h-3.5 w-3.5 rounded-full bg-emerald-400/60 pointer-events-none" style={{ borderRadius: '9999px' }}></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" style={{ borderRadius: '9999px' }}></span>
                  </span>
                  <span className="leading-none">Tempo Real</span>
                </div>
              </div>

              {/* Ação Fechar em Telas Reduzidas (Mobile) */}
              <div className="flex md:hidden items-center shrink-0">
                <button
                  type="button"
                  onClick={handleClose}
                  className="p-2 rounded-xl bg-slate-900/90 text-slate-400 hover:text-rose-400 border border-slate-800 transition-colors cursor-pointer"
                  title="Fechar Modo Apresentação (ESC)"
                  aria-label="Fechar Modo Apresentação"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Centro: Data Centralizada na Barra Superior */}
            <div className="w-full md:col-span-4 text-center flex items-center justify-center">
              <span className="text-xs sm:text-base lg:text-xl xl:text-2xl font-bold text-slate-200 capitalize tracking-wide whitespace-nowrap">
                {diaSemanaCap}, {dataExtenso}
              </span>
            </div>

            {/* Canto Direito: Horário em Destaque + Botão Fechar ('X') */}
            <div className="w-full md:col-span-4 flex items-center justify-center md:justify-end gap-4 sm:gap-6 lg:gap-8">
              <span className={`text-xl sm:text-4xl lg:text-5xl xl:text-6xl font-black font-mono tracking-tight leading-none whitespace-nowrap ${relogioColorClass}`}>
                {horaFormatada}
              </span>

              {/* Ações Desktop: Apenas o botão Fechar ('X') */}
              <div className="hidden md:flex items-center">
                <button
                  type="button"
                  onClick={handleClose}
                  className="p-2.5 sm:p-3 rounded-xl bg-slate-900/90 hover:bg-rose-950/80 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-500/40 transition-all cursor-pointer shadow-md shrink-0"
                  title="Fechar Modo Apresentação (ESC)"
                  aria-label="Fechar Modo Apresentação"
                >
                  <X size={22} />
                </button>
              </div>
            </div>
          </header>

          {/* =========================================================================
              2. IDENTIFICAÇÃO DO PAINEL CENTRALIZADA:
                 PAINEL OPERACIONAL DE MAQUINAÇÃO E CONTROLE DE FILA (Em uma única linha)
              ========================================================================= */}
          <div className="shrink-0 text-center flex items-center justify-center px-1">
            <p className={`text-[10px] xs:text-[11px] sm:text-xs md:text-sm lg:text-base font-extrabold tracking-[0.05em] sm:tracking-[0.15em] lg:tracking-[0.25em] uppercase text-center whitespace-nowrap ${
              themeColor === 'cyan'
                ? 'text-cyan-400/90'
                : themeColor === 'emerald'
                ? 'text-emerald-400/90'
                : 'text-amber-400/90'
            }`}>
              {tvLabel ? `${tvLabel} • ` : ''}{tituloPainel || 'PAINEL OPERACIONAL DE MAQUINAÇÃO E CONTROLE DE FILA'}
            </p>
          </div>
        </div>

        {/* =========================================================================
            3. INDICADORES SUPERIORES COM DESTAQUE MODERADO E MAIOR LEITURA À DISTÂNCIA:
               - MÉDIA DIÁRIA (30 DIAS) e FILA DE ESPERA TOTAL em super destaque
               - Capacidade Comprometida, Guias na Fila e Guias em Execução
           ========================================================================= */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 lg:gap-3.5 shrink-0">
          {/* Card 1: Produção Média Diária — Destaque Maior */}
          <div className={`bg-slate-900/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 lg:p-4 border-2 shadow-xl relative overflow-hidden flex flex-col justify-between ${card1BorderClass}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs sm:text-sm font-black uppercase tracking-wider truncate ${card1TextColor}`}>
                Média Diária (30 Dias)
              </span>
              <TrendingUp size={18} className={`${card1TextColor} shrink-0`} />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black text-white font-mono tracking-tight leading-none">
                {producaoMedia30Dias.toLocaleString('pt-BR')}
              </span>
              <span className={`text-xs sm:text-sm font-extrabold font-sans ${card1TextColor}`}>
                sc / dia
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 truncate">
              {metricas30Dias.totalSacas30Dias.toLocaleString('pt-BR')} sc em {metricas30Dias.diasComProducao} dias produtivos
            </p>
          </div>

          {/* Card 2: Fila de Espera Total — Destaque Maior */}
          <div className={`bg-slate-900/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 lg:p-4 border-2 border-slate-800 shadow-xl relative overflow-hidden flex flex-col justify-between ${card2HoverBorder}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-black text-slate-300 uppercase tracking-wider truncate">
                Fila de Espera Total
              </span>
              <Layers size={18} className={`${card2IconColor} shrink-0`} />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className={`text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black font-mono tracking-tight leading-none ${card2TextColor}`}>
                {filaAtualSacas.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-slate-400 font-sans">
                sacas
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 truncate">
              Volume total aguardando processo
            </p>
          </div>

          {/* Card 3: Capacidade Comprometida */}
          <div className="bg-slate-900/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 lg:p-4 border border-slate-800 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-indigo-300 uppercase tracking-wider truncate">
                Capacidade Comprometida
              </span>
              <Clock size={18} className="text-indigo-400 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-indigo-400 font-mono tracking-tight leading-none">
                {diasParaZerarFila}
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-400 font-sans">
                dias
              </span>
            </div>
            <p className="text-xs text-indigo-300/80 mt-1 truncate font-mono">
              Previsão de término: {formatarDataBr(dataFilaLivre)}
            </p>
          </div>

          {/* Card 4: Guias na Fila */}
          <div className="bg-slate-900/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 lg:p-4 border border-slate-800 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-300 uppercase tracking-wider truncate">
                Guias na Fila
              </span>
              <ListOrdered size={18} className="text-emerald-400 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-emerald-400 font-mono tracking-tight leading-none">
                {guiasAtivas.length}
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-400 font-sans">
                guias
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 truncate">
              {guiasPendentes.length} lotes pendentes na fila
            </p>
          </div>

          {/* Card 5: Guias em Execução */}
          <div className="col-span-2 sm:col-span-1 bg-slate-900/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 lg:p-4 border border-emerald-500/30 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-emerald-300 uppercase tracking-wider truncate">
                Guias em Execução
              </span>
              <PlayCircle size={18} className="text-emerald-400 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-emerald-400 font-mono tracking-tight leading-none">
                {guiasEmExecucao.length}
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-400 font-sans">
                ativa{guiasEmExecucao.length !== 1 ? 's' : ''}
              </span>
            </div>
            <p className="text-xs text-emerald-400/80 mt-1 truncate">
              Processando na máquina agora
            </p>
          </div>
        </section>

        {/* =========================================================================
            4. BLOCO DA GUIA EM EXECUÇÃO:
               - Hierarquia: NÚMERO DA GUIA (Maior destaque) → CLIENTE (Proporcional) → STATUS / CONDIÇÃO
               - Remoção da palavra "GUIA", mantendo somente o código com maior destaque
               - Borda/contorno vermelho em destaque caso "Necessário limpar a linha" esteja ativo
               - Painel de apresentação dinâmico em tempo real e rotação entre guias em execução
           ========================================================================= */}
        <section className="shrink-0">
          {guiaPrincipalExecucao ? (
            <div 
              className={`rounded-2xl p-3 sm:p-4 lg:p-5 shadow-2xl relative overflow-hidden transition-all duration-500 ${
                isLimparLinhaExecucao
                  ? 'bg-gradient-to-r from-slate-900 via-rose-950/40 to-slate-900 border-2 border-rose-500 ring-2 ring-rose-500/50 shadow-[0_0_35px_rgba(244,63,94,0.45)]'
                  : 'bg-gradient-to-r from-slate-900 via-emerald-950/25 to-slate-900 border-2 border-emerald-500/80 ring-2 ring-emerald-500/30'
              }`}
            >
              {/* Linha Superior Integrada: Posição, Status, Cliente, RFA e Exibindo X de Y no canto direito */}
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-800/80 text-xs flex-wrap gap-2">
                <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap min-w-0">
                  {guiasEmExecucao.length > 1 && (
                    <>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold uppercase tracking-wider border border-emerald-500/40 flex items-center gap-1.5 text-[11px] sm:text-xs">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        {guiasEmExecucao.length} GUIAS EM EXECUÇÃO
                      </span>
                      <span className="text-slate-600 font-bold">|</span>
                    </>
                  )}

                  {/* 1. POSIÇÃO */}
                  <div className="px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[11px] sm:text-xs font-black tracking-wider uppercase font-mono shadow-xs">
                    POSIÇÃO #{posicaoPrincipal}
                  </div>

                  <span className="text-slate-600 font-bold">|</span>

                  {/* 2. STATUS EM EXECUÇÃO */}
                  <div className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-[11px] sm:text-xs font-black tracking-wider uppercase flex items-center gap-1.5 shadow-xs">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    {isRealmenteEmExecucao ? 'EM EXECUÇÃO' : 'PRÓXIMA DA FILA'}
                  </div>

                  <span className="text-slate-600 font-bold">|</span>

                  {/* 3. CLIENTE NA LINHA SUPERIOR */}
                  <div className="px-2.5 py-0.5 rounded-md bg-slate-800/90 border border-slate-700/80 text-amber-400 font-black text-xs sm:text-sm uppercase tracking-wide truncate max-w-[280px] sm:max-w-[420px] shadow-xs">
                    {normalizarCliente(guiaPrincipalExecucao.depositante)}
                  </div>

                  {/* 4. RFA (Exibido apenas quando existir informação) */}
                  {rfaInfo && (
                    <>
                      <span className="text-slate-600 font-bold">|</span>
                      <span className="inline-block px-2.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-[11px] sm:text-xs font-black border border-indigo-500/40 uppercase tracking-wider shadow-xs">
                        {rfaInfo}
                      </span>
                    </>
                  )}

                  {/* 5. Aspecto do Café (Qualidade) */}
                  {guiaPrincipalExecucao.aspecto && (
                    <>
                      <span className="text-slate-600 font-bold">|</span>
                      <span className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] sm:text-xs font-black border uppercase tracking-wider shadow-xs ${
                        obterAspectoBadgeStyle(guiaPrincipalExecucao.aspecto)?.bg || 'bg-slate-800'
                      } ${
                        obterAspectoBadgeStyle(guiaPrincipalExecucao.aspecto)?.text || 'text-slate-200'
                      } ${
                        obterAspectoBadgeStyle(guiaPrincipalExecucao.aspecto)?.border || 'border-slate-700'
                      }`}>
                        ASPECTO: {guiaPrincipalExecucao.aspecto}
                      </span>
                    </>
                  )}

                  {isLimparLinhaExecucao && (
                    <>
                      <span className="text-slate-600 font-bold">|</span>
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] sm:text-xs font-black border uppercase tracking-wider ${
                        guiaPrincipalExecucao?.tipoLimpezaQualidade === 'completa'
                          ? 'bg-rose-500/30 text-rose-300 border-rose-500 animate-pulse shadow-[0_0_12px_rgba(244,63,94,0.5)]'
                          : 'bg-amber-500/25 text-amber-300 border-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                      }`}>
                        <span className="relative flex h-2 w-2 shrink-0">
                          {guiaPrincipalExecucao?.tipoLimpezaQualidade === 'completa' && (
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                          )}
                          <span className={`relative inline-flex rounded-full h-2 w-2 ${guiaPrincipalExecucao?.tipoLimpezaQualidade === 'completa' ? 'bg-rose-500' : 'bg-amber-400'}`}></span>
                        </span>
                        {guiaPrincipalExecucao?.tipoLimpezaQualidade === 'completa' ? 'LIMPEZA COMPLETA OBRIGATÓRIA' : 'LIMPEZA PADRÃO OBRIGATÓRIA'}
                      </span>
                    </>
                  )}
                </div>

                {/* 5. CANTO SUPERIOR DIREITO: Exibindo 1 de X */}
                {guiasEmExecucao.length > 1 && (
                  <div className="flex items-center gap-2 ml-auto shrink-0">
                    <span className="text-slate-400 font-mono text-[11px] sm:text-xs font-bold">
                      Exibindo {activeExecIndex + 1} de {guiasEmExecucao.length}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {guiasEmExecucao.map((g, i) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setActiveExecIndex(i)}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            i === (activeExecIndex % guiasEmExecucao.length)
                              ? 'w-5 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' 
                              : 'w-2 bg-slate-700 hover:bg-slate-500'
                          }`}
                          title={`Alternar para Guia ${g.numeroGuia}`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-4 w-full">
                {/* 1. ÁREA PRINCIPAL: NÚMERO DA GUIA (Maior destaque visual, totalmente limpo, sem contorno nem caixa) */}
                <div className="flex flex-col justify-center min-w-0 shrink-0 pr-2">
                  <span className="text-6xl sm:text-7xl lg:text-8xl xl:text-9xl font-black font-mono tracking-tight leading-none text-white select-all">
                    {guiaPrincipalExecucao.numeroGuia}
                  </span>
                </div>

                {/* 2. ÁREA CENTRAL: OBSERVAÇÃO DA GUIA (Centralizada, sem prefixo OBS.:) */}
                <div className="flex-1 min-w-0 flex flex-col justify-center lg:px-4 py-2 lg:py-0">
                  <div className="h-[96px] sm:h-[105px] lg:h-[112px] rounded-xl bg-slate-950/80 border border-slate-800/90 p-2 sm:p-2.5 flex flex-col shadow-inner relative overflow-hidden group hover:border-slate-700 transition-colors">
                    <div className="flex items-center justify-center mb-1 shrink-0">
                      <span className="text-[11px] sm:text-xs lg:text-sm font-black uppercase text-amber-400 tracking-wider flex items-center justify-center gap-1.5 text-center">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-500"></span>
                        </span>
                        OBSERVAÇÃO DA GUIA
                      </span>
                    </div>
                    <div className="flex-1 min-h-0 overflow-hidden relative">
                      <DynamicObservationText 
                        text={
                          guiaPrincipalExecucao.observacoes?.trim()
                            ? guiaPrincipalExecucao.observacoes.trim()
                            : 'Nenhuma observação registrada para esta guia.'
                        } 
                      />
                    </div>
                  </div>
                </div>

                {/* 3. ÁREA DIREITA: VOLUME | INÍCIO | PREVISÃO DE TÉRMINO (Títulos e números centralizados) */}
                <div className="flex-initial lg:w-[40%] xl:w-[42%] min-w-0 flex items-center">
                  <div className="w-full h-[96px] sm:h-[105px] lg:h-[112px] rounded-xl bg-slate-950/85 border border-slate-800/90 grid grid-cols-3 items-stretch shadow-lg overflow-hidden divide-x divide-slate-800/90">
                    {/* VOLUME */}
                    <div className="text-center px-2 py-2 sm:px-3 sm:py-2.5 flex flex-col justify-center items-center hover:bg-slate-900/40 transition-colors">
                      <span className="text-[11px] sm:text-xs lg:text-sm font-black uppercase text-slate-300 tracking-wider block mb-1">
                        VOLUME
                      </span>
                      <div className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black font-mono text-emerald-400 leading-none drop-shadow-[0_0_14px_rgba(52,211,153,0.35)]">
                        {Number(guiaPrincipalExecucao.quantidadeSacas).toLocaleString('pt-BR')}
                        <span className="text-xs sm:text-sm lg:text-base font-extrabold text-slate-400 ml-1 font-sans">SC</span>
                      </div>
                    </div>

                    {/* INÍCIO */}
                    <div className="text-center px-2 py-2 sm:px-3 sm:py-2.5 flex flex-col justify-center items-center hover:bg-slate-900/40 transition-colors">
                      <span className="text-[11px] sm:text-xs lg:text-sm font-black uppercase text-slate-300 tracking-wider block mb-1">
                        INÍCIO
                      </span>
                      <div className="text-base sm:text-lg lg:text-xl xl:text-2xl font-black font-mono text-white leading-none whitespace-nowrap">
                        {formatarDataBr(guiaPrincipalExecucao.dataInicioProcessamento)}
                      </div>
                    </div>

                    {/* PREVISÃO DE TÉRMINO */}
                    <div className="text-center px-2 py-2 sm:px-3 sm:py-2.5 flex flex-col justify-center items-center bg-amber-500/5 hover:bg-amber-500/10 transition-colors">
                      <span className="text-[11px] sm:text-xs lg:text-sm font-black uppercase text-amber-400 tracking-wider block mb-1">
                        PREVISÃO DE TÉRMINO
                      </span>
                      <div className="text-base sm:text-lg lg:text-xl xl:text-2xl font-black font-mono text-amber-400 leading-none drop-shadow-[0_0_14px_rgba(245,158,11,0.35)] whitespace-nowrap">
                        {formatarDataBr(guiaPrincipalExecucao.previsaoTermino)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 text-center text-slate-400 text-sm">
              Nenhuma guia na fila neste momento.
            </div>
          )}
        </section>

        {/* =========================================================================
            5. SEQUÊNCIA PROGRAMADA DA FILA:
               - Cabeçalho: Título integrado com contador ("SEQUÊNCIA PROGRAMADA DA FILA — X GUIAS")
               - Divisão Superior Meio a Meio: [#POSIÇÃO] GUIA (Esq) | VOLUME (SC) + STATUS (Dir) com fontes ampliadas
               - Rodapé: CLIENTE: [Nome] com mesma fonte, mesmo tamanho e cor amarela/dourada
            ========================================================================= */}
        <section className="bg-slate-900/90 rounded-2xl border border-slate-800/90 shadow-xl overflow-hidden flex flex-col shrink-0 min-h-0">
          {/* Cabeçalho da Seção com Contador Integrado */}
          <div className="px-4 py-2 sm:py-2.5 border-b border-slate-800 flex items-center bg-slate-950/70 shrink-0">
            <div className="flex items-center gap-2.5">
              <ListOrdered size={18} className="text-amber-400" />
              <h3 className="text-xs sm:text-sm lg:text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
                <span>SEQUÊNCIA PROGRAMADA DA FILA</span>
                <span className="text-amber-500 font-extrabold">—</span>
                <span className="text-amber-400 font-mono font-black tracking-normal">
                  {guiasAtivas.length} {guiasAtivas.length === 1 ? 'GUIA' : 'GUIAS'}
                </span>
              </h3>
            </div>
          </div>

          {/* Grade/Lista: Lista vertical contínua no mobile e Grade proporcional em Desktop/TV */}
          <div className={`p-2 sm:p-2.5 lg:p-3 flex flex-col md:grid md:${gridColsClass} gap-2 sm:gap-2.5 lg:gap-3 overflow-visible content-start`}>
            {guiasAtivas.length === 0 ? (
              <div className="col-span-full py-12 text-center text-slate-500 text-sm font-semibold">
                Nenhuma guia aguardando na fila de maquinação.
              </div>
            ) : (
              guiasAtivas.map((g, idx) => {
                const isExec = g.status === 'Em execução';
                const isPausado = g.status === 'Pausado';
                const posicao = idx + 1;
                const isLimparLinha = Boolean(g.necessarioLimparLinha);

                return (
                  <div
                    key={g.id}
                    className={`flex flex-col justify-between p-2 sm:p-2.5 lg:p-3 rounded-xl sm:rounded-2xl transition-all w-full min-h-[82px] sm:min-h-[88px] ${
                      isExec
                        ? 'bg-gradient-to-br from-emerald-950/80 via-slate-900 to-emerald-950/60 border-2 border-emerald-500 text-white shadow-xl shadow-emerald-500/25 ring-2 ring-emerald-500/50'
                        : isLimparLinha
                        ? 'bg-gradient-to-br from-purple-950/40 via-slate-950 to-slate-950 border-2 border-purple-500 text-slate-200 shadow-xl shadow-purple-500/25 ring-2 ring-purple-500/50 animate-pulse'
                        : isPausado
                        ? 'bg-gradient-to-br from-amber-950/50 via-slate-950 to-slate-950 border-2 border-amber-400 text-slate-200 shadow-xl shadow-amber-500/25 ring-1 ring-amber-400/50'
                        : cardGuiaNormalClass
                    }`}
                  >
                    {/* Divisão Superior: Flex responsivo sem quebras nem sobreposição no celular */}
                    <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
                      {/* Lado Esquerdo: Sequência (#973) + Número da Guia (RC051826) */}
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-md font-mono font-black text-xs sm:text-sm lg:text-base shrink-0 ${
                            isExec
                              ? 'bg-emerald-500 text-slate-950 shadow-md'
                              : isPausado
                              ? 'bg-amber-500/30 text-amber-300 border border-amber-400/80'
                              : 'bg-slate-800 text-slate-200 border border-slate-700'
                          }`}
                        >
                          #{posicao}
                        </span>
                        <span
                          className={`font-mono font-black truncate tracking-tight leading-none ${
                            isExec
                              ? 'text-base sm:text-lg lg:text-xl xl:text-2xl text-emerald-400 drop-shadow-[0_0_12px_rgba(52,211,153,0.35)]'
                              : isPausado
                              ? 'text-sm sm:text-base lg:text-lg xl:text-xl text-amber-300'
                              : `text-sm sm:text-base lg:text-lg xl:text-xl ${cardGuiaNormalNumeroColor}`
                          }`}
                        >
                          {g.numeroGuia}
                        </span>
                      </div>

                      {/* Lado Direito: Aspecto posicionado ACIMA da Quantidade de Sacas e Status */}
                      <div className="flex flex-col items-end justify-center shrink-0 max-w-[45%]">
                        {g.aspecto && (
                          <span 
                            className={`px-1.5 py-0.5 rounded font-mono font-bold text-[9px] sm:text-[10px] uppercase border truncate max-w-full mb-1 leading-none ${
                              obterAspectoBadgeStyle(g.aspecto)?.bg || 'bg-slate-800'
                            } ${
                              obterAspectoBadgeStyle(g.aspecto)?.text || 'text-slate-200'
                            } ${
                              obterAspectoBadgeStyle(g.aspecto)?.border || 'border-slate-700'
                            }`}
                            title={`Aspecto: ${g.aspecto}`}
                          >
                            {g.aspecto}
                          </span>
                        )}

                        <span
                          className={`font-mono font-black leading-none whitespace-nowrap ${
                            isExec
                              ? 'text-xs sm:text-sm lg:text-base xl:text-lg text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.3)]'
                              : isPausado
                              ? 'text-xs sm:text-sm lg:text-base xl:text-lg text-amber-300'
                              : 'text-xs sm:text-sm lg:text-base xl:text-lg text-emerald-400'
                          }`}
                        >
                          {Number(g.quantidadeSacas).toLocaleString('pt-BR')}{' '}
                          <span
                            className={`font-bold font-sans ${
                              isExec
                                ? 'text-[10px] sm:text-xs text-emerald-300/90'
                                : 'text-[10px] sm:text-xs text-slate-400'
                            }`}
                          >
                            SC
                          </span>
                        </span>

                        {/* Status (EM EXECUÇÃO / PAUSADA / PENDENTE) */}
                        {isExec ? (
                          <span className="text-[9px] sm:text-[10px] lg:text-xs font-black text-emerald-300 uppercase tracking-wider animate-pulse flex items-center justify-end gap-1 mt-0.5 whitespace-nowrap">
                            <span className="relative flex h-1.5 w-1.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                            </span>
                            EM EXECUÇÃO
                          </span>
                        ) : isPausado ? (
                          <span className="text-[9px] sm:text-[10px] lg:text-xs font-black text-amber-300 uppercase tracking-wider flex items-center justify-end gap-1 mt-0.5 whitespace-nowrap bg-amber-950/80 px-2 py-0.5 rounded-full border border-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.35)]">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 inline-block shadow-[0_0_4px_rgba(245,158,11,0.9)] animate-pulse"></span>
                            ● PAUSADA
                          </span>
                        ) : (
                          <span className={`text-[9px] sm:text-[10px] lg:text-xs font-black uppercase tracking-wider text-right mt-0.5 whitespace-nowrap ${cardGuiaNormalStatusColor}`}>
                            PENDENTE
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Rodapé (Cliente à esquerda com Marquee dinâmico + Aviso em vermelho se necessário limpar a linha) */}
                    <div
                      className={`pt-1 sm:pt-1.5 mt-1 border-t flex items-center justify-between gap-1.5 min-w-0 ${
                        isExec 
                          ? 'border-emerald-500/30' 
                          : isLimparLinha 
                          ? 'border-purple-500/40' 
                          : isPausado
                          ? 'border-amber-400/40'
                          : cardGuiaNormalBorderTop
                      }`}
                    >
                      <div className="flex items-center gap-1 min-w-0 text-left flex-1 overflow-hidden">
                        <span className="text-slate-400 font-bold mr-0.5 text-[9px] sm:text-[10px] shrink-0 font-mono">CLIENTE:</span>
                        <MarqueeText
                          text={normalizarCliente(g.depositante)}
                          className="text-white font-black text-[11px] sm:text-xs lg:text-sm font-mono uppercase tracking-wider"
                        />
                      </div>

                      {isLimparLinha && (
                        <div className={`shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded border ${
                          g.tipoLimpezaQualidade === 'completa'
                            ? 'bg-rose-500/20 border-rose-500/50 animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.3)]'
                            : 'bg-amber-500/20 border-amber-500/50'
                        }`}>
                          <span className="relative flex h-1.5 w-1.5 shrink-0">
                            {g.tipoLimpezaQualidade === 'completa' && (
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                            )}
                            <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${g.tipoLimpezaQualidade === 'completa' ? 'bg-rose-500' : 'bg-amber-400'}`}></span>
                          </span>
                          <span className={`text-[8px] xs:text-[9px] sm:text-[10px] font-black font-mono tracking-wider uppercase whitespace-nowrap ${
                            g.tipoLimpezaQualidade === 'completa' ? 'text-rose-400' : 'text-amber-300'
                          }`}>
                            {g.tipoLimpezaQualidade === 'completa' ? 'LIMPEZA COMPLETA' : 'LIMPEZA PADRÃO'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Observação se houver, com animação Marquee suave */}
                    {g.observacoes && (
                      <div className="pt-0.5 mt-0.5 border-t border-slate-800/60 flex items-center gap-1 min-w-0 w-full overflow-hidden text-left">
                        <span className="text-slate-400 font-bold text-[8px] sm:text-[9px] shrink-0 font-mono">OBS:</span>
                        <MarqueeText
                          text={g.observacoes}
                          className="text-amber-300/90 text-[9px] sm:text-[10px] font-sans italic"
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};



