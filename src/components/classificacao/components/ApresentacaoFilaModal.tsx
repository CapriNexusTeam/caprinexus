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
  ArrowRight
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

  // Relógio em tempo real a cada segundo
  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  // Tecla ESC para fechar modo apresentação (sem instruções visuais poluindo a tela)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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
  // Ex: #973 → #974 → #975 → #976 → #977 → #978... (da esquerda para a direita, de cima para baixo)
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

  // Cálculo de colunas na grade para acomodar todas as guias ativas preenchendo a tela
  const totalGuias = guiasAtivas.length;
  const gridColsClass = totalGuias <= 6
    ? 'grid-cols-1 sm:grid-cols-2'
    : totalGuias <= 12
    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4';

  const modalContent = (
    <div className="fixed inset-0 z-[999999] bg-slate-950 text-slate-100 h-screen max-h-screen w-screen max-w-screen overflow-hidden flex flex-col justify-between p-3 sm:p-4 lg:p-5 select-none font-sans">
      {/* Background de Iluminação Profissional para TV (Ambient Glow) */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-amber-500/10 rounded-full blur-[140px]" />
        <div className="absolute top-1/2 -right-32 w-96 h-96 bg-indigo-500/10 rounded-full blur-[140px]" />
        <div className="absolute -bottom-32 left-1/3 w-96 h-96 bg-emerald-500/10 rounded-full blur-[140px]" />
      </div>

      <div className="relative z-10 w-full h-full flex flex-col justify-between max-w-[1920px] mx-auto gap-3 sm:gap-3.5">
        {/* =========================================================================
            1. CABEÇALHO OFICIAL:
               Linha 1: 🧠 CAPRI NEXUS + TEMPO REAL (alinhados na mesma linha)
               Linha 2: PAINEL OPERACIONAL DE MAQUINAÇÃO E CONTROLE DE FILA (subtítulo)
               Lado direito: Data e Hora aumentadas lado a lado + Botão Fullscreen
           ========================================================================= */}
        <header className="flex items-center justify-between gap-4 pb-2.5 border-b border-slate-800/80 shrink-0">
          {/* Identidade Visual CAPRINEXUS */}
          <div className="flex flex-col">
            {/* Linha Principal: Cérebro + CAPRI NEXUS + Indicador TEMPO REAL na mesma linha */}
            <div className="flex items-center gap-3">
              <TalosBrainLogo className="h-9 w-9 sm:h-11 sm:w-11 lg:h-12 lg:w-12 shrink-0 select-none talos-brain-living drop-shadow-[0_0_14px_rgba(245,158,11,0.35)]" />
              <span className="talos-brand-gradient text-2xl sm:text-3xl lg:text-4xl font-black tracking-wider uppercase whitespace-nowrap leading-none">
                CAPRI NEXUS
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs sm:text-sm font-bold tracking-wider uppercase ml-1">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                Tempo Real
              </span>
            </div>

            {/* Linha Abaixo: Subtítulo com presença visual separada da marca */}
            <p className="text-xs sm:text-sm font-bold text-amber-400/90 tracking-widest uppercase mt-1 pl-1">
              PAINEL OPERACIONAL DE MAQUINAÇÃO E CONTROLE DE FILA
            </p>
          </div>

          {/* Data e Hora Próximas, Lado a Lado, Alinhadas à Direita + Botão Tela Cheia */}
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-4 sm:gap-6 text-right">
              {/* Data em Tamanho Aumentado para TV */}
              <div className="text-right">
                <span className="text-base sm:text-lg lg:text-xl font-bold text-slate-200 capitalize tracking-wide whitespace-nowrap">
                  {diaSemanaCap}, {dataExtenso}
                </span>
              </div>

              {/* Separador Vertical */}
              <div className="h-8 w-px bg-slate-800 hidden sm:block" />

              {/* Hora em Fonte Mono Gigante e Nítida */}
              <div className="text-right">
                <span className="text-3xl sm:text-4xl lg:text-5xl font-black font-mono text-amber-400 tracking-tight leading-none drop-shadow-[0_0_12px_rgba(245,158,11,0.4)] whitespace-nowrap">
                  {horaFormatada}
                </span>
              </div>
            </div>

            {/* Controle: Alternar Tela Cheia */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-2.5 sm:p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 hover:border-amber-500/40 transition-all cursor-pointer shadow-md"
              title={isFullscreen ? 'Recolher Tela Cheia' : 'Expandir Tela Cheia'}
              aria-label="Alternar Tela Cheia"
            >
              {isFullscreen ? (
                <Minimize2 size={20} className="text-amber-400" />
              ) : (
                <Maximize2 size={20} className="text-amber-400" />
              )}
            </button>
          </div>
        </header>

        {/* =========================================================================
            2. INDICADORES SUPERIORES COM DESTAQUE MODERADO E MAIOR LEITURA À DISTÂNCIA:
               - MÉDIA DIÁRIA (30 DIAS) e FILA DE ESPERA TOTAL em super destaque
               - Capacidade Comprometida, Guias na Fila e Guias em Execução
           ========================================================================= */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5 shrink-0">
          {/* Card 1: Produção Média Diária — Destaque Maior */}
          <div className="bg-slate-900/95 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border-2 border-amber-500/40 shadow-xl shadow-amber-500/5 relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-black text-amber-400 uppercase tracking-wider truncate">
                Média Diária (30 Dias)
              </span>
              <TrendingUp size={18} className="text-amber-400 shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-white font-mono tracking-tight leading-none">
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
          <div className="bg-slate-900/95 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border-2 border-slate-800 hover:border-amber-500/30 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-black text-slate-300 uppercase tracking-wider truncate">
                Fila de Espera Total
              </span>
              <Layers size={18} className="text-amber-500 shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-amber-400 font-mono tracking-tight leading-none">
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
          <div className="bg-slate-900/95 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-slate-800 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-indigo-300 uppercase tracking-wider truncate">
                Capacidade Comprometida
              </span>
              <Clock size={18} className="text-indigo-400 shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-indigo-400 font-mono tracking-tight leading-none">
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
          <div className="bg-slate-900/95 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-slate-800 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-300 uppercase tracking-wider truncate">
                Guias na Fila
              </span>
              <ListOrdered size={18} className="text-emerald-400 shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-emerald-400 font-mono tracking-tight leading-none">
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
          <div className="col-span-2 sm:col-span-1 bg-slate-900/95 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-emerald-500/30 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-emerald-300 uppercase tracking-wider truncate">
                Guias em Execução
              </span>
              <PlayCircle size={18} className="text-emerald-400 shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-emerald-400 font-mono tracking-tight leading-none">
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
            3. BLOCO DA GUIA EM EXECUÇÃO:
               - Status: ● EM EXECUÇÃO (sem borda/caixa, texto verde e ponto pulsante)
               - Identificação: GUIA RC051826 · CAPRICORNIO (horizontal e sem acento)
               - Valores em destaque: VOLUME (1.000 SC) → INÍCIO → PREVISÃO DE TÉRMINO
           ========================================================================= */}
        <section className="shrink-0">
          {guiaPrincipalExecucao ? (
            <div className="bg-gradient-to-r from-slate-900 via-amber-950/30 to-slate-900 border-2 border-amber-500/60 rounded-2xl p-4 sm:p-5 shadow-2xl relative overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-4 lg:gap-6">
                {/* Lado Esquerdo: Posição, Status pulsante sem borda, Guia e Cliente */}
                <div className="lg:col-span-5 flex flex-col justify-center border-b lg:border-b-0 lg:border-r border-slate-800/80 pb-3 lg:pb-0 lg:pr-6 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/40 text-xs sm:text-sm font-mono font-black">
                      Posição #{guiaPrincipalExecucao.ordem || 1}
                    </span>
                    
                    {/* Status sem borda/caixa: apenas ponto e texto verde pulsante */}
                    <span className="inline-flex items-center gap-2 text-emerald-400 text-xs sm:text-sm font-black tracking-wider uppercase animate-pulse">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                      </span>
                      {isRealmenteEmExecucao ? 'EM EXECUÇÃO' : 'PRÓXIMA DA FILA'}
                    </span>

                    {guiaPrincipalExecucao.certificado && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-500/40 truncate">
                        {guiaPrincipalExecucao.certificado}
                      </span>
                    )}
                  </div>

                  {/* Identificação Principal Horizontal: GUIA RC051826 · CAPRICORNIO */}
                  <div className="flex flex-wrap items-baseline gap-2 sm:gap-3 mt-2">
                    <span className="text-2xl sm:text-3xl lg:text-4xl font-black font-mono text-white tracking-wide whitespace-nowrap">
                      GUIA {guiaPrincipalExecucao.numeroGuia}
                    </span>
                    <span className="text-xl sm:text-2xl font-bold text-amber-500/70 select-none">·</span>
                    <span className="text-xl sm:text-2xl lg:text-3xl font-black text-amber-400 uppercase tracking-wide truncate">
                      {normalizarCliente(guiaPrincipalExecucao.depositante)}
                    </span>
                  </div>
                </div>

                {/* Lado Direito: VOLUME → INÍCIO → PREVISÃO DE TÉRMINO */}
                <div className="lg:col-span-7 flex items-center justify-center gap-3 sm:gap-6 lg:gap-8 px-1">
                  {/* 1. VOLUME */}
                  <div className="text-center px-4 py-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex-1 min-w-[130px] shadow-sm">
                    <span className="text-xs font-bold uppercase text-slate-400 tracking-wider block mb-1">
                      VOLUME
                    </span>
                    <div className="text-2xl sm:text-3xl lg:text-4xl font-black font-mono text-emerald-400 leading-none">
                      {Number(guiaPrincipalExecucao.quantidadeSacas).toLocaleString('pt-BR')}
                      <span className="text-sm font-bold text-slate-400 ml-1.5 font-sans">SC</span>
                    </div>
                  </div>

                  {/* Seta 1 */}
                  <ArrowRight size={26} className="text-amber-500/70 shrink-0 hidden sm:block" />

                  {/* 2. INÍCIO */}
                  <div className="text-center px-4 py-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex-1 min-w-[130px] shadow-sm">
                    <span className="text-xs font-bold uppercase text-slate-400 tracking-wider block mb-1">
                      INÍCIO
                    </span>
                    <div className="text-xl sm:text-2xl lg:text-3xl font-bold font-mono text-white leading-none">
                      {formatarDataBr(guiaPrincipalExecucao.dataInicioProcessamento)}
                    </div>
                  </div>

                  {/* Seta 2 */}
                  <ArrowRight size={26} className="text-amber-500/70 shrink-0 hidden sm:block" />

                  {/* 3. PREVISÃO DE TÉRMINO */}
                  <div className="text-center px-4 py-3 rounded-2xl bg-slate-950/80 border border-amber-500/50 flex-1 min-w-[140px] shadow-md shadow-amber-500/10">
                    <span className="text-xs font-bold uppercase text-amber-400 tracking-wider block mb-1">
                      PREVISÃO DE TÉRMINO
                    </span>
                    <div className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-amber-400 leading-none">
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
            4. SEQUÊNCIA PROGRAMADA DA FILA:
               - Ordem estrita crescente de posição (#973 → #974 → #975 → #976...)
               - Leitura da esquerda para a direita, de cima para baixo
               - Preenchimento total do espaço disponível (auto-rows-fr sem scroll)
               - Guia em execução em destaque; todas as demais como PENDENTE
           ========================================================================= */}
        <section className="bg-slate-900/90 rounded-2xl border border-slate-800/90 shadow-xl overflow-hidden flex-1 flex flex-col min-h-0">
          {/* Cabeçalho da Seção */}
          <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between bg-slate-950/70 shrink-0">
            <div className="flex items-center gap-2">
              <ListOrdered size={16} className="text-amber-400" />
              <h3 className="text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                Sequência Programada da Fila
              </h3>
            </div>
          </div>

          {/* Grade com preenchimento vertical harmônico (auto-rows-fr) */}
          <div className={`p-2.5 sm:p-3 flex-1 grid ${gridColsClass} auto-rows-fr gap-2.5 overflow-hidden h-full`}>
            {guiasAtivas.length === 0 ? (
              <div className="col-span-full py-12 text-center text-slate-500 text-sm font-semibold">
                Nenhuma guia aguardando na fila de maquinação.
              </div>
            ) : (
              guiasAtivas.map((g, idx) => {
                const isExec = g.status === 'Em execução';
                const posicao = g.ordem || idx + 1;

                return (
                  <div
                    key={g.id}
                    className={`flex items-center justify-between px-3.5 py-2.5 sm:py-3 rounded-xl border transition-all text-xs sm:text-sm h-full ${
                      isExec
                        ? 'bg-amber-950/60 border-amber-500 text-white shadow-lg shadow-amber-500/20 ring-1 ring-amber-500/50'
                        : 'bg-slate-950/75 border-slate-800/90 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {/* Posição | Guia | Cliente */}
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                      <span
                        className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md font-mono font-black text-xs sm:text-sm shrink-0 ${
                          isExec
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        #{posicao}
                      </span>
                      <span className="font-mono font-black text-amber-400 text-xs sm:text-sm whitespace-nowrap">
                        {g.numeroGuia}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-slate-200 truncate uppercase">
                        {normalizarCliente(g.depositante)}
                      </span>
                    </div>

                    {/* Sacas | Status */}
                    <div className="flex items-center gap-2.5 shrink-0 ml-2">
                      <span className="font-mono font-black text-emerald-400 text-xs sm:text-sm whitespace-nowrap">
                        {Number(g.quantidadeSacas).toLocaleString('pt-BR')} <span className="text-[11px] font-bold text-slate-400 font-sans">sc</span>
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-black uppercase tracking-wider whitespace-nowrap ${
                          isExec
                            ? 'bg-amber-500 text-slate-950 animate-pulse'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {isExec ? 'EM EXECUÇÃO' : 'PENDENTE'}
                      </span>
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


