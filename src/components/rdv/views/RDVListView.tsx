import React, { useState, useMemo } from 'react';
import {
  Plane,
  Plus,
  Filter,
  Download,
  Trash2,
  MapPin,
  Calendar,
  DollarSign,
  ChevronRight,
  Search,
  CheckCircle,
  Clock,
  AlertCircle
} from 'lucide-react';
import { RDVReport, RDVStatus, Expense, MileageRecord } from '../types/rdv';
import { calculateRDVFinancials, StorageService } from '../services/storage';
import { exportExpensesToCSV } from '../services/exportService';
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
  searchTerm: string;
  activeUser?: ActiveUser;
}

export const RDVListView: React.FC<RDVListViewProps> = ({
  rdvs,
  expenses,
  mileage,
  onSelectRDV,
  onOpenNewRDV,
  onDeleteRDVs,
  searchTerm,
  activeUser
}) => {
  const canCreate = activeUser ? StorageService.canCreateRDV(activeUser) : false;
  const { toast } = useToast();
  const policy = StorageService.getPolicy();

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showConfirmDelete, setShowConfirmDelete] = useState<boolean>(false);

  // Compute financials for all RDVs
  const computedRdvs = useMemo(() => {
    return rdvs.map(r => calculateRDVFinancials(r, expenses, mileage));
  }, [rdvs, expenses, mileage]);

  // Filtered RDVs
  const filteredRdvs = useMemo(() => {
    return computedRdvs.filter(r => {
      // RBAC: If Colaborador (Viajante), only show their own reports
      if (activeUser?.role === 'Colaborador') {
        const isOwn =
          r.employeeEmail.toLowerCase() === activeUser.email.toLowerCase() ||
          r.employeeName.toLowerCase().includes(activeUser.name.toLowerCase().split(' ')[0]);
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
  }, [computedRdvs, searchTerm, statusFilter, activeUser]);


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
      <div className="bg-[#200a16] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Relatórios de Viagem (RDV)
            </h2>
            <p className="text-xs text-slate-400">
              Gerencie seus relatórios de despesas, adiantamentos e pedidos de reembolso
            </p>
          </div>

          {canCreate && (
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenNewRDV}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-md shadow-[#821a36]/30 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Novo RDV
              </button>
            </div>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#361023]">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-300">Status:</span>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[#44152e] bg-[#280c1d] text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#9b1f41] cursor-pointer"
            >
              <option value="todos">Todos os Status</option>
              <option value="Rascunho">Rascunho</option>
              <option value="Em Análise">Em Análise (Pendente)</option>
              <option value="Devolvido para Correção">Devolvido para Correção</option>
              <option value="Aprovado">Aprovado</option>
              <option value="Reembolsado">Reembolsado</option>
              <option value="Rejeitado">Rejeitado</option>
            </select>
          </div>

          {/* Bulk Actions if items selected */}
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 ml-auto animate-in fade-in">
              <span className="text-xs text-[#f4728f] font-bold bg-[#381123] border border-[#631c38] px-2 py-1 rounded-md">
                {selectedIds.length} selecionado(s)
              </span>
              <button
                onClick={handleBulkExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#280c1d] hover:bg-[#361127] border border-[#44152e] text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Exportar CSV
              </button>
              <button
                onClick={() => setShowConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3d111c] hover:bg-[#4d1624] border border-rose-800 text-rose-300 text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Excluir
              </button>
            </div>
          )}
        </div>
      </div>

      {/* RDV List Cards */}
      {filteredRdvs.length === 0 ? (
        <div className="bg-[#200a16] rounded-2xl p-12 text-center border border-[#381123] shadow-xs">
          <Plane className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">Nenhum Relatório Encontrado</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {searchTerm || statusFilter !== 'todos'
              ? 'Nenhum RDV corresponde aos filtros selecionados. Tente limpar os filtros.'
              : 'Você ainda não possui relatórios de viagem cadastrados.'}
          </p>
          {canCreate && (
            <button
              onClick={onOpenNewRDV}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] text-white text-xs font-bold hover:from-[#961e3f] hover:to-[#ba2752] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Criar Primeiro RDV
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRdvs.map(rdv => {
            const isSelected = selectedIds.includes(rdv.id);
            const totalSpent = (rdv.totalExpenses || 0) + (rdv.totalMileage || 0);
            const net = rdv.netBalance || 0;

            const statusColors: Record<string, string> = {
              Rascunho: 'bg-[#2b0f1e] text-slate-300 border-[#48152e]',
              'Em Análise': 'bg-[#3b2112] text-amber-300 border-[#b45309]/60',
              'Devolvido para Correção': 'bg-[#3d111c] text-rose-300 border-rose-800 font-bold',
              Aprovado: 'bg-[#0e2e21] text-emerald-300 border-emerald-800/80',
              Rejeitado: 'bg-[#3d111c] text-rose-300 border-rose-800',
              Reembolsado: 'bg-[#1e1e38] text-blue-300 border-blue-800/80'
            };

            return (
              <div
                key={rdv.id}
                onClick={() => onSelectRDV(rdv.id)}
                className={`bg-[#200a16] rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-xs hover:shadow-md group ${
                  isSelected
                    ? 'border-[#f4728f] ring-2 ring-[#821a36]/40'
                    : 'border-[#381123] hover:border-[#631c38] hover:bg-[#250d1d]'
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
                      className="mt-1 rounded text-[#821a36] focus:ring-[#9b1f41] w-4 h-4 cursor-pointer bg-[#280c1d] border-[#44152e]"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#f4728f]">
                          {rdv.code}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            statusColors[rdv.status] || 'bg-[#2b0f1e]'
                          }`}
                        >
                          {rdv.status}
                        </span>
                        {rdv.costCenter && (
                          <span className="text-[11px] text-slate-400 font-medium">
                            {rdv.costCenter}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-white group-hover:text-[#f4728f] transition-colors mt-1 truncate">
                        {rdv.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-2">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#f4728f]" />
                          {rdv.destination}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#f4728f]" />
                          {rdv.departureDate} até {rdv.returnDate}
                        </span>
                        <span className="text-slate-400 font-medium">
                          Resp: {rdv.employeeName}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Financial Summary & Link */}
                  <div className="flex items-center justify-between sm:justify-end gap-6 pt-3 sm:pt-0 border-t sm:border-t-0 border-[#361023]">
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                        Total Gasto
                      </span>
                      <span className="text-base font-extrabold text-white">
                        R$ {totalSpent.toFixed(2)}
                      </span>
                      {rdv.advanceAmount > 0 && (
                        <span className="text-[11px] text-slate-400 block">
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
                          net >= 0 ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        R$ {Math.abs(net).toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Saldo Líquido
                      </span>
                    </div>

                    <div className="w-8 h-8 rounded-xl bg-[#280c1d] group-hover:bg-[#821a36] group-hover:text-white text-slate-400 flex items-center justify-center transition-colors">
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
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
