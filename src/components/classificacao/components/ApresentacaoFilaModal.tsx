import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { GuiaRebeneficio, ProducaoApontamento } from '../types';
import { 
  formatarDataBr, 
  getHojeStr, 
  somarDias, 
  calcularFilaAtualSacas,
  calcularMediaProducao30DiasOficial 
} from '../calculations';
import { TalosBrainLogo } from '../../TalosBrainLogo';
import { 
  TrendingUp, 
  Layers, 
  Clock, 
  ListOrdered, 
  PlayCircle, 
  Maximize2, 
  Minimize2, 
  ArrowRight,
  X
} from 'lucide-react';

interface ApresentacaoFilaModalProps {
  isOpen: boolean;
  onClose: () => void;
  guias: GuiaRebeneficio[];
  apontamentos?: ProducaoApontamento[];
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

export const ApresentacaoFilaModal: React.FC<ApresentacaoFilaModalProps> = ({
  isOpen,
  onClose,
  guias,
  apontamentos = []
}) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Função centralizada para fechar com saída suave de tela cheia
  const handleClose = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onClose();
  };

  // Ao abrir o modo apresentação, entrar diretamente em Fullscreen na TV/Monitor
  useEffect(() => {
    if (isOpen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }, [isOpen]);

  // Relógio em tempo real a cada segundo
  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  // Tecla ESC para fechar modo apresentação
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Sincronização do estado de Fullscreen nativo
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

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

  // Alternar Fullscreen nativo
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // 1. Produção Média Diária Oficial — Últimos 30 Dias Corridos
  const metricas30Dias = useMemo(() => {
    return calcularMediaProducao30DiasOficial(apontamentos);
  }, [apontamentos]);

  const producaoMedia30Dias = metricas30Dias.mediaDiaria;

  // 2. Fila atual e guias ativas organizadas ESTRITAMENTE em ordem crescente de posição (#ordem)
  // Espelho em tempo real da sequência real do sistema
  const filaAtualSacas = useMemo(() => calcularFilaAtualSacas(guias), [guias]);
  const guiasAtivas = useMemo(() => {
    return guias
      .filter(g => g.status === 'Pendente' || g.status === 'Em execução')
      .sort((a, b) => {
        const ordA = typeof a.ordem === 'number' && !isNaN(a.ordem) ? a.ordem : 999999;
        const ordB = typeof b.ordem === 'number' && !isNaN(b.ordem) ? b.ordem : 999999;
        if (ordA !== ordB) return ordA - ordB;
        return a.numeroGuia.localeCompare(b.numeroGuia);
      });
  }, [guias]);

  const guiasPendentes = useMemo(() => guiasAtivas.filter(g => g.status === 'Pendente'), [guiasAtivas]);
  const guiasEmExecucao = useMemo(() => guiasAtivas.filter(g => g.status === 'Em execução'), [guiasAtivas]);

  // Guia em execução atual (prioridade para status 'Em execução', senão primeira ativa da fila)
  const guiaPrincipalExecucao = useMemo(() => {
    if (guiasEmExecucao.length > 0) return guiasEmExecucao[0];
    return guiasAtivas.length > 0 ? guiasAtivas[0] : null;
  }, [guiasEmExecucao, guiasAtivas]);

  const isRealmenteEmExecucao = guiasEmExecucao.length > 0;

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
  const gridColsClass = totalGuias <= 6
    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    : totalGuias <= 12
    ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
    : totalGuias <= 20
    ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4'
    : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';

  const modalContent = (
    <div className="fixed inset-0 z-[999999] bg-slate-950 text-slate-100 w-screen h-screen max-w-none max-h-none overflow-y-auto lg:overflow-hidden flex flex-col justify-between p-2.5 sm:p-4 lg:p-5 xl:p-6 pb-8 sm:pb-6 lg:pb-6 select-none font-sans">
      {/* Background de Iluminação Profissional para TV (Ambient Glow) */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-amber-500/10 rounded-full blur-[140px]" />
        <div className="absolute top-1/2 -right-32 w-96 h-96 bg-indigo-500/10 rounded-full blur-[140px]" />
        <div className="absolute -bottom-32 left-1/3 w-96 h-96 bg-emerald-500/10 rounded-full blur-[140px]" />
      </div>

      {/* Container 100% Fullscreen sem largura máxima fixa para ocupar 100% da tela de qualquer TV */}
      <div className="relative z-10 w-full min-h-full lg:h-full flex flex-col lg:justify-between gap-2.5 sm:gap-3">
        {/* =========================================================================
            BARRA SUPERIOR FIXA NO TOPO (Até a identificação do painel operacional):
            No mobile, fica travada no topo da visualização (sticky top-0) com fundo sólido e desfoque,
            mantendo o topo sempre visível enquanto todo o conteúdo inferior rola continuamente.
            ========================================================================= */}
        <div className="sticky top-0 z-30 -mx-2.5 sm:-mx-4 lg:mx-0 px-2.5 sm:px-4 lg:px-0 -mt-2.5 sm:-mt-4 lg:mt-0 pt-2.5 sm:pt-4 lg:pt-0 pb-2 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 lg:border-b-0 shrink-0 flex flex-col gap-1.5 sm:gap-2">
          {/* =========================================================================
              1. CABEÇALHO COM DISTRIBUIÇÃO BALANCEADA:
                 - Mobile/Reduzido: Flexível com botões acessíveis e sem encavalar textos
                 - Desktop/TV: Grid de 3 blocos proporcionais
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

              {/* Ações em Telas Reduzidas (Mobile) no canto superior direito */}
              <div className="flex md:hidden items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="p-2 rounded-xl bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800"
                  title={isFullscreen ? 'Recolher Tela Cheia' : 'Expandir Tela Cheia'}
                  aria-label="Alternar Tela Cheia"
                >
                  {isFullscreen ? <Minimize2 size={18} className="text-amber-400" /> : <Maximize2 size={18} className="text-amber-400" />}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="p-2 rounded-xl bg-slate-900/90 text-slate-400 hover:text-rose-400 border border-slate-800"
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

            {/* Canto Direito: Horário em Destaque + Botões Desktop */}
            <div className="w-full md:col-span-4 flex items-center justify-center md:justify-end gap-4 sm:gap-6 lg:gap-8">
              <span className="text-xl sm:text-4xl lg:text-5xl xl:text-6xl font-black font-mono text-amber-400 tracking-tight leading-none drop-shadow-[0_0_14px_rgba(245,158,11,0.4)] whitespace-nowrap">
                {horaFormatada}
              </span>

              {/* Ações Desktop: Alternar Tela Cheia e Fechar */}
              <div className="hidden md:flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="p-2.5 sm:p-3 lg:p-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 hover:border-amber-500/40 transition-all cursor-pointer shadow-md shrink-0"
                  title={isFullscreen ? 'Recolher Tela Cheia' : 'Expandir Tela Cheia'}
                  aria-label="Alternar Tela Cheia"
                >
                  {isFullscreen ? (
                    <Minimize2 size={22} className="text-amber-400" />
                  ) : (
                    <Maximize2 size={22} className="text-amber-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  className="p-2.5 sm:p-3 lg:p-3.5 rounded-xl bg-slate-900/90 hover:bg-rose-950/80 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-500/40 transition-all cursor-pointer shadow-md shrink-0"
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
            <p className="text-[10px] xs:text-[11px] sm:text-xs md:text-sm lg:text-base font-extrabold text-amber-400/90 tracking-[0.05em] sm:tracking-[0.15em] lg:tracking-[0.25em] uppercase text-center whitespace-nowrap">
              PAINEL OPERACIONAL DE MAQUINAÇÃO E CONTROLE DE FILA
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
          <div className="bg-slate-900/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 lg:p-4 border-2 border-amber-500/40 shadow-xl shadow-amber-500/5 relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-black text-amber-400 uppercase tracking-wider truncate">
                Média Diária (30 Dias)
              </span>
              <TrendingUp size={18} className="text-amber-400 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black text-white font-mono tracking-tight leading-none">
                {producaoMedia30Dias.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-amber-400 font-sans">
                sc / dia
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 truncate">
              {metricas30Dias.totalSacas30Dias.toLocaleString('pt-BR')} sc em {metricas30Dias.diasComProducao} dias produtivos
            </p>
          </div>

          {/* Card 2: Fila de Espera Total — Destaque Maior */}
          <div className="bg-slate-900/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 lg:p-4 border-2 border-slate-800 hover:border-amber-500/30 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-black text-slate-300 uppercase tracking-wider truncate">
                Fila de Espera Total
              </span>
              <Layers size={18} className="text-amber-500 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black text-amber-400 font-mono tracking-tight leading-none">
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
               - Lado Esquerdo: Blocos equalizados [POSIÇÃO no topo / Status logo abaixo] + À frente: GUIA: [Nº] · [CLIENTE] com fonte ampliada
               - Lado Direito: VOLUME → INÍCIO → PREVISÃO DE TÉRMINO centralizados e com números e textos ampliados
           ========================================================================= */}
        <section className="shrink-0">
          {guiaPrincipalExecucao ? (
            <div className="bg-gradient-to-r from-slate-900 via-emerald-950/25 to-slate-900 border-2 border-emerald-500/80 rounded-2xl p-3 sm:p-4 lg:p-5 shadow-2xl relative overflow-hidden ring-2 ring-emerald-500/30">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-3.5 sm:gap-4 lg:gap-6">
                {/* Lado Esquerdo: Bloco Equalizado [POSIÇÃO / Status] + À frente: GUIA e CLIENTE ampliados */}
                <div className="lg:col-span-6 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-6 border-b lg:border-b-0 lg:border-r border-slate-800/80 pb-2.5 lg:pb-0 lg:pr-6 min-w-0">
                  {/* Bloco Vertical Equalizado: POSIÇÃO no topo e Status logo abaixo com mesmas dimensões, caixa alta e proporções */}
                  <div className="w-full sm:w-40 lg:w-44 flex flex-row sm:flex-col gap-1.5 shrink-0">
                    {/* 1. Bloco POSIÇÃO em caixa alta */}
                    <div className="flex-1 sm:w-full text-center py-1 sm:py-1.5 px-2 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/40 text-xs sm:text-sm lg:text-base font-black tracking-wider uppercase whitespace-nowrap shadow-xs">
                      POSIÇÃO #{guiaPrincipalExecucao.ordem || 1}
                    </div>

                    {/* 2. Bloco Status de Execução Equalizado */}
                    <div className="flex-1 sm:w-full text-center py-1 sm:py-1.5 px-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-xs sm:text-sm lg:text-base font-black tracking-wider uppercase animate-pulse flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                      {isRealmenteEmExecucao ? 'EM EXECUÇÃO' : 'PRÓXIMA DA FILA'}
                    </div>
                  </div>

                  {/* Centralizado horizontalmente no vão livre entre o bloco de posição/status à esquerda e a divisória à direita */}
                  <div className="flex-1 flex flex-col items-center justify-center text-center min-w-0 px-2 lg:px-4 w-full">
                    <div className="flex flex-wrap items-baseline justify-center gap-2 sm:gap-3 lg:gap-4 text-center w-full">
                      <span className="text-xl sm:text-3xl lg:text-4xl xl:text-5xl font-black font-mono tracking-tight whitespace-nowrap">
                        <span className="text-slate-400 font-black mr-1.5 sm:mr-2">GUIA:</span>
                        <span className="text-white">{guiaPrincipalExecucao.numeroGuia}</span>
                      </span>
                      <span className="text-xl sm:text-3xl lg:text-4xl xl:text-5xl font-bold text-amber-500/60 select-none">·</span>
                      <span className="text-xl sm:text-3xl lg:text-4xl xl:text-5xl font-black text-white uppercase tracking-tight truncate">
                        {normalizarCliente(guiaPrincipalExecucao.depositante)}
                      </span>
                    </div>

                    {guiaPrincipalExecucao.certificado && (
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-xs sm:text-sm font-bold border border-indigo-500/40 w-fit truncate mx-auto">
                        {guiaPrincipalExecucao.certificado}
                      </span>
                    )}

                    {guiaPrincipalExecucao.necessarioLimparLinha && (
                      <span className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-rose-500/20 text-rose-400 text-xs sm:text-sm font-black border border-rose-500/60 uppercase tracking-wider animate-pulse shadow-[0_0_12px_rgba(244,63,94,0.4)] mx-auto">
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                        </span>
                        <span>NECESSÁRIO LIMPAR A LINHA</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Lado Direito: VOLUME → INÍCIO → PREVISÃO DE TÉRMINO centralizados e com números e textos ampliados */}
                <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 lg:flex lg:items-center lg:justify-center gap-2 sm:gap-4 lg:gap-6 px-1 w-full">
                  {/* 1. VOLUME */}
                  <div className="text-center px-3 py-2 sm:px-4 sm:py-3.5 rounded-xl sm:rounded-2xl bg-slate-950/80 border border-slate-800 flex-1 min-w-0 shadow-sm">
                    <span className="text-[11px] sm:text-xs lg:text-base font-black uppercase text-slate-300 tracking-wider block mb-0.5 sm:mb-1">
                      VOLUME
                    </span>
                    <div className="text-2xl sm:text-3xl lg:text-5xl font-black font-mono text-emerald-400 leading-none">
                      {Number(guiaPrincipalExecucao.quantidadeSacas).toLocaleString('pt-BR')}
                      <span className="text-xs sm:text-sm lg:text-base font-bold text-slate-400 ml-1.5 font-sans">SC</span>
                    </div>
                  </div>

                  {/* Seta 1 */}
                  <ArrowRight size={24} className="text-amber-500/80 shrink-0 hidden lg:block" />

                  {/* 2. INÍCIO */}
                  <div className="text-center px-3 py-2 sm:px-4 sm:py-3.5 rounded-xl sm:rounded-2xl bg-slate-950/80 border border-slate-800 flex-1 min-w-0 shadow-sm">
                    <span className="text-[11px] sm:text-xs lg:text-base font-black uppercase text-slate-300 tracking-wider block mb-0.5 sm:mb-1">
                      INÍCIO
                    </span>
                    <div className="text-xl sm:text-2xl lg:text-4xl font-black font-mono text-white leading-none">
                      {formatarDataBr(guiaPrincipalExecucao.dataInicioProcessamento)}
                    </div>
                  </div>

                  {/* Seta 2 */}
                  <ArrowRight size={24} className="text-amber-500/80 shrink-0 hidden lg:block" />

                  {/* 3. PREVISÃO DE TÉRMINO */}
                  <div className="text-center px-3 py-2 sm:px-4 sm:py-3.5 rounded-xl sm:rounded-2xl bg-slate-950/80 border border-amber-500/50 flex-1 min-w-0 shadow-md shadow-amber-500/10">
                    <span className="text-[11px] sm:text-xs lg:text-base font-black uppercase text-amber-400 tracking-wider block mb-0.5 sm:mb-1">
                      PREVISÃO DE TÉRMINO
                    </span>
                    <div className="text-xl sm:text-2xl lg:text-4xl font-black font-mono text-amber-400 leading-none">
                      {formatarDataBr(guiaPrincipalExecucao.previsaoTermino)}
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
        <section className="bg-slate-900/90 rounded-2xl border border-slate-800/90 shadow-xl overflow-hidden lg:flex-1 flex flex-col lg:min-h-0 shrink-0 lg:shrink">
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

          {/* Grade/Lista: Lista vertical contínua no mobile (sem scroll interno) e Grade proporcional em Desktop/TV */}
          <div className={`p-2 sm:p-3 lg:flex-1 flex flex-col md:grid md:${gridColsClass} md:auto-rows-fr gap-2 sm:gap-2.5 lg:gap-3 overflow-visible lg:overflow-hidden lg:h-full content-stretch`}>
            {guiasAtivas.length === 0 ? (
              <div className="col-span-full py-12 text-center text-slate-500 text-sm font-semibold">
                Nenhuma guia aguardando na fila de maquinação.
              </div>
            ) : (
              guiasAtivas.map((g, idx) => {
                const isExec = g.status === 'Em execução';
                const posicao = g.ordem || idx + 1;
                const isLimparLinha = Boolean(g.necessarioLimparLinha);

                return (
                  <div
                    key={g.id}
                    className={`flex flex-col justify-between p-2.5 sm:p-3 rounded-xl sm:rounded-2xl transition-all w-full shrink-0 md:shrink md:h-full min-h-0 ${
                      isExec
                        ? 'bg-gradient-to-br from-emerald-950/80 via-slate-900 to-emerald-950/60 border-2 border-emerald-500 text-white shadow-xl shadow-emerald-500/25 ring-2 ring-emerald-500/50'
                        : isLimparLinha
                        ? 'bg-gradient-to-br from-purple-950/40 via-slate-950 to-slate-950 border-2 border-purple-500 text-slate-200 shadow-xl shadow-purple-500/25 ring-2 ring-purple-500/50 animate-pulse'
                        : 'bg-slate-950/90 border-2 border-amber-500/80 hover:border-amber-400 text-slate-200 shadow-md shadow-amber-500/10'
                    }`}
                  >
                    {/* Divisão Superior: Flex responsivo sem quebras nem sobreposição no celular */}
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      {/* Lado Esquerdo: Sequência (#973) + Número da Guia (RC051826) */}
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <span
                          className={`px-2 py-0.5 sm:px-3 sm:py-1.5 rounded-lg font-mono font-black text-xs sm:text-base lg:text-lg xl:text-xl shrink-0 ${
                            isExec
                              ? 'bg-emerald-500 text-slate-950 shadow-md'
                              : 'bg-slate-800 text-slate-200 border border-slate-700'
                          }`}
                        >
                          #{posicao}
                        </span>
                        <span
                          className={`font-mono font-black truncate tracking-tight leading-none ${
                            isExec
                              ? 'text-lg sm:text-2xl lg:text-3xl xl:text-4xl text-emerald-400 drop-shadow-[0_0_12px_rgba(52,211,153,0.35)]'
                              : 'text-base sm:text-xl lg:text-2xl xl:text-[32px] text-amber-400'
                          }`}
                        >
                          {g.numeroGuia}
                        </span>
                      </div>

                      {/* Lado Direito: Volume de Sacas no topo e Status logo abaixo alinhados à direita */}
                      <div className="flex flex-col items-end justify-center shrink-0">
                        <span
                          className={`font-mono font-black text-emerald-400 leading-none whitespace-nowrap ${
                            isExec
                              ? 'text-base sm:text-xl lg:text-2xl xl:text-3xl drop-shadow-[0_0_10px_rgba(52,211,153,0.3)]'
                              : 'text-sm sm:text-lg lg:text-xl xl:text-[26px]'
                          }`}
                        >
                          {Number(g.quantidadeSacas).toLocaleString('pt-BR')}{' '}
                          <span
                            className={`font-bold font-sans ${
                              isExec
                                ? 'text-[11px] sm:text-sm lg:text-base text-emerald-300/90'
                                : 'text-[11px] sm:text-sm lg:text-base text-slate-400'
                            }`}
                          >
                            SC
                          </span>
                        </span>

                        {/* Status (EM EXECUÇÃO / PENDENTE) */}
                        {isExec ? (
                          <span className="text-[10px] sm:text-xs lg:text-base font-black text-emerald-300 uppercase tracking-wider animate-pulse flex items-center justify-end gap-1 mt-0.5 sm:mt-1 whitespace-nowrap">
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                            </span>
                            EM EXECUÇÃO
                          </span>
                        ) : (
                          <span className="text-[10px] sm:text-xs lg:text-base font-black text-amber-400/90 uppercase tracking-wider text-right mt-0.5 sm:mt-1 whitespace-nowrap">
                            PENDENTE
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Rodapé (Cliente à esquerda + Aviso em vermelho pulsante se necessário limpar a linha) */}
                    <div
                      className={`pt-1 sm:pt-1.5 mt-1 border-t flex items-center justify-between gap-2 min-w-0 ${
                        isExec 
                          ? 'border-emerald-500/30' 
                          : isLimparLinha 
                          ? 'border-purple-500/40' 
                          : 'border-amber-500/20'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 truncate text-left">
                        <span className="text-slate-400 font-bold mr-0.5 text-[10px] sm:text-xs shrink-0 font-mono">CLIENTE:</span>
                        <span className="text-white font-black text-xs sm:text-sm lg:text-base font-mono uppercase tracking-wider truncate">
                          {normalizarCliente(g.depositante)}
                        </span>
                      </div>

                      {isLimparLinha && (
                        <div className="shrink-0 flex items-center gap-1 sm:gap-1.5 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/50 animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.35)]">
                          <span className="relative flex h-2 w-2 shrink-0">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                          </span>
                          <span className="text-[9px] xs:text-[10px] sm:text-xs font-black font-mono tracking-wider text-rose-400 uppercase whitespace-nowrap drop-shadow-[0_0_8px_rgba(244,63,94,0.4)]">
                            NECESSÁRIO LIMPAR A LINHA
                          </span>
                        </div>
                      )}
                    </div>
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



