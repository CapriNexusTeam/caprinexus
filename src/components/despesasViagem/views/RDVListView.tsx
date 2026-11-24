import React, { useState, useMemo, useEffect } from 'react';
import {
  Plane,
  Plus,
  Filter,
  Download,
  FileText,
  Trash2,
  MapPin,
  Calendar,
  DollarSign,
  ChevronRight,
  Search,
  CheckCircle,
  CheckCircle2,
  Clock,
  AlertCircle,
  Eye
} from 'lucide-react';
import { RDVReport, RDVStatus, Expense, MileageRecord } from '../types/rdv';
import { calculateRDVFinancials, StorageService } from '../services/storage';
import {
  exportExpensesToCSV,
  exportConsolidatedReportToCSV,
  downloadRDVReportPDF,
  downloadConsolidatedReportPDF
} from '../services/exportService';
import { useToast } from '../components/Toast';
import { ConfirmModal } from '../components/ConfirmModal';
import { ActiveUser } from '../services/storage';

interface RDVListViewProps {
  rdvs: RDVReport[];
  expenses: Expense[];
  mileage: MileageRecord[];
  onSelectRDV: (rdvId: string) => void;
  onOpenNewRDV: () => void;
  onDeleteRDVs: (rdvIds: string[]) => void;
  onDeleteSingleRDV?: (rdvId: string) => void;
  searchTerm: string;
  activeUser?: ActiveUser;
  mode?: 'in_progress' | 'completed';
}

