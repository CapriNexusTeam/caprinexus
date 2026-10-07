import React, { useState, useMemo } from 'react';
import { 
  NcAc2Record, 
  NcAc2Type, 
  NcAc2Severity, 
  NcAc2SubTab,
  NcAc2WorkflowStage
} from '../../../types/ncAc2Types';
import { 
  Search, 
  Filter, 
  Download, 
  Plus, 
  GitBranch, 
  ShieldAlert, 
  ListTodo, 
  Printer, 
  Trash2, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Eye, 
  ExternalLink,
  ChevronRight,
  FileSpreadsheet
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface NcAc2MasterListTabProps {
  records: NcAc2Record[];
  activeRecord: NcAc2Record | null;
  onSelectRecord: (record: NcAc2Record) => void;
  onDeleteRecord: (id: string) => void;
  onNewRecord: () => void;
  onSwitchTab: (tab: NcAc2SubTab) => void;
}

export const NcAc2MasterListTab: React.FC<NcAc2MasterListTabProps> = ({
  records,
  activeRecord,
  onSelectRecord,
  onDeleteRecord,
  onNewRecord,
  onSwitchTab
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTipo, setSelectedTipo] = useState<string>('Todos');
  const [selectedGravidade, setSelectedGravidade] = useState<string>('Todas');
  const [selectedStage, setSelectedStage] = useState<string>('Todos');
  const [selectedDepto, setSelectedDepto] = useState<string>('Todos');

  // List of distinct departments
  const distinctDeptos = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.departamento) set.add(r.departamento);
    });
    return Array.from(set).sort();
  }, [records]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchSearch = 
        r.numRegistro.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.descricaoDesvio.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.emitente.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.ishikawa?.causaRaizConclusiva || '').toLowerCase().includes(searchTerm.toLowerCase());

      const matchTipo = selectedTipo === 'Todos' || r.tipo === selectedTipo;
      const matchGravidade = selectedGravidade === 'Todas' || r.gravidade === selectedGravidade;
      const matchStage = selectedStage === 'Todos' || r.workflowStage === selectedStage;
      const matchDepto = selectedDepto === 'Todos' || r.departamento === selectedDepto;

      return matchSearch && matchTipo && matchGravidade && matchStage && matchDepto;
    });
  }, [records, searchTerm, selectedTipo, selectedGravidade, selectedStage, selectedDepto]);

  // Export to Excel
  const handleExportExcel = () => {
    const exportData = filteredRecords.map(r => {
      const total5W2H = r.planos5W2H?.length || 0;
      const concluidos5W2H = r.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
      const maxRpn = r.fmea?.length ? Math.max(...r.fmea.map(f => f.rpn)) : 0;

      return {
        'Número': r.numRegistro,
        'Tipo': r.tipo,
        'Data Abertura': r.dataAbertura,
        'Emitente': r.emitente,
        'Departamento': r.departamento,
        'Origem': r.origem,
        'Gravidade': r.gravidade,
        'Estágio Workflow': r.workflowStage,
        'Status Geral': r.statusGeral,
        'Descrição do Desvio': r.descricaoDesvio,
        'Ação Imediata (Contenção)': r.acaoImediataContencao,
        'Causa Raiz (Ishikawa)': r.ishikawa?.causaRaizConclusiva || 'Não identificada',
        'FMEA (Qtd Itens)': r.fmea?.length || 0,
        'Maior RPN': maxRpn,
        '5W2H (Concluídos / Total)': `${concluidos5W2H}/${total5W2H}`,
        'Validação de Eficácia': r.eficacia?.status || 'Pendente',
        'Parecer Eficácia': r.eficacia?.parecer || ''
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'NCAC_Mestre');
    XLSX.writeFile(workbook, `NCAC_Lista_Mestre_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const getSeverityBadge = (sev: NcAc2Severity) => {
    switch (sev) {
      case 'Crítica':
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400 border border-red-200 dark:border-red-800">Crítica</span>;
      case 'Alta':
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800">Alta</span>;
      case 'Média':
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800">Média</span>;
      case 'Baixa':
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">Baixa</span>;
    }
  };

  const getWorkflowBadge = (stage: NcAc2WorkflowStage) => {
    switch (stage) {
      case 'aberto':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">1. Aberto</span>;
      case 'analise_causa':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">2. Análise 6Ms</span>;
      case 'plano_5w2h':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">3. Plano 5W2H</span>;
      case 'execucao':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">4. Execução</span>;
      case 'validacao_eficacia':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">5. Validação</span>;
      case 'encerrada':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">6. Encerrada</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white/80 dark:bg-slate-900/80 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-md">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="p-2 bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-lg">
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            Lista Mestra de Ocorrências e Ações
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Visão consolidada de todas as Não Conformidades, integrações com Ishikawa, FMEA, 5W2H e eficácia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/60 transition shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Exportar Excel
          </button>

          <button
            onClick={onNewRecord}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 rounded-xl shadow-md shadow-rose-600/20 transition"
          >
            <Plus className="w-4 h-4" />
            Nova Ocorrência
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white/70 dark:bg-slate-900/70 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-md space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por código, descrição, emitente, causa raiz..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition"
            />
          </div>

          {/* Quick select filters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              value={selectedTipo}
              onChange={(e) => setSelectedTipo(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-rose-500 transition"
            >
              <option value="Todos">Tipo: Todos</option>
              <option value="NC/AC">NC/AC</option>
              <option value="NC">NC</option>
              <option value="AC">AC</option>
              <option value="OM">OM</option>
            </select>

            <select
              value={selectedGravidade}
              onChange={(e) => setSelectedGravidade(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-rose-500 transition"
            >
              <option value="Todas">Gravidade: Todas</option>
              <option value="Crítica">Crítica</option>
              <option value="Alta">Alta</option>
              <option value="Média">Média</option>
              <option value="Baixa">Baixa</option>
            </select>

            <select
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-rose-500 transition"
            >
              <option value="Todos">Etapa: Todas</option>
              <option value="aberto">1. Aberto</option>
              <option value="analise_causa">2. Análise 6Ms</option>
              <option value="plano_5w2h">3. Plano 5W2H</option>
              <option value="execucao">4. Execução</option>
              <option value="validacao_eficacia">5. Validação</option>
              <option value="encerrada">6. Encerrada</option>
            </select>

            <select
              value={selectedDepto}
              onChange={(e) => setSelectedDepto(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-rose-500 transition"
            >
              <option value="Todos">Depto: Todos</option>
              {distinctDeptos.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1 pt-1">
          <span>Exibindo <strong>{filteredRecords.length}</strong> de <strong>{records.length}</strong> registros cadastrados</span>
          {(searchTerm || selectedTipo !== 'Todos' || selectedGravidade !== 'Todas' || selectedStage !== 'Todos' || selectedDepto !== 'Todos') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedTipo('Todos');
                setSelectedGravidade('Todas');
                setSelectedStage('Todos');
                setSelectedDepto('Todos');
              }}
              className="text-rose-600 dark:text-rose-400 hover:underline font-medium"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Registro</th>
                <th className="py-3 px-4">Tipo / Data</th>
                <th className="py-3 px-4">Depto / Origem</th>
                <th className="py-3 px-4">Gravidade</th>
                <th className="py-3 px-4">Descrição do Desvio</th>
                <th className="py-3 px-3 text-center">Ishikawa</th>
                <th className="py-3 px-3 text-center">FMEA</th>
                <th className="py-3 px-3 text-center">5W2H</th>
                <th className="py-3 px-4">Workflow</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    Nenhum registro de Não Conformidade encontrado com os filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => {
                  const isCurrent = activeRecord?.id === r.id;
                  const totalCauses = 
                    (r.ishikawa?.metodo?.length || 0) +
                    (r.ishikawa?.maquina?.length || 0) +
                    (r.ishikawa?.maoDeObra?.length || 0) +
                    (r.ishikawa?.material?.length || 0) +
                    (r.ishikawa?.medicao?.length || 0) +
                    (r.ishikawa?.meioAmbiente?.length || 0);

                  const hasRootCause = Boolean(r.ishikawa?.causaRaizConclusiva && r.ishikawa.causaRaizConclusiva.trim().length > 0);

                  const maxRpn = r.fmea?.length ? Math.max(...r.fmea.map(f => f.rpn)) : 0;
                  const fmeaCount = r.fmea?.length || 0;

                  const totalActions = r.planos5W2H?.length || 0;
                  const concluidasActions = r.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;

                  return (
                    <tr 
                      key={r.id}
                      className={`hover:bg-rose-50/30 dark:hover:bg-slate-800/40 transition group ${
                        isCurrent ? 'bg-rose-50/50 dark:bg-rose-950/20 font-medium' : ''
                      }`}
                    >
                      {/* Registro */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onSelectRecord(r)}
                            className="font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                          >
                            {r.numRegistro}
                            {isCurrent && (
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block"></span>
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Tipo / Data */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-white">{r.tipo}</div>
                        <div className="text-[11px] text-slate-400">{r.dataAbertura}</div>
                      </td>

                      {/* Depto / Origem */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{r.departamento}</div>
                        <div className="text-[11px] text-slate-400">{r.origem}</div>
                      </td>

                      {/* Gravidade */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getSeverityBadge(r.gravidade)}
                      </td>

                      {/* Descrição */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="line-clamp-2 text-slate-600 dark:text-slate-300 text-xs">
                          {r.descricaoDesvio}
                        </p>
                        {r.ishikawa?.causaRaizConclusiva && (
                          <p className="text-[11px] text-purple-600 dark:text-purple-400 line-clamp-1 mt-0.5 font-medium">
                            Raiz: {r.ishikawa.causaRaizConclusiva}
                          </p>
                        )}
                      </td>

                      {/* Ishikawa Status */}
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <button
                          onClick={() => {
                            onSelectRecord(r);
                            onSwitchTab('ishikawa');
                          }}
                          title={`Ishikawa: ${totalCauses} causas listadas. Clique para editar.`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/50 text-purple-700 dark:text-purple-300 hover:bg-purple-100 transition"
                        >
                          <GitBranch className="w-3 h-3" />
                          <span className="text-[11px] font-bold">{totalCauses}</span>
                          {hasRootCause && <CheckCircle2 className="w-3 h-3 text-emerald-500 ml-0.5" />}
                        </button>
                      </td>

                      {/* FMEA Status */}
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <button
                          onClick={() => {
                            onSelectRecord(r);
                            onSwitchTab('fmea');
                          }}
                          title={`FMEA: ${fmeaCount} modos de falha. Maior RPN: ${maxRpn}.`}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition ${
                            maxRpn >= 150
                              ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60'
                              : maxRpn > 0
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <ShieldAlert className="w-3 h-3" />
                          <span>{fmeaCount}</span>
                          {maxRpn > 0 && <span className="opacity-80">({maxRpn})</span>}
                        </button>
                      </td>

                      {/* 5W2H Status */}
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <button
                          onClick={() => {
                            onSelectRecord(r);
                            onSwitchTab('plano5w2h');
                          }}
                          title={`Plano 5W2H: ${concluidasActions}/${totalActions} concluídas.`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 transition"
                        >
                          <ListTodo className="w-3 h-3" />
                          <span className="text-[11px] font-bold">{concluidasActions}/{totalActions}</span>
                        </button>
                      </td>

                      {/* Workflow Stage */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getWorkflowBadge(r.workflowStage)}
                      </td>

                      {/* Ações */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => {
                              onSelectRecord(r);
                              onSwitchTab('registro');
                            }}
                            title="Editar Dados Gerais"
                            className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => {
                              onSelectRecord(r);
                              onSwitchTab('relatorio');
                            }}
                            title="Gerar / Imprimir Laudo Corporativo"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => {
                              if (window.confirm(`Tem certeza que deseja excluir o registro ${r.numRegistro}?`)) {
                                onDeleteRecord(r.id);
                              }
                            }}
                            title="Excluir Ocorrência"
                            className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
