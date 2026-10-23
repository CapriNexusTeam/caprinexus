import React, { useState, useMemo } from 'react';
import {
  Receipt,
  Sparkles,
  Plus,
  Filter,
  Download,
  Trash2,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Edit3
} from 'lucide-react';
import { Expense, ExpenseCategory, RDVReport } from '../types/rdv';
import { useToast } from '../components/Toast';
import { ConfirmModal } from '../components/ConfirmModal';
import { ActiveUser, StorageService } from '../services/storage';

interface AllExpensesViewProps {
  expenses: Expense[];
  rdvs: RDVReport[];
  activeUser?: ActiveUser;
  onOpenScanner: () => void;
  onOpenManualExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpenses: (ids: string[]) => void;
  onSelectRDV: (rdvId: string) => void;
  searchTerm: string;
}

export const AllExpensesView: React.FC<AllExpensesViewProps> = ({
  expenses,
  rdvs,
  activeUser,
  onOpenScanner,
  onOpenManualExpense,
  onEditExpense,
  onDeleteExpenses,
  onSelectRDV,
  searchTerm
}) => {
  const { toast } = useToast();

  const [categoryFilter, setCategoryFilter] = useState<string>('todos');
  const [fiscalFilter, setFiscalFilter] = useState<string>('todos');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showConfirmDelete, setShowConfirmDelete] = useState<boolean>(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Role-based expense isolation
  const visibleExpenses = useMemo(() => {
    return StorageService.filterExpensesForUser(activeUser || null, expenses, rdvs);
  }, [expenses, rdvs, activeUser]);

  const filteredExpenses = useMemo(() => {
    return visibleExpenses.filter(exp => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesEst = exp.establishment.toLowerCase().includes(term);
        const matchesCnpj = (exp.cnpj || '').toLowerCase().includes(term);
        const matchesNum = (exp.receiptNumber || '').toLowerCase().includes(term);
        const matchesCat = exp.category.toLowerCase().includes(term);
        if (!matchesEst && !matchesCnpj && !matchesNum && !matchesCat) return false;
      }

      if (categoryFilter !== 'todos' && exp.category !== categoryFilter) return false;

      if (fiscalFilter === 'fiscal' && !exp.isFiscalDocument) return false;
      if (fiscalFilter === 'recibo' && exp.isFiscalDocument) return false;

      return true;
    });
  }, [expenses, searchTerm, categoryFilter, fiscalFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredExpenses.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredExpenses.map(e => e.id));
    }
  };

  const handleBulkDelete = () => {
    onDeleteExpenses(selectedIds);
    setSelectedIds([]);
    setShowConfirmDelete(false);
    toast({
      type: 'success',
      title: 'Despesas excluídas',
      description: `${selectedIds.length} despesa(s) removida(s).`
    });
  };

  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Top Filter Bar */}
      <div className="bg-[#200a16] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Banco Central de Comprovantes & Despesas ({filteredExpenses.length})
            </h2>
            <p className="text-xs text-slate-400">
              Todas as notas fiscais e comprovantes de despesas de viagem digitalizados
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#fca5a5]" />
              Escanear com OCR
            </button>
            <button
              onClick={onOpenManualExpense}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#44152e] bg-[#280c1d] hover:bg-[#341126] text-slate-200 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Manual
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#361023]">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-300">Categoria:</span>
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[#44152e] bg-[#280c1d] text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#9b1f41] cursor-pointer"
            >
              <option value="todos">Todas as Categorias</option>
              <option value="Alimentação">Alimentação</option>
              <option value="Hospedagem">Hospedagem</option>
              <option value="Transporte">Transporte / Uber</option>
              <option value="Combustível">Combustível</option>
              <option value="Pedágio">Pedágio</option>
              <option value="Estacionamento">Estacionamento</option>
              <option value="Outros">Outros</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">Tipo Fiscal:</span>
            <select
              value={fiscalFilter}
              onChange={e => setFiscalFilter(e.target.value)}
              className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[#44152e] bg-[#280c1d] text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#9b1f41] cursor-pointer"
            >
              <option value="todos">Todos os Tipos</option>
              <option value="fiscal">Apenas Notas Fiscais (NFC-e)</option>
              <option value="recibo">Apenas Recibos Comuns</option>
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 ml-auto animate-in fade-in">
              <span className="text-xs text-[#f4728f] font-bold bg-[#381123] border border-[#631c38] px-2 py-1 rounded-md">
                {selectedIds.length} selecionados
              </span>
              <button
                onClick={() => setShowConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3d111c] hover:bg-[#4d1624] border border-rose-800 text-rose-300 text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Excluir Selecionados
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expenses Table */}
      <div className="bg-[#200a16] rounded-2xl border border-[#381123] shadow-xs overflow-hidden">
        <div className="overflow-x-auto -mx-1 sm:mx-0">
          <table className="w-full text-left text-xs min-w-[680px] sm:min-w-full">
            <thead className="bg-[#180812] text-slate-300 font-semibold border-b border-[#361023]">
              <tr>
                <th className="p-3 pl-4 w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.length > 0 && selectedIds.length === filteredExpenses.length}
                    onChange={toggleSelectAll}
                    className="rounded text-[#821a36] focus:ring-[#9b1f41] w-4 h-4 cursor-pointer bg-[#280c1d] border-[#44152e]"
                  />
                </th>
                <th className="p-3">Comprovante</th>
                <th className="p-3">Data</th>
                <th className="p-3">Estabelecimento / CNPJ</th>
                <th className="p-3">Categoria</th>
                <th className="p-3">Relatório Vinculado</th>
                <th className="p-3">Doc Fiscal</th>
                <th className="p-3">Precisão OCR</th>
                <th className="p-3 text-right">Valor (R$)</th>
                <th className="p-3 text-right pr-4">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#361023]">
              {filteredExpenses.map(exp => {
                const isSelected = selectedIds.includes(exp.id);
                const rdv = rdvs.find(r => r.id === exp.rdvId);

                return (
                  <tr
                    key={exp.id}
                    className={`hover:bg-[#280c1d] transition-colors ${
                      isSelected ? 'bg-[#331124]' : ''
                    }`}
                  >
                    <td className="p-3 pl-4">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(exp.id)}
                        className="rounded text-[#821a36] focus:ring-[#9b1f41] w-4 h-4 cursor-pointer bg-[#280c1d] border-[#44152e]"
                      />
                    </td>

                    <td className="p-3">
                      {exp.receiptThumbnail ? (
                        <button
                          onClick={() => setPreviewImage(exp.receiptThumbnail || null)}
                          className="w-10 h-10 rounded-lg overflow-hidden border border-[#44152e] bg-[#180812] hover:ring-2 hover:ring-[#821a36] transition-all cursor-pointer flex items-center justify-center"
                        >
                          <img
                            src={exp.receiptThumbnail}
                            alt="Nota Fiscal"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#280c1d] border border-[#44152e] flex items-center justify-center text-slate-500">
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                    </td>

                    <td className="p-3 font-mono font-medium text-slate-300 whitespace-nowrap">
                      {exp.date}
                    </td>

                    <td className="p-3">
                      <div className="font-bold text-white truncate max-w-[200px]">
                        {exp.establishment}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {exp.cnpj || (exp.receiptNumber ? `Nº ${exp.receiptNumber}` : '-')}
                      </div>
                      {exp.policyViolations && exp.policyViolations.length > 0 && (
                        <div className="text-[10px] text-rose-400 font-semibold flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>Excedeu teto de política</span>
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded-md bg-[#2b0f1e] text-slate-200 border border-[#48152e] font-medium">
                        {exp.category}
                      </span>
                    </td>

                    <td className="p-3">
                      {rdv ? (
                        <button
                          onClick={() => onSelectRDV(rdv.id)}
                          className="text-xs font-semibold text-[#f4728f] hover:underline flex flex-col text-left cursor-pointer"
                        >
                          <span>{rdv.code}</span>
                          <span className="text-[10px] text-slate-400 truncate max-w-[150px]">
                            {rdv.destination}
                          </span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500 italic">Avulsa (Sem RDV)</span>
                      )}
                    </td>

                    <td className="p-3">
                      {exp.isFiscalDocument ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-[#0e2e21] text-emerald-300 border border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> NFC-e
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400 bg-[#2b0f1e] px-2 py-0.5 rounded border border-[#48152e]">
                          Recibo
                        </span>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            (exp.confidence?.overall || 0.9) >= 0.9
                              ? 'bg-emerald-400'
                              : 'bg-amber-400'
                          }`}
                        />
                        <span className="text-[11px] font-semibold text-slate-300">
                          {Math.round((exp.confidence?.overall || 0.9) * 100)}%
                        </span>
                      </div>
                    </td>

                    <td className="p-3 text-right font-black text-white text-sm">
                      R$ {exp.totalAmount.toFixed(2)}
                    </td>

                    <td className="p-3 text-right pr-4">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onEditExpense(exp)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#f4728f] hover:bg-[#2c0f20] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedIds([exp.id]);
                            setShowConfirmDelete(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-[#3d111c] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bulk Delete Confirm */}
      <ConfirmModal
        isOpen={showConfirmDelete}
        title="Excluir Despesas Selecionadas?"
        message={`Você está prestes a excluir permanentemente ${selectedIds.length} despesa(s).`}
        confirmLabel="Sim, Excluir"
        isDestructive={true}
        onConfirm={handleBulkDelete}
        onCancel={() => setShowConfirmDelete(false)}
      />

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs cursor-pointer"
        >
          <div className="relative max-w-lg max-h-[85vh] p-3 bg-[#200a16] border border-[#381123] rounded-2xl shadow-2xl">
            <img
              src={previewImage}
              alt="Comprovante"
              className="max-h-[80vh] w-auto object-contain rounded-xl"
            />
            <p className="text-center text-xs font-semibold text-slate-400 mt-2">
              Clique em qualquer lugar para fechar
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