export const RDVListView: React.FC<RDVListViewProps> = ({
  rdvs,
  expenses,
  mileage,
  onSelectRDV,
  onOpenNewRDV,
  onDeleteRDVs,
  onDeleteSingleRDV,
  searchTerm,
  activeUser,
  mode = 'in_progress'
}) => {
  const canCreate = activeUser ? StorageService.canCreateRDV(activeUser) : false;
  const { toast } = useToast();
  const policy = StorageService.getPolicy();

  // Filters & State
  const [activeSection, setActiveSection] = useState<'in_progress' | 'completed'>(mode);
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showConfirmDelete, setShowConfirmDelete] = useState<boolean>(false);
  const [singleRdvToDelete, setSingleRdvToDelete] = useState<RDVReport | null>(null);

  useEffect(() => {
    setActiveSection(mode);
  }, [mode]);

  const parseDateToMs = (dStr?: string) => {
    if (!dStr) return 0;
    if (dStr.includes('/')) {
      const parts = dStr.split('/');
      if (parts.length === 3) {
        return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`).getTime() || 0;
      }
    }
    return new Date(dStr).getTime() || 0;
  };

  // Compute financials for all RDVs
  const computedRdvs = useMemo(() => {
    return rdvs.map(r => calculateRDVFinancials(r, expenses, mileage));
  }, [rdvs, expenses, mileage]);

  const inProgressCount = useMemo(() => {
    return computedRdvs.filter(r => {
      if (StorageService.isRDVCompleted(r)) return false;
      if (StorageService.isOnlyTraveler(activeUser)) {
        const isOwn =
          r.employeeEmail.toLowerCase() === (activeUser?.email || '').toLowerCase() ||
          r.employeeName.toLowerCase().includes((activeUser?.name || '').toLowerCase().split(' ')[0]);
        if (!isOwn) return false;
      }
      return true;
    }).length;
  }, [computedRdvs, activeUser]);

  const completedCount = useMemo(() => {
    return computedRdvs.filter(r => {
      if (!StorageService.isRDVCompleted(r)) return false;
      if (StorageService.isOnlyTraveler(activeUser)) {
        const isOwn =
          r.employeeEmail.toLowerCase() === (activeUser?.email || '').toLowerCase() ||
          r.employeeName.toLowerCase().includes((activeUser?.name || '').toLowerCase().split(' ')[0]);
        if (!isOwn) return false;
      }
      return true;
    }).length;
  }, [computedRdvs, activeUser]);

  // Filtered RDVs
  const filteredRdvs = useMemo(() => {
    const list = computedRdvs.filter(r => {
      // Separação obrigatória entre Viagens em Andamento e Viagens Finalizadas
      const isCompleted = StorageService.isRDVCompleted(r);
      if (activeSection === 'completed') {
        if (!isCompleted) return false;
      } else {
        if (isCompleted) return false;
      }

      // RBAC: Se for estritamente Viajante (sem acesso Financeiro ou Administrador), exibe apenas os seus relatórios
      if (StorageService.isOnlyTraveler(activeUser)) {
        const isOwn =
          r.employeeEmail.toLowerCase() === (activeUser?.email || '').toLowerCase() ||
          r.employeeName.toLowerCase().includes((activeUser?.name || '').toLowerCase().split(' ')[0]);
        if (!isOwn) return false;
      }

      // Search term
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesCode = r.code.toLowerCase().includes(term);
        const matchesTitle = r.title.toLowerCase().includes(term);
        const matchesDest = r.destination.toLowerCase().includes(term);
        const matchesEmp = r.employeeName.toLowerCase().includes(term);
        if (!matchesCode && !matchesTitle && !matchesDest && !matchesEmp) return false;
      }

      // Status
      if (statusFilter !== 'todos' && r.status !== statusFilter) return false;

      return true;
    });

    if (activeSection === 'completed') {
      return list.sort((a, b) => parseDateToMs(b.returnDate || b.departureDate) - parseDateToMs(a.returnDate || a.departureDate));
    }

    return list;
  }, [computedRdvs, activeSection, searchTerm, statusFilter, activeUser]);

  const toggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredRdvs.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRdvs.map(r => r.id));
    }
  };

  const handleBulkExport = () => {
    const targets = filteredRdvs.filter(r => selectedIds.includes(r.id));
    if (targets.length === 0) return;

    targets.forEach(r => exportExpensesToCSV(r, expenses, mileage));
    toast({
      type: 'success',
      title: 'Exportação concluída',
      description: `${targets.length} relatório(s) exportado(s) para CSV.`
    });
  };

  const handleConfirmDelete = () => {
    onDeleteRDVs(selectedIds);
    setSelectedIds([]);
    setShowConfirmDelete(false);
    toast({
      type: 'success',
      title: 'Relatórios excluídos',
      description: 'Os relatórios selecionados foram removidos do sistema.'
    });
  };

  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Top Bar with Filters and Actions */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Prestações de Contas e Viagens (RDV)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gerencie seus relatórios de despesas, adiantamentos e pedidos de reembolso
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {filteredRdvs.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    downloadConsolidatedReportPDF(filteredRdvs, expenses, mileage);
                    toast({
                      type: 'success',
                      title: 'Download concluído',
                      description: `Relatório consolidado (${filteredRdvs.length} RDV(s)) baixado em PDF.`
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                  title="Baixar relatório consolidado em PDF"
                >
                  <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Baixar PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    exportConsolidatedReportToCSV(filteredRdvs, expenses, mileage);
                    toast({
                      type: 'success',
                      title: 'Download concluído',
                      description: `Relatório consolidado (${filteredRdvs.length} RDV(s)) exportado em CSV.`
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                  title="Exportar relatório consolidado em CSV / Excel"
                >
                  <Download className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Exportar CSV</span>
                </button>
              </>
            )}

            {canCreate && (
              <button
                type="button"
                onClick={onOpenNewRDV}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 btn-nova-viagem-pulse"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Viagem</span>
              </button>
            )}
          </div>
        </div>

        {/* Section Selector & Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setActiveSection('in_progress');
                setStatusFilter('todos');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeSection === 'in_progress'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Plane className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Em Andamento ({inProgressCount})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSection('completed');
                setStatusFilter('todos');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeSection === 'completed'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Finalizados e Concluídos ({completedCount})</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Status:</span>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer"
            >
              {activeSection === 'in_progress' ? (
                <>
                  <option value="todos">Todos em Andamento</option>
                  <option value="Rascunho">Rascunho</option>
                  <option value="Em Análise">Em Análise (Pendente)</option>
                  <option value="Devolvido para Correção">Devolvido para Correção</option>
                </>
              ) : (
                <>
                  <option value="todos">Todos Finalizados</option>
                  <option value="Aprovado">Aprovado / Homologado</option>
                  <option value="Reembolsado">Reembolsado</option>
                  <option value="Rejeitado">Rejeitado</option>
                </>
              )}
            </select>
          </div>

          {/* Bulk Actions if items selected */}
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 ml-auto animate-in fade-in">
              <span className="text-xs text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-2.5 py-1 rounded-md">
                {selectedIds.length} selecionado(s)
              </span>
              <button
                type="button"
                onClick={() => {
                  const targets = filteredRdvs.filter(r => selectedIds.includes(r.id));
                  if (targets.length === 0) return;
                  targets.forEach(r => downloadRDVReportPDF(r, expenses, mileage));
                  toast({
                    type: 'success',
                    title: 'Download concluído',
                    description: `${targets.length} relatório(s) baixado(s) em PDF.`
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer shadow-2xs"
              >
                <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" /> Baixar PDF
              </button>
              <button
                type="button"
                onClick={handleBulkExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer shadow-2xs"
              >
                <Download className="w-3.5 h-3.5" /> Exportar CSV
              </button>
              <button
                type="button"
                onClick={() => setShowConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer shadow-2xs"
              >
                <Trash2 className="w-3.5 h-3.5" /> Excluir
              </button>
            </div>
          )}
        </div>
      </div>

      {/* RDV List Cards */}
      {filteredRdvs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200/80 dark:border-slate-800 shadow-xs">
          {activeSection === 'completed' ? (
            <CheckCircle2 className="w-12 h-12 text-slate-400 dark:text-slate-600 mx-auto mb-3" />
          ) : (
            <Plane className="w-12 h-12 text-slate-400 dark:text-slate-600 mx-auto mb-3" />
          )}
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {activeSection === 'completed' ? 'Nenhum Relatório Finalizado' : 'Nenhum Relatório em Andamento'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            {searchTerm || statusFilter !== 'todos'
              ? 'Nenhum RDV corresponde aos filtros selecionados. Tente limpar os filtros.'
              : activeSection === 'completed'
              ? 'Não existem relatórios homologados ou concluídos no histórico.'
              : 'Você ainda não possui relatórios de viagem em andamento.'}
          </p>
          {canCreate && activeSection === 'in_progress' && (
            <button
              type="button"
              onClick={onOpenNewRDV}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-500 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Criar Primeiro RDV
            </button>
          )}
        </div>
      ) : activeSection === 'completed' ? (
        /* Visualização Compacta e Discreta para Finalizados */
        <div className="space-y-2.5">
          {filteredRdvs.map(rdv => {
            const totalApproved = (rdv.totalExpenses || 0) + (rdv.totalMileage || 0);

            return (
              <div
                key={rdv.id}
                onClick={() => onSelectRDV(rdv.id)}
                className="p-3 sm:p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800/80 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs group cursor-pointer"
              >
                {/* Esquerda: Badge, Código, Título, Destino, Viajante, Período */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 flex-1 min-w-0">
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      <span>{rdv.status === 'Reembolsado' ? 'Reembolsado' : 'Homologado'}</span>
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                      {rdv.code}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 truncate">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {rdv.title}
                      </h4>
                      <span className="text-[11px] text-slate-400 shrink-0 hidden sm:inline">·</span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 hidden sm:inline-flex items-center gap-1 shrink-0 truncate">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {rdv.destination}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span>Viajante: <strong className="text-slate-700 dark:text-slate-300 font-semibold">{rdv.employeeName}</strong></span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {rdv.departureDate} até {rdv.returnDate}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Direita: Total Aprovado + Botões de Ação Rápida */}
                <div className="flex items-center justify-between md:justify-end gap-3 sm:gap-4 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-200/60 dark:border-slate-800">
                  <div className="text-left md:text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                      Total Aprovado
                    </span>
                    <span className="text-sm sm:text-base font-black font-mono text-emerald-600 dark:text-emerald-400">
                      R$ {totalApproved.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectRDV(rdv.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                      title="Visualizar detalhes do relatório homologado"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      <span>Ver RDV</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadRDVReportPDF(rdv, expenses, mileage);
                        toast({
                          type: 'success',
                          title: 'Download Concluído',
                          description: `Download do PDF do relatório ${rdv.code} iniciado.`
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:border-rose-300 dark:hover:border-rose-700 text-slate-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                      title="Baixar PDF do relatório homologado"
                    >
                      <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>PDF</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Visualização Detalhada para Viagens em Andamento */
        <div className="space-y-3">
          {filteredRdvs.map(rdv => {
            const isSelected = selectedIds.includes(rdv.id);
            const totalSpent = (rdv.totalExpenses || 0) + (rdv.totalMileage || 0);
            const net = rdv.netBalance || 0;

            const statusColors: Record<string, string> = {
              Rascunho: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
              'Em Análise': 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
              'Devolvido para Correção': 'bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-700 font-bold',
              Aprovado: 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
              Rejeitado: 'bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-700',
              Reembolsado: 'bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
            };

            return (
              <div
                key={rdv.id}
                onClick={() => onSelectRDV(rdv.id)}
                className={`bg-white dark:bg-slate-850 rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-2xs hover:shadow-md group ${
                  isSelected
                    ? 'border-rose-500 ring-2 ring-rose-500/20'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-600 hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {/* Left Column: Checkbox, Code, Title, Destination */}
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onClick={e => e.stopPropagation()}
                      onChange={e => toggleSelect(rdv.id, e as any)}
                      className="mt-1 rounded text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-rose-600 dark:text-rose-400">
                          {rdv.code}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            statusColors[rdv.status] || 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {rdv.status}
                        </span>
                        {rdv.costCenter && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                            {rdv.costCenter}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors mt-1 truncate">
                        {rdv.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 mt-2">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                          {rdv.destination}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {rdv.departureDate} até {rdv.returnDate}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 font-medium">
                          Resp: {rdv.employeeName}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Financial Summary & Link */}
                  <div className="flex items-center justify-between sm:justify-end gap-6 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                        Total Gasto
                      </span>
                      <span className="text-base font-extrabold text-slate-900 dark:text-white">
                        R$ {totalSpent.toFixed(2)}
                      </span>
                      {rdv.advanceAmount > 0 && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                          Adiantado: R$ {rdv.advanceAmount.toFixed(2)}
                        </span>
                      )}
                    </div>

                    <div className="text-right min-w-[120px]">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                        {net >= 0 ? 'A Reembolsar' : 'A Devolver'}
                      </span>
                      <span
                        className={`text-base font-black ${
                          net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        R$ {Math.abs(net).toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Saldo Líquido
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          downloadRDVReportPDF(rdv, expenses, mileage);
                          toast({
                            type: 'success',
                            title: 'PDF gerado',
                            description: `Download do relatório ${rdv.code} iniciado.`
                          });
                        }}
                        title="Baixar relatório em PDF"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:border-rose-300 dark:hover:border-rose-700 text-slate-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        <span>PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          exportExpensesToCSV(rdv, expenses, mileage);
                          toast({
                            type: 'success',
                            title: 'CSV exportado',
                            description: `Planilha do relatório ${rdv.code} baixada.`
                          });
                        }}
                        title="Baixar relatório em CSV / Excel"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        <span>CSV</span>
                      </button>

                      {StorageService.canDeleteRDV(activeUser, rdv) && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            setSingleRdvToDelete(rdv);
                          }}
                          title="Excluir ou cancelar viagem"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </button>
                      )}

                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-rose-600 group-hover:text-white text-slate-400 dark:text-slate-500 flex items-center justify-center transition-colors">
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Single Delete Modal com Verificação de Vínculos Financeiros */}
      {singleRdvToDelete && (
        <ConfirmModal
          isOpen={true}
          title={`Excluir Viagem ${singleRdvToDelete.code}?`}
          message={(() => {
            const linkedExp = expenses.filter(e => e.rdvId === singleRdvToDelete.id).length;
            const linkedKm = mileage.filter(m => m.rdvId === singleRdvToDelete.id).length;
            const hasLinks = linkedExp > 0 || linkedKm > 0 || (singleRdvToDelete.history && singleRdvToDelete.history.length > 1);

            return (
              <div className="space-y-3 text-left">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                  <div><strong>Viagem:</strong> {singleRdvToDelete.title} ({singleRdvToDelete.code})</div>
                  <div><strong>Destino:</strong> {singleRdvToDelete.destination}</div>
                  <div><strong>Viajante:</strong> {singleRdvToDelete.employeeName}</div>
                  <div><strong>Período:</strong> {singleRdvToDelete.departureDate.split('-').reverse().join('/')} a {singleRdvToDelete.returnDate.split('-').reverse().join('/')}</div>
                  <div><strong>Situação Atual:</strong> {singleRdvToDelete.status}</div>
                </div>

                {hasLinks ? (
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800">
                    Atenção: Esta viagem possui <strong>{linkedExp} despesa(s)/nota(s)</strong> e <strong>{linkedKm} trecho(s) de km</strong> vinculados. O cancelamento seguro será realizado para preservar o histórico documental e fiscal.
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Esta viagem está em rascunho sem despesas vinculadas e será removida do sistema.
                  </p>
                )}
              </div>
            );
          })()}
          confirmLabel="Sim, Confirmar Exclusão"
          isDestructive={true}
          onConfirm={() => {
            if (onDeleteSingleRDV) {
              onDeleteSingleRDV(singleRdvToDelete.id);
            } else {
              const res = StorageService.deleteRDV(singleRdvToDelete.id, activeUser);
              toast({
                type: res.success ? 'success' : 'error',
                title: res.success ? 'Viagem excluída' : 'Erro ao excluir',
                description: res.message
              });
              onDeleteRDVs([singleRdvToDelete.id]);
            }
            setSingleRdvToDelete(null);
          }}
          onCancel={() => setSingleRdvToDelete(null)}
        />
      )}

      {/* Confirm Bulk Delete Modal */}
      <ConfirmModal
        isOpen={showConfirmDelete}
        title="Excluir Relatórios Selecionados?"
        message={`Você está prestes a excluir ${selectedIds.length} relatório(s) de viagem. Esta ação não poderá ser desfeita.`}
        confirmLabel="Sim, Excluir"
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowConfirmDelete(false)}
      />
    </div>
  );
};
