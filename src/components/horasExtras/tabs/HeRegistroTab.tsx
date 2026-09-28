import React, { useState, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import { OvertimeRecord, Collaborator, DOCUMENT_CODE, isRhUser } from '../types';
import { calculateMinutes, formatMinutesToHHMM, parseExcelTime, sanitizeOvertimeRecord } from '../mockData';
import { HeBatchActionsBar } from '../components/HeBatchActionsBar';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { hasPermission } from '../../../rbac';
import { 
  Plus, 
  Search, 
  Filter, 
  CheckCircle2, 
  XCircle, 
  Trash2, 
  Edit3, 
  Download, 
  Upload,
  ChevronDown,
  FileSpreadsheet,
  CheckCheck, 
  Calendar, 
  Clock, 
  FileText, 
  AlertTriangle,
  RotateCcw,
  Lock,
  ShieldCheck
} from 'lucide-react';

interface HeRegistroTabProps {
  records: OvertimeRecord[];
  collaborators: Collaborator[];
  onAddRecord: (record: Omit<OvertimeRecord, 'id'>) => void;
  onBatchAddRecords?: (records: Omit<OvertimeRecord, 'id'>[]) => Promise<void> | void;
  onUpdateRecord: (record: OvertimeRecord) => void;
  onDeleteRecord: (id: string) => void;
  onToggleValidate: (id: string) => void;
  onBatchValidate: (ids: string[], validate: boolean) => void;
  onBatchDelete?: (ids: string[]) => void;
  onBatchDateChange?: (ids: string[], newDate: string) => void;
  showToast?: (message: string) => void;
}

const COMMON_JUSTIFICATIONS = [
  'Recebimento de Café',
  'Embarque',
  'Feriado X2',
  'Carga e Descarga de Carreta',
  'Pico de Rebenefício',
  'Inventário / Fechamento Mensal',
  'Manutenção Preventiva de Emergência',
  'Operação Especial de Café Especial / Micro-lote'
];

export const HeRegistroTab: React.FC<HeRegistroTabProps> = ({
  records,
  collaborators,
  onAddRecord,
  onBatchAddRecords,
  onUpdateRecord,
  onDeleteRecord,
  onToggleValidate,
  onBatchValidate,
  onBatchDelete,
  onBatchDateChange,
  showToast,
}) => {
  const { user } = useAuth();
  // Permissões Granulares RBAC
  const canCreate = hasPermission(user, 'horas_extras', 'create');
  const canEdit = hasPermission(user, 'horas_extras', 'edit');
  const canDelete = hasPermission(user, 'horas_extras', 'delete');
  const canValidateRh = hasPermission(user, 'horas_extras', 'validate') || isRhUser(user);
  const { notify } = useNotify();
  const safeShowToast = (msg: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    if (showToast) {
      showToast(msg);
    } else {
      notify[type]({ title: 'Horas Extras', message: msg });
    }
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'validated'>('all');
  const [selectedColabFilter, setSelectedColabFilter] = useState<string>('all');
  
  // Menu de Dados (Modelo / Exportar XLSX)
  const [isDataMenuOpen, setIsDataMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Modal de Adicionar / Editar
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<OvertimeRecord | null>(null);

  // Modais de Lote
  const [isBatchDateModalOpen, setIsBatchDateModalOpen] = useState(false);
  const [batchNewDate, setBatchNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    data: new Date().toISOString().split('T')[0],
    colaborador: '',
    horaInicio: '17:00',
    horaFim: '19:30',
    justificativa: 'Recebimento de Café',
    assinatura: '',
    validadoRh: false,
  });

  // Multi-seleção para ações em lote
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Atualizar assinatura automaticamente quando escolhe colaborador
  const handleColaboradorChange = (name: string) => {
    setFormData(prev => ({
      ...prev,
      colaborador: name,
      assinatura: name, // Regra da planilha: Assinatura = Colaborador
    }));
  };

  const openNewRecordModal = () => {
    if (!canCreate) {
      safeShowToast('Seu perfil possui permissão apenas de visualização. Criação não autorizada.', 'warning');
      return;
    }
    setEditingRecord(null);
    setFormData({
      data: new Date().toISOString().split('T')[0],
      colaborador: '',
      horaInicio: '17:00',
      horaFim: '19:30',
      justificativa: 'Recebimento de Café',
      assinatura: '',
      validadoRh: false,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (rec: OvertimeRecord) => {
    if (!canEdit) {
      safeShowToast('Seu perfil possui permissão apenas de visualização. Edição não autorizada.', 'warning');
      return;
    }
    setEditingRecord(rec);
    setFormData({
      data: rec.data,
      colaborador: rec.colaborador,
      horaInicio: rec.horaInicio,
      horaFim: rec.horaFim,
      justificativa: rec.justificativa,
      assinatura: rec.assinatura || rec.colaborador,
      validadoRh: rec.validadoRh,
    });
    setIsModalOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.colaborador || !formData.colaborador.trim()) {
      alert('Selecione um colaborador da lista oficial de Cadastro.');
      return;
    }

    const min = calculateMinutes(formData.horaInicio, formData.horaFim);
    const formatado = formatMinutesToHHMM(min);

    if (editingRecord) {
      onUpdateRecord({
        ...editingRecord,
        data: formData.data,
        colaborador: formData.colaborador,
        horaInicio: formData.horaInicio,
        horaFim: formData.horaFim,
        totalHeMinutos: min,
        totalHeFormatado: formatado,
        assinatura: formData.colaborador,
        justificativa: formData.justificativa,
        validadoRh: editingRecord.validadoRh,
      });
    } else {
      onAddRecord({
        data: formData.data,
        colaborador: formData.colaborador,
        horaInicio: formData.horaInicio,
        horaFim: formData.horaFim,
        totalHeMinutos: min,
        totalHeFormatado: formatado,
        assinatura: formData.colaborador,
        justificativa: formData.justificativa,
        validadoRh: false,
      });
    }

    setIsModalOpen(false);
  };

  // Sanitiza records recebidos garantindo formato HH:mm e cálculo exato de Total HE baseado em horaInicio e horaFim
  const safeRecords = useMemo(() => {
    return records.map(sanitizeOvertimeRecord);
  }, [records]);

  // Filtragem dos registros
  const filteredRecords = useMemo(() => {
    return safeRecords.filter(r => {
      const matchSearch = 
        r.colaborador.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.justificativa.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.data.includes(searchTerm);

      const matchStatus = 
        statusFilter === 'all' ? true :
        statusFilter === 'pending' ? !r.validadoRh :
        r.validadoRh;

      const matchColab = 
        selectedColabFilter === 'all' ? true :
        r.colaborador === selectedColabFilter;

      return matchSearch && matchStatus && matchColab;
    });
  }, [safeRecords, searchTerm, statusFilter, selectedColabFilter]);

  // Total de horas extras calculadas estritamente com base em horaInicio e horaFim
  const totalFilteredMinutes = useMemo(() => {
    return filteredRecords.reduce((acc, r) => {
      const m = (typeof r.totalHeMinutos === 'number' && r.totalHeMinutos > 0)
        ? r.totalHeMinutos 
        : calculateMinutes(r.horaInicio, r.horaFim);
      return acc + m;
    }, 0);
  }, [filteredRecords]);

  const totalFilteredFormatted = useMemo(() => {
    return formatMinutesToHHMM(totalFilteredMinutes);
  }, [totalFilteredMinutes]);

  // Toggle Seleção Unitária
  const toggleSelectOne = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Toggle Selecionar Todos Visíveis
  const toggleSelectAll = () => {
    if (selectedIds.length === filteredRecords.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRecords.map(r => r.id));
    }
  };

  // Executar Mudança de Data em Lote
  const handleConfirmBatchDateChange = () => {
    if (onBatchDateChange && selectedIds.length > 0) {
      onBatchDateChange(selectedIds, batchNewDate);
      setIsBatchDateModalOpen(false);
      setSelectedIds([]);
    }
  };

  // Executar Exclusão em Lote
  const handleConfirmBatchDelete = () => {
    if (onBatchDelete && selectedIds.length > 0) {
      onBatchDelete(selectedIds);
      setIsBatchDeleteModalOpen(false);
      setSelectedIds([]);
    }
  };

  // 1. Importação de Dados de Planilha (.xlsx, .xls, .csv) - Mapeamento estrito das 8 colunas
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!canCreate) {
      safeShowToast('Seu perfil possui permissão apenas de visualização. Criação e importação não autorizadas.', 'warning');
      if (e.target) e.target.value = '';
      return;
    }

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (rows.length === 0) {
        notify.warning({
          title: 'Planilha Vazia',
          message: 'Nenhum registro encontrado na planilha selecionada.'
        });
        return;
      }

      let countSuccess = 0;
      let unauthorizedRhValidations = 0;
      const parsedRecords: Omit<OvertimeRecord, 'id'>[] = [];

      for (const row of rows) {
        // Encontra os valores das colunas com flexibilidade de cabeçalho
        const rawData = row['Data'] || row['DATA'] || row['data'] || '';
        const rawColab = row['Colaborador'] || row['COLABORADOR'] || row['colaborador'] || row['Nome'] || '';
        const rawHoraInicio = row['Hora Início'] || row['Hora Inicio'] || row['HORA INÍCIO'] || row['HORA INICIO'] || row['horaInicio'] || '17:00';
        const rawHoraFim = row['Hora Fim'] || row['HORA FIM'] || row['horaFim'] || '19:30';
        const rawTotalHe = row['Total HE'] || row['TOTAL HE'] || row['totalHe'] || '';
        const rawAssinatura = row['Assinatura'] || row['ASSINATURA'] || row['assinatura'] || rawColab;
        const rawObs = row['Obs / Justificativa'] || row['OBS / JUSTIFICATIVA'] || row['Justificativa'] || row['JUSTIFICATIVA'] || row['Observação'] || row['Obs'] || 'Recebimento de Café';
        const rawValidado = row['Validado RH'] || row['VALIDADO RH'] || row['validadoRh'] || row['Validado'] || false;

        if (!rawColab || !String(rawColab).trim()) continue;

        // Formata Data
        let dataFormatada = new Date().toISOString().split('T')[0];
        if (typeof rawData === 'number') {
          // Serial Excel date
          const dateObj = new Date(Math.round((rawData - 25569) * 86400 * 1000));
          dataFormatada = dateObj.toISOString().split('T')[0];
        } else if (typeof rawData === 'string' && rawData.trim()) {
          const str = rawData.trim();
          if (str.includes('/')) {
            const parts = str.split('/');
            if (parts.length === 3) {
              dataFormatada = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            }
          } else if (str.includes('-')) {
            dataFormatada = str;
          }
        }

        // Formata Horários com suporte completo a números do Excel (0.333, 0.770) e texto (HH:mm)
        const horaInicioStr = parseExcelTime(rawHoraInicio);
        const horaFimStr = parseExcelTime(rawHoraFim);

        // Calcula total HE em minutos e formatado estritamente com base no que está lançado na hora início e hora fim
        const min = calculateMinutes(horaInicioStr, horaFimStr);
        const totalHeStr = formatMinutesToHHMM(min);

        // Validação RH estrita: apenas usuários autenticados com perfil RH/Admin podem validar
        let isValidRh = false;
        const valStr = String(rawValidado).toUpperCase().trim();
        if (rawValidado === true || valStr === 'SIM' || valStr === 'S' || valStr === 'TRUE' || valStr === '1') {
          if (canValidateRh) {
            isValidRh = true;
          } else {
            unauthorizedRhValidations++;
          }
        }

        parsedRecords.push({
          data: dataFormatada,
          colaborador: String(rawColab).trim(),
          horaInicio: horaInicioStr,
          horaFim: horaFimStr,
          totalHeMinutos: min,
          totalHeFormatado: totalHeStr,
          assinatura: String(rawAssinatura).trim() || String(rawColab).trim(),
          justificativa: String(rawObs).trim(),
          validadoRh: isValidRh,
          dataValidacao: isValidRh ? new Date().toISOString().split('T')[0] : undefined,
          validadoPor: isValidRh ? (user?.username || user?.email || 'RH') : undefined,
        });

        countSuccess++;
      }

      if (parsedRecords.length > 0 && onBatchAddRecords) {
        await onBatchAddRecords(parsedRecords);
        notify.success({
          title: 'Importação Concluída',
          message: `${parsedRecords.length} lançamentos de Horas Extras importados com sucesso!`
        });

        if (unauthorizedRhValidations > 0) {
          notify.info({
            title: 'Validação RH Restrita',
            message: `${unauthorizedRhValidations} registro(s) tinham validação RH marcada na planilha, mas foram importados como pendentes por restrição do seu perfil.`
          });
        }
      }
    } catch (err: any) {
      console.error('Erro ao importar planilha de Horas Extras:', err);
      notify.error({
        title: 'Erro na Importação',
        message: 'Não foi possível ler o arquivo. Verifique se o formato é .xlsx ou .csv válido.'
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // 2. Download do Modelo Oficial de Planilha (.xlsx) com as 7 Colunas Estritas (Sem Assinatura)
  const handleDownloadTemplate = () => {
    try {
      const hoje = new Date().toISOString().split('T')[0];
      const templateData = [
        {
          'Data': hoje,
          'Colaborador': collaborators.length > 0 ? collaborators[0].name : 'João da Silva',
          'Hora Início': '17:00',
          'Hora Fim': '19:30',
          'Total HE': '02:30',
          'Obs / Justificativa': 'Recebimento de Café',
          'Validado RH': 'NÃO'
        },
        {
          'Data': hoje,
          'Colaborador': collaborators.length > 1 ? collaborators[1].name : 'Maria Oliveira',
          'Hora Início': '17:30',
          'Hora Fim': '20:00',
          'Total HE': '02:30',
          'Obs / Justificativa': 'Embarque',
          'Validado RH': 'SIM'
        },
        {
          'Data': hoje,
          'Colaborador': collaborators.length > 2 ? collaborators[2].name : 'Carlos Santos',
          'Hora Início': '07:00',
          'Hora Fim': '12:00',
          'Total HE': '05:00',
          'Obs / Justificativa': 'Feriado X2',
          'Validado RH': 'NÃO'
        }
      ];

      const ws = XLSX.utils.json_to_sheet(templateData);

      // Definição das larguras ideais de colunas no Excel para as 7 colunas (sem Assinatura)
      ws['!cols'] = [
        { wch: 14 }, // Data
        { wch: 28 }, // Colaborador
        { wch: 14 }, // Hora Início
        { wch: 14 }, // Hora Fim
        { wch: 14 }, // Total HE
        { wch: 36 }, // Obs / Justificativa
        { wch: 16 }  // Validado RH
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Horas Extras');
      XLSX.writeFile(wb, 'modelo_importacao_horas_extras.xlsx');

      notify.success({
        title: 'Modelo XLSX Baixado',
        message: 'Planilha modelo oficial (.xlsx) baixada com sucesso!'
      });
    } catch (err: any) {
      console.error('Erro ao gerar modelo XLSX de Horas Extras:', err);
      notify.error({
        title: 'Erro ao Baixar Modelo',
        message: 'Não foi possível gerar a planilha modelo XLSX.'
      });
    }
  };

  // 3. Exportar dados para planilha Excel (.xlsx) mapeando estritamente as colunas oficiais (sem Assinatura)
  const handleExportExcel = (recordsToExport?: OvertimeRecord[]) => {
    const list = recordsToExport && recordsToExport.length > 0 ? recordsToExport : filteredRecords;
    if (list.length === 0) {
      notify.warning({
        title: 'Sem Registros',
        message: 'Nenhum registro para exportar com os filtros atuais.'
      });
      return;
    }

    try {
      const exportData = list.map(r => ({
        'Data': r.data,
        'Colaborador': r.colaborador,
        'Hora Início': r.horaInicio,
        'Hora Fim': r.horaFim,
        'Total HE': r.totalHeFormatado,
        'Obs / Justificativa': r.justificativa,
        'Validado RH': r.validadoRh ? 'SIM' : 'NÃO',
        'Data Validação': r.dataValidacao || '',
        'Validado Por': r.validadoPor || ''
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      ws['!cols'] = [
        { wch: 14 }, // Data
        { wch: 28 }, // Colaborador
        { wch: 14 }, // Hora Início
        { wch: 14 }, // Hora Fim
        { wch: 14 }, // Total HE
        { wch: 32 }, // Obs / Justificativa
        { wch: 16 }, // Validado RH
        { wch: 16 }, // Data Validação
        { wch: 24 }  // Validado Por
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Horas Extras');
      const filename = recordsToExport && recordsToExport.length > 0
        ? `horas_extras_selecionados_${new Date().toISOString().split('T')[0]}.xlsx`
        : `registro_he_talos_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, filename);

      notify.success({
        title: 'Exportação Concluída',
        message: `${list.length} registro(s) exportado(s) para Excel (.xlsx)!`
      });
    } catch (err: any) {
      console.error('Erro ao exportar XLSX:', err);
      notify.error({
        title: 'Erro na Exportação',
        message: 'Falha ao gerar o arquivo Excel.'
      });
    }
  };

  // 3. Exportar CSV
  const handleExportCSV = () => {
    const headers = ["Data", "Colaborador", "Hora Inicio", "Hora Fim", "Total HE", "Obs / Justificativa", "Validado RH"];
    const rows = filteredRecords.map(r => [
      r.data,
      `"${r.colaborador}"`,
      r.horaInicio,
      r.horaFim,
      r.totalHeFormatado,
      `"${r.justificativa}"`,
      r.validadoRh ? "SIM" : "NAO"
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `registro_he_talos_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    notify.success({
      title: 'Exportação Concluída',
      message: `Base de ${filteredRecords.length} registros exportada para CSV!`
    });
  };

  return (
    <div className="space-y-4 animate-reveal-down">
      {/* Search & Filters Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Left Side: Search & Filters */}
        <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar colaborador, motivo, data..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-700"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-700 cursor-pointer font-medium"
          >
            <option value="all">Status: Todos</option>
            <option value="pending">Apenas Pendentes (Não Validado)</option>
            <option value="validated">Apenas Validados pelo RH</option>
          </select>

          {/* Colaborador Filter */}
          <select
            value={selectedColabFilter}
            onChange={(e) => setSelectedColabFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-700 cursor-pointer font-medium max-w-[200px] truncate"
          >
            <option value="all">Colaborador: Todos</option>
            {collaborators.map(c => (
              <option key={c.id} value={c.name}>{c.name} {c.role ? `(${c.role})` : ''}</option>
            ))}
          </select>
        </div>

        {/* Right Side: Action Buttons */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
          {/* Input oculto para importação de planilha de HE */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportFile}
            accept=".xlsx, .xls, .csv"
            className="hidden"
          />

          {/* Dropdown Unificado de Dados: Importar, Exportar e Baixar Modelo */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDataMenuOpen(prev => !prev)}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 cursor-pointer"
              title="Importar planilhas, exportar registros ou baixar modelo oficial"
            >
              <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
              <span>Importar / Exportar</span>
              <ChevronDown size={14} className={`transition-transform duration-150 ${isDataMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isDataMenuOpen && (
              <div 
                className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100"
                onMouseLeave={() => setIsDataMenuOpen(false)}
              >
                {/* 1. Importar Dados */}
                {canCreate ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsDataMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-indigo-700 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center gap-2.5 transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800"
                  >
                    <Upload size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <div className="flex-1">
                      <div className="font-bold">Importar Dados (.xlsx / .csv)</div>
                      <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">Ler 8 colunas e mapear registros</div>
                    </div>
                  </button>
                ) : (
                  <div
                    onClick={() => safeShowToast('Seu perfil possui permissão apenas de visualização. Importação não autorizada.', 'warning')}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-400 dark:text-slate-500 flex items-center gap-2.5 opacity-60 cursor-not-allowed border-b border-slate-100 dark:border-slate-800"
                  >
                    <Lock size={15} className="text-slate-400 shrink-0" />
                    <div className="flex-1">
                      <div className="font-bold">Importar Dados (Restrito)</div>
                      <div className="text-[10px] font-normal text-slate-400">Requer permissão de criação</div>
                    </div>
                  </div>
                )}

                {/* 2. Exportar Excel (.xlsx) */}
                <button
                  type="button"
                  onClick={() => {
                    setIsDataMenuOpen(false);
                    handleExportExcel();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800"
                >
                  <Download size={15} className="text-teal-600 dark:text-teal-400 shrink-0" />
                  <span>Exportar Dados (.xlsx)</span>
                </button>

                {/* 3. Baixar Modelo XLSX */}
                <button
                  type="button"
                  onClick={() => {
                    setIsDataMenuOpen(false);
                    handleDownloadTemplate();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="flex-1">
                    <div className="font-bold">Baixar Modelo (.xlsx)</div>
                    <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">Planilha Excel oficial com 8 colunas</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Botão de Validação Rápida em Lote (Quando houver seleção) */}
          {selectedIds.length > 0 && (
            canValidateRh ? (
              <button
                type="button"
                onClick={() => onBatchValidate(selectedIds, true)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Aprovar e validar lançamentos selecionados pelo RH"
              >
                <CheckCheck size={15} />
                <span>Validar Seleção ({selectedIds.length})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => safeShowToast('Apenas o setor de Recursos Humanos (RH) tem permissão para validar horas extras.')}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-not-allowed opacity-75"
                title="Validação exclusiva do perfil RH"
              >
                <Lock size={14} />
                <span>Validar Seleção ({selectedIds.length})</span>
              </button>
            )
          )}

          {canCreate ? (
            <button
              type="button"
              onClick={openNewRecordModal}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus size={15} />
              <span>Novo Lançamento HE</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => safeShowToast('Seu perfil possui permissão apenas de visualização. Criação não autorizada.', 'warning')}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-not-allowed opacity-60"
              title="Apenas Visualização (Sem permissão para criar lançamentos)"
            >
              <Lock size={14} />
              <span>Novo Lançamento HE</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Table (TabelaHE3 - 8 Colunas Estritas) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px]">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={filteredRecords.length > 0 && selectedIds.length === filteredRecords.length}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer border-slate-300 dark:border-slate-600"
                    title={selectedIds.length === filteredRecords.length ? 'Desmarcar todos' : 'Selecionar todos'}
                  />
                </th>
                <th className="py-3 px-3 w-24">Data</th>
                <th className="py-3 px-3">Colaborador</th>
                <th className="py-3 px-3 min-w-[90px] whitespace-nowrap text-center">Hora Início</th>
                <th className="py-3 px-3 min-w-[90px] whitespace-nowrap text-center">Hora Fim</th>
                <th className="py-3 px-3 w-24 text-center">Total HE</th>
                <th className="py-3 px-3">Obs / Justificativa</th>
                <th className="py-3 px-3 w-32 text-center">Validado RH</th>
                <th className="py-3 px-3 w-20 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <FileSpreadsheet size={36} className="mx-auto mb-2 text-slate-400 dark:text-slate-600" />
                    <p className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                      Nenhum registro de hora extra encontrado com os filtros atuais.
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 max-w-md mx-auto">
                      Você pode realizar novos lançamentos manualmente ou baixar a planilha modelo oficial em Excel (.xlsx).
                    </p>
                    <div className="flex items-center justify-center gap-2.5 mt-4 flex-wrap">
                      <button
                        type="button"
                        onClick={openNewRecordModal}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Novo Lançamento</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadTemplate}
                        className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FileSpreadsheet size={14} className="text-emerald-600 dark:text-emerald-400" />
                        <span>Baixar Modelo (.xlsx)</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => {
                  const isSelected = selectedIds.includes(r.id);
                  const isDone = r.validadoRh;

                  return (
                    <tr 
                      key={r.id} 
                      onDoubleClick={() => openEditModal(r)}
                      className={`transition-colors cursor-pointer select-none ${
                        isSelected 
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-l-4 border-l-indigo-600' 
                          : isDone 
                            ? 'bg-slate-50/70 dark:bg-slate-900/40 text-slate-400 dark:text-slate-500 hover:bg-slate-100/80 dark:hover:bg-slate-800/40' 
                            : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {/* Checkbox de Linha */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(r.id)}
                          className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer border-slate-300 dark:border-slate-600"
                        />
                      </td>

                      {/* 1. Data */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 font-mono whitespace-nowrap ${isDone ? 'line-through' : ''}`}
                      >
                        {r.data.includes('-') ? r.data.split('-').reverse().join('/') : r.data}
                      </td>

                      {/* 2. Colaborador */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 font-semibold ${isDone ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}
                      >
                        {r.colaborador}
                      </td>

                      {/* 3. Hora Início */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 text-center font-mono whitespace-nowrap ${isDone ? 'line-through' : ''}`}
                      >
                        {r.horaInicio}
                      </td>

                      {/* 4. Hora Fim */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 text-center font-mono whitespace-nowrap ${isDone ? 'line-through' : ''}`}
                      >
                        {r.horaFim}
                      </td>

                      {/* 5. Total HE */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className="py-2.5 px-3 text-center"
                      >
                        <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[11px] ${
                          isDone 
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 line-through' 
                            : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                        }`}>
                          {r.totalHeFormatado}
                        </span>
                      </td>

                      {/* 6. Obs / Justificativa */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 ${isDone ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'}`}
                      >
                        {r.justificativa}
                      </td>

                      {/* 7. Botão Oficial de Validação RH (Apenas Colaborador com Permissão de RH) */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center">
                          {canValidateRh ? (
                            <button
                              type="button"
                              onClick={() => onToggleValidate(r.id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer ${
                                r.validadoRh
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-500/40 shadow-emerald-500/10'
                                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-300 border border-amber-500/40'
                              }`}
                              title={r.validadoRh ? 'Clique para desmarcar a validação do RH' : 'Clique para validar e aprovar hora extra pelo RH'}
                            >
                              {r.validadoRh ? (
                                <>
                                  <CheckCheck size={14} className="text-white" />
                                  <span>Validado</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck size={14} className="text-amber-500 dark:text-amber-300" />
                                  <span>Validar</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => safeShowToast('Apenas colaboradoras e colaboradores com permissão de validação do RH podem validar horas extras.')}
                              className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-not-allowed opacity-75 transition-colors ${
                                r.validadoRh
                                  ? 'bg-emerald-950/30 text-emerald-400 border border-emerald-800/40'
                                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-400 border border-slate-200 dark:border-slate-700'
                              }`}
                              title="Validação exclusiva do setor de Recursos Humanos (RH)"
                            >
                              <Lock size={12} className="text-slate-400" />
                              <span>{r.validadoRh ? 'Validado' : 'Pendente'}</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Ações: Editar e Excluir */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => openEditModal(r)}
                              className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-md transition-colors cursor-pointer"
                              title="Editar lançamento"
                            >
                              <Edit3 size={14} />
                            </button>
                          ) : (
                            <span
                              className="p-1 text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-35"
                              title="Apenas visualização (Sem permissão para editar)"
                            >
                              <Edit3 size={14} />
                            </span>
                          )}

                          {canDelete ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Excluir hora extra de ${r.colaborador} em ${r.data}?`)) {
                                  onDeleteRecord(r.id);
                                }
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors cursor-pointer"
                              title="Excluir lançamento"
                            >
                              <Trash2 size={14} />
                            </button>
                          ) : (
                            <span
                              className="p-1 text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-35"
                              title="Apenas visualização (Sem permissão para excluir)"
                            >
                              <Trash2 size={14} />
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer Stats */}
        <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-3">
          <span>
            Exibindo <strong>{filteredRecords.length}</strong> de <strong>{records.length}</strong> lançamentos
            {selectedIds.length > 0 && (
              <strong className="text-indigo-600 dark:text-indigo-400 ml-2">({selectedIds.length} selecionados)</strong>
            )}
          </span>
          <div className="flex items-center gap-4 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Total HE Filtrado:</span>
              <span className="px-2.5 py-0.5 rounded-md font-mono font-bold text-xs bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                {totalFilteredFormatted}h ({Math.floor(totalFilteredMinutes / 60)}h {totalFilteredMinutes % 60}m)
              </span>
            </span>
            <span>
              Pendentes: <strong className="text-amber-600 dark:text-amber-400">{safeRecords.filter(r => !r.validadoRh).length}</strong>
            </span>
            <span>
              Validados RH: <strong className="text-emerald-600 dark:text-emerald-400">{safeRecords.filter(r => r.validadoRh).length}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Floating Batch Actions Bar (Matching Registro de Produção) */}
      <HeBatchActionsBar
        selectedIds={selectedIds}
        totalRecords={filteredRecords}
        onClearSelection={() => setSelectedIds([])}
        onEditSingle={(record) => openEditModal(record)}
        onBatchValidate={onBatchValidate}
        onOpenBatchDateModal={() => setIsBatchDateModalOpen(true)}
        onOpenBatchDeleteModal={() => setIsBatchDeleteModalOpen(true)}
        onBatchExportExcel={() => handleExportExcel(filteredRecords.filter(r => selectedIds.includes(r.id)))}
        showToast={safeShowToast}
      />

      {/* Modal de Criação / Edição de Registro */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-6 animate-scale-up">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Clock className="text-indigo-600 dark:text-indigo-400" size={18} />
                <span>{editingRecord ? 'Editar Apontamento de Horas Extras' : 'Novo Apontamento de Horas Extras'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <XCircle size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4 mt-4 text-xs">
              {/* Data & Colaborador */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data do Fato *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.data}
                    onChange={(e) => setFormData(prev => ({ ...prev, data: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Colaborador * (Base de Usuários)
                  </label>
                  <select
                    required
                    value={formData.colaborador}
                    onChange={(e) => setFormData(prev => ({ ...prev, colaborador: e.target.value, assinatura: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600 cursor-pointer"
                  >
                    <option value="" disabled>Selecione o colaborador...</option>
                    {collaborators.map(c => (
                      <option key={c.id} value={c.name}>
                        {c.name} {c.role ? `(${c.role})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Horários Início e Fim */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Hora Início (HH:mm) *
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.horaInicio}
                    onChange={(e) => setFormData(prev => ({ ...prev, horaInicio: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Hora Fim (HH:mm) *
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.horaFim}
                    onChange={(e) => setFormData(prev => ({ ...prev, horaFim: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div className="col-span-2 flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-400">
                  <span>Duração calculada:</span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-sm">
                    {formatMinutesToHHMM(calculateMinutes(formData.horaInicio, formData.horaFim))}
                  </span>
                </div>
              </div>

              {/* Justificativa / Motivo */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Justificativa / Motivo Operacional *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Recebimento de Café, Embarque, Feriado X2"
                  value={formData.justificativa}
                  onChange={(e) => setFormData(prev => ({ ...prev, justificativa: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600"
                />

                {/* Sugestões Rápidas */}
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {COMMON_JUSTIFICATIONS.slice(0, 4).map(sug => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, justificativa: sug }))}
                      className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[10px] text-slate-600 dark:text-slate-400 font-medium cursor-pointer"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>

              {/* Botões */}
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                {editingRecord && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Tem certeza que deseja excluir o lançamento de hora extra de ${editingRecord.colaborador} em ${editingRecord.data}?`)) {
                        onDeleteRecord(editingRecord.id);
                        setIsModalOpen(false);
                      }
                    }}
                    className="mr-auto px-3.5 py-2 text-rose-600 hover:text-white hover:bg-rose-600 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-rose-200 dark:border-rose-900/50"
                    title="Excluir este lançamento permanentemente"
                  >
                    <Trash2 size={14} />
                    <span>Excluir Lançamento</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-bold cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {editingRecord ? 'Salvar Alterações' : 'Registrar Hora Extra'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Mudar Data em Lote */}
      {isBatchDateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 animate-scale-up">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Calendar className="text-indigo-600 dark:text-indigo-400" size={18} />
                <span>Mudar Data em Lote</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsBatchDateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <XCircle size={20} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                Selecione a nova data para aplicar simultaneamente aos <strong>{selectedIds.length}</strong> apontamentos selecionados:
              </p>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nova Data de Apontamento *
                </label>
                <input
                  type="date"
                  required
                  value={batchNewDate}
                  onChange={(e) => setBatchNewDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsBatchDateModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-bold cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBatchDateChange}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer"
                >
                  Aplicar Nova Data ({selectedIds.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Excluir em Lote */}
      {isBatchDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 animate-scale-up">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle size={18} />
                <span>Confirmar Exclusão em Lote</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <XCircle size={20} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                Tem certeza que deseja excluir <strong>{selectedIds.length}</strong> apontamentos de horas extras selecionados?
              </p>
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                Esta ação removerá os {selectedIds.length} registros selecionados da tabela e recalculará os totais operacionais.
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsBatchDeleteModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-bold cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBatchDelete}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Excluir {selectedIds.length} Registros</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
