import React from 'react';
import * as XLSX from 'xlsx';
import { OvertimeRecord, isRhUser } from '../types';
import { calculateMinutes } from '../mockData';
import { 
  Trash2, 
  Calendar, 
  Download, 
  FileSpreadsheet, 
  X, 
  CheckCheck, 
  Edit3, 
  RotateCcw,
  Lock
} from 'lucide-react';
import { exportProductionEntriesPDF } from '../../../services/pdfExportService';
import { useAuth } from '../../../context/AuthContext';
import { hasPermission } from '../../../rbac';

interface HeBatchActionsBarProps {
  selectedIds: string[];
  totalRecords: OvertimeRecord[];
  onClearSelection: () => void;
  onEditSingle?: (record: OvertimeRecord) => void;
  onBatchValidate?: (ids: string[], validate: boolean) => void;
  onOpenBatchDateModal?: () => void;
  onOpenBatchDeleteModal?: () => void;
  onBatchExportExcel?: () => void;
  onBatchExportCSV?: () => void;
  onBatchExportPDF?: () => void;
  showToast?: (message: string) => void;
}

export const HeBatchActionsBar: React.FC<HeBatchActionsBarProps> = ({
  selectedIds,
  totalRecords,
  onClearSelection,
  onEditSingle,
  onBatchValidate,
  onOpenBatchDateModal,
  onOpenBatchDeleteModal,
  onBatchExportExcel,
  onBatchExportCSV,
  onBatchExportPDF,
  showToast,
}) => {
  const { user } = useAuth();
  // Permissões granulares RBAC
  const canEdit = hasPermission(user, 'horas_extras', 'edit');
  const canDelete = hasPermission(user, 'horas_extras', 'delete');
  const canValidateRh = hasPermission(user, 'horas_extras', 'validate') || isRhUser(user);

  const count = selectedIds.length;
  if (count === 0) return null;

  const selectedRecords = totalRecords.filter(r => selectedIds.includes(r.id));
  const singleRecord = selectedRecords.length === 1 ? selectedRecords[0] : null;

  const totalMinutos = selectedRecords.reduce((acc, curr) => {
    const m = (typeof curr.totalHeMinutos === 'number' && curr.totalHeMinutos > 0)
      ? curr.totalHeMinutos
      : calculateMinutes(curr.horaInicio, curr.horaFim);
    return acc + m;
  }, 0);
  const hours = Math.floor(totalMinutos / 60);
  const mins = totalMinutos % 60;
  const formattedTotalTime = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  const allApproved = selectedRecords.every(r => r.validadoRh);
  const allPending = selectedRecords.every(r => !r.validadoRh);

  const handleExportPDF = () => {
    if (onBatchExportPDF) {
      onBatchExportPDF();
      return;
    }
    if (selectedRecords.length === 0) return;
    
    // Formatar para exportação em PDF corporativo
    const formattedData = selectedRecords.map(r => ({
      data: r.data,
      setor: 'Horas Extras',
      tipoOperacao: r.colaborador,
      tipoCafe: r.justificativa,
      qtddSacas: 0,
      pesoKg: 0,
      inicio: r.horaInicio,
      fim: r.horaFim,
      tempoTotalHoras: (r.totalHeMinutos / 60).toFixed(2),
      status: r.validadoRh ? 'VALIDADO RH' : 'PENDENTE RH',
      observacao: `Total: ${r.totalHeFormatado}`,
    }));

    exportProductionEntriesPDF(
      formattedData as any,
      `Apontamento de Horas Extras (${selectedRecords.length} selecionados)`,
      `Total de horas extras selecionadas: ${formattedTotalTime} horas`
    );
    showToast?.(`${selectedRecords.length} apontamentos de HE exportados para PDF!`);
  };

  const handleExportExcel = () => {
    if (onBatchExportExcel) {
      onBatchExportExcel();
      return;
    }
    if (onBatchExportCSV) {
      onBatchExportCSV();
      return;
    }
    if (selectedRecords.length === 0) return;

    try {
      const exportData = selectedRecords.map(r => ({
        'Data': r.data,
        'Colaborador': r.colaborador,
        'Hora Início': r.horaInicio,
        'Hora Fim': r.horaFim,
        'Total HE': r.totalHeFormatado,
        'Obs / Justificativa': r.justificativa,
        'Validado RH': r.validadoRh ? 'SIM' : 'NÃO'
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      ws['!cols'] = [
        { wch: 14 }, // Data
        { wch: 28 }, // Colaborador
        { wch: 14 }, // Hora Início
        { wch: 14 }, // Hora Fim
        { wch: 14 }, // Total HE
        { wch: 32 }, // Obs / Justificativa
        { wch: 16 }  // Validado RH
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Horas Extras');
      XLSX.writeFile(wb, `horas_extras_selecao_${new Date().toISOString().split('T')[0]}.xlsx`);
      showToast?.(`${selectedRecords.length} registros exportados para Excel (.xlsx)!`);
    } catch (err: any) {
      console.error('Erro ao exportar seleção de HE para XLSX:', err);
      showToast?.('Erro ao gerar arquivo Excel.');
    }
  };

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-between gap-4 max-w-4xl w-[94%] animate-in slide-in-from-bottom-5 duration-200">
      <div className="flex items-center gap-3">
        <span className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-mono font-bold text-xs">
          {count}
        </span>
        <div>
          <div className="text-xs font-black uppercase tracking-wide">
            {count} {count === 1 ? 'Lançamento Selecionado' : 'Lançamentos Selecionados'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {singleRecord ? (
              <span>{singleRecord.colaborador} • <strong className="text-indigo-400">{singleRecord.totalHeFormatado}h</strong> • {singleRecord.data}</span>
            ) : (
              <span>Tempo total acumulado: <strong className="text-indigo-400">{formattedTotalTime}h</strong></span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {/* Ação de Edição quando 1 item estiver selecionado */}
        {singleRecord && onEditSingle && canEdit && (
          <button
            type="button"
            onClick={() => onEditSingle(singleRecord)}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
            title="Editar este apontamento de hora extra"
          >
            <Edit3 size={13} className="text-indigo-400" />
            <span>Editar</span>
          </button>
        )}

        {/* Ação Oficial: Validar pelo RH (Condicionada a permissão RBAC) */}
        {onBatchValidate && (
          canValidateRh ? (
            <>
              {!allApproved && (
                <button
                  type="button"
                  onClick={() => onBatchValidate(selectedIds, true)}
                  className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-teal-500/40 shadow-xs"
                  title="Aprovar e validar horas extras selecionadas pelo RH"
                >
                  <CheckCheck size={14} className="text-teal-200" />
                  <span>Validar pelo RH</span>
                </button>
              )}

              {!allPending && (
                <button
                  type="button"
                  onClick={() => onBatchValidate(selectedIds, false)}
                  className="px-3 py-1.5 rounded-xl bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-amber-600/40"
                  title="Tornar os registros selecionados como pendentes de validação"
                >
                  <RotateCcw size={13} className="text-amber-400" />
                  <span>Tornar Pendente</span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => showToast?.('Apenas o setor de Recursos Humanos (RH) tem permissão para validar horas extras.')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-400 font-bold text-xs flex items-center gap-1.5 cursor-not-allowed border border-slate-700 opacity-60"
              title="Validação exclusiva do perfil RH"
            >
              <Lock size={13} className="text-slate-400" />
              <span>Validar pelo RH (Restrito)</span>
            </button>
          )
        )}

        {/* Mudar Data em Lote */}
        {onOpenBatchDateModal && canEdit && (
          <button
            type="button"
            onClick={onOpenBatchDateModal}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
            title="Mudar data dos apontamentos selecionados"
          >
            <Calendar size={13} />
            <span>Mudar Data</span>
          </button>
        )}

        {/* Exportar Seleção para PDF */}
        <button
          type="button"
          onClick={handleExportPDF}
          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Exportar registros selecionados para PDF"
        >
          <Download size={13} />
          <span>PDF</span>
        </button>

        {/* Exportar Seleção para XLSX */}
        <button
          type="button"
          onClick={handleExportExcel}
          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Exportar registros selecionados para Excel (.xlsx)"
        >
          <FileSpreadsheet size={13} />
          <span>Excel (.xlsx)</span>
        </button>

        {/* Excluir (Mover para Lixeira / Excluir) */}
        {onOpenBatchDeleteModal && (
          canDelete ? (
            <button
              type="button"
              onClick={onOpenBatchDeleteModal}
              className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Excluir registros selecionados"
            >
              <Trash2 size={13} />
              <span>Excluir</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => showToast?.('Seu perfil não possui permissão para excluir apontamentos de horas extras.')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-400 font-bold text-xs flex items-center gap-1.5 cursor-not-allowed border border-slate-700 opacity-60"
              title="Exclusão restrita (Apenas Visualização)"
            >
              <Lock size={13} className="text-slate-400" />
              <span>Excluir (Restrito)</span>
            </button>
          )
        )}

        {/* Limpar Seleção */}
        <button
          type="button"
          onClick={onClearSelection}
          className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
          title="Limpar seleção"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
};
