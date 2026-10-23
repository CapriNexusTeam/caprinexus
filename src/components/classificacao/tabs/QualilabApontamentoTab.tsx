import React, { useState, useMemo, useEffect } from 'react';
import { 
  QualilabApontamento, 
  QualilabCategoria, 
  QualilabPrioridade, 
  QualilabStatus,
  QUALILAB_CATEGORIAS_FIXAS 
} from '../qualilabTypes';
import { ApontamentoModal } from '../components/ApontamentoModal';
import { ConfirmDeleteModal } from '../../common/SecurityModals/ConfirmDeleteModal';
import { formatarDataBr, getHojeStr } from '../calculations';
import { calcularDiferencaDias } from '../qualilabData';
import * as XLSX from 'xlsx';
import { 
  Plus, 
  Search, 
  Download, 
  Upload, 
  Filter, 
  Edit3, 
  Trash2, 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  Calendar,
  Layers,
  User,
  Coffee,
  CheckCircle2,
  FileSpreadsheet,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface QualilabApontamentoTabProps {
  apontamentos: QualilabApontamento[];
  subtipos: string[];
  responsaveis: string[];
  onAddApontamento: (item: Omit<QualilabApontamento, 'id'>) => void;
  onUpdateApontamento: (item: QualilabApontamento) => void;
  onDeleteApontamento: (id: string) => void;
  onBatchAddApontamentos: (items: Omit<QualilabApontamento, 'id'>[]) => void;
}

export const QualilabApontamentoTab: React.FC<QualilabApontamentoTabProps> = ({
  apontamentos,
  subtipos,
  responsaveis,
  onAddApontamento,
  onUpdateApontamento,
  onDeleteApontamento,
  onBatchAddApontamentos
}) => {
  const hoje = getHojeStr();

  // Estados dos filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('todas');
  const [filtroSubtipo, setFiltroSubtipo] = useState<string>('todos');
  const [filtroStatus, setFiltroStatus] = useState<string>('todos');
  const [filtroPrioridade, setFiltroPrioridade] = useState<string>('todas');
  const [filtroResponsavel, setFiltroResponsavel] = useState<string>('todos');
  const [filtroDataInicio, setFiltroDataInicio] = useState<string>('');
  const [filtroDataFim, setFiltroDataFim] = useState<string>('');

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<QualilabApontamento | null>(null);

  // Modal de Exclusão Homologado
  const [deleteItem, setDeleteItem] = useState<QualilabApontamento | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Paginação: 12 registros por página
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  // Filtragem
  const filteredApontamentos = useMemo(() => {
    return apontamentos.filter(item => {
      // Busca geral
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const match = 
          item.loteRef.toLowerCase().includes(term) ||
          item.fornecedorCliente.toLowerCase().includes(term) ||
          item.responsavel.toLowerCase().includes(term) ||
          item.subtipo.toLowerCase().includes(term) ||
          (item.observacao && item.observacao.toLowerCase().includes(term));
        if (!match) return false;
      }

      // Categoria
      if (filtroCategoria !== 'todas' && item.categoria !== filtroCategoria) {
        return false;
      }

      // Subtipo
      if (filtroSubtipo !== 'todos' && item.subtipo !== filtroSubtipo) {
        return false;
      }

      // Status
      if (filtroStatus !== 'todos' && item.status !== filtroStatus) {
        return false;
      }

      // Prioridade
      if (filtroPrioridade !== 'todas' && item.prioridade !== filtroPrioridade) {
        return false;
      }

      // Responsável
      if (filtroResponsavel !== 'todos' && item.responsavel !== filtroResponsavel) {
        return false;
      }

      // Data de Entrada Início
      if (filtroDataInicio && item.dataEntrada < filtroDataInicio) {
        return false;
      }

      // Data de Entrada Fim
      if (filtroDataFim && item.dataEntrada > filtroDataFim) {
        return false;
      }

      return true;
    });
  }, [
    apontamentos,
    searchTerm,
    filtroCategoria,
    filtroSubtipo,
    filtroStatus,
    filtroPrioridade,
    filtroResponsavel,
    filtroDataInicio,
    filtroDataFim
  ]);

  // Estatísticas Rápidas do Topo
  const stats = useMemo(() => {
    const total = filteredApontamentos.length;
    const concluidas = filteredApontamentos.filter(a => a.status === 'Concluído').length;
    const andamento = filteredApontamentos.filter(a => a.status === 'Em Andamento').length;
    const naoIniciadas = filteredApontamentos.filter(a => a.status === 'Não Iniciado').length;
    const atrasadas = filteredApontamentos.filter(a => a.status !== 'Concluído' && a.prazo < hoje).length;
    const naoConformes = filteredApontamentos.filter(a => a.naoConforme).length;

    return { total, concluidas, andamento, naoIniciadas, atrasadas, naoConformes };
  }, [filteredApontamentos, hoje]);

  // Paginação Oficial: 12 registros por página
  const totalPages = Math.max(1, Math.ceil(filteredApontamentos.length / pageSize));
  const paginatedApontamentos = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredApontamentos.slice(start, start + pageSize);
  }, [filteredApontamentos, currentPage, pageSize]);

  // Reset para a primeira página ao alterar qualquer filtro
  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    filtroCategoria,
    filtroSubtipo,
    filtroStatus,
    filtroPrioridade,
    filtroResponsavel,
    filtroDataInicio,
    filtroDataFim
  ]);

  // Ação de Concluir Imediatamente com 1 Clique
  const handleToggleConcluir = (item: QualilabApontamento) => {
    if (item.status === 'Concluído') {
      // Reabre como Em Andamento
      onUpdateApontamento({
        ...item,
        status: 'Em Andamento',
        dataConclusao: undefined,
        tempoConclusaoDias: undefined,
        atualizadoEm: new Date().toISOString()
      });
    } else {
      // Conclui hoje
      const tempo = calcularDiferencaDias(item.dataEntrada, hoje);
      onUpdateApontamento({
        ...item,
        status: 'Concluído',
        dataConclusao: hoje,
        tempoConclusaoDias: tempo,
        atualizadoEm: new Date().toISOString()
      });
    }
  };

  // Exportar Excel
  const handleExportExcel = () => {
    const dataToExport = filteredApontamentos.map(item => ({
      'ID': item.id,
      'Data de Entrada': item.dataEntrada,
      'Setor': item.setor,
      'Categoria / Atividade': item.categoria,
      'Subtipo': item.subtipo,
      'Lote / Ref.': item.loteRef,
      'Fornecedor / Cliente': item.fornecedorCliente,
      'Prioridade': item.prioridade,
      'Colaborador / Responsável': item.responsavel,
      'Prazo Estimado': item.prazo,
      'Status': item.status,
      'Data de Conclusão': item.dataConclusao || '-',
      'Tempo de Conclusão (dias)': item.tempoConclusaoDias !== undefined ? item.tempoConclusaoDias : '-',
      'Não Conforme': item.naoConforme ? 'SIM' : 'NÃO',
      'Observação': item.observacao || ''
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Apontamentos_QUALILAB');
    XLSX.writeFile(wb, `QUALILAB_Apontamentos_${hoje}.xlsx`);
  };

  // Importar Excel
  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsName = wb.SheetNames[0];
        const ws = wb.Sheets[wsName];
        const data = XLSX.utils.sheet_to_json<any>(ws);

        if (!data || data.length === 0) {
          alert('Arquivo sem linhas legíveis.');
          return;
        }

        const novos: Omit<QualilabApontamento, 'id'>[] = data.map((row: any) => {
          const cat = QUALILAB_CATEGORIAS_FIXAS.includes(row['Categoria / Atividade'] || row['Categoria'])
            ? (row['Categoria / Atividade'] || row['Categoria'])
            : 'Classificação Física';

          const prio: QualilabPrioridade = ['Crítica', 'Alta', 'Média', 'Baixa'].includes(row['Prioridade'])
            ? row['Prioridade']
            : 'Média';

          const st: QualilabStatus = ['Não Iniciado', 'Em Andamento', 'Concluído', 'Impedido'].includes(row['Status'])
            ? row['Status']
            : 'Não Iniciado';

          return {
            dataEntrada: row['Data de Entrada'] || row['Data Entrada'] || hoje,
            setor: row['Setor'] || 'Laboratório de Classificação',
            categoria: cat,
            subtipo: row['Subtipo'] || 'Compra Física',
            loteRef: String(row['Lote / Ref.'] || row['Lote'] || row['Ref'] || `LOT-${Math.floor(1000 + Math.random() * 9000)}`),
            fornecedorCliente: String(row['Fornecedor / Cliente'] || row['Fornecedor'] || row['Cliente'] || 'Produtor Cooperado'),
            prioridade: prio,
            responsavel: String(row['Colaborador / Responsável'] || row['Responsável'] || 'Marcos Lima'),
            prazo: row['Prazo Estimado'] || row['Prazo'] || hoje,
            status: st,
            dataConclusao: row['Data de Conclusão'] || undefined,
            tempoConclusaoDias: row['Tempo de Conclusão (dias)'] ? Number(row['Tempo de Conclusão (dias)']) : undefined,
            naoConforme: String(row['Não Conforme'] || '').toUpperCase() === 'SIM',
            observacao: row['Observação'] || ''
          };
        });

        onBatchAddApontamentos(novos);
      } catch (err) {
        alert('Erro ao processar planilha: ' + (err as Error).message);
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  const getStatusBadge = (st: QualilabStatus) => {
    switch (st) {
      case 'Concluído':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            <CheckCircle2 size={12} />
            <span>Concluído</span>
          </span>
        );
      case 'Em Andamento':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
            <Clock size={12} />
            <span>Em Andamento</span>
          </span>
        );
      case 'Não Iniciado':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
            <span>Não Iniciado</span>
          </span>
        );
      case 'Impedido':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
            <AlertTriangle size={12} />
            <span>Impedido</span>
          </span>
        );
    }
  };

  const getPrioridadeBadge = (prio: QualilabPrioridade) => {
    switch (prio) {
      case 'Crítica':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500 text-white shadow-xs animate-pulse">
            Crítica
          </span>
        );
      case 'Alta':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-white">
            Alta
          </span>
        );
      case 'Média':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500 text-white">
            Média
          </span>
        );
      case 'Baixa':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-500 text-white">
            Baixa
          </span>
        );
    }
  };

  const getPrazoBadge = (prazo: string, status: QualilabStatus) => {
    if (status === 'Concluído') {
      return (
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          {formatarDataBr(prazo)}
        </span>
      );
    }

    if (prazo < hoje) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
          <AlertTriangle size={11} />
          <span>Atrasado ({formatarDataBr(prazo)})</span>
        </span>
      );
    }

    if (prazo === hoje) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
          <Clock size={11} />
          <span>Vence Hoje</span>
        </span>
      );
    }

    return (
      <span className="text-[11px] font-mono text-slate-700 dark:text-slate-300">
        {formatarDataBr(prazo)}
      </span>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Mini-Cards de Estatísticas do Topo */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Total Filtrado</span>
          <strong className="text-xl font-bold text-slate-900 dark:text-slate-100">{stats.total}</strong>
        </div>

        <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-emerald-200/80 dark:border-emerald-900/40 shadow-xs">
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block font-medium">Concluídas</span>
          <strong className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{stats.concluidas}</strong>
        </div>

        <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-blue-200/80 dark:border-blue-900/40 shadow-xs">
          <span className="text-[11px] text-blue-600 dark:text-blue-400 block font-medium">Em Andamento</span>
          <strong className="text-xl font-bold text-blue-700 dark:text-blue-300">{stats.andamento}</strong>
        </div>

        <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Não Iniciadas</span>
          <strong className="text-xl font-bold text-slate-700 dark:text-slate-300">{stats.naoIniciadas}</strong>
        </div>

        <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-rose-200/80 dark:border-rose-900/40 shadow-xs">
          <span className="text-[11px] text-rose-600 dark:text-rose-400 block font-medium">Atrasadas</span>
          <strong className="text-xl font-bold text-rose-700 dark:text-rose-300">{stats.atrasadas}</strong>
        </div>

        <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-amber-200/80 dark:border-amber-900/40 shadow-xs">
          <span className="text-[11px] text-amber-600 dark:text-amber-400 block font-medium">Não Conformes</span>
          <strong className="text-xl font-bold text-amber-700 dark:text-amber-300">{stats.naoConformes}</strong>
        </div>
      </div>

      {/* Barra de Ações & Filtros */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        {/* Linha Superior: Botões de Ação */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por lote, fornecedor, responsável, observação..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Input Oculto de Importação Excel */}
            <label className="cursor-pointer px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5 shadow-xs">
              <Upload size={14} />
              <span>Importar Excel</span>
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleImportExcel}
                className="hidden"
              />
            </label>

            {/* Exportar Excel */}
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <Download size={14} />
              <span>Exportar Excel</span>
            </button>

            {/* Novo Apontamento */}
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setIsModalOpen(true);
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-blue-600/20"
            >
              <Plus size={16} />
              <span>Novo Apontamento</span>
            </button>
          </div>
        </div>

        {/* Linha Inferior: Dropdowns de Filtro */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
          {/* Categoria */}
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Categoria (Atividade)
            </label>
            <select
              value={filtroCategoria}
              onChange={e => setFiltroCategoria(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 outline-none"
            >
              <option value="todas">Todas as Atividades</option>
              {QUALILAB_CATEGORIAS_FIXAS.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Subtipo */}
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Subtipo
            </label>
            <select
              value={filtroSubtipo}
              onChange={e => setFiltroSubtipo(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 outline-none"
            >
              <option value="todos">Todos os Subtipos</option>
              {subtipos.map(sub => (
                <option key={sub} value={sub}>{sub}</option>
              ))}
            </select>
          </div>

          {/* Status */}
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Status
            </label>
            <select
              value={filtroStatus}
              onChange={e => setFiltroStatus(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 outline-none"
            >
              <option value="todos">Todos os Status</option>
              <option value="Não Iniciado">Não Iniciado</option>
              <option value="Em Andamento">Em Andamento</option>
              <option value="Concluído">Concluído</option>
              <option value="Impedido">Impedido</option>
            </select>
          </div>

          {/* Prioridade */}
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Prioridade
            </label>
            <select
              value={filtroPrioridade}
              onChange={e => setFiltroPrioridade(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 outline-none"
            >
              <option value="todas">Todas as Prioridades</option>
              <option value="Crítica">Crítica (+0d)</option>
              <option value="Alta">Alta (+1d)</option>
              <option value="Média">Média (+2d)</option>
              <option value="Baixa">Baixa (+3d)</option>
            </select>
          </div>

          {/* Responsável */}
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Responsável
            </label>
            <select
              value={filtroResponsavel}
              onChange={e => setFiltroResponsavel(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 outline-none"
            >
              <option value="todos">Todos os Colaboradores</option>
              {responsaveis.map(resp => (
                <option key={resp} value={resp}>{resp}</option>
              ))}
            </select>
          </div>

          {/* Limpar Filtros */}
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setFiltroCategoria('todas');
                setFiltroSubtipo('todos');
                setFiltroStatus('todos');
                setFiltroPrioridade('todas');
                setFiltroResponsavel('todos');
                setFiltroDataInicio('');
                setFiltroDataFim('');
              }}
              className="w-full py-1.5 px-3 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
            >
              Limpar Filtros
            </button>
          </div>
        </div>
      </div>

      {/* Tabela de Apontamentos */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 border-collapse">
            <thead className="bg-slate-100/90 dark:bg-slate-800/80 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Data Ent.</th>
                <th className="py-3 px-3">Categoria (Atividade)</th>
                <th className="py-3 px-3">Subtipo</th>
                <th className="py-3 px-3">Lote / Ref.</th>
                <th className="py-3 px-3">Fornecedor / Cliente</th>
                <th className="py-3 px-3">Prioridade</th>
                <th className="py-3 px-3">Responsável</th>
                <th className="py-3 px-3">Prazo</th>
                <th className="py-3 px-3 text-center">Tempo (dias)</th>
                <th className="py-3 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {paginatedApontamentos.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    <Coffee className="mx-auto mb-2 text-slate-300 dark:text-slate-600" size={32} />
                    <p className="font-semibold text-sm">Nenhum apontamento encontrado.</p>
                    <p className="text-xs">Tente ajustar os filtros ou adicione uma nova tarefa/amostra.</p>
                  </td>
                </tr>
              ) : (
                paginatedApontamentos.map(item => (
                  <tr 
                    key={item.id}
                    className="hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors group"
                  >
                    {/* Status com Ação de Toggle Rápido */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleConcluir(item)}
                        title={item.status === 'Concluído' ? 'Reabrir tarefa' : 'Marcar como Concluído hoje'}
                        className="text-left group-hover:scale-105 transition-transform"
                      >
                        {getStatusBadge(item.status)}
                      </button>
                    </td>

                    {/* Data Entrada */}
                    <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {formatarDataBr(item.dataEntrada)}
                    </td>

                    {/* Categoria */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                        {item.categoria}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-normal">{item.setor}</span>
                    </td>

                    {/* Subtipo */}
                    <td className="py-3 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300 font-medium">
                      {item.subtipo}
                    </td>

                    {/* Lote / Ref */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                          {item.loteRef}
                        </span>
                        {item.naoConforme && (
                          <span title="Não Conforme Registrado" className="p-0.5 rounded bg-rose-100 text-rose-600">
                            <AlertTriangle size={12} />
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Fornecedor / Cliente */}
                    <td className="py-3 px-3 whitespace-nowrap text-slate-800 dark:text-slate-200">
                      {item.fornecedorCliente}
                    </td>

                    {/* Prioridade */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {getPrioridadeBadge(item.prioridade)}
                    </td>

                    {/* Responsável */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950/60 border border-blue-300 dark:border-blue-800 flex items-center justify-center text-[10px] font-bold text-blue-700 dark:text-blue-300">
                          {item.responsavel.slice(0, 1)}
                        </div>
                        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                          {item.responsavel}
                        </span>
                      </div>
                    </td>

                    {/* Prazo */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {getPrazoBadge(item.prazo, item.status)}
                    </td>

                    {/* Tempo de Conclusão */}
                    <td className="py-3 px-3 whitespace-nowrap text-center font-mono">
                      {item.status === 'Concluído' ? (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {item.tempoConclusaoDias ?? 0}d
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>

                    {/* Ações */}
                    <td className="py-3 px-3 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setIsModalOpen(true);
                          }}
                          title="Editar Apontamento"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Edit3 size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDeleteItem(item);
                            setIsDeleteModalOpen(true);
                          }}
                          title="Excluir"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé Oficial da Tabela com Paginação */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2">
          <span>
            Mostrando {filteredApontamentos.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredApontamentos.length)} de {filteredApontamentos.length} registros
          </span>

          <div className="flex items-center gap-4 text-[11px]">
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  title="Página Anterior"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="font-semibold px-1 text-slate-700 dark:text-slate-300">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  title="Próxima Página"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            <div className="hidden md:flex items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Concluído
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span> Em Andamento
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span> Atrasado
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Adição / Edição */}
      <ApontamentoModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
        }}
        onSave={(data) => {
          if ('id' in data) {
            onUpdateApontamento(data as QualilabApontamento);
          } else {
            onAddApontamento(data);
          }
        }}
        editingItem={editingItem}
        subtiposDisponiveis={subtipos}
        responsaveisDisponiveis={responsaveis}
      />

      {/* Modal Homologado de Exclusão com Digitação Obrigatória */}
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteItem(null);
        }}
        onConfirm={() => {
          if (deleteItem) {
            onDeleteApontamento(deleteItem.id);
            setIsDeleteModalOpen(false);
            setDeleteItem(null);
          }
        }}
        title="Excluir Apontamento Operacional"
        itemDescription={`Lote: ${deleteItem?.loteRef || 'Apontamento'}`}
        impactWarning={`Tem certeza que deseja excluir o apontamento do lote "${deleteItem?.loteRef || ''}"? Esta ação não pode ser desfeita.`}
      />
    </div>
  );
};
