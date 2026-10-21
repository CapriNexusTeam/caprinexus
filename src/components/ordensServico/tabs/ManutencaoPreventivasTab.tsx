// src/components/ordensServico/tabs/ManutencaoPreventivasTab.tsx - Gestão de Planos Preventivos, Calendário e Geração de O.S em 1 Clique
import React, { useState, useMemo } from 'react';
import { 
  Calendar, 
  PlusCircle, 
  Wrench, 
  Clock, 
  CheckSquare, 
  AlertTriangle, 
  ShieldCheck, 
  CheckCircle2, 
  Play, 
  Edit3, 
  Search,
  Sparkles,
  Layers,
  PackageCheck,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  CalendarDays,
  Trash2
} from 'lucide-react';
import { PlanoPreventiva } from '../types';
import { AssetRecord } from '../../inventarioPatrimonial/types';
import { manutencaoService } from '../../../services/manutencaoService';
import { useNotify } from '../../../context/NotificationContext';
import { ManutencaoLotePreventivoModal } from '../components/ManutencaoLotePreventivoModal';
import { OutlookCalendarView, OutlookCalendarEvent, OutlookCalendarCategory } from '../../common/OutlookCalendar';

interface ManutencaoPreventivasTabProps {
  preventivas: PlanoPreventiva[];
  ativosPatrimonio?: AssetRecord[];
  onOpenNovoPlano: () => void;
  onEditPlano: (plano: PlanoPreventiva) => void;
  onOsGeradaComSucesso?: (numeroOs: number) => void;
}

