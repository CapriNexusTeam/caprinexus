// src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx
// Aba Unificada da Lista Mestre (Modo Lista 📋 | Modo Kanban 📌) da NCAC 2 Integrada

import React, { useState, useMemo } from 'react';
import { 
  NcAc2Record, 
  NcAc2Status, 
  NcAc2Severity, 
  NcAc2Department,
  NcAc2ListaView,
  NcAc2SubTab
} from '../../../types/ncAc2Types';
import { 
  Search, 
  Filter, 
  Download, 
  Plus, 
  GitFork, 
  Target, 
  Trash2, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Eye, 
  ChevronRight, 
  ChevronLeft, 
  FileSpreadsheet, 
  List, 
  Columns3, 
  Building2, 
  User, 
  Layers, 
  Check, 
  X,
  Flame,
  ArrowRight,
  FileText,
  Wrench
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { addNcAc2Log } from '../../../services/ncAc2Data';

interface NcAc2ListaMestreTabProps {
  records: NcAc2Record[];
  activeRecordId: string | null;
  onSelectRecord: (id: string, targetTab?: NcAc2SubTab) => void;
  onSaveRecord: (record: NcAc2Record) => void;
  onDeleteRecord: (id: string) => void;
  onOpenNewModal: () => void;
  onNavigateTab: (tab: NcAc2SubTab) => void;
  onOpenDossieModal?: (record: NcAc2Record) => void;
  initialView?: NcAc2ListaView;
  initialFilterStatus?: string;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

// 6 Colunas Oficiais do Kanban
interface KanbanColumnConfig {
  status: NcAc2Status;
  title: string;
  badgeBg: string;
  badgeText: string;
  borderTop: string;
}

const KANBAN_COLUNAS: KanbanColumnConfig[] = [
  {
    status: 'ABERTA',
    title: '1. Aberta',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/70',
    badgeText: 'text-amber-800 dark:text-amber-300',
    borderTop: 'border-t-amber-500'
  },
  {
    status: 'EM ANÁLISE',
    title: '2. Em Análise',
    badgeBg: 'bg-blue-100 dark:bg-blue-950/70',
    badgeText: 'text-blue-800 dark:text-blue-300',
    borderTop: 'border-t-blue-500'
  },
  {
    status: 'PLANO DE AÇÃO',
    title: '3. Plano de Ação',
    badgeBg: 'bg-purple-100 dark:bg-purple-950/70',
    badgeText: 'text-purple-800 dark:text-purple-300',
    borderTop: 'border-t-purple-500'
  },
  {
    status: 'EM EXECUÇÃO',
    title: '4. Em Execução',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-950/70',
    badgeText: 'text-indigo-800 dark:text-indigo-300',
    borderTop: 'border-t-indigo-500'
  },
  {
    status: 'AGUARDANDO EFICÁCIA',
    title: '5. Aguardando Eficácia',
    badgeBg: 'bg-teal-100 dark:bg-teal-950/70',
    badgeText: 'text-teal-800 dark:text-teal-300',
    borderTop: 'border-t-teal-500'
  },
  {
    status: 'ENCERRADA',
    title: '6. Encerrada',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/70',
    badgeText: 'text-emerald-800 dark:text-emerald-300',
    borderTop: 'border-t-emerald-500'
  }
];

const STATUS_PIPELINE: NcAc2Status[] = [
  'ABERTA',
  'EM ANÁLISE',
  'PLANO DE AÇÃO',
  'EM EXECUÇÃO',
  'AGUARDANDO EFICÁCIA',
  'ENCERRADA'
];

export const NcAc2ListaMestreTab: React.FC<NcAc2ListaMestreTabProps> = ({
  records,
  activeRecordId,
  onSelectRecord,
  onSaveRecord,
  onDeleteRecord,
  onOpenNewModal,
  onNavigateTab,
  onOpenDossieModal,
  initialView = 'LISTA',
  initialFilterStatus = 'TODOS',
  currentUser
}) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  // Alternador de Visualização: 'LISTA' | 'KANBAN'
  const [viewMode, setViewMode] = useState<NcAc2ListaView>(initialView);

  // Estados de Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(initialFilterStatus);
  const [deptoFilter, setDeptoFilter] = useState<string>('TODOS');
  const [gravidadeFilter, setGravidadeFilter] = useState<string>('TODAS');
  const [periodoFilter, setPeriodoFilter] = useState<string>('TODOS');

  // Departamentos disponíveis
  const departamentosDisponiveis = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.departamento) set.add(r.departamento);
    });
    return Array.from(set).sort();
  }, [records]);

  // Registros Filtrados
  const filteredRecords = useMemo(() => {
    const hoje = new Date();

    return records.filter(r => {
      // Busca por texto
      const term = searchTerm.toLowerCase();
      const matchSearch = !term || 
        r.numRegistro.toLowerCase().includes(term) ||
        (r.titulo || '').toLowerCase().includes(term) ||
        r.descricaoDesvio.toLowerCase().includes(term) ||
        r.emitente.toLowerCase().includes(term) ||
        (r.ishikawa?.causaRaizConclusiva || '').toLowerCase().includes(term);

      // Status
      const currentStatus = r.status || (
        r.workflowStage === 'aberto' ? 'ABERTA' :
        r.workflowStage === 'analise_causa' ? 'EM ANÁLISE' :
        r.workflowStage === 'plano_5w2h' ? 'PLANO DE AÇÃO' :
        r.workflowStage === 'execucao' ? 'EM EXECUÇÃO' :
        r.workflowStage === 'validacao_eficacia' ? 'AGUARDANDO EFICÁCIA' :
        'ENCERRADA'
      );

      const matchStatus = statusFilter === 'TODOS' || currentStatus === statusFilter;
      const matchDepto = deptoFilter === 'TODOS' || r.departamento === deptoFilter;
      const matchGravidade = gravidadeFilter === 'TODAS' || r.gravidade === gravidadeFilter;

      // Período
      let matchPeriodo = true;
      if (periodoFilter !== 'TODOS' && r.dataAbertura) {
        const dataAberturaDate = new Date(r.dataAbertura);
        const diffDias = (hoje.getTime() - dataAberturaDate.getTime()) / (1000 * 60 * 60 * 24);

        if (periodoFilter === '30DIAS') matchPeriodo = diffDias <= 30;
        else if (periodoFilter === '90DIAS') matchPeriodo = diffDias <= 90;
        else if (periodoFilter === 'ANO') matchPeriodo = dataAberturaDate.getFullYear() === hoje.getFullYear();
      }

      return matchSearch && matchStatus && matchDepto && matchGravidade && matchPeriodo;
    });
  }, [records, searchTerm, statusFilter, deptoFilter, gravidadeFilter, periodoFilter]);

  // Exportar para Excel
  const handleExportExcel = () => {
    const exportData = filteredRecords.map(r => {
      const total5W2H = r.planos5W2H?.length || 0;
      const concluidos5W2H = r.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
      const maxRpn = r.fmea?.length ? Math.max(...r.fmea.map(f => f.rpn)) : 0;

      return {
        'Número': r.numRegistro,
        'Título': r.titulo || '-',
        'Tipo': r.tipo,
        'Data Abertura': r.dataAbertura,
        'Emitente': r.emitente,
        'Departamento': r.departamento,
        'Origem': r.origem,
        'Gravidade': r.gravidade,
        'Status Atual': r.status || r.workflowStage,
        'Descrição do Desvio': r.descricaoDesvio,
        'Ação Imediata (Contenção)': r.acaoImediataContencao,
        'Causa Raiz (Ishikawa)': r.ishikawa?.causaRaizConclusiva || 'Não identificada',
        'FMEA (Qtd Itens)': r.fmea?.length || 0,
        'Maior NPR': maxRpn,
        'Ações 5W2H (Total)': total5W2H,
        'Ações Concluídas': concluidos5W2H,
        'Status Eficácia': r.eficacia?.status || 'Pendente',
        'Parecer Eficácia': r.eficacia?.parecer || '-'
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Lista Mestre NCAC');
    XLSX.writeFile(workbook, `NCAC2_Lista_Mestre_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Mover Estágio no Kanban
  const handleMudarStatusKanban = (record: NcAc2Record, targetStatus: NcAc2Status) => {
    const statusAnterior = record.status || 'ABERTA';
    if (statusAnterior === targetStatus) return;

    let targetStage = record.workflowStage;
    if (targetStatus === 'ABERTA') targetStage = 'aberto';
    else if (targetStatus === 'EM ANÁLISE') targetStage = 'analise_causa';
    else if (targetStatus === 'PLANO DE AÇÃO') targetStage = 'plano_5w2h';
    else if (targetStatus === 'EM EXECUÇÃO') targetStage = 'execucao';
    else if (targetStatus === 'AGUARDANDO EFICÁCIA') targetStage = 'validacao_eficacia';
    else if (targetStatus === 'ENCERRADA') targetStage = 'encerrada';

    const updatedRecord: NcAc2Record = {
      ...record,
      status: targetStatus,
      workflowStage: targetStage,
      statusGeral: targetStatus === 'ENCERRADA' ? 'Concluído' : 'Em Andamento',
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      'Alteração de Status (Kanban)',
      `Status da ${record.numRegistro} alterado de "${statusAnterior}" para "${targetStatus}"`,
      `Movimentação de coluna via painel Kanban da Lista Mestre.`,
      currentUserName,
      record.id
    );
  };

  const handleMoverProximoKanban = (record: NcAc2Record) => {
    const currentStatus = record.status || 'ABERTA';
    const currentIndex = STATUS_PIPELINE.indexOf(currentStatus);
    if (currentIndex >= 0 && currentIndex < STATUS_PIPELINE.length - 1) {
      handleMudarStatusKanban(record, STATUS_PIPELINE[currentIndex + 1]);
    }
  };

  const handleMoverAnteriorKanban = (record: NcAc2Record) => {
    const currentStatus = record.status || 'ABERTA';
    const currentIndex = STATUS_PIPELINE.indexOf(currentStatus);
    if (currentIndex > 0) {
      handleMudarStatusKanban(record, STATUS_PIPELINE[currentIndex - 1]);
    }
  };

  const handleDeleteWithConfirmation = (rec: NcAc2Record) => {
    if (!confirm(`Atenção: Deseja realmente excluir permanentemente a ocorrência ${rec.numRegistro}? Esta ação não pode ser desfeita.`)) {
      return;
    }

    onDeleteRecord(rec.id);
    addNcAc2Log(
      'Exclusão de NC',
      `Ocorrência ${rec.numRegistro} excluída definitivamente do sistema`,
      `Título: "${rec.titulo}". Setor: ${rec.departamento}. Exclusão confirmada pelo operador.`,
      currentUserName,
      rec.id
    );
  };

  return (
    <div className="space-y-6">
      
      {/* BARRA SUPERIOR: ALTERNÂNCIA [LISTA | KANBAN] + CONTROLES */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        
        {/* Seletor Oficial: LISTA | KANBAN */}
        <div className="flex items-center space-x-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setViewMode('LISTA')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              viewMode === 'LISTA'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <List className="w-4 h-4" />
            <span>📋 Lista Mestre</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('KANBAN')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              viewMode === 'KANBAN'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Columns3 className="w-4 h-4" />
            <span>📌 Kanban</span>
          </button>
        </div>

        {/* Botões de Ação Global: Exportar Excel e + Nova Ocorrência */}
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center space-x-2 transition-colors"
            title="Exportar dados filtrados para planilha Excel"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Exportar Excel</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewModal}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold flex items-center space-x-2 shadow-lg shadow-emerald-600/20 transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>+ Nova Ocorrência</span>
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS COMPLETOS */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        
        {/* Barra de Pesquisa */}
        <div className="relative flex-1 w-full md:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Pesquisar por registro, título, emitente, desvio ou causa raiz..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-emerald-500 text-xs"
          />
        </div>

        {/* Dropdowns de Filtro */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="ABERTA">Aberta</option>
            <option value="EM ANÁLISE">Em Análise</option>
            <option value="PLANO DE AÇÃO">Plano de Ação</option>
            <option value="EM EXECUÇÃO">Em Execução</option>
            <option value="AGUARDANDO EFICÁCIA">Aguardando Eficácia</option>
            <option value="ENCERRADA">Encerrada</option>
          </select>

          <select
            value={deptoFilter}
            onChange={(e) => setDeptoFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODOS">Todos os Setores</option>
            {departamentosDisponiveis.map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>

          <select
            value={gravidadeFilter}
            onChange={(e) => setGravidadeFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODAS">Todas Gravidades</option>
            <option value="Baixa">Baixa</option>
            <option value="Média">Média</option>
            <option value="Alta">Alta</option>
            <option value="Crítica">Crítica</option>
          </select>

          <select
            value={periodoFilter}
            onChange={(e) => setPeriodoFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODOS">Todo o Período</option>
            <option value="30DIAS">Últimos 30 dias</option>
            <option value="90DIAS">Últimos 90 dias</option>
            <option value="ANO">Este ano</option>
          </select>

          {(searchTerm || statusFilter !== 'TODOS' || deptoFilter !== 'TODOS' || gravidadeFilter !== 'TODAS' || periodoFilter !== 'TODOS') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('TODOS');
                setDeptoFilter('TODOS');
                setGravidadeFilter('TODAS');
                setPeriodoFilter('TODOS');
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              title="Limpar todos os filtros"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 1. MODO: LISTA MESTRE                                                 */}
      {/* ===================================================================== */}
      {viewMode === 'LISTA' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden animate-fadeIn">
          
          {/* Tabela Desktop */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Registro / Título</th>
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Setor</th>
                  <th className="py-3 px-4">Origem</th>
                  <th className="py-3 px-4 text-center">Gravidade</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Plano 5W2H</th>
                  <th className="py-3 px-4 text-center">Eficácia</th>
                  <th className="py-3 px-4 text-right">Ações Rápidas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400 italic">
                      Nenhuma Não Conformidade encontrada com os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map(rec => {
                    const totalPlanos = rec.planos5W2H?.length || 0;
                    const concluidosPlanos = rec.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
                    const isSelected = activeRecordId === rec.id;

                    return (
                      <tr 
                        key={rec.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                          isSelected ? 'bg-emerald-50/30 dark:bg-emerald-950/20' : ''
                        }`}
                      >
                        <td className="py-3 px-4 max-w-[240px]">
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                {rec.numRegistro}
                              </span>
                              {rec.osVinculadaNumero && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-mono font-bold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950/80 px-1 py-0.2 rounded border border-sky-300/40" title="Ordem de Serviço vinculada">
                                  🛠 {rec.osVinculadaNumero}
                                </span>
                              )}
                            </div>
                            <span className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                              {rec.titulo || rec.descricaoDesvio}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Emitente: {rec.emitente}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {rec.dataAbertura ? rec.dataAbertura.split('-').reverse().join('/') : '-'}
                        </td>

                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap font-medium">
                          {rec.departamento}
                        </td>

                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {rec.origem}
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rec.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' :
                            rec.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300' :
                            rec.gravidade === 'Média' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                            'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          }`}>
                            {rec.gravidade}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            rec.status === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                            rec.status === 'EM ANÁLISE' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                            rec.status === 'PLANO DE AÇÃO' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300' :
                            rec.status === 'EM EXECUÇÃO' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300' :
                            rec.status === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300' :
                            'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          }`}>
                            {rec.status || 'ABERTA'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {concluidosPlanos}/{totalPlanos}
                          </span>
                          <span className="text-[10px] text-slate-400 block">ações</span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rec.eficacia?.status === 'Eficaz' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' :
                            rec.eficacia?.status === 'Ineficaz' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' :
                            rec.eficacia?.status === 'Em Análise' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                            'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}>
                            {rec.eficacia?.status || 'Pendente'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() => onSelectRecord(rec.id, 'analises')}
                            className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                            title="Abrir Análises (6M / FMEA)"
                          >
                            <GitFork className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectRecord(rec.id, 'plano_5w2h')}
                            className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer"
                            title="Abrir Plano 5W2H"
                          >
                            <Target className="w-3.5 h-3.5" />
                          </button>

                          {onOpenDossieModal && (
                            <button
                              type="button"
                              onClick={() => onOpenDossieModal(rec)}
                              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                              title="Visualizar Dossiê 8D / Imprimir"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDeleteWithConfirmation(rec)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Excluir Definitivamente"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Cards Mobile */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRecords.length === 0 ? (
              <div className="p-8 text-center text-slate-400 italic text-xs">
                Nenhuma ocorrência encontrada.
              </div>
            ) : (
              filteredRecords.map(rec => (
              <div key={rec.id} className="p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-emerald-600">{rec.numRegistro}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    rec.status === 'ABERTA' ? 'bg-amber-100 text-amber-800' :
                    rec.status === 'ENCERRADA' ? 'bg-emerald-100 text-emerald-800' :
                    'bg-blue-100 text-blue-800'
                  }`}>
                    {rec.status || 'ABERTA'}
                  </span>
                </div>

                <p className="font-semibold text-slate-900 dark:text-white">
                  {rec.titulo}
                </p>

                <div className="grid grid-cols-2 gap-2 text-slate-500 text-[11px]">
                  <span>Setor: <strong>{rec.departamento}</strong></span>
                  <span>Gravidade: <strong>{rec.gravidade}</strong></span>
                  <span>Data: <strong>{rec.dataAbertura}</strong></span>
                  <span>Eficácia: <strong>{rec.eficacia?.status || 'Pendente'}</strong></span>
                </div>

                <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec.id, 'analises')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-600 font-semibold text-xs"
                  >
                    Análises
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec.id, 'plano_5w2h')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold text-xs"
                  >
                    5W2H
                  </button>
                  {onOpenDossieModal && (
                    <button
                      type="button"
                      onClick={() => onOpenDossieModal(rec)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs"
                    >
                      Dossiê
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteWithConfirmation(rec)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )))}
          </div>

        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. MODO: KANBAN COM AS 6 COLUNAS OFICIAIS                              */}
      {/* ===================================================================== */}
      {viewMode === 'KANBAN' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 animate-fadeIn">
          {KANBAN_COLUNAS.map(col => {
            const recordsInColumn = filteredRecords.filter(r => {
              const currentStatus = r.status || (
                r.workflowStage === 'aberto' ? 'ABERTA' :
                r.workflowStage === 'analise_causa' ? 'EM ANÁLISE' :
                r.workflowStage === 'plano_5w2h' ? 'PLANO DE AÇÃO' :
                r.workflowStage === 'execucao' ? 'EM EXECUÇÃO' :
                r.workflowStage === 'validacao_eficacia' ? 'AGUARDANDO EFICÁCIA' :
                'ENCERRADA'
              );
              return currentStatus === col.status;
            });

            return (
              <div 
                key={col.status}
                className={`p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between min-h-[500px] border-t-4 ${col.borderTop}`}
              >
                <div>
                  {/* Cabeçalho da Coluna */}
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
                    <h5 className="font-bold text-xs text-slate-800 dark:text-slate-200">
                      {col.title}
                    </h5>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${col.badgeBg} ${col.badgeText}`}>
                      {recordsInColumn.length}
                    </span>
                  </div>

                  {/* Cards da Coluna */}
                  <div className="space-y-3">
                    {recordsInColumn.length === 0 ? (
                      <div className="py-8 text-center text-slate-400 text-[11px] italic">
                        Nenhuma ocorrência nesta fase.
                      </div>
                    ) : (
                      recordsInColumn.map(rec => {
                        const totalPlanos = rec.planos5W2H?.length || 0;
                        const concluidosPlanos = rec.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;

                        return (
                          <div 
                            key={rec.id}
                            className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2.5 text-xs hover:border-emerald-500/50 transition-all"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-[11px]">
                                {rec.numRegistro}
                              </span>
                              <div className="flex items-center gap-1">
                                {rec.osVinculadaNumero && (
                                  <span className="text-[9px] font-mono font-bold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950/70 px-1 py-0.2 rounded border border-sky-300/30" title="Ordem de Serviço vinculada">
                                    🛠 {rec.osVinculadaNumero}
                                  </span>
                                )}
                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                                  rec.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800' :
                                  rec.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800' :
                                  'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                                }`}>
                                  {rec.gravidade}
                                </span>
                              </div>
                            </div>

                            <h6 className="font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                              {rec.titulo}
                            </h6>

                            <p className="text-[11px] text-slate-500 line-clamp-2">
                              {rec.descricaoDesvio}
                            </p>

                            <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-[10px] text-slate-400">
                              <span>Setor: <strong>{rec.departamento}</strong></span>
                              <span>5W2H: <strong>{concluidosPlanos}/{totalPlanos}</strong></span>
                            </div>

                            {/* Controles de Movimentação do Kanban (< e >) */}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-700">
                              <button
                                type="button"
                                onClick={() => handleMoverAnteriorKanban(rec)}
                                disabled={col.status === 'ABERTA'}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                                title="Mover para fase anterior"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>

                              <div className="flex items-center space-x-1">
                                <button
                                  type="button"
                                  onClick={() => onSelectRecord(rec.id, 'analises')}
                                  className="text-[10px] text-indigo-600 hover:underline font-semibold cursor-pointer"
                                  title="Ver 6M / FMEA"
                                >
                                  6M
                                </button>
                                <span className="text-slate-300">•</span>
                                <button
                                  type="button"
                                  onClick={() => onSelectRecord(rec.id, 'plano_5w2h')}
                                  className="text-[10px] text-emerald-600 hover:underline font-semibold cursor-pointer"
                                  title="Ver 5W2H"
                                >
                                  5W2H
                                </button>
                                {onOpenDossieModal && (
                                  <>
                                    <span className="text-slate-300">•</span>
                                    <button
                                      type="button"
                                      onClick={() => onOpenDossieModal(rec)}
                                      className="text-[10px] text-slate-500 hover:underline font-semibold cursor-pointer"
                                      title="Dossiê 8D"
                                    >
                                      8D
                                    </button>
                                  </>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleMoverProximoKanban(rec)}
                                disabled={col.status === 'ENCERRADA'}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 disabled:opacity-20"
                                title="Mover para próxima fase"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="pt-2 text-center text-[10px] text-slate-400">
                  Total: {recordsInColumn.length}
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};
