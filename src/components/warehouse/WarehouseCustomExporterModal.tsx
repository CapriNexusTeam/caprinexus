import React, { useState } from 'react';
import { ProductionEntry } from '../../types';
import { ALL_ACTIVITIES } from '../../services/warehouseData';
import { 
  Download, 
  FileSpreadsheet, 
  X, 
  Filter, 
  CheckSquare, 
  Square, 
  Award, 
  Sparkles, 
  ShieldCheck 
} from 'lucide-react';

interface WarehouseCustomExporterModalProps {
  isOpen: boolean;
  entries: ProductionEntry[];
  onClose: () => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

type CertificationPreset = 'GERENCIAL' | 'UTZ' | 'RAINFOREST' | 'FAIRTRADE';

interface ExportColumn {
  key: string;
  label: string;
  included: boolean;
  getter: (entry: ProductionEntry, index: number) => string | number;
}

export const WarehouseCustomExporterModal: React.FC<WarehouseCustomExporterModalProps> = ({
  isOpen,
  entries,
  onClose,
  addNotification,
}) => {
  if (!isOpen) return null;

  // Filter States
  const [dateStart, setDateStart] = useState<string>('2026-08-01');
  const [dateEnd, setDateEnd] = useState<string>('2026-08-31');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [activePreset, setActivePreset] = useState<CertificationPreset>('GERENCIAL');

  // Column definitions with extractors
  const [columns, setColumns] = useState<ExportColumn[]>([
    { key: 'index', label: 'Item #', included: true, getter: (_, idx) => idx + 1 },
    { key: 'data', label: 'Data', included: true, getter: e => e.data },
    { key: 'turno', label: 'Turno', included: true, getter: e => e.turno || '1º' },
    { key: 'numGuia', label: 'Nº Guia / Lote', included: true, getter: e => e.numGuia || '-' },
    { key: 'setor', label: 'Setor', included: true, getter: e => e.setor },
    { key: 'atividade', label: 'Atividade / Operação', included: true, getter: e => e.atividade },
    { key: 'qtddSacas', label: 'Qtdd Sacas (60kg)', included: true, getter: e => e.qtddSacas || 0 },
    { key: 'horasProducao', label: 'Horas em Produção', included: true, getter: e => e.horasProducao || '00:00' },
    { key: 'horasSemProducao', label: 'Horas Paradas (Downtime)', included: true, getter: e => e.horasSemProducao || '00:00' },
    { key: 'motivoParada', label: 'Motivo Parada', included: true, getter: e => e.motivoParada || '-' },
    { key: 'sacasPorHora', label: 'Cadência Real (sc/h)', included: true, getter: e => e.sacasPorHora || 0 },
    { key: 'taxaUtilizacao', label: 'Taxa Utilização (%)', included: true, getter: e => `${e.taxaUtilizacao || 0}%` },
    { key: 'numColab', label: 'Qtd Colaboradores', included: true, getter: e => e.numColab || 1 },
    { key: 'detalhes', label: 'Cliente / Especificação', included: true, getter: e => e.detalhes || '-' },
    { key: 'updatedBy', label: 'Apontador Responsável', included: false, getter: e => e.updatedBy || 'Sistema' },
  ]);

  // Apply certification preset
  const handleApplyPreset = (preset: CertificationPreset) => {
    setActivePreset(preset);
    setColumns(prev => prev.map(col => {
      if (preset === 'GERENCIAL') {
        return { ...col, included: true };
      }
      if (preset === 'UTZ') {
        // UTZ focus: Traceability, Lot, Date, Sacas, Activity, Details, Operator
        const utzKeys = ['index', 'data', 'numGuia', 'atividade', 'qtddSacas', 'horasProducao', 'detalhes', 'updatedBy'];
        return { ...col, included: utzKeys.includes(col.key) };
      }
      if (preset === 'RAINFOREST') {
        // Rainforest focus: Lot, Loss/Downtime control, Utilization, Quantity
        const rainKeys = ['index', 'data', 'numGuia', 'setor', 'atividade', 'qtddSacas', 'horasProducao', 'horasSemProducao', 'motivoParada', 'taxaUtilizacao'];
        return { ...col, included: rainKeys.includes(col.key) };
      }
      if (preset === 'FAIRTRADE') {
        // Fairtrade focus: Producer Lot segregation, volume, time, workers
        const ftKeys = ['index', 'data', 'numGuia', 'atividade', 'qtddSacas', 'numColab', 'detalhes'];
        return { ...col, included: ftKeys.includes(col.key) };
      }
      return col;
    }));
  };

  const toggleColumn = (key: string) => {
    setColumns(prev => prev.map(col => col.key === key ? { ...col, included: !col.included } : col));
  };

  // Filter entries based on user selection
  const filteredEntries = entries.filter(entry => {
    if (dateStart && entry.data < dateStart) return false;
    if (dateEnd && entry.data > dateEnd) return false;
    if (selectedSector !== 'ALL' && entry.setor !== selectedSector) return false;
    return true;
  });

  // Execute export
  const handleExportCSV = () => {
    const includedCols = columns.filter(c => c.included);
    if (includedCols.length === 0) {
      addNotification?.('Selecione pelo menos uma coluna para exportar.', 'error');
      return;
    }

    // CSV Header with semicolon separator (Excel Brazil compatibility)
    const headerRow = includedCols.map(c => `"${c.label}"`).join(';');
    
    // CSV Rows
    const dataRows = filteredEntries.map((entry, index) => {
      return includedCols.map(c => {
        const val = c.getter(entry, index);
        return typeof val === 'number' ? val : `"${String(val).replace(/"/g, '""')}"`;
      }).join(';');
    });

    const csvContent = '\uFEFF' + [headerRow, ...dataRows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const filename = `boletim_producao_${activePreset.toLowerCase()}_${dateStart}_a_${dateEnd}.csv`;
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addNotification?.(`Arquivo ${filename} exportado com sucesso (${filteredEntries.length} registros)!`, 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h3 className="text-base font-black uppercase tracking-wide">
                Exportação Personalizada e Auditoria de Certificações
              </h3>
              <p className="text-xs text-slate-400">
                Geração de planilhas Excel/CSV com layouts específicos para auditorias e relatórios.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Certification Presets */}
          <div>
            <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2.5 flex items-center gap-1.5">
              <Award size={14} className="text-amber-500" />
              Predefinições Rápidas por Norma / Auditoria
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => handleApplyPreset('GERENCIAL')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  activePreset === 'GERENCIAL'
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-xs">Gerencial Completo</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Todas as 15 colunas</div>
              </button>

              <button
                type="button"
                onClick={() => handleApplyPreset('UTZ')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  activePreset === 'UTZ'
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-xs flex items-center gap-1">
                  <span>UTZ Certified</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">Rastreabilidade Lote</div>
              </button>

              <button
                type="button"
                onClick={() => handleApplyPreset('RAINFOREST')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  activePreset === 'RAINFOREST'
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-xs flex items-center gap-1">
                  <span>Rainforest All.</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">Controle de Perdas</div>
              </button>

              <button
                type="button"
                onClick={() => handleApplyPreset('FAIRTRADE')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  activePreset === 'FAIRTRADE'
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-xs flex items-center gap-1">
                  <span>Fairtrade FLO</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">Segregação Produtor</div>
              </button>
            </div>
          </div>

          {/* Filter Range */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Data Inicial:</label>
              <input
                type="date"
                value={dateStart}
                onChange={(e) => setDateStart(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg font-mono font-bold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Data Final:</label>
              <input
                type="date"
                value={dateEnd}
                onChange={(e) => setDateEnd(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg font-mono font-bold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Setor Operacional:</label>
              <select
                value={selectedSector}
                onChange={(e) => setSelectedSector(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg font-bold text-slate-900 dark:text-slate-100"
              >
                <option value="ALL">Todos os Setores</option>
                <option value="RECEBIMENTO">RECEBIMENTO</option>
                <option value="REBENEFÍCIO">REBENEFÍCIO</option>
                <option value="EXPEDIÇÃO">EXPEDIÇÃO</option>
                <option value="EMBALAGEM">EMBALAGEM</option>
              </select>
            </div>
          </div>

          {/* Column Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Colunas Selecionadas ({columns.filter(c => c.included).length}/{columns.length})
              </label>
              <div className="space-x-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setColumns(prev => prev.map(c => ({ ...c, included: true })))}
                  className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                >
                  Marcar Todas
                </button>
                <span className="text-slate-400">|</span>
                <button
                  type="button"
                  onClick={() => setColumns(prev => prev.map(c => ({ ...c, included: false })))}
                  className="text-slate-500 hover:underline"
                >
                  Desmarcar
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
              {columns.map(col => (
                <button
                  key={col.key}
                  type="button"
                  onClick={() => toggleColumn(col.key)}
                  className={`flex items-center gap-2 p-2 rounded-lg text-xs font-medium transition-all text-left cursor-pointer ${
                    col.included 
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200 dark:border-slate-700 font-bold' 
                      : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {col.included ? (
                    <CheckSquare size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Square size={15} className="text-slate-400 shrink-0" />
                  )}
                  <span className="truncate">{col.label}</span>
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-100 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs shrink-0">
          <div className="text-slate-600 dark:text-slate-400">
            Total a exportar: <strong className="font-mono text-slate-900 dark:text-slate-100">{filteredEntries.length} registros</strong>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-black rounded-xl uppercase tracking-wider text-xs shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={15} />
              <span>Baixar Planilha Excel (.CSV)</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
