// src/components/ordensServico/components/ModoTecnicoOperacionalModal.tsx
// Cockpit de Mobilidade Técnica - Interface Mobile-First para Técnicos de Campo com Cronômetro Play/Pause de Downtime

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Play, 
  Pause, 
  Square, 
  RotateCcw, 
  Wrench, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  Search, 
  Smartphone, 
  User, 
  Package, 
  CheckSquare, 
  QrCode, 
  ArrowRight,
  ShieldCheck,
  Zap,
  MapPin,
  Calendar,
  Layers,
  ChevronRight
} from 'lucide-react';
import { OrdemServico, OsStatus } from '../types';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';
import { manutencaoService } from '../../../services/manutencaoService';

interface ModoTecnicoOperacionalModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: OrdemServico[];
  onOpenAtendimento: (order: OrdemServico) => void;
  onOpenQrScanner?: () => void;
}

export const ModoTecnicoOperacionalModal: React.FC<ModoTecnicoOperacionalModalProps> = ({
  isOpen,
  onClose,
  orders,
  onOpenAtendimento,
  onOpenQrScanner
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();

  const loggedUserName = useMemo(() => {
    if (user?.username) return user.username.replace(/\s*\(.*\)$/, '').trim();
    if (user?.email) return user.email.split('@')[0];
    return 'Técnico de Manutenção';
  }, [user]);

  // Filtros rápidos
  const [filterMode, setFilterMode] = useState<'TODAS' | 'MINHAS' | 'EXECUCAO' | 'PREVENTIVAS'>('MINHAS');
  const [searchQuery, setSearchQuery] = useState('');

  // Cronômetro Operacional de Campo
  const [activeTimerOrderId, setActiveTimerOrderId] = useState<string | null>(null);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerIntervalRef = useRef<any>(null);

  // Efeito do Cronômetro
  useEffect(() => {
    if (isTimerRunning) {
      timerIntervalRef.current = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    } else if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [isTimerRunning]);

  // Formatação do tempo: HH:MM:SS
  const formatTimer = (secondsTotal: number) => {
    const hrs = Math.floor(secondsTotal / 3600);
    const mins = Math.floor((secondsTotal % 3600) / 60);
    const secs = secondsTotal % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const activeTimerOrder = useMemo(() => {
    if (!activeTimerOrderId) return null;
    return orders.find(o => o.id === activeTimerOrderId || String(o.numeroOs) === activeTimerOrderId) || null;
  }, [activeTimerOrderId, orders]);

  // Controles do Cronômetro
  const handleStartTimer = (order: OrdemServico) => {
    setActiveTimerOrderId(order.id);
    setIsTimerRunning(true);
    // Se a O.S não estava em execução, marca no backend
    if (order.status !== 'EM_EXECUCAO' && order.status !== 'Em Execução') {
      manutencaoService.iniciarOrdem(order.numeroOs, loggedUserName);
    }
    notify.info(`Cronômetro iniciado para a O.S #${order.numeroOs} (${order.equipamento}).`, 'Intervenção Iniciada');
  };

  const handlePauseTimer = () => {
    setIsTimerRunning(false);
    notify.warning('Cronômetro pausado. Clique em Play para continuar.', 'Pausa Registrada');
  };

  const handleResumeTimer = () => {
    setIsTimerRunning(true);
  };

  const handleStopAndSaveTimer = async () => {
    if (!activeTimerOrder) return;
    setIsTimerRunning(false);

    const horasDecimais = Number((elapsedSeconds / 3600).toFixed(2));
    const horasConsolidadas = Math.max(0.1, horasDecimais);

    try {
      await manutencaoService.atualizarOrdem(activeTimerOrder.numeroOs, {
        tempoParadaHoras: horasConsolidadas,
        status: 'EM_EXECUCAO'
      }, loggedUserName);

      notify.success(`Apontamento de ${horasConsolidadas}h computado na O.S #${activeTimerOrder.numeroOs}.`, 'Tempo de Parada Registrado');
      // Abre o modal de atendimento para preenchimento de checklist e fechamento
      onOpenAtendimento({ ...activeTimerOrder, tempoParadaHoras: horasConsolidadas });
      setElapsedSeconds(0);
      setActiveTimerOrderId(null);
    } catch (err: any) {
      notify.error(err?.message || 'Falha ao salvar tempo de intervenção.', 'Erro');
    }
  };

  // Filtragem da lista
  const filteredOrders = useMemo(() => {
    return orders
      .filter(o => {
        // Ignora canceladas
        if (o.status === 'CANCELADA' || o.status === 'Cancelado') return false;

        // Filtro por modo
        if (filterMode === 'MINHAS') {
          const tec = (o.tecnicoResponsavel || o.responsavel || '').toLowerCase();
          const me = loggedUserName.toLowerCase();
          if (!tec.includes(me) && o.status === 'CONCLUIDA') return false;
        } else if (filterMode === 'EXECUCAO') {
          const st = (o.status || '').toUpperCase();
          if (st !== 'EM_EXECUCAO' && st !== 'EM EXECUÇÃO') return false;
        } else if (filterMode === 'PREVENTIVAS') {
          const tipo = (o.tipoManutencao || '').toUpperCase();
          if (!tipo.includes('PREVENT')) return false;
        }

        // Filtro por termo de busca
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            String(o.numeroOs).includes(q) ||
            o.equipamento?.toLowerCase().includes(q) ||
            o.ativoTag?.toLowerCase().includes(q) ||
            o.localizacao?.toLowerCase().includes(q) ||
            o.descricaoOcorrencia?.toLowerCase().includes(q)
          );
        }

        return true;
      })
      .sort((a, b) => {
        // Prioriza as em execução
        const aExec = a.status === 'EM_EXECUCAO' ? 1 : 0;
        const bExec = b.status === 'EM_EXECUCAO' ? 1 : 0;
        if (bExec !== aExec) return bExec - aExec;
        return (b.numeroOs || 0) - (a.numeroOs || 0);
      });
  }, [orders, filterMode, searchQuery, loggedUserName]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-2 sm:p-4 bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        
        {/* CABEÇALHO MOBILE-FIRST */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 text-white p-4 sm:p-5 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20">
              <Smartphone size={22} className="text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black tracking-tight">
                  Modo Técnico de Campo
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-400 text-slate-950">
                  Operação
                </span>
              </div>
              <p className="text-xs text-blue-100 flex items-center gap-1.5 mt-0.5">
                <User size={13} />
                <span>{loggedUserName} • Parque Capricornio</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* CRONÔMETRO DE DOWNTIME / APONTAMENTO ATIVO (DESTAQUE) */}
        {activeTimerOrder ? (
          <div className="p-4 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-b border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Intervenção em Andamento
                </span>
                <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                  O.S #{activeTimerOrder.numeroOs}
                </span>
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-sm">
                {activeTimerOrder.equipamento} ({activeTimerOrder.ativoTag || 'S/N'})
              </h4>
            </div>

            <div className="flex items-center gap-3">
              <div className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-widest bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 shadow-inner">
                {formatTimer(elapsedSeconds)}
              </div>

              <div className="flex items-center gap-1.5">
                {isTimerRunning ? (
                  <button
                    type="button"
                    onClick={handlePauseTimer}
                    className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-md transition cursor-pointer"
                    title="Pausar Cronômetro"
                  >
                    <Pause size={18} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleResumeTimer}
                    className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition cursor-pointer"
                    title="Retomar Cronômetro"
                  >
                    <Play size={18} fill="currentColor" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleStopAndSaveTimer}
                  className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
                  title="Finalizar e Computar Horas de Intervenção"
                >
                  <Square size={14} fill="currentColor" />
                  <span>Finalizar</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* BARRA DE PESQUISA & FILTROS TOUCH */}
        <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Localizar O.S por TAG, equipamento, defeito..."
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Filtros em Pílulas */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => setFilterMode('MINHAS')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                filterMode === 'MINHAS'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Minhas O.S
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('EXECUCAO')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                filterMode === 'EXECUCAO'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Em Execução
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('PREVENTIVAS')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                filterMode === 'PREVENTIVAS'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Preventivas
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('TODAS')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                filterMode === 'TODAS'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Todas Abertas
            </button>
          </div>
        </div>

        {/* LISTA DE ORDENS DE SERVIÇO EM FORMATO MOBILE CARD */}
        <div className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-3">
          {filteredOrders.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400 space-y-2">
              <Wrench size={32} className="mx-auto text-slate-500 opacity-50" />
              <p className="font-bold">Nenhuma ordem de serviço pendente neste filtro.</p>
              <p className="text-[11px]">Tudo em dia com os equipamentos da fábrica!</p>
            </div>
          ) : (
            filteredOrders.map(order => {
              const isTimerActiveOnThis = activeTimerOrderId === order.id;
              const isExecucao = order.status === 'EM_EXECUCAO' || order.status === 'Em Execução';

              return (
                <div
                  key={order.id || order.numeroOs}
                  className={`p-4 rounded-2xl border transition-all space-y-3 ${
                    isTimerActiveOnThis
                      ? 'bg-amber-500/5 border-amber-500 ring-2 ring-amber-500/30 shadow-md'
                      : isExecucao
                      ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-400 dark:border-blue-700/60 shadow-xs'
                      : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-750 hover:border-slate-300 shadow-xs'
                  }`}
                >
                  {/* Topo do Card */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-750 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-600">
                          #{order.numeroOs}
                        </span>
                        <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                          {order.ativoTag || 'GERAL'}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          order.prioridade === 'Urgente'
                            ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-300'
                            : 'bg-slate-100 dark:bg-slate-750 text-slate-600 dark:text-slate-300'
                        }`}>
                          {order.tipoManutencao || 'Corretiva'}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1 leading-snug">
                        {order.equipamento}
                      </h4>
                    </div>

                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                      isExecucao
                        ? 'bg-amber-500 text-slate-950 animate-pulse'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}>
                      {order.status}
                    </span>
                  </div>

                  {/* Ocorrência / Descrição */}
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed bg-slate-50 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-750/60">
                    {order.descricaoOcorrencia || order.descricao || 'Sem descrição informada.'}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                    <span className="flex items-center gap-1">
                      <MapPin size={12} className="text-emerald-500" />
                      <span>{order.departamento || order.setor || 'Armazém'}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock size={12} className="text-slate-400" />
                      <span>{order.dataAbertura || 'Hoje'}</span>
                    </span>
                  </div>

                  {/* BOTÕES DE AÇÃO RÁPIDA DE CAMPO */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-750 flex items-center justify-between gap-2">
                    {/* Botão Cronômetro */}
                    {!isTimerActiveOnThis ? (
                      <button
                        type="button"
                        onClick={() => handleStartTimer(order)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900 border border-amber-300 dark:border-amber-800 transition flex items-center gap-1.5 cursor-pointer"
                        title="Iniciar cronometragem de atendimento em campo"
                      >
                        <Play size={13} fill="currentColor" />
                        <span>Iniciar Cronômetro</span>
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1 animate-pulse font-mono">
                        <Clock size={14} /> Em Atendimento
                      </span>
                    )}

                    {/* Botão Check-in / Atendimento Completo */}
                    <button
                      type="button"
                      onClick={() => onOpenAtendimento(order)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition flex items-center gap-1.5 cursor-pointer ml-auto"
                    >
                      <CheckSquare size={14} />
                      <span>Checklist & Fechamento</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>

                </div>
              );
            })
          )}
        </div>

        {/* RODAPÉ COM ATALHO QR SCANNER */}
        <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">
            Exibindo <strong>{filteredOrders.length}</strong> ordens de serviço
          </span>

          {onOpenQrScanner && (
            <button
              type="button"
              onClick={onOpenQrScanner}
              className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-white font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <QrCode size={15} />
              <span>Ler Plaqueta QR</span>
            </button>
          )}
        </div>

      </div>
    </div>,
    document.body
  );
};
