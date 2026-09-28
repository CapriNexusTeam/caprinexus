// src/components/ordensServico/tabs/ManutencaoOsTab.tsx - Registros de Ordens de Serviço (Fila, Atendimento e Ações)
import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  PlusCircle, 
  Wrench, 
  Calendar, 
  User, 
  Building2, 
  FileText, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  ShieldAlert, 
  ArrowUpDown, 
  ArrowUp,
  ArrowDown,
  Layers, 
  LayoutList, 
  LayoutGrid,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Trash2,
  AlertCircle,
  FileSpreadsheet,
  CheckSquare,
  Square
} from 'lucide-react';
import { OrdemServico, OsStatus, OsPriority, OsMaintenanceType } from '../types';
import { DEPARTMENTS } from '../mockData';
import { manutencaoService } from '../../../services/manutencaoService';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

interface ManutencaoOsTabProps {
  orders: OrdemServico[];
  onOpenNovaOs: () => void;
  onOpenImportarOs?: () => void;
  onSelectOrderParaAtendimento: (order: OrdemServico) => void;
  onOpenFicha?: (order: OrdemServico) => void;
  onOpenAtivoPorTag?: (tag: string) => void;
}

type StatusFilterType = 'TODAS' | 'ABERTAS' | 'EM_EXECUCAO' | 'AGUARDANDO_MATERIAL' | 'CONCLUIDAS' | 'CANCELADAS';
type SortField = 'numeroOs' | 'dataAbertura';
type SortDirection = 'asc' | 'desc';

// Helpers para exibição limpa e padronizada
const formatarDataBr = (val?: string) => {
  if (!val) return '—';
  if (val.includes('/')) return val;
  try {
    const parts = val.split('-');
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
    }
  } catch {
    // fallback
  }
  return val;
};

const limparNomeEquipamento = (nome?: string) => {
  if (!nome) return 'Equipamento não especificado';
  // Remove tags duplicadas no início ex: "[TAG] Equipamento"
  return nome.replace(/^\[.*?\]\s*/, '').trim();
};

const limparNomeSetor = (setor?: string) => {
  if (!setor) return 'Geral';
  return setor.replace(/^\[.*?\]\s*/, '').trim();
};

