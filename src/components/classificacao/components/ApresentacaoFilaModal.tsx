import React, { useState, useEffect, useMemo } from 'react';
import { GuiaRebeneficio, ProducaoApontamento } from '../types';
import { 
  formatarDataBr, 
  getHojeStr, 
  somarDias, 
  calcularFilaAtualSacas,
  calcularMediaProducao30DiasOficial,
  obterGuiasOrdenadasNaFila 
} from '../calculations';
import { TalosBrainLogo } from '../../TalosBrainLogo';
import { 
  TrendingUp, 
  Layers, 
  Clock, 
  ListOrdered, 
  PlayCircle, 
  X, 
  Maximize2, 
  Minimize2, 
  Activity, 
  ArrowRight,
  CheckCircle2,
  Calendar
} from 'lucide-react';

interface ApresentacaoFilaModalProps {
  isOpen: boolean;
  onClose: () => void;
  guias: GuiaRebeneficio[];
  apontamentos?: ProducaoApontamento[];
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

  // Tecla ESC para fechar modo apresentação
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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

  // 2. Fila atual e guias ativas ordenadas pela sequência programada em tempo real
  const filaAtualSacas = useMemo(() => calcularFilaAtualSacas(guias), [guias]);
  const guiasAtivas = useMemo(() => obterGuiasOrdenadasNaFila(guias), [guias]);
  const guiasPendentes = useMemo(() => guias.filter(g => g.status === 'Pendente'), [guias]);
  const guiasEmExecucao = useMemo(() => guias.filter(g => g.status === 'Em execução'), [guias]);

  // Guia em execução atual com prioridade para quem tem status 'Em execução'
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

  // Formatação de data completa (Dia da semana, data e ano)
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