export const ManutencaoPreventivasTab: React.FC<ManutencaoPreventivasTabProps> = ({
  preventivas,
  ativosPatrimonio = [],
  onOpenNovoPlano,
  onEditPlano,
  onOsGeradaComSucesso
}) => {
  const { notify } = useNotify();
  const [searchTerm, setSearchTerm] = useState('');
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'GRID' | 'CALENDAR'>('GRID');
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(new Date());

  const today = new Date().toISOString().split('T')[0];

  const MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const handlePrevMonth = () => {
    setCurrentMonthDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };
  const handleNextMonth = () => {
    setCurrentMonthDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };
  const handleTodayMonth = () => {
    setCurrentMonthDate(new Date());
  };

  // Filtros
  const filteredPlanos = useMemo(() => {
    return preventivas.filter(p => {
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        p.titulo?.toLowerCase().includes(q) ||
        p.ativoTag?.toLowerCase().includes(q) ||
        (p.ativoDescricao || p.ativoNome || '').toLowerCase().includes(q) ||
        (p.periodicidade || p.periodicidadeLabel || '').toLowerCase().includes(q)
      );
    });
  }, [preventivas, searchTerm]);

  // Cálculos de Status de Prazo
  const planosComStatus = useMemo(() => {
    return filteredPlanos.map(plano => {
      let statusPrazo: 'ATRASADA' | 'PROXIMA' | 'EM_DIA' = 'EM_DIA';
      let diasRestantes = 0;

      if (plano.proximaExecucao) {
        const dProx = new Date(plano.proximaExecucao);
        const dHoje = new Date(today);
        const diffTime = dProx.getTime() - dHoje.getTime();
        diasRestantes = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diasRestantes < 0) {
          statusPrazo = 'ATRASADA';
        } else if (diasRestantes <= 7) {
          statusPrazo = 'PROXIMA';
        } else {
          statusPrazo = 'EM_DIA';
        }
      }

      return {
        ...plano,
        statusPrazo,
        diasRestantes
      };
    });
  }, [filteredPlanos, today]);

  // Categorias do Calendário Outlook para Manutenção Preventiva
  const outlookCategories: OutlookCalendarCategory[] = useMemo(() => [
    {
      id: 'EM_DIA',
      name: 'Rotinas em Dia',
      color: 'emerald',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/40',
      borderClass: 'border-l-emerald-600 dark:border-l-emerald-400',
      textClass: 'text-emerald-950 dark:text-emerald-100',
      dotClass: 'bg-emerald-600'
    },
    {
      id: 'PROXIMA',
      name: 'Vencendo em 7 Dias',
      color: 'amber',
      bgClass: 'bg-amber-50 dark:bg-amber-950/40',
      borderClass: 'border-l-amber-600 dark:border-l-amber-400',
      textClass: 'text-amber-950 dark:text-amber-100',
      dotClass: 'bg-amber-600'
    },
    {
      id: 'ATRASADA',
      name: 'Atrasadas / Críticas',
      color: 'rose',
      bgClass: 'bg-rose-50 dark:bg-rose-950/40',
      borderClass: 'border-l-rose-600 dark:border-l-rose-400',
      textClass: 'text-rose-950 dark:text-rose-100',
      dotClass: 'bg-rose-600'
    }
  ], []);

  // Eventos mapeados para o formato do Calendário Outlook
  const outlookEvents: OutlookCalendarEvent[] = useMemo(() => {
    return planosComStatus.map(plano => {
      const dateStr = plano.proximaExecucao ? plano.proximaExecucao.split('T')[0] : today;
      return {
        id: plano.id,
        title: `${plano.ativoTag || 'GERAL'}: ${plano.titulo}`,
        subtitle: `${plano.ativoDescricao || plano.ativoNome || 'Equipamento'} • ${plano.periodicidadeLabel || plano.periodicidade || 'Mensal'}`,
        date: dateStr,
        startTime: '08:00',
        endTime: `${String(8 + Math.min(plano.tempoEstimadoHoras || 2, 8)).padStart(2, '0')}:00`,
        categoryId: plano.statusPrazo,
        categoryLabel: plano.statusPrazo === 'ATRASADA' ? 'Rotina Atrasada' : (plano.statusPrazo === 'PROXIMA' ? 'Vencendo em 7 Dias' : 'Rotina em Dia'),
        location: plano.departamento || 'Armazém Geral',
        responsible: plano.responsavel || plano.responsavelPadrao || 'Equipe de Manutenção',
        statusBadge: {
          text: plano.statusPrazo === 'ATRASADA' ? 'ATRASADA' : (plano.statusPrazo === 'PROXIMA' ? `VENCE EM ${plano.diasRestantes}D` : 'EM DIA'),
          variant: plano.statusPrazo === 'ATRASADA' ? 'danger' : (plano.statusPrazo === 'PROXIMA' ? 'warning' : 'success')
        },
        details: [
          { label: 'Equipamento / Ativo', value: `${plano.ativoTag || 'GERAL'} - ${plano.ativoDescricao || plano.ativoNome || 'Equipamento'}` },
          { label: 'Periodicidade', value: plano.periodicidadeLabel || plano.periodicidade || 'Mensal' },
          { label: 'Tempo Estimado', value: `${plano.tempoEstimadoHoras || 2} horas` },
          { label: 'Setor / Departamento', value: plano.departamento || 'Armazém' },
          { label: 'Responsável Técnico', value: plano.responsavel || plano.responsavelPadrao || 'Equipe Interna' },
          { label: 'Itens do Checklist', value: `${plano.checklist?.length || 0} verificações técnicas` },
        ],
        rawItem: plano
      };
    });
  }, [planosComStatus, today]);

  // Grade de Dias do Calendário Mensal
  const calendarDays = useMemo(() => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days: Array<{ dayNumber: number; dateStr: string; isCurrentMonth: boolean }> = [];
    // Dias do mês anterior
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const m = month === 0 ? 11 : month - 1;
      const y = month === 0 ? year - 1 : year;
      const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dayNumber: d, dateStr, isCurrentMonth: false });
    }
    // Dias do mês atual
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dayNumber: d, dateStr, isCurrentMonth: true });
    }
    // Dias do próximo mês (completar 35 ou 42 células)
    const targetLength = days.length > 35 ? 42 : 35;
    const remaining = targetLength - days.length;
    for (let d = 1; d <= remaining; d++) {
      const m = month === 11 ? 0 : month + 1;
      const y = month === 11 ? year + 1 : year;
      const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dayNumber: d, dateStr, isCurrentMonth: false });
    }
    return days;
  }, [currentMonthDate]);

  // Mapeamento de Planos por Data (YYYY-MM-DD)
  const plansByDateMap = useMemo(() => {
    const map = new Map<string, typeof planosComStatus>();
    planosComStatus.forEach(p => {
      if (p.proximaExecucao) {
        const dateKey = p.proximaExecucao.split('T')[0];
        const existing = map.get(dateKey) || [];
        existing.push(p);
        map.set(dateKey, existing);
      }
    });
    return map;
  }, [planosComStatus]);

  // Geração de O.S Preventiva em 1 Clique
  const handleGerarOs = async (plano: PlanoPreventiva) => {
    setGeneratingId(plano.id);

    try {
      const novaOs = await manutencaoService.gerarOsPreventiva(plano.id);
      notify.success(`A Ordem de Serviço Preventiva para "${plano.ativoDescricao || plano.ativoTag}" foi aberta e atribuída.`, `O.S #${novaOs.numeroOs} Gerada em 1 Clique!`);

      if (onOsGeradaComSucesso) {
        onOsGeradaComSucesso(novaOs.numeroOs);
      }
    } catch (err: any) {
      notify.error(err?.message || 'Falha ao processar o plano preventivo.', 'Erro ao Gerar O.S');
    } finally {
      setGeneratingId(null);
    }
  };

  // Estado para exclusão com modal do sistema
  const [planoParaExcluir, setPlanoParaExcluir] = useState<PlanoPreventiva | null>(null);

  // Exclusão de Plano Preventivo
  const handleExcluirPlano = (plano: PlanoPreventiva) => {
    setPlanoParaExcluir(plano);
  };

  const handleConfirmarExclusaoPlano = async () => {
    if (!planoParaExcluir) return;
    try {
      await manutencaoService.excluirPlanoPreventivo(planoParaExcluir.id);
      notify.success(`O plano preventivo "${planoParaExcluir.titulo}" foi removido com sucesso.`, 'Plano Excluído');
    } catch (err: any) {
      notify.error(err?.message || 'Falha ao remover o plano preventivo.', 'Erro ao Excluir');
    } finally {
      setPlanoParaExcluir(null);
    }
  };

  const atrasadasCount = planosComStatus.filter(p => p.statusPrazo === 'ATRASADA').length;
  const proximasCount = planosComStatus.filter(p => p.statusPrazo === 'PROXIMA').length;

  return (
    <div className="space-y-6">
      
      {/* Top Banner de Rotinas Preventivas */}
      <div className="bg-[#F8FAFC]/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-md p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              Planos & Rotinas de Manutenção Preventiva
            </h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
              {preventivas.length} rotinas
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Programação periódica com geração automática de O.S e listas de verificação técnica
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setIsBatchModalOpen(true)}
            className="px-4 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-100/90 dark:bg-emerald-950/70 hover:bg-emerald-200 dark:hover:bg-emerald-900 border border-emerald-300 dark:border-emerald-800 rounded-md shadow-sm transition flex items-center gap-2 cursor-pointer"
            title="Abrir Ordens de Serviço Preventivas em grande quantidade para pacotes pré-definidos de equipamentos"
          >
            <Layers size={16} className="text-emerald-600 dark:text-emerald-400" />
            Lançar Preventivas em Lote (Pacotes)
          </button>

          <button
            type="button"
            onClick={onOpenNovoPlano}
            className="px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md shadow-md transition flex items-center gap-2 cursor-pointer"
          >
            <PlusCircle size={16} />
            + Novo Plano Preventivo
          </button>
        </div>
      </div>

      {/* Alertas de Vencimento se houver */}
      {(atrasadasCount > 0 || proximasCount > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {atrasadasCount > 0 && (
            <div className="p-4 rounded-md bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-center gap-3">
              <div className="p-2 bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 rounded-md shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div className="text-xs">
                <h4 className="font-bold text-rose-900 dark:text-rose-200">
                  {atrasadasCount} {atrasadasCount === 1 ? 'Rotina Preventiva Atrasada' : 'Rotinas Preventivas Atrasadas'}!
                </h4>
                <p className="text-rose-700/80 dark:text-rose-300/80">
                  Execute as ordens preventivas pendentes para evitar quebras imprevistas.
                </p>
              </div>
            </div>
          )}

          {proximasCount > 0 && (
            <div className="p-4 rounded-md bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 flex items-center gap-3">
              <div className="p-2 bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 rounded-md shrink-0">
                <Clock size={20} />
              </div>
              <div className="text-xs">
                <h4 className="font-bold text-amber-900 dark:text-amber-200">
                  {proximasCount} {proximasCount === 1 ? 'Rotina Vencendo nos Próximos 7 Dias' : 'Rotinas Vencendo nos Próximos 7 Dias'}
                </h4>
                <p className="text-amber-700/80 dark:text-amber-300/80">
                  Planeje a alocação técnica e peças com antecedência.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Barra de Pesquisa e Alternador Grade / Calendário */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md w-full">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Filtrar rotinas por título, TAG ou periodicidade..."
            className="w-full text-xs pl-9 pr-4 py-2.5 bg-[#F8FAFC]/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-md focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
          />
        </div>

        {/* Toggle Grade vs Calendário Mensal */}
        <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('GRID')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              viewMode === 'GRID'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
            title="Visualização em Grade de Cards"
          >
            <LayoutGrid size={14} />
            <span>Grade de Planos</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('CALENDAR')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              viewMode === 'CALENDAR'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
            title="Visualização em Calendário Mensal com Geração em 1 Clique"
          >
            <CalendarDays size={14} />
            <span>Calendário Mensal</span>
          </button>
        </div>
      </div>

      {/* CONTEÚDO PRINCIPAL: GRADE DE CARDS OU CALENDÁRIO */}
      {viewMode === 'CALENDAR' ? (
        <OutlookCalendarView
          events={outlookEvents}
          categories={outlookCategories}
          onNewEvent={onOpenNovoPlano}
          onEventEdit={(evt) => onEditPlano(evt.rawItem as PlanoPreventiva)}
          onEventDelete={(evt) => handleExcluirPlano(evt.rawItem as PlanoPreventiva)}
          customActionRenderer={(evt) => {
            const plano = evt.rawItem as PlanoPreventiva;
            const isGenerating = generatingId === plano.id;
            return (
              <button
                type="button"
                onClick={() => handleGerarOs(plano)}
                disabled={isGenerating}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs disabled:opacity-50"
              >
                {isGenerating ? (
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Play size={13} fill="currentColor" />
                )}
                <span>Gerar O.S em 1 Clique</span>
              </button>
            );
          }}
          emptyMessage="Nenhuma rotina preventiva agendada para este período."
        />
      ) : planosComStatus.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {planosComStatus.map(plano => {
            const isGenerating = generatingId === plano.id;

            return (
              <div
                key={plano.id}
                className="bg-[#F8FAFC]/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-md p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  
                  {/* Badge de Prazo & Periodicidade */}
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-900">
                      {plano.ativoTag || 'GERAL'}
                    </span>

                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      plano.statusPrazo === 'ATRASADA' ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-200 animate-pulse' :
                      plano.statusPrazo === 'PROXIMA' ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200' :
                      'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-200'
                    }`}>
                      {plano.statusPrazo === 'ATRASADA' ? 'ATRASADA' :
                       plano.statusPrazo === 'PROXIMA' ? `VENCE EM ${plano.diasRestantes}D` :
                       'EM DIA'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                      {plano.titulo}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {plano.ativoDescricao || plano.ativoNome || 'Equipamento'}
                    </p>
                  </div>

                  {/* Informações da rotina */}
                  <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs space-y-1.5">
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span>Periodicidade:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{plano.periodicidade || plano.periodicidadeLabel || 'Mensal'}</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span>Próxima Execução:</span>
                      <strong className="text-slate-800 dark:text-slate-200 font-mono">{plano.proximaExecucao || 'N/D'}</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span>Tempo Estimado:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{plano.tempoEstimadoHoras || 1} horas</strong>
                    </div>
                  </div>

                  {/* Checklist Resumo */}
                  {plano.checklist && plano.checklist.length > 0 && (
                    <div className="text-xs space-y-1">
                      <span className="font-semibold text-[10px] text-slate-400 uppercase tracking-wider block">
                        Checklist ({plano.checklist.length} itens):
                      </span>
                      <ul className="text-slate-600 dark:text-slate-400 space-y-0.5 pl-3 list-disc text-[11px]">
                        {plano.checklist.slice(0, 2).map((c, i) => (
                          <li key={i} className="truncate">{c}</li>
                        ))}
                        {plano.checklist.length > 2 && (
                          <li className="text-slate-400 list-none text-[10px]">
                            +{plano.checklist.length - 2} outros itens na O.S...
                          </li>
                        )}
                      </ul>
                    </div>
                  )}

                </div>

                {/* Footer do Card com Botão de Ação em 1 Clique */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditPlano(plano)}
                      className="p-2 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                      title="Editar Plano"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExcluirPlano(plano)}
                      className="p-2 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                      title="Excluir Plano Preventivo"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleGerarOs(plano)}
                    disabled={isGenerating}
                    className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-md shadow-md transition flex items-center gap-1.5 cursor-pointer"
                  >
                    {isGenerating ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Gerando...
                      </>
                    ) : (
                      <>
                        <Play size={13} fill="currentColor" />
                        Gerar O.S em 1 Clique
                      </>
                    )}
                  </button>
                </div>

              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-12 text-center bg-[#F8FAFC]/80 dark:bg-slate-900/60 rounded-md border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
          <Calendar size={36} className="mx-auto text-slate-400" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            Nenhum plano preventivo configurado ainda.
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Configure rotinas preventivas periódicas para garantir a confiabilidade dos ativos e evitar paradas não planejadas.
          </p>
          <button
            type="button"
            onClick={onOpenNovoPlano}
            className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition inline-flex items-center gap-1.5 shadow-sm"
          >
            <PlusCircle size={15} />
            + Cadastrar Primeiro Plano
          </button>
        </div>
      )}

      {/* Modal de Abertura de Preventivas em Lote (Pacotes Pré-Definidos) */}
      <ManutencaoLotePreventivoModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        ativosPatrimonio={ativosPatrimonio}
        onSuccess={(novasOrdens) => {
          if (novasOrdens.length > 0 && onOsGeradaComSucesso) {
            onOsGeradaComSucesso(novasOrdens[0].numeroOs);
          }
        }}
      />

      {/* Modal de Confirmação Homologado para Exclusão de Plano Preventivo */}
      {planoParaExcluir && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setPlanoParaExcluir(null)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Confirmar Exclusão de Plano
                </h3>
                <p className="text-xs text-slate-500">
                  Manutenção Preventiva Periódica
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Título:</span>
                <span className="font-bold text-slate-900 dark:text-white truncate max-w-[240px]">{planoParaExcluir.titulo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Ativo / TAG:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">{planoParaExcluir.ativoTag || 'GERAL'} - {planoParaExcluir.ativoDescricao || planoParaExcluir.ativoNome}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Periodicidade:</span>
                <span className="text-slate-700 dark:text-slate-300">{planoParaExcluir.periodicidade || planoParaExcluir.periodicidadeLabel}</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Tem certeza que deseja excluir esta rotina preventiva agendada? Esta ação não afetará Ordens de Serviço já abertas e concluídas.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPlanoParaExcluir(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusaoPlano}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Trash2 size={14} /> Excluir Rotina
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