export const ManutencaoOsTab: React.FC<ManutencaoOsTabProps> = ({
  orders,
  onOpenNovaOs,
  onOpenImportarOs,
  onSelectOrderParaAtendimento,
  onOpenFicha,
  onOpenAtivoPorTag
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterType>('TODAS');
  const [typeFilter, setTypeFilter] = useState<string>('TODAS');
  const [departmentFilter, setDepartmentFilter] = useState<string>('TODOS');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Ordenação (Padrão: O.S # Decrescente - O.S mais recente no topo)
  const [sortField, setSortField] = useState<SortField>('numeroOs');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Seleção individual de linhas por Checkbox
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string | number>>(new Set());

  // Setores disponíveis dinamicamente
  const availableDepartments = useMemo(() => {
    const set = new Set<string>();
    DEPARTMENTS.forEach(d => set.add(d));
    orders.forEach(o => {
      if (o.departamento) set.add(o.departamento);
      if (o.setor) set.add(o.setor);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [orders]);

  // Navegação por teclado na tabela
  const [selectedRowIndex, setSelectedRowIndex] = useState<number | null>(null);

  // Exclusão Segura de O.S com Estorno
  const [orderParaExcluir, setOrderParaExcluir] = useState<OrdemServico | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filtragem e Ordenação
  const filteredOrders = useMemo(() => {
    const list = orders.filter(o => {
      // 1. Busca textual
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesNum = String(o.numeroOs).includes(q) || (o.numeroOSFormatado || '').toLowerCase().includes(q);
        const matchesEquip = (o.equipamento || '').toLowerCase().includes(q);
        const matchesTag = (o.ativoTag || o.equipamentoTag || '').toLowerCase().includes(q);
        const matchesSol = (o.solicitante || '').toLowerCase().includes(q);
        const matchesTec = (o.tecnicoResponsavel || o.responsavel || (o as any).fechadoPor || '').toLowerCase().includes(q);
        const matchesDesc = (o.descricaoOcorrencia || o.descricao || '').toLowerCase().includes(q);
        const matchesAcoes = (o.acoesRealizadas || o.solucaoAplicada || '').toLowerCase().includes(q);
        const matchesSetor = (o.departamento || o.setor || '').toLowerCase().includes(q);
        if (!matchesNum && !matchesEquip && !matchesTag && !matchesSol && !matchesTec && !matchesDesc && !matchesAcoes && !matchesSetor) {
          return false;
        }
      }

      // 2. Status
      const st = (o.status || '').toUpperCase();
      if (statusFilter === 'ABERTAS') {
        if (st === 'CONCLUIDA' || st === 'CONCLUÍDO' || st === 'CANCELADA' || st === 'CANCELADO') return false;
      } else if (statusFilter === 'EM_EXECUCAO') {
        if (st !== 'EM_EXECUCAO' && st !== 'EM EXECUÇÃO' && st !== 'ATRIBUIDA') return false;
      } else if (statusFilter === 'AGUARDANDO_MATERIAL') {
        if (st !== 'AGUARDANDO_MATERIAL' && st !== 'AGUARDANDO PEÇA' && st !== 'AGUARDANDO PEÇAS') return false;
      } else if (statusFilter === 'CONCLUIDAS') {
        if (st !== 'CONCLUIDA' && st !== 'CONCLUÍDO') return false;
      } else if (statusFilter === 'CANCELADAS') {
        if (st !== 'CANCELADA' && st !== 'CANCELADO') return false;
      }

      // 3. Tipo de Manutenção
      if (typeFilter !== 'TODAS' && o.tipoManutencao !== typeFilter) return false;

      // 4. Departamento
      if (departmentFilter !== 'TODOS' && o.departamento !== departmentFilter && o.setor !== departmentFilter) return false;

      return true;
    });

    // Ordenação
    return list.sort((a, b) => {
      if (sortField === 'numeroOs') {
        const numA = Number(a.numeroOs || 0);
        const numB = Number(b.numeroOs || 0);
        return sortDirection === 'asc' ? numA - numB : numB - numA;
      } else if (sortField === 'dataAbertura') {
        const dateA = new Date(a.dataAbertura || 0).getTime();
        const dateB = new Date(b.dataAbertura || 0).getTime();
        if (dateA !== dateB) {
          return sortDirection === 'asc' ? dateA - dateB : dateB - dateA;
        }
        return Number(b.numeroOs || 0) - Number(a.numeroOs || 0);
      }
      return 0;
    });
  }, [orders, searchTerm, statusFilter, typeFilter, departmentFilter, sortField, sortDirection]);

  // Contadores para chips
  const counts = useMemo(() => {
    let abertas = 0;
    let emExecucao = 0;
    let aguardando = 0;
    let concluidas = 0;
    let canceladas = 0;

    orders.forEach(o => {
      const st = (o.status || '').toUpperCase();
      if (st === 'CONCLUIDA' || st === 'CONCLUÍDO') concluidas++;
      else if (st === 'CANCELADA' || st === 'CANCELADO') canceladas++;
      else if (st === 'EM_EXECUCAO' || st === 'EM EXECUÇÃO' || st === 'ATRIBUIDA') emExecucao++;
      else if (st === 'AGUARDANDO_MATERIAL' || st === 'AGUARDANDO PEÇA' || st === 'AGUARDANDO PEÇAS') aguardando++;
      else abertas++;
    });

    return {
      todas: orders.length,
      abertas,
      emExecucao,
      aguardando,
      concluidas,
      canceladas
    };
  }, [orders]);

  // O.S selecionada individualmente para barra de ações
  const singleSelectedOrder = useMemo(() => {
    if (selectedOrderIds.size !== 1) return null;
    const selectedId = Array.from(selectedOrderIds)[0];
    return filteredOrders.find(o => (o.id || o.numeroOs) === selectedId) || null;
  }, [selectedOrderIds, filteredOrders]);

  const handleToggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const handleToggleSelectAll = () => {
    if (selectedOrderIds.size === filteredOrders.length && filteredOrders.length > 0) {
      setSelectedOrderIds(new Set());
    } else {
      setSelectedOrderIds(new Set(filteredOrders.map(o => o.id || o.numeroOs)));
    }
  };

  const handleToggleSelectOrder = (id: string | number) => {
    setSelectedOrderIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Navegação por teclado nas linhas da tabela de O.S (ArrowDown, ArrowUp, Enter)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignora se estiver digitando em campo de texto
      const target = e.target as HTMLElement | null;
      if (target) {
        const tagName = target.tagName?.toUpperCase();
        if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || target.isContentEditable) {
          return;
        }
      }

      // Ignora se houver modal aberto
      if (document.querySelector('[role="dialog"]') || document.querySelector('.z-\\[99999\\]')) {
        return;
      }

      if (filteredOrders.length === 0 || viewMode !== 'table') return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedRowIndex(prev => {
          if (prev === null) return 0;
          return (prev + 1) % filteredOrders.length;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedRowIndex(prev => {
          if (prev === null) return filteredOrders.length - 1;
          return (prev - 1 + filteredOrders.length) % filteredOrders.length;
        });
      } else if (e.key === 'Enter' && selectedRowIndex !== null && filteredOrders[selectedRowIndex]) {
        e.preventDefault();
        onSelectOrderParaAtendimento(filteredOrders[selectedRowIndex]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredOrders, selectedRowIndex, viewMode, onSelectOrderParaAtendimento]);

  // Exclusão Segura de O.S com Estorno Automático no Almoxarifado
  const handleConfirmarExclusao = async () => {
    if (!orderParaExcluir) return;
    setIsDeleting(true);
    try {
      await manutencaoService.excluirOrdem(orderParaExcluir.numeroOs, user?.username || user?.email || 'Operador');
      notify.success({
        title: 'O.S Excluída!',
        message: `Ordem de Serviço #${orderParaExcluir.numeroOs} removida com sucesso. Peças estornadas para o Almoxarifado.`
      });
      setOrderParaExcluir(null);
    } catch (err: any) {
      notify.error({
        title: 'Falha ao Excluir O.S',
        message: err?.message || 'Erro ao remover a ordem de serviço.'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      
      {/* Barra de Filtros & Ações (Bordas sutis rounded-md e fundo branco gelo no tema Sol) */}
      <div className="bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 shadow-xs space-y-4">
        
        {/* Linha Superior: Busca + ViewMode + Botão Nova OS */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-96">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por O.S #, TAG, equipamento, solicitante..."
              className="w-full text-xs pl-9 pr-4 py-2.5 bg-[#F1F5F9] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
              >
                Limpar
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {/* Seletor de visualização (Tabela / Cards) */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-md border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded text-xs font-semibold flex items-center gap-1 transition ${
                  viewMode === 'table' 
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-xs' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                }`}
                title="Visão em Tabela"
              >
                <LayoutList size={15} />
                <span className="hidden sm:inline">Tabela</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded text-xs font-semibold flex items-center gap-1 transition ${
                  viewMode === 'cards' 
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-xs' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                }`}
                title="Visão em Cards Touch"
              >
                <LayoutGrid size={15} />
                <span className="hidden sm:inline">Cards</span>
              </button>
            </div>

            {/* Botão Importar Planilha */}
            {onOpenImportarOs && (
              <button
                type="button"
                onClick={onOpenImportarOs}
                className="px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                title="Importar Ordens de Serviço via planilha Excel (.xlsx / .xls)"
              >
                <FileSpreadsheet size={15} className="text-blue-600 dark:text-blue-400" />
                <span>Importar Planilha</span>
              </button>
            )}

            {/* Botão Abrir Ordem de Serviço */}
            <button
              type="button"
              onClick={onOpenNovaOs}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-sm transition flex items-center gap-1.5 cursor-pointer"
            >
              <Wrench size={15} />
              <span>Abrir Ordem de Serviço</span>
            </button>
          </div>
        </div>

        {/* Chips de Status Operacional */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          {[
            { id: 'TODAS', label: 'Todas as O.S', count: counts.todas, color: 'blue' },
            { id: 'ABERTAS', label: 'Em Aberto', count: counts.abertas, color: 'amber' },
            { id: 'EM_EXECUCAO', label: 'Em Execução', count: counts.emExecucao, color: 'indigo' },
            { id: 'AGUARDANDO_MATERIAL', label: 'Aguardando Peça', count: counts.aguardando, color: 'purple' },
            { id: 'CONCLUIDAS', label: 'Concluídas', count: counts.concluidas, color: 'emerald' },
            { id: 'CANCELADAS', label: 'Canceladas', count: counts.canceladas, color: 'slate' },
          ].map(chip => {
            const active = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id as StatusFilterType)}
                className={`px-3 py-1.5 rounded-md font-bold whitespace-nowrap transition flex items-center gap-2 border cursor-pointer ${
                  active
                    ? chip.color === 'amber'
                      ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                      : chip.color === 'emerald'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : chip.color === 'purple'
                      ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                      : chip.color === 'indigo'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : chip.color === 'slate'
                      ? 'bg-slate-700 text-white border-slate-700 shadow-xs'
                      : 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-[#F1F5F9] dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500'
                }`}
              >
                <span>{chip.label}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                  active 
                    ? chip.color === 'amber' ? 'bg-amber-600/30 text-slate-950' : 'bg-white/25 text-white' 
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}>
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filtros Secundários: Ordenação Rápida, Tipo de Manutenção e Setor */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
              <ArrowUpDown size={13} className="text-blue-500" />
              <span>Ordenação das Ordens:</span>
            </label>
            <select
              value={`${sortField}-${sortDirection}`}
              onChange={e => {
                const [f, d] = e.target.value.split('-') as [SortField, SortDirection];
                setSortField(f);
                setSortDirection(d);
              }}
              className="w-full px-2.5 py-2 bg-[#F1F5F9] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              <option value="numeroOs-desc">O.S # (Decrescente - mais recente primeiro)</option>
              <option value="numeroOs-asc">O.S # (Crescente - menor número primeiro)</option>
              <option value="dataAbertura-desc">Data de Abertura (Mais recente primeiro)</option>
              <option value="dataAbertura-asc">Data de Abertura (Mais antiga primeiro)</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Filter size={13} className="text-blue-500" />
              <span>Tipo de Manutenção:</span>
            </label>
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="w-full px-2.5 py-2 bg-[#F1F5F9] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              <option value="TODAS">Todos os Tipos de Manutenção</option>
              <option value="Corretiva">Corretiva</option>
              <option value="Preventiva">Preventiva</option>
              <option value="Preditiva">Preditiva</option>
              <option value="Melhoria">Melhoria</option>
              <option value="Instalação/Melhoria">Instalação/Melhoria</option>
              <option value="Predial">Predial</option>
              <option value="Emergencial">Emergencial</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Building2 size={13} className="text-blue-500" />
              <span>Setor / Departamento:</span>
            </label>
            <select
              value={departmentFilter}
              onChange={e => setDepartmentFilter(e.target.value)}
              className="w-full px-2.5 py-2 bg-[#F1F5F9] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              <option value="TODOS">Todos os Setores</option>
              {availableDepartments.map(d => (
                <option key={d} value={d}>{limparNomeSetor(d)}</option>
              ))}
            </select>
          </div>
        </div>

      </div>

      {/* Barra de Ações Inteligente por Checkbox */}
      {selectedOrderIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-md bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-100 shadow-md animate-in fade-in">
          <div className="flex items-center gap-2 font-medium">
            <CheckSquare size={17} className="text-blue-600 dark:text-blue-400 shrink-0" />
            <span>
              <strong>{selectedOrderIds.size}</strong> {selectedOrderIds.size === 1 ? 'O.S selecionada' : 'O.S selecionadas'}
              {singleSelectedOrder && (
                <span className="text-blue-700 dark:text-blue-300 ml-1.5 font-bold">
                  ({singleSelectedOrder.numeroOSFormatado || manutencaoService.formatarNumeroOs(singleSelectedOrder.numeroOs)} — {limparNomeEquipamento(singleSelectedOrder.equipamento)})
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {singleSelectedOrder && (
              <button
                type="button"
                onClick={() => onSelectOrderParaAtendimento(singleSelectedOrder)}
                className="px-3.5 py-1.5 rounded-md font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs flex items-center gap-1.5 transition cursor-pointer"
                title="Atender a O.S selecionada"
              >
                <Wrench size={13} />
                <span>Atender O.S</span>
              </button>
            )}

            {singleSelectedOrder && (
              <button
                type="button"
                onClick={() => setOrderParaExcluir(singleSelectedOrder)}
                className="px-3.5 py-1.5 rounded-md font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs flex items-center gap-1.5 transition cursor-pointer"
                title="Excluir a O.S selecionada"
              >
                <Trash2 size={13} />
                <span>Excluir O.S</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedOrderIds(new Set())}
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
            >
              Desmarcar Todas
            </button>
          </div>
        </div>
      )}

      {/* Exibição dos Registros */}
      {filteredOrders.length > 0 ? (
        viewMode === 'table' ? (
          /* MODO TABELA OFICIAL (Bordas 100% quadradas rounded-none e listras zebradas) */
          <div className="overflow-x-auto rounded-none border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md shadow-xs">
            <table className="w-full min-w-[1700px] table-fixed text-left text-xs border-collapse select-none">
              <colgroup>
                <col className="w-[45px]" />   {/* 1. Checkbox */}
                <col className="w-[80px]" />   {/* 2. O.S # */}
                <col className="w-[110px]" />  {/* 3. Data Abertura */}
                <col className="w-[140px]" />  {/* 4. Solicitante */}
                <col className="w-[150px]" />  {/* 5. Departamento / Setor */}
                <col className="w-[220px]" />  {/* 6. Equipamento */}
                <col className="w-[125px]" />  {/* 7. Tipo Manutenção */}
                <col className="w-[230px]" />  {/* 8. Descrição da Ocorrência */}
                <col className="w-[130px]" />  {/* 9. Status */}
                <col className="w-[220px]" />  {/* 10. Ações Realizadas */}
                <col className="w-[105px]" />  {/* 11. Custo */}
                <col className="w-[120px]" />  {/* 12. Data Fechamento */}
                <col className="w-[140px]" />  {/* 13. Fechado por */}
              </colgroup>
              <thead className="bg-slate-200/70 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  {/* 1. Checkbox */}
                  <th className="p-3 text-center">
                    <input
                      type="checkbox"
                      checked={selectedOrderIds.size === filteredOrders.length && filteredOrders.length > 0}
                      onChange={handleToggleSelectAll}
                      className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer w-4 h-4"
                      title={selectedOrderIds.size === filteredOrders.length ? "Desmarcar todos" : "Selecionar todos"}
                    />
                  </th>

                  {/* 2. O.S # */}
                  <th className="py-2.5 px-2 text-center whitespace-nowrap cursor-pointer select-none hover:text-blue-600 transition" onClick={() => handleToggleSort('numeroOs')}>
                    <div className="flex items-center justify-center gap-1">
                      <span>O.S #</span>
                      {sortField === 'numeroOs' ? (
                        sortDirection === 'asc' ? <ArrowUp size={11} className="text-blue-600" /> : <ArrowDown size={11} className="text-blue-600" />
                      ) : (
                        <ArrowUpDown size={11} className="opacity-40" />
                      )}
                    </div>
                  </th>

                  {/* 3. Data Abertura */}
                  <th className="p-3 text-center whitespace-nowrap cursor-pointer select-none hover:text-blue-600 transition" onClick={() => handleToggleSort('dataAbertura')}>
                    <div className="flex items-center justify-center gap-1">
                      <span>Data Abertura</span>
                      {sortField === 'dataAbertura' ? (
                        sortDirection === 'asc' ? <ArrowUp size={12} className="text-blue-600" /> : <ArrowDown size={12} className="text-blue-600" />
                      ) : (
                        <ArrowUpDown size={12} className="opacity-40" />
                      )}
                    </div>
                  </th>

                  {/* 4. Solicitante */}
                  <th className="p-3 text-left whitespace-nowrap">Solicitante</th>

                  {/* 5. Departamento / Setor */}
                  <th className="p-3 text-left whitespace-nowrap">Departamento / Setor</th>

                  {/* 6. Equipamento */}
                  <th className="p-3 text-left">Equipamento</th>

                  {/* 7. Tipo de Manutenção */}
                  <th className="p-3 text-center whitespace-nowrap">Tipo Manutenção</th>

                  {/* 8. Descrição da Ocorrência */}
                  <th className="p-3 text-left">Descrição da Ocorrência</th>

                  {/* 9. Status */}
                  <th className="p-3 text-center whitespace-nowrap">Status</th>

                  {/* 10. Ações Realizadas */}
                  <th className="p-3 text-left">Ações Realizadas</th>

                  {/* 11. Custo */}
                  <th className="p-3 text-right whitespace-nowrap">Custo</th>

                  {/* 12. Data Fechamento */}
                  <th className="p-3 text-center whitespace-nowrap">Data Fechamento</th>

                  {/* 13. Fechado por */}
                  <th className="p-3 text-left whitespace-nowrap">Fechado por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {filteredOrders.map((order, idx) => {
                  const st = (order.status || '').toUpperCase();
                  const isClosed = st === 'CONCLUIDA' || st === 'CONCLUÍDO' || (order.status as any) === 'Concluído';
                  const isCancelled = st === 'CANCELADA' || st === 'CANCELADO' || (order.status as any) === 'Cancelado';
                  const isExecution = st === 'EM_EXECUCAO' || (order.status as any) === 'Em Execução' || order.status === 'ATRIBUIDA';
                  const isWaitingParts = st === 'AGUARDANDO_MATERIAL' || (order.status as any) === 'Aguardando Peça' || (order.status as any) === 'Aguardando Peças';
                  const isSelected = selectedRowIndex === idx;
                  const isChecked = selectedOrderIds.has(order.id || order.numeroOs);
                  const isEven = idx % 2 === 0;

                  return (
                    <tr 
                      key={order.id || order.numeroOs}
                      onClick={() => setSelectedRowIndex(idx)}
                      onDoubleClick={() => onSelectOrderParaAtendimento(order)}
                      title="Dê duplo clique para abrir o atendimento técnico desta O.S"
                      className={`transition group cursor-pointer select-none border-b border-slate-200/70 dark:border-slate-800 ${
                        isChecked 
                          ? 'bg-blue-100/75 dark:bg-blue-950/60' 
                          : isSelected 
                          ? 'bg-blue-50/80 dark:bg-blue-900/35 ring-1 ring-blue-500/40' 
                          : isEven 
                          ? 'bg-[#F8FAFC] dark:bg-slate-900/95 hover:bg-blue-50/70 dark:hover:bg-slate-800/80' 
                          : 'bg-[#EEF2F6] dark:bg-slate-800/50 hover:bg-blue-50/70 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      {/* 1. Checkbox individual */}
                      <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelectOrder(order.id || order.numeroOs)}
                          className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer w-4 h-4"
                        />
                      </td>

                      {/* 2. O.S # */}
                      <td className="py-2 px-2 text-center font-mono font-black text-blue-600 dark:text-blue-400 whitespace-nowrap text-[11px]">
                        {order.numeroOSFormatado || manutencaoService.formatarNumeroOs(order.numeroOs)}
                      </td>

                      {/* 3. Data Abertura */}
                      <td className="p-3 text-center whitespace-nowrap text-slate-600 dark:text-slate-400 font-medium">
                        {formatarDataBr(order.dataAbertura)}
                      </td>

                      {/* 4. Solicitante */}
                      <td className="p-3 text-left text-slate-700 dark:text-slate-300 truncate" title={order.solicitante}>
                        {order.solicitante || '—'}
                      </td>

                      {/* 5. Departamento / Setor */}
                      <td className="p-3 text-left text-slate-700 dark:text-slate-300 truncate" title={limparNomeSetor(order.departamento || order.setor)}>
                        {limparNomeSetor(order.departamento || order.setor)}
                      </td>

                      {/* 6. Equipamento */}
                      <td className="p-3 text-left font-medium">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenAtivoPorTag && onOpenAtivoPorTag(order.ativoTag || order.equipamentoTag || order.equipamento || '');
                          }}
                          className="text-left font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline cursor-pointer leading-snug line-clamp-2 transition-colors block"
                          title="Clique para abrir a Ficha Técnica 360º e Histórico de Manutenções deste Ativo"
                        >
                          {limparNomeEquipamento(order.equipamento)}
                        </button>
                      </td>

                      {/* 7. Tipo de Manutenção */}
                      <td className="p-3 text-center whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                          {order.tipoManutencao || 'Corretiva'}
                        </span>
                      </td>

                      {/* 8. Descrição da Ocorrência */}
                      <td className="p-3 text-left text-slate-600 dark:text-slate-400">
                        <p className="line-clamp-2 leading-snug text-[11px]" title={order.descricaoOcorrencia || order.descricao || '—'}>
                          {order.descricaoOcorrencia || order.descricao || '—'}
                        </p>
                      </td>

                      {/* 9. Status */}
                      <td className="p-3 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] inline-flex items-center gap-1 border ${
                          isClosed ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' :
                          isCancelled ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700' :
                          isExecution ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800' :
                          isWaitingParts ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800' :
                          'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        }`}>
                          {isClosed ? <CheckCircle2 size={11} /> : isCancelled ? <AlertCircle size={11} /> : <Clock size={11} />}
                          {isWaitingParts ? 'Aguardando Peça' : order.status}
                        </span>
                      </td>

                      {/* 10. Ações Realizadas */}
                      <td className="p-3 text-left text-slate-600 dark:text-slate-400">
                        <p className="line-clamp-2 leading-snug text-[11px]" title={order.acoesRealizadas || order.solucaoAplicada || '—'}>
                          {order.acoesRealizadas || order.solucaoAplicada || '—'}
                        </p>
                      </td>

                      {/* 11. Custo Total */}
                      <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {Number(order.custo || 0) > 0 
                          ? `R$ ${Number(order.custo).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` 
                          : '—'}
                      </td>

                      {/* 12. Data Fechamento */}
                      <td className="p-3 text-center whitespace-nowrap text-slate-500 font-medium">
                        {formatarDataBr(order.dataFechamento)}
                      </td>

                      {/* 13. Fechado por */}
                      <td className="p-3 text-left text-slate-600 dark:text-slate-400 truncate" title={(order as any).fechadoPor || order.tecnicoResponsavel || order.responsavel || '—'}>
                        {(order as any).fechadoPor || order.tecnicoResponsavel || order.responsavel || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* MODO CARDS TOUCH (Mobile & Tablet na fábrica) */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredOrders.map(order => {
              const st = (order.status || '').toUpperCase();
              const isClosed = st === 'CONCLUIDA' || st === 'CONCLUÍDO' || (order.status as any) === 'Concluído';
              const isCancelled = st === 'CANCELADA' || st === 'CANCELADO' || (order.status as any) === 'Cancelado';
              return (
                <div
                  key={order.id || order.numeroOs}
                  onDoubleClick={() => onSelectOrderParaAtendimento(order)}
                  className="bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-md p-4 shadow-xs hover:shadow-md transition space-y-3 flex flex-col justify-between cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-black text-blue-600 dark:text-blue-400">
                        {order.numeroOSFormatado || manutencaoService.formatarNumeroOs(order.numeroOs)}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        isClosed ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' :
                        isCancelled ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400' :
                        order.status === 'EM_EXECUCAO' ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300' :
                        'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                      }`}>
                        {order.status}
                      </span>
                    </div>

                    <div>
                      <h4 
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenAtivoPorTag && onOpenAtivoPorTag(order.ativoTag || order.equipamentoTag || order.equipamento || '');
                        }}
                        className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1 hover:text-blue-600 dark:hover:text-blue-400 hover:underline cursor-pointer transition-colors"
                        title="Ver Ficha Técnica 360º deste Ativo"
                      >
                        {limparNomeEquipamento(order.equipamento)}
                      </h4>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                        {order.descricaoOcorrencia || 'Sem descrição informada.'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span>Setor: <strong>{limparNomeSetor(order.departamento || order.setor)}</strong></span>
                      <span>Data: <strong>{formatarDataBr(order.dataAbertura)}</strong></span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="text-[10px] text-slate-400 block uppercase">Custo</span>
                      <strong className="text-slate-900 dark:text-white">
                        {Number(order.custo || 0) > 0 ? `R$ ${Number(order.custo).toFixed(2)}` : '—'}
                      </strong>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectOrderParaAtendimento(order)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition shadow-xs cursor-pointer flex items-center gap-1"
                      >
                        <Wrench size={13} />
                        <span>Atender</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setOrderParaExcluir(order)}
                        className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        title="Excluir O.S (com estorno de peças)"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="p-12 text-center bg-[#F8FAFC] dark:bg-slate-900/60 rounded-md border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
          <Wrench size={36} className="mx-auto text-slate-400" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            Nenhuma Ordem de Serviço encontrada com os filtros atuais.
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Tente ajustar os termos de pesquisa ou abra uma nova O.S no botão acima.
          </p>
        </div>
      )}

      {/* Modal Seguro de Confirmação de Exclusão de O.S com Estorno */}
      {orderParaExcluir && (
        <div 
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/60 rounded-xl">
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Confirmar Exclusão da {orderParaExcluir.numeroOSFormatado || manutencaoService.formatarNumeroOs(orderParaExcluir.numeroOs)}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {orderParaExcluir.equipamento} ({orderParaExcluir.departamento})
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Deseja realmente remover esta Ordem de Serviço? Esta ação é definitiva e removerá o histórico no banco de dados.
            </p>

            {/* Aviso de Estorno de Peças do Almoxarifado */}
            {orderParaExcluir.pecasUtilizadas && orderParaExcluir.pecasUtilizadas.some(p => p.baixadaNoAlmoxarifado) && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs space-y-1">
                <span className="font-bold flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-amber-600 shrink-0" />
                  Regra de Estorno Automático:
                </span>
                <p className="text-[11px] leading-relaxed">
                  As peças com baixa já realizada serão devolvidas automaticamente ao estoque físico do Almoxarifado:
                </p>
                <ul className="list-disc list-inside text-[11px] font-semibold mt-1">
                  {orderParaExcluir.pecasUtilizadas.filter(p => p.baixadaNoAlmoxarifado).map((p, idx) => (
                    <li key={idx}>+{p.quantidade} {p.unidade} - {p.codigo} ({p.descricao})</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setOrderParaExcluir(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusao}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-black rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white transition shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={14} />
                <span>{isDeleting ? 'Excluindo e Estornando...' : 'Sim, Excluir O.S'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