  // Limite compacto de itens na sequência para garantir ZERO SCROLL na TV
  const MAX_GUIAS_SEQUENCIA = 8;
  const guiasSequenciaCompacta = guiasAtivas.slice(0, MAX_GUIAS_SEQUENCIA);
  const totalRestantesNaFila = Math.max(0, guiasAtivas.length - MAX_GUIAS_SEQUENCIA);

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950 text-slate-100 h-screen max-h-screen w-screen overflow-hidden flex flex-col justify-between p-3 sm:p-4 lg:p-5 select-none font-sans">
      {/* Background de Iluminação Profissional para TV (Ambient Glow) */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-80 h-80 bg-amber-500/10 rounded-full blur-[120px]" />
        <div className="absolute top-1/2 -right-32 w-80 h-80 bg-indigo-500/10 rounded-full blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 w-80 h-80 bg-emerald-500/10 rounded-full blur-[120px]" />
      </div>

      <div className="relative z-10 w-full h-full flex flex-col justify-between max-w-[1920px] mx-auto gap-3">
        {/* =========================================================================
            1. CABEÇALHO OFICIAL: LOGO CAPRI NEXUS COM O CÉREBRO E ONDA DOURADA/CINZA
           ========================================================================= */}
        <header className="flex items-center justify-between gap-4 pb-2.5 border-b border-slate-800/80 shrink-0">
          {/* Identidade Visual CAPRINEXUS (Cérebro + Onda Dourada e Cinza) */}
          <div className="flex items-center gap-3">
            <TalosBrainLogo className="h-9 w-9 sm:h-11 sm:w-11 shrink-0 select-none talos-brain-living drop-shadow-[0_0_12px_rgba(245,158,11,0.35)]" />
            <div className="flex flex-col">
              <div className="flex items-center gap-2.5">
                <span className="talos-brand-gradient text-2xl sm:text-3xl font-black tracking-wider uppercase whitespace-nowrap leading-none">
                  CAPRI NEXUS
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-[10px] font-bold tracking-wider uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                  Tempo Real
                </span>
              </div>
              <p className="text-[11px] sm:text-xs font-bold text-amber-400/90 tracking-widest uppercase mt-0.5">
                PAINEL OPERACIONAL DE MAQUINAÇÃO E CONTROLE DE FILA
              </p>
            </div>
          </div>

          {/* Relógio em Tempo Real e Data Completa (Dia da semana, data e ano) */}
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="text-right">
              <div className="text-2xl sm:text-3xl lg:text-4xl font-black font-mono text-amber-400 tracking-tight leading-none drop-shadow-[0_0_10px_rgba(245,158,11,0.3)]">
                {horaFormatada}
              </div>
              <div className="text-[11px] sm:text-xs font-semibold text-slate-300 mt-1 capitalize flex items-center justify-end gap-1.5">
                <Calendar size={13} className="text-amber-500 shrink-0" />
                <span>{diaSemanaCap}, {dataExtenso}</span>
              </div>
            </div>

            {/* Controles de Fullscreen e Fechar */}
            <div className="flex items-center gap-2 border-l border-slate-800 pl-3">
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors cursor-pointer"
                title={isFullscreen ? 'Sair de Tela Cheia' : 'Tela Cheia (F11)'}
              >
                {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 hover:text-white border border-rose-500/40 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                title="Sair do Modo Apresentação (ESC)"
              >
                <X size={15} />
                <span>ESC</span>
              </button>
            </div>
          </div>
        </header>

        {/* =========================================================================
            2. INDICADORES PRINCIPAIS (5 CARDS DE DESTAQUE COM DADOS REAIS)
           ========================================================================= */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 shrink-0">
          {/* Card 1: Produção Média Diária — Últimos 30 Dias */}
          <div className="bg-slate-900/90 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-amber-500/30 shadow-lg relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold text-amber-400 uppercase tracking-wider truncate">
                Média Diária (30 Dias)
              </span>
              <TrendingUp size={16} className="text-amber-400 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-white font-mono tracking-tight leading-none">
                {producaoMedia30Dias.toLocaleString('pt-BR')}
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-amber-400">
                sc / dia
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1 truncate">
              {metricas30Dias.totalSacas30Dias.toLocaleString('pt-BR')} sc em {metricas30Dias.diasComProducao} dias produtivos
            </p>
          </div>

          {/* Card 2: Fila de Espera — Total de Sacas */}
          <div className="bg-slate-900/90 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-slate-800 shadow-lg relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
                Fila de Espera Total
              </span>
              <Layers size={16} className="text-amber-500 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-amber-400 font-mono tracking-tight leading-none">
                {filaAtualSacas.toLocaleString('pt-BR')}
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-slate-400">
                sacas
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1 truncate">
              Volume total aguardando processo
            </p>
          </div>

          {/* Card 3: Capacidade Comprometida — Quantidade de Dias de Produção */}
          <div className="bg-slate-900/90 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-slate-800 shadow-lg relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold text-indigo-300 uppercase tracking-wider truncate">
                Capacidade Comprometida
              </span>
              <Clock size={16} className="text-indigo-400 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-indigo-400 font-mono tracking-tight leading-none">
                {diasParaZerarFila}
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-slate-400">
                dias
              </span>
            </div>
            <p className="text-[10px] text-indigo-300/80 mt-1 truncate font-mono">
              Previsão de término: {formatarDataBr(dataFilaLivre)}
            </p>
          </div>

          {/* Card 4: Guias na Fila */}
          <div className="bg-slate-900/90 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-slate-800 shadow-lg relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
                Guias na Fila
              </span>
              <ListOrdered size={16} className="text-emerald-400 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-emerald-400 font-mono tracking-tight leading-none">
                {guiasAtivas.length}
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-slate-400">
                guias
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1 truncate">
              {guiasPendentes.length} lotes pendentes na fila
            </p>
          </div>

          {/* Card 5: Guias em Execução */}
          <div className="col-span-2 sm:col-span-1 bg-slate-900/90 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-emerald-500/30 shadow-lg relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold text-emerald-300 uppercase tracking-wider truncate">
                Guias em Execução
              </span>
              <PlayCircle size={16} className="text-emerald-400 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-emerald-400 font-mono tracking-tight leading-none">
                {guiasEmExecucao.length}
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-slate-400">
                ativa{guiasEmExecucao.length !== 1 ? 's' : ''}
              </span>
            </div>
            <p className="text-[10px] text-emerald-400/80 mt-1 truncate">
              Processando na máquina agora
            </p>
          </div>
        </section>

        {/* =========================================================================
            3. GUIA EM EXECUÇÃO: DESTAQUE PRINCIPAL COM VALORES CENTRALIZADOS
               (Volume → Início → Previsão de término)
           ========================================================================= */}
        <section className="shrink-0">
          {guiaPrincipalExecucao ? (
            <div className="bg-gradient-to-r from-slate-900 via-amber-950/40 to-slate-900 border-2 border-amber-500/60 rounded-2xl p-3.5 sm:p-4 shadow-xl relative overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-3 lg:gap-4">
                {/* Lado Esquerdo: Identificação da Guia e Posição */}
                <div className="lg:col-span-4 flex items-center gap-3 border-b lg:border-b-0 lg:border-r border-slate-800/80 pb-2.5 lg:pb-0 lg:pr-4">
                  <div className="flex flex-col items-center justify-center px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-mono font-black shrink-0 shadow-md shadow-amber-500/30">
                    <span className="text-[9px] uppercase font-bold tracking-wider leading-none">Posição</span>
                    <span className="text-xl sm:text-2xl leading-tight">#{guiaPrincipalExecucao.ordem || 1}</span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-bold tracking-wider uppercase border border-amber-500/40 animate-pulse">
                        <Activity size={11} className="shrink-0" />
                        {isRealmenteEmExecucao ? 'Em Execução' : 'Próxima da Fila'}
                      </span>
                      {guiaPrincipalExecucao.certificado && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/40 truncate">
                          {guiaPrincipalExecucao.certificado}
                        </span>
                      )}
                    </div>
                    <div className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-white tracking-wide truncate mt-0.5">
                      GUIA {guiaPrincipalExecucao.numeroGuia}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-amber-300/90 truncate">
                      {guiaPrincipalExecucao.depositante}
                    </div>
                  </div>
                </div>

                {/* Bloco Centralizado: Volume → Início → Previsão de término */}
                <div className="lg:col-span-8 flex items-center justify-center gap-2 sm:gap-4 lg:gap-6 px-1 flex-wrap sm:flex-nowrap">
                  {/* 1. Volume */}
                  <div className="text-center px-3.5 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800 flex-1 min-w-[120px]">
                    <span className="text-[9px] sm:text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                      Volume
                    </span>
                    <div className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-emerald-400 leading-tight">
                      {Number(guiaPrincipalExecucao.quantidadeSacas).toLocaleString('pt-BR')}
                      <span className="text-xs font-bold text-slate-400 ml-1">sc</span>
                    </div>
                  </div>

                  {/* Seta 1 */}
                  <ArrowRight size={20} className="text-amber-500/60 shrink-0 hidden sm:block" />

                  {/* 2. Início */}
                  <div className="text-center px-3.5 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800 flex-1 min-w-[120px]">
                    <span className="text-[9px] sm:text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                      Início
                    </span>
                    <div className="text-base sm:text-xl lg:text-2xl font-bold font-mono text-slate-200 leading-tight">
                      {formatarDataBr(guiaPrincipalExecucao.dataInicioProcessamento)}
                    </div>
                  </div>

                  {/* Seta 2 */}
                  <ArrowRight size={20} className="text-amber-500/60 shrink-0 hidden sm:block" />

                  {/* 3. Previsão de Término */}
                  <div className="text-center px-3.5 py-1.5 rounded-xl bg-slate-950/70 border border-amber-500/40 flex-1 min-w-[140px] shadow-sm shadow-amber-500/10">
                    <span className="text-[9px] sm:text-[10px] uppercase font-bold text-amber-400 tracking-wider block">
                      Previsão de Término
                    </span>
                    <div className="text-base sm:text-xl lg:text-2xl font-black font-mono text-amber-400 leading-tight">
                      {formatarDataBr(guiaPrincipalExecucao.previsaoTermino)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-3 text-center text-slate-400 text-xs">
              Nenhuma guia na fila neste momento.
            </div>
          )}
        </section>

        {/* =========================================================================
            4. SEQUÊNCIA PROGRAMADA: COMPACTA, SEM SCROLL E VISUAL PARA TV
           ========================================================================= */}
        <section className="bg-slate-900/90 rounded-2xl border border-slate-800/90 shadow-xl overflow-hidden flex-1 flex flex-col min-h-0 justify-between">
          {/* Cabeçalho da Seção Compacta */}
          <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between bg-slate-950/70 shrink-0">
            <div className="flex items-center gap-2">
              <ListOrdered size={16} className="text-amber-400" />
              <h3 className="text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                Sequência Programada da Fila
              </h3>
            </div>
            <div className="text-[11px] text-slate-400 font-mono">
              Ordem oficial de atendimento • Tempo real
            </div>
          </div>

          {/* Grid Compacto de Guias em 2 Colunas para Máximo Aproveitamento Vertical sem Rolagem */}
          <div className="p-2 sm:p-2.5 flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 overflow-hidden content-start">
            {guiasSequenciaCompacta.length === 0 ? (
              <div className="col-span-2 py-8 text-center text-slate-500 text-xs font-semibold">
                Nenhuma guia aguardando na fila.
              </div>
            ) : (
              guiasSequenciaCompacta.map((g, idx) => {
                const isExec = g.status === 'Em execução';
                const posicao = g.ordem || idx + 1;

                return (
                  <div
                    key={g.id}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-xl border transition-all text-xs ${
                      isExec
                        ? 'bg-amber-950/50 border-amber-500/70 text-white shadow-md shadow-amber-500/20'
                        : 'bg-slate-950/60 border-slate-800/80 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {/* Posição + Número da Guia + Destaque */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-lg font-mono font-black text-xs shrink-0 ${
                          isExec
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        #{posicao}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-black text-amber-400 text-xs sm:text-sm">
                            {g.numeroGuia}
                          </span>
                          {isExec && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 font-black text-[9px] uppercase tracking-wider">
                              Executando
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-semibold text-slate-300 truncate max-w-[140px] sm:max-w-[200px]">
                          {g.depositante}
                        </p>
                      </div>
                    </div>

                    {/* Volume em Sacas */}
                    <div className="text-right shrink-0 ml-2">
                      <span className="text-[10px] text-slate-400 uppercase block font-semibold">Volume</span>
                      <strong className="text-xs sm:text-sm font-mono font-black text-emerald-400">
                        {Number(g.quantidadeSacas).toLocaleString('pt-BR')} sc
                      </strong>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Barra de Rodapé da Sequência (Mostra quantas guias adicionais restam na fila) */}
          <div className="px-4 py-1.5 border-t border-slate-800/80 bg-slate-950/60 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
            <span className="font-medium">
              Exibindo as primeiras {guiasSequenciaCompacta.length} guias da sequência
            </span>
            {totalRestantesNaFila > 0 && (
              <span className="text-amber-400 font-bold font-mono">
                +{totalRestantesNaFila} guia{totalRestantesNaFila > 1 ? 's' : ''} adicional{totalRestantesNaFila > 1 ? 'is' : ''} na fila
              </span>
            )}
          </div>
        </section>

        {/* =========================================================================
            5. RODAPÉ COMPACTO DO PAINEL TV (SEM MENÇÃO A TALOS OU TAILS)
           ========================================================================= */}
        <footer className="pt-1 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/60 shrink-0">
          <span className="font-semibold text-slate-400">
            CAPRI NEXUS • Gestão Operacional de Maquinação
          </span>
          <span className="font-mono text-slate-400 flex items-center gap-1.5">
            Pressione <kbd className="px-1.5 py-0.5 bg-slate-800 text-slate-200 rounded border border-slate-700 font-bold text-[10px]">ESC</kbd> para sair do modo apresentação
          </span>
        </footer>
      </div>
    </div>
  );
};

