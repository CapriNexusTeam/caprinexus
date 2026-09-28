import React, { useState, useMemo, useEffect } from 'react';
import { ProductionEntry, WarehouseActivity, WarehouseSector } from '../../types';
import { 
  ALL_ACTIVITIES, 
  ACTIVITY_SECTOR_MAP, 
  timeToHours, 
  hoursToTime, 
  calculateDuration, 
  parseFormattedSacas,
  ShiftPreset,
  RebeneficioTargetConfig
} from '../../services/warehouseData';
import { STOPPAGE_REASONS, StoppageReason } from '../../services/warehouseEntryHelpers';
import { 
  Table, 
  Save, 
  X, 
  Copy, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Layers, 
  ArrowRight,
  TrendingUp,
  Check,
  Plus,
  Trash2,
  Calendar
} from 'lucide-react';

interface QuickGridRow {
  rowId: string;
  atividade: WarehouseActivity;
  setor: WarehouseSector;
  operacao: 'CAPRICORNIO' | 'TERCEIRO';
  clienteTerceiro?: string;
  existingId?: string;
  qtddSacas: string;
  numGuia: string;
  horasProducao: string;
  horasSemProducao: string;
  motivoParada: string;
  numColab: string;
  detalhes: string;
}

interface WarehouseQuickGridModalProps {
  isOpen?: boolean;
  selectedDate: string;
  entries?: ProductionEntry[];
  existingEntries?: ProductionEntry[];
  shiftPreset?: ShiftPreset | null;
  jornadaTotal?: string;
  horaEntrada?: string;
  horaIntervalo?: string;
  horaSaida?: string;
  rebeneficioTarget?: RebeneficioTargetConfig;
  onClose: () => void;
  onSaveBatch?: (updatedEntries: ProductionEntry[], deletedIds?: string[]) => void;
  onBatchSave?: (updatedEntries: ProductionEntry[], deletedIds?: string[]) => void;
  onCopyFromPreviousDay?: () => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
  isLocked?: boolean;
}

