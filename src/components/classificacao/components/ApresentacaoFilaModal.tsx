import React, { useState, useEffect, useMemo } from 'react';
import { GuiaRebeneficio, ProducaoApontamento } from '../types';
import { 
  formatarDataBr, 
  getHojeStr, 
  somarDias, 
  calcularFilaAtualSacas,
  calcularMediaProducao60Dias,
  obterGuiasOrdenadasNaFila 
} from '../calculations';
import { 
  TrendingUp, 
  Layers, 
  Clock, 
  ListOrdered, 
  PlayCircle, 
  CheckCircle2, 
  X, 
  Maximize2, 
  Minimize2, 
  Calendar, 
  Coffee,
  Sparkles,
  Zap,
  Activity,
  Award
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

  // 1. Média dos últimos 60 dias (Requisito Oficial)
  const metricas60Dias = useMemo(() => {
    return calcularMediaProducao60Dias(apontamentos, guias, 800);
  }, [apontamentos, guias]);

  const producaoMedia60Dias = metricas60Dias.media60Dias;

  // 2. Fila atual e guias ativas ordenadas pela sequência oficial
  const filaAtualSacas = useMemo(() => calcularFilaAtualSacas(guias), [guias]);
  const guiasAtivas = useMemo(() => obterGuiasOrdenadasNaFila(guias), [guias]);
  const guiasPendentes = useMemo(() => guias.filter(g => g.status === 'Pendente'), [guias]);
  const guiasEmExecucao = useMemo(() => guias.filter(g => g.status === 'Em execução'), [guias]);

  // Guia em execução atual (destaque principal)
  const guiaPrincipalExecucao = guiasEmExecucao[0] || null;

  // 3. Capacidade comprometida (dias para zerar fila com base na média de 60 dias)
  const diasParaZerarFila = useMemo(() => {
    if (producaoMedia60Dias <= 0) return 0;
    return Math.round((filaAtualSacas / producaoMedia60Dias) * 10) / 10;
  }, [filaAtualSacas, producaoMedia60Dias]);

  const dataFilaLivre = useMemo(() => {
    return somarDias(getHojeStr(), diasParaZerarFila);
  }, [diasParaZerarFila]);

  if (!isOpen) return null;

  // Formatação da data atual para exibição na TV
  const dataHojeExtenso = currentTime.toLocaleDateString('pt-BR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const horaFormatada = currentTime.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950 text-slate-100 flex flex-col justify-between overflow-y-auto p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300 font-sans select-none">
      {/* Background ambiente de iluminação profissional para TV */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-amber-500/10 rounded-full blur-[140px]" />
        <div className="absolute top-1/2 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-[140px]" />
        <div className="absolute -bottom-40 left-1/3 w-96 h-96 bg-emerald-500/10 rounded-full blur-[140px]" />
      </div>

      <div className="relative z-10 space-y-6 max-w-[1920px] mx-auto w-full flex-1 flex flex-col">
        {/* CABEÇALHO DO MODO APRESENTAÇÃO / TV */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-gradient-to-br from-amber-500 to-amber-700 rounded-2xl shadow-lg shadow-amber-500/20 text-white flex items-center justify-center">
              <Coffee size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-black tracking-wider uppercase text-white font-mono">
                  TALOS <span className="text-amber-400 font-normal">| CAPRI NEXUS</span>
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-[11px] font-bold tracking-wider uppercase animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                  Ao Vivo
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Painel Operacional de Maquinação & Controle da Fila
              </p>
            </div>
          </div>

          {/* Relógio e Data ao Vivo + Botões de Controle */}
          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-2xl sm:text-3xl font-black font-mono text-amber-400 tracking-tight">
                {horaFormatada}
              </div>
              <div className="text-xs font-semibold text-slate-400 capitalize">
                {dataHojeExtenso}
              </div>
            </div>

            <div className="flex items-center gap-2 border-l border-slate-800 pl-4">
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors cursor-pointer"
                title={isFullscreen ? 'Sair de Tela Cheia' : 'Tela Cheia'}
              >
                {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 hover:text-white border border-rose-500/40 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                title="Sair do Modo Apresentação (ESC)"
              >
                <X size={16} />
                <span>Sair (ESC)</span>
              </button>
            </div>
          </div>
        </header>

        {/* 4 CARDS SUPERIORES GIGANTES DE GESTÃO À DISTÂNCIA */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Card 1: Produção Média Diária (Últimos 60 Dias) */}
          <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-800 shadow-xl relative overflow-hidden group">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Produção Média Diária
              </span>
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                <TrendingUp size={22} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-white font-mono tracking-tight">
                {producaoMedia60Dias.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs font-bold text-amber-400">
                sc / dia
              </span>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
              <span>Base: últimos 60 dias ({metricas60Dias.diasApontados60Dias} dias produtivos)</span>
              <span className="text-slate-500 font-mono">
                {metricas60Dias.totalSacas60Dias.toLocaleString('pt-BR')} sc total
              </span>
            </div>
          </div>

          {/* Card 2: Fila Atual de Espera */}
          <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-amber-500/30 shadow-xl relative overflow-hidden group">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                Fila de Espera Atual
              </span>
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                <Layers size={22} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-amber-400 font-mono tracking-tight">
                {filaAtualSacas.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs font-bold text-slate-400">
                sacas
              </span>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
              <span>Soma de lotes pendentes + em maquinação</span>
              <span className="text-amber-400 font-mono font-bold">
                {guiasAtivas.length} guias ativas
              </span>
            </div>
          </div>

          {/* Card 3: Capacidade Comprometida */}
          <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-800 shadow-xl relative overflow-hidden group">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
                Capacidade Comprometida
              </span>
              <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
                <Clock size={22} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-indigo-400 font-mono tracking-tight">
                {diasParaZerarFila}
              </span>
              <span className="text-xs font-bold text-slate-400">
                dias de operação
              </span>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
              <span>Previsão da fila livre:</span>
              <span className="text-indigo-400 font-bold font-mono">
                {formatarDataBr(dataFilaLivre)}
              </span>
            </div>
          </div>

          {/* Card 4: Status das Guias na Fila */}
          <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-800 shadow-xl relative overflow-hidden group">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Guias na Fila
              </span>
              <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                <ListOrdered size={22} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-emerald-400 font-mono tracking-tight">
                {guiasAtivas.length}
              </span>
              <span className="text-xs font-bold text-slate-400">
                guias
              </span>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
              <span className="text-amber-400 font-bold">
                {guiasEmExecucao.length} em maquinação
              </span>
              <span className="text-slate-400">
                {guiasPendentes.length} aguardando
              </span>
            </div>
          </div>
        </section>

        {/* DESTAQUE DA GUIA EM EXECUÇÃO (HERO BANNER) */}
        <section>
          {guiaPrincipalExecucao ? (
            <div className="bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-900 border-2 border-amber-500/60 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/50 flex items-center justify-center text-amber-400 animate-pulse">
                    <Activity size={32} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-xs font-black uppercase tracking-wider">
                        ⚡ Lote em Execução Agora
                      </span>
                      <span className="text-xs text-amber-400/80 font-mono font-semibold">
                        Posição #1 da Sequência
                      </span>
                    </div>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-white font-mono">
                        {guiaPrincipalExecucao.numeroGuia}
                      </span>
                      <span className="text-lg sm:text-xl font-bold text-amber-300">
                        {guiaPrincipalExecucao.depositante}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Métricas do Lote em Execução */}
                <div className="flex items-center gap-6 sm:gap-8">
                  <div className="text-right">
                    <span className="text-xs font-semibold text-slate-400 block uppercase">Volume</span>
                    <strong className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">
                      {Number(guiaPrincipalExecucao.quantidadeSacas).toLocaleString('pt-BR')} sc
                    </strong>
                  </div>

                  {guiaPrincipalExecucao.certificado && (
                    <div className="text-right">
                      <span className="text-xs font-semibold text-slate-400 block uppercase">Certificação</span>
                      <span className="inline-block mt-0.5 px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs">
                        {guiaPrincipalExecucao.certificado}
                      </span>
                    </div>
                  )}

                  <div className="text-right">
                    <span className="text-xs font-semibold text-slate-400 block uppercase">Início</span>
                    <strong className="text-sm font-bold text-slate-200 font-mono">
                      {formatarDataBr(guiaPrincipalExecucao.dataInicioProcessamento)}
                    </strong>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-semibold text-slate-400 block uppercase">Previsão Término</span>
                    <strong className="text-sm font-bold text-amber-400 font-mono">
                      {formatarDataBr(guiaPrincipalExecucao.previsaoTermino)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5 text-center text-slate-400">
              <span className="text-sm font-semibold">Nenhuma guia com status "Em execução" no momento. Próxima guia aguarda liberação.</span>
            </div>
          )}
        </section>

        {/* SEQUÊNCIA PROGRAMADA DA FILA (TABELA VISUAL DE ALTA LEGIBILIDADE PARA TV) */}
        <section className="bg-slate-900/90 rounded-3xl border border-slate-800/90 shadow-2xl overflow-hidden flex-1 flex flex-col">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                <ListOrdered size={20} />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
                  Sequência Programada da Fila de Maquinação
                </h3>
                <p className="text-xs text-slate-400">
                  Ordem oficial de atendimento dos lotes • Atualização automática em tempo real
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-amber-400 font-bold">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                Em Execução
              </span>
              <span className="flex items-center gap-1.5 text-slate-400 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-600"></span>
                Aguardando Fila
              </span>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-sm border-collapse min-w-[1000px]">
              <thead className="bg-slate-950 text-slate-400 font-bold uppercase text-[11px] tracking-wider select-none border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-4 text-center w-20 border-r border-slate-800">Posição</th>
                  <th className="py-3.5 px-4 text-center w-36 border-r border-slate-800">Nº Guia</th>
                  <th className="py-3.5 px-6 border-r border-slate-800">Depositante (Cliente)</th>
                  <th className="py-3.5 px-4 text-right w-36 border-r border-slate-800">Volume</th>
                  <th className="py-3.5 px-4 text-center border-r border-slate-800">Certificado</th>
                  <th className="py-3.5 px-4 text-center border-r border-slate-800">Data Envio</th>
                  <th className="py-3.5 px-4 text-center border-r border-slate-800">Prev. Término</th>
                  <th className="py-3.5 px-4 text-center w-36">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {guiasAtivas.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-slate-500">
                      <Coffee size={40} className="mx-auto mb-2 opacity-40" />
                      <p className="font-bold text-base text-slate-400">Nenhuma guia aguardando na fila de maquinação.</p>
                      <p className="text-xs text-slate-600 mt-1">A fila está livre.</p>
                    </td>
                  </tr>
                ) : (
                  guiasAtivas.map((g, idx) => {
                    const isExec = g.status === 'Em execução';
                    const isPausado = g.status === 'Pausado';

                    return (
                      <tr 
                        key={g.id}
                        className={`transition-colors text-base ${
                          isExec 
                            ? 'bg-amber-950/40 hover:bg-amber-950/60 text-white font-semibold' 
                            : isPausado
                            ? 'bg-sky-950/20 text-slate-300'
                            : 'hover:bg-slate-800/40 text-slate-200'
                        }`}
                      >
                        {/* Posição */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap border-r border-slate-800/60">
                          <span className={`inline-flex items-center justify-center w-8 h-8 rounded-xl font-mono font-black text-sm ${
                            isExec 
                              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30' 
                              : idx === 1
                              ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                              : 'bg-slate-800 text-slate-300'
                          }`}>
                            #{idx + 1}
                          </span>
                        </td>

                        {/* Nº Guia */}
                        <td className="py-3.5 px-4 text-center font-mono font-black text-lg text-amber-400 whitespace-nowrap border-r border-slate-800/60">
                          {g.numeroGuia}
                        </td>

                        {/* Depositante */}
                        <td className="py-3.5 px-6 font-bold text-white text-base border-r border-slate-800/60">
                          {g.depositante}
                        </td>

                        {/* Volume */}
                        <td className="py-3.5 px-4 text-right font-mono font-black text-emerald-400 whitespace-nowrap text-lg border-r border-slate-800/60">
                          {Number(g.quantidadeSacas).toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">sc</span>
                        </td>

                        {/* Certificado */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap border-r border-slate-800/60">
                          {g.certificado && g.certificado.trim() !== '' && g.certificado.toLowerCase() !== 'convencional' ? (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                              {g.certificado}
                            </span>
                          ) : (
                            <span className="text-slate-600 text-xs font-normal">-</span>
                          )}
                        </td>

                        {/* Data Envio */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap font-mono text-sm text-slate-300 border-r border-slate-800/60">
                          {formatarDataBr(g.dataEnvio)}
                        </td>

                        {/* Previsão Término */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap font-mono text-sm text-amber-300 font-bold border-r border-slate-800/60">
                          {formatarDataBr(g.previsaoTermino)}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {isExec ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-md shadow-amber-500/20 animate-pulse">
                              <span className="w-2 h-2 rounded-full bg-slate-950"></span>
                              Em Execução
                            </span>
                          ) : isPausado ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 font-bold text-xs uppercase tracking-wider border border-sky-500/40">
                              Pausado
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-800 text-slate-300 font-bold text-xs uppercase tracking-wider">
                              Pendente
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* RODAPÉ DO MODO TV */}
        <footer className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-800/60">
          <span>
            TALOS • Sistema de Gestão Operacional em Tempo Real
          </span>
          <span className="font-mono">
            Pressione <kbd className="px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded border border-slate-700 font-bold">ESC</kbd> para fechar o Modo Apresentação
          </span>
        </footer>
      </div>
    </div>
  );
};