export const WarehouseQuickGridModal: React.FC<WarehouseQuickGridModalProps> = ({
  isOpen = true,
  selectedDate,
  entries,
  existingEntries,
  shiftPreset = null,
  jornadaTotal = '08:48',
  horaEntrada = '07:30',
  horaIntervalo = '01:08',
  horaSaida = '17:26',
  rebeneficioTarget,
  onClose,
  onSaveBatch,
  onBatchSave,
  onCopyFromPreviousDay,
  addNotification,
  isLocked = false,
}) => {
  if (!isOpen) return null;

  const allEntries = entries || existingEntries || [];
  const handleSaveBatchCallback = onSaveBatch || onBatchSave || (() => {});

  // Data selecionada na matriz (editável no cabeçalho)
  const [matrixDate, setMatrixDate] = useState<string>(selectedDate);

  // Cria uma linha vazia padrão
  const createEmptyRow = (activity: WarehouseActivity = ALL_ACTIVITIES[0]): QuickGridRow => ({
    rowId: `row_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    atividade: activity,
    setor: ACTIVITY_SECTOR_MAP[activity] || 'RECEBIMENTO',
    operacao: 'CAPRICORNIO',
    clienteTerceiro: '',
    qtddSacas: '',
    numGuia: '',
    horasProducao: '',
    horasSemProducao: '',
    motivoParada: '',
    numColab: '',
    detalhes: '',
  });

  // Carrega registros existentes ou inicia resumido com 1 linha
  const getRowsForDate = (date: string): QuickGridRow[] => {
    const dayEntries = allEntries.filter(e => e.data === date);
    if (dayEntries.length > 0) {
      return dayEntries.map((existing, idx) => ({
        rowId: `row_${existing.atividade}_${existing.id || idx}`,
        atividade: existing.atividade,
        setor: existing.setor || ACTIVITY_SECTOR_MAP[existing.atividade] || 'RECEBIMENTO',
        operacao: existing.tipoOperacao === 'TERCEIRO' ? 'TERCEIRO' : 'CAPRICORNIO',
        clienteTerceiro: existing.clienteTerceiro || '',
        existingId: existing.id,
        qtddSacas: existing.qtddSacas > 0 ? existing.qtddSacas.toLocaleString('pt-BR') : '0',
        numGuia: existing.numGuia || '',
        horasProducao: existing.horasProducao || '',
        horasSemProducao: existing.horasSemProducao || '',
        motivoParada: existing.motivoParada || '',
        numColab: String(existing.numColab ?? ''),
        detalhes: existing.detalhes || '',
      }));
    }
    return [createEmptyRow()];
  };

  const [rows, setRows] = useState<QuickGridRow[]>(() => getRowsForDate(selectedDate));
  const [deletedIds, setDeletedIds] = useState<string[]>([]);

  // Troca de data na matriz com recarga dos apontamentos daquele dia
  const handleDateChange = (newDate: string) => {
    if (!newDate) return;
    setMatrixDate(newDate);
    const updated = getRowsForDate(newDate);
    setRows(updated);
    addNotification?.(`Apontamentos de ${newDate.split('-').reverse().join('/')} carregados na matriz.`, 'info');
  };

  // Adicionar nova linha na matriz (resumida)
  const handleAddRow = () => {
    const usedActivities = new Set(rows.map(r => r.atividade));
    const nextActivity = ALL_ACTIVITIES.find(a => !usedActivities.has(a)) || ALL_ACTIVITIES[0];
    setRows(prev => [...prev, createEmptyRow(nextActivity)]);
    addNotification?.('Nova linha adicionada à matriz.', 'info');
  };

  // Duplicar linha para lançar Próprio e Terceiro na mesma atividade
  const handleDuplicateRow = (index: number) => {
    const targetRow = rows[index];
    const newOperacao = targetRow.operacao === 'CAPRICORNIO' ? 'TERCEIRO' : 'CAPRICORNIO';
    const newRow: QuickGridRow = {
      rowId: `row_${targetRow.atividade}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      atividade: targetRow.atividade,
      setor: targetRow.setor,
      operacao: newOperacao,
      clienteTerceiro: '',
      qtddSacas: '',
      numGuia: '',
      horasProducao: '',
      horasSemProducao: '',
      motivoParada: '',
      numColab: targetRow.numColab || '',
      detalhes: newOperacao === 'TERCEIRO' ? 'SERVIÇO PRESTADO A TERCEIRO' : '',
    };

    setRows(prev => {
      const copy = [...prev];
      copy.splice(index + 1, 0, newRow);
      return copy;
    });

    addNotification?.(`Linha adicionada para ${targetRow.atividade} (${newOperacao === 'TERCEIRO' ? 'Terceiro' : 'Capricornio'})`, 'info');
  };

  // Remover linha da matriz
  const handleRemoveRow = (index: number) => {
    const target = rows[index];
    if (target.existingId) {
      setDeletedIds(prev => [...prev, target.existingId!]);
    }
    if (rows.length > 1) {
      setRows(prev => prev.filter((_, i) => i !== index));
    } else {
      setRows([createEmptyRow()]);
    }
  };

  // Atualizar célula individual
  const handleCellChange = (index: number, field: keyof QuickGridRow, value: string) => {
    setRows(prev => {
      const copy = [...prev];
      const row = { ...copy[index], [field]: value };

      if (field === 'atividade') {
        const act = value as WarehouseActivity;
        row.atividade = act;
        row.setor = ACTIVITY_SECTOR_MAP[act] || 'RECEBIMENTO';
      }

      // Auto cálculo de horas sem produção
      if (field === 'horasProducao') {
        const jH = timeToHours(jornadaTotal);
        const pH = timeToHours(value || '00:00');
        row.horasSemProducao = hoursToTime(Math.max(0, jH - pH));
      }

      // Tratamento quando sacas for 0
      if (field === 'qtddSacas') {
        const trimmed = value.trim();
        if (trimmed === '0') {
          if (!row.numGuia) row.numGuia = 'N/A';
          if (!row.horasProducao) {
            row.horasProducao = '00:00';
            const jH = timeToHours(jornadaTotal);
            row.horasSemProducao = hoursToTime(jH);
          }
          if (!row.numColab) row.numColab = '0';
          if (!row.detalhes) row.detalhes = 'SEM MOVIMENTAÇÕES NO DIA';
        }
      }

      copy[index] = row;
      return copy;
    });
  };

  // Quick fill: fill all empty rows with "0 / Sem movimentações"
  const handleFillEmptyAsZero = () => {
    setRows(prev => prev.map(row => {
      if (!row.qtddSacas.trim() && !row.existingId) {
        const jH = timeToHours(jornadaTotal);
        return {
          ...row,
          qtddSacas: '0',
          numGuia: 'N/A',
          horasProducao: '00:00',
          horasSemProducao: hoursToTime(jH),
          numColab: '0',
          detalhes: 'SEM MOVIMENTAÇÕES NO DIA',
        };
      }
      return row;
    }));
    addNotification?.('Atividades pendentes preenchidas automaticamente como sem movimentação.', 'info');
  };

  // Quick fill: replicate standard team headcount across active rows
  const handleReplicateHeadcount = (headcount: string) => {
    if (!headcount) return;
    setRows(prev => prev.map(row => ({
      ...row,
      numColab: row.numColab || headcount,
    })));
    addNotification?.(`Colaboradores (${headcount}) aplicados nas linhas vazias!`, 'info');
  };

  // Quick fill: replicate standard shift hours
  const handleReplicateShiftHours = () => {
    setRows(prev => prev.map(row => {
      if (!row.horasProducao && row.qtddSacas !== '0') {
        return {
          ...row,
          horasProducao: jornadaTotal,
          horasSemProducao: '00:00',
        };
      }
      return row;
    }));
    addNotification?.(`Jornada padrão (${jornadaTotal}) aplicada nas linhas pendentes!`, 'info');
  };

  // Save all non-empty rows
  const handleSaveAll = () => {
    if (isLocked) {
      addNotification?.('Este dia está homologado e bloqueado para edição.', 'error');
      return;
    }

    const entriesToSave: ProductionEntry[] = [];
    const jH = timeToHours(jornadaTotal);

    for (const row of rows) {
      const hasAnyField = row.qtddSacas.trim() !== '' || 
                          row.horasProducao.trim() !== '' || 
                          row.numGuia.trim() !== '' || 
                          row.existingId;

      if (!hasAnyField) continue;

      const sacas = parseFormattedSacas(row.qtddSacas);
      const colab = Number(row.numColab) || 0;
      const hProd = row.horasProducao || (sacas === 0 ? '00:00' : '00:00');
      const pH = timeToHours(hProd);
      const hSemProd = row.horasSemProducao || hoursToTime(Math.max(0, jH - pH));
      const sacasPorHora = pH > 0 ? Math.round(sacas / pH) : 0;
      const taxaUtilizacao = jH > 0 ? Math.min(100, Math.round((pH / jH) * 100)) : 0;

      entriesToSave.push({
        id: row.existingId || `prod_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        data: matrixDate,
        turno: '1º',
        horaEntrada,
        horaIntervalo,
        horaSaida,
        jornadaTotal,
        atividade: row.atividade,
        setor: row.setor,
        tipoOperacao: row.operacao === 'TERCEIRO' ? 'TERCEIRO' : 'PROPRIA',
        clienteTerceiro: row.operacao === 'TERCEIRO' ? (row.clienteTerceiro?.trim().toUpperCase() || 'TERCEIRO') : undefined,
        qtddSacas: sacas,
        numGuia: row.numGuia.trim().toUpperCase() || (sacas === 0 ? 'N/A' : 'GUIA PENDENTE'),
        horasProducao: hProd,
        horasSemProducao: hSemProd,
        motivoParada: row.motivoParada || undefined,
        numColab: colab,
        detalhes: row.detalhes.trim().toUpperCase() || (sacas === 0 ? 'SEM MOVIMENTAÇÕES NO DIA' : '-'),
        sacasPorHora,
        taxaUtilizacao,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Operador Armazém (Matriz Rápida)',
      });
    }

    if (entriesToSave.length === 0 && deletedIds.length === 0) {
      addNotification?.('Nenhuma alteração para salvar.', 'info');
      return;
    }

    handleSaveBatchCallback(entriesToSave, deletedIds.length > 0 ? deletedIds : undefined);
    addNotification?.(`Matriz rápida: ${entriesToSave.length} atividades salvas para o dia ${matrixDate.split('-').reverse().join('/')}!`, 'success');
    onClose();
  };

  // Calculated totals of the matrix in real-time
  const gridTotals = useMemo(() => {
    let totalSacas = 0;
    let totalHProd = 0;
    let totalColab = 0;
    let filledCount = 0;

    rows.forEach(r => {
      if (r.qtddSacas.trim() !== '') {
        filledCount++;
        totalSacas += parseFormattedSacas(r.qtddSacas);
      }
      if (r.horasProducao.trim() !== '') {
        totalHProd += timeToHours(r.horasProducao);
      }
      if (r.numColab.trim() !== '') {
        totalColab += Number(r.numColab) || 0;
      }
    });

    const avgSacasHora = totalHProd > 0 ? Math.round(totalSacas / totalHProd) : 0;

    return {
      totalSacas,
      totalHorasProdStr: hoursToTime(totalHProd),
      totalColab,
      avgSacasHora,
      filledCount,
      totalCount: rows.length,
    };
  }, [rows]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-7xl max-h-[94vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Table size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black uppercase tracking-wide">
                  Matriz de Lançamento Rápido
                </h2>
                {/* Seletor Dinâmico de Data no Cabeçalho */}
                <div className="flex items-center gap-1.5 bg-slate-800/90 px-2 py-1 rounded-xl border border-slate-700">
                  <Calendar size={13} className="text-emerald-400" />
                  <input
                    type="date"
                    value={matrixDate}
                    disabled={isLocked}
                    onChange={e => handleDateChange(e.target.value)}
                    className="bg-transparent text-emerald-300 font-mono text-xs font-bold focus:outline-none cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => handleDateChange(new Date().toISOString().split('T')[0])}
                    className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-[10px] font-bold transition cursor-pointer"
                    title="Definir para a data de hoje"
                  >
                    Hoje
                  </button>
                </div>
                {isLocked && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[11px] font-bold border border-rose-500/30">
                    🔒 Dia Homologado
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Preencha todas as atividades do armazém simultaneamente com suporte a linhas Próprio e Terceiro (+).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Fechar Janela"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Quick Fill Actions Toolbar */}
        <div className="px-6 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Ações Rápidas:
            </span>
            <button
              type="button"
              onClick={handleFillEmptyAsZero}
              className="px-2.5 py-1 rounded-md bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold transition-colors cursor-pointer"
              title="Preenche todas as linhas sem dados com zero e sem movimentação"
            >
              Preencher Pendentes com 0
            </button>
            <button
              type="button"
              onClick={handleReplicateShiftHours}
              className="px-2.5 py-1 rounded-md bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold transition-colors cursor-pointer"
              title="Aplica a jornada total do turno nas atividades preenchidas"
            >
              Aplicar Jornada ({jornadaTotal})
            </button>
            {onCopyFromPreviousDay && (
              <button
                type="button"
                onClick={onCopyFromPreviousDay}
                className="px-2.5 py-1 rounded-md bg-blue-100 hover:bg-blue-200 dark:bg-blue-950/80 dark:hover:bg-blue-900 text-blue-800 dark:text-blue-200 font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title="Copia colaboradores e turnos do dia anterior"
              >
                <Copy size={12} />
                <span>Copiar Estrutura do Dia Anterior</span>
              </button>
            )}
          </div>

          {/* Quick Stats Live Badge */}
          <div className="flex items-center gap-3 font-mono font-bold text-[11px] text-slate-600 dark:text-slate-300">
            <span>Progresso: <strong className="text-emerald-600 dark:text-emerald-400">{gridTotals.filledCount}/{gridTotals.totalCount}</strong></span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span>Total Sacas: <strong className="text-slate-900 dark:text-white">{gridTotals.totalSacas.toLocaleString('pt-BR')}</strong></span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span>Horas Prod.: <strong className="text-blue-600 dark:text-blue-400">{gridTotals.totalHorasProdStr}</strong></span>
          </div>
        </div>

        {/* Spreadsheet Matrix Table Container */}
        <div className="flex-1 overflow-auto p-4">
          <div className="min-w-[1000px] border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-3 w-[200px]">Atividade</th>
                  <th className="py-2.5 px-2 w-[125px]">Operação</th>
                  <th className="py-2.5 px-2 w-[110px]">Qtdd. Sacas</th>
                  <th className="py-2.5 px-2 w-[120px]">Nº Guia/Lote</th>
                  <th className="py-2.5 px-2 w-[95px]">Horas C/Prod</th>
                  <th className="py-2.5 px-2 w-[95px]">Horas S/Prod</th>
                  <th className="py-2.5 px-2 w-[160px]">Motivo Parada</th>
                  <th className="py-2.5 px-2 w-[75px]">Colab.</th>
                  <th className="py-2.5 px-2">Clientes / Observações</th>
                  <th className="py-2.5 px-2 w-[70px] text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 font-medium">
                {rows.map((row, idx) => {
                  const isRebeneficio = row.atividade.includes('REBENEFÍCIO');
                  const hasSacas = row.qtddSacas.trim() !== '';
                  const hasIdleHours = row.horasSemProducao && row.horasSemProducao !== '00:00' && row.horasSemProducao !== '';

                  return (
                    <tr 
                      key={row.rowId}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                        hasSacas ? 'bg-emerald-50/20 dark:bg-emerald-950/10' : ''
                      }`}
                    >
                      {/* Atividade Selector */}
                      <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">
                        <select
                          value={row.atividade}
                          disabled={isLocked}
                          onChange={e => handleCellChange(idx, 'atividade', e.target.value)}
                          className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        >
                          {ALL_ACTIVITIES.map(act => (
                            <option key={act} value={act}>
                              {act}
                            </option>
                          ))}
                        </select>
                        {row.existingId && (
                          <div className="flex items-center gap-1 mt-1">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold">
                              Gravado
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Operação (Capricornio vs Terceiro) */}
                      <td className="py-2 px-2">
                        <select
                          value={row.operacao}
                          disabled={isLocked}
                          onChange={e => handleCellChange(idx, 'operacao', e.target.value)}
                          className={`w-full px-2 py-1.5 rounded-md border text-[11px] font-bold cursor-pointer ${
                            row.operacao === 'TERCEIRO'
                              ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-300 dark:border-purple-700 text-purple-900 dark:text-purple-200'
                              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                          } focus:ring-1 focus:ring-emerald-500 focus:outline-none`}
                        >
                          <option value="CAPRICORNIO">Capricornio</option>
                          <option value="TERCEIRO">Terceiro</option>
                        </select>
                      </td>

                      {/* Qtdd Sacas Input */}
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={row.qtddSacas}
                          disabled={isLocked}
                          onChange={e => handleCellChange(idx, 'qtddSacas', e.target.value)}
                          className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        />
                      </td>

                      {/* Guia/Lote Input */}
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          placeholder="GUIA OU LOTE"
                          value={row.numGuia}
                          disabled={isLocked}
                          onChange={e => handleCellChange(idx, 'numGuia', e.target.value.toUpperCase())}
                          className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono text-xs uppercase font-medium text-slate-800 dark:text-slate-200 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        />
                      </td>

                      {/* Horas C/Prod Input */}
                      <td className="py-2 px-2">
                        <input
                          type="time"
                          value={row.horasProducao}
                          disabled={isLocked}
                          onChange={e => handleCellChange(idx, 'horasProducao', e.target.value)}
                          className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        />
                      </td>

                      {/* Horas S/Prod (Calculated) */}
                      <td className="py-2 px-2">
                        <input
                          type="time"
                          value={row.horasSemProducao}
                          disabled={isLocked}
                          onChange={e => handleCellChange(idx, 'horasSemProducao', e.target.value)}
                          className="w-full px-2 py-1.5 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-md font-mono text-xs text-slate-500 dark:text-slate-400 focus:outline-none"
                        />
                      </td>

                      {/* Motivo Parada Dropdown */}
                      <td className="py-2 px-2">
                        <select
                          value={row.motivoParada}
                          disabled={isLocked || !hasIdleHours}
                          onChange={e => handleCellChange(idx, 'motivoParada', e.target.value)}
                          className={`w-full px-2 py-1.5 rounded-md border text-[11px] font-semibold ${
                            hasIdleHours 
                              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200' 
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400'
                          } focus:ring-1 focus:ring-amber-500 focus:outline-none`}
                        >
                          <option value="">Sem parada / Normal</option>
                          {STOPPAGE_REASONS.map(reason => (
                            <option key={reason} value={reason}>
                              {reason}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Colaboradores Input */}
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={row.numColab}
                          disabled={isLocked}
                          onChange={e => handleCellChange(idx, 'numColab', e.target.value)}
                          className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono text-xs font-bold text-center text-slate-800 dark:text-slate-200 focus:ring-1 focus:ring-emerald-500 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </td>

                      {/* Detalhes / Clientes */}
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          placeholder={row.operacao === 'TERCEIRO' ? "NOME DO CLIENTE / OBSERVAÇÕES..." : "OBSERVAÇÕES OPERACIONAIS..."}
                          value={row.detalhes}
                          disabled={isLocked}
                          onChange={e => handleCellChange(idx, 'detalhes', e.target.value.toUpperCase())}
                          className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-[11px] uppercase font-mono text-slate-800 dark:text-slate-200 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        />
                      </td>

                      {/* Ações: Desdobrar Linha (+) / Excluir Linha */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {/* Botão +: Adicionar linha desta atividade ou nova linha */}
                          <button
                            type="button"
                            onClick={() => handleDuplicateRow(idx)}
                            disabled={isLocked}
                            className="p-1.5 rounded-md bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 font-bold transition-colors cursor-pointer"
                            title={`Adicionar outra linha de ${row.atividade} (Próprio ou Terceiro)`}
                          >
                            <Plus size={13} />
                          </button>

                          {/* Botão Lixeira: remover esta linha */}
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(idx)}
                            disabled={isLocked}
                            className="p-1.5 rounded-md bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900 text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-700 font-bold transition-colors cursor-pointer"
                            title="Remover esta linha"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Barra Inferior com Botão Adicionar Atividade à Matriz */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <button
                type="button"
                onClick={handleAddRow}
                disabled={isLocked}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
              >
                <Plus size={14} />
                <span>Adicionar Atividade (+ Linha)</span>
              </button>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {rows.length} {rows.length === 1 ? 'linha na matriz' : 'linhas na matriz'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Summary & Save Bar */}
        <div className="px-6 py-4 bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800 shrink-0">
          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-400">
              Escala de Referência: <strong>{shiftPreset?.name || 'Turno Padrão'}</strong> ({horaEntrada} às {horaSaida} • Jornada Líquida: <strong>{jornadaTotal}</strong>)
            </span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isLocked}
              className="flex-1 sm:flex-initial px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-950/40"
            >
              <Save size={15} />
              <span>Salvar Todos os Apontamentos do Dia</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
