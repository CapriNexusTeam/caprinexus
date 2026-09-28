import React, { useState, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import { GuiaRebeneficio, GuiaStatus } from '../types';
import { GuiaModal } from '../components/GuiaModal';
import { formatarDataBr, somarDias, getHojeStr } from '../calculations';
import { 
  Plus, 
  Search, 
  Filter, 
  FileSpreadsheet, 
  Download, 
  Upload, 
  Edit3, 
  Trash2, 
  PlayCircle, 
  CheckCircle2, 
  Clock, 
  ChevronRight,
  TrendingUp,
  Layers,
  ArrowUpDown
} from 'lucide-react';

interface RebeneficioFilaTabProps {
  guias: GuiaRebeneficio[];
  onAddGuia: (guia: Omit<GuiaRebeneficio, 'id'>) => void;
  onBatchAddGuias: (guias: Omit<GuiaRebeneficio, 'id'>[]) => Promise<void> | void;
  onUpdateGuia: (guia: GuiaRebeneficio) => void;
  onDeleteGuia: (id: string) => void;
  onStatusChange: (id: string, status: GuiaStatus) => void;
}

export const RebeneficioFilaTab: React.FC<RebeneficioFilaTabProps> = ({
  guias,
  onAddGuia,
  onBatchAddGuias,
  onUpdateGuia,
  onDeleteGuia,
  onStatusChange,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | GuiaStatus>('Todos');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGuia, setEditingGuia] = useState<GuiaRebeneficio | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filtragem das guias
  const filteredGuias = useMemo(() => {
    return guias.filter(g => {
      const matchSearch = 
        g.depositante.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.numeroGuia.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.observacoes && g.observacoes.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchStatus = statusFilter === 'Todos' ? true : g.status === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [guias, searchTerm, statusFilter]);

  // Estatísticas da Fila
  const stats = useMemo(() => {
    const pendentes = guias.filter(g => g.status === 'Pendente');
    const emExecucao = guias.filter(g => g.status === 'Em execução');
    const concluidas = guias.filter(g => g.status === 'Concluído');

    const sacasPendentes = pendentes.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
    const sacasEmExecucao = emExecucao.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
    const sacasFilaAtiva = sacasPendentes + sacasEmExecucao;
    const sacasConcluidas = concluidas.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);

    return {
      total: guias.length,
      pendentesCount: pendentes.length,
      emExecucaoCount: emExecucao.length,
      concluidasCount: concluidas.length,
      sacasFilaAtiva,
      sacasConcluidas
    };
  }, [guias]);

  // Exportar para Excel (.xlsx)
  const handleExportExcel = () => {
    try {
      const exportData = filteredGuias.map(g => ({
        'Depositante': g.depositante,
        'Número da Guia': g.numeroGuia,
        'Quantidade de Sacas': g.quantidadeSacas,
        'Data de Envio': g.dataEnvio,
        'Data Início Processamento': g.dataInicioProcessamento || '',
        'Previsão de Término': g.previsaoTermino || '',
        'Status': g.status,
        'Produção do Dia': g.producaoDia || '',
        'Data Produção': g.dataProducao || '',
        'Observações': g.observacoes || ''
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      ws['!cols'] = [
        { wch: 32 }, // Depositante
        { wch: 18 }, // Número da Guia
        { wch: 18 }, // Quantidade de Sacas
        { wch: 16 }, // Data de Envio
        { wch: 22 }, // Data Início
        { wch: 18 }, // Previsão Término
        { wch: 16 }, // Status
        { wch: 18 }, // Produção do Dia
        { wch: 16 }, // Data Produção
        { wch: 30 }  // Observações
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Rebenefício');
      XLSX.writeFile(wb, `fila_rebeneficio_${getHojeStr()}.xlsx`);
    } catch (err) {
      console.error('Erro ao exportar XLSX:', err);
      alert('Erro ao exportar planilha Excel.');
    }
  };

  // Baixar Modelo XLSX
  const handleDownloadTemplate = () => {
    try {
      const hoje = getHojeStr();
      const templateData = [
        {
          'Depositante': 'Fazenda Santa Maria - José Carlos',
          'Número da Guia': 'G-10492',
          'Quantidade de Sacas': 850,
          'Data de Envio': hoje,
          'Data Início processamento': hoje,
          'Previsão de Término': somarDias(hoje, 2),
          'Status': 'Em execução',
          'Produção do dia': 850,
          'Data': hoje
        },
        {
          'Depositante': 'Cooperativa dos Cafeicultores',
          'Número da Guia': 'G-10495',
          'Quantidade de Sacas': 1200,
          'Data de Envio': hoje,
          'Data Início processamento': '',
          'Previsão de Término': '',
          'Status': 'Pendente',
          'Produção do dia': '',
          'Data': ''
        }
      ];

      const ws = XLSX.utils.json_to_sheet(templateData);
      ws['!cols'] = [
        { wch: 32 }, { wch: 18 }, { wch: 18 }, { wch: 16 }, 
        { wch: 22 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 16 }
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Rebenefício');
      XLSX.writeFile(wb, 'modelo_importacao_rebeneficio.xlsx');
    } catch (err) {
      console.error('Erro ao baixar modelo:', err);
      alert('Erro ao gerar modelo de importação.');
    }
  };

  // Importar Planilha (.xlsx, .csv)
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (rows.length === 0) {
        alert('A planilha selecionada está vazia.');
        return;
      }

      const parsedGuias: Omit<GuiaRebeneficio, 'id'>[] = [];

      for (const row of rows) {
        const depositante = row['Depositante'] || row['DEPOSITANTE'] || row['depositante'] || row['Cliente'] || '';
        const numeroGuia = row['Número da Guia'] || row['Numero da Guia'] || row['Nº Guia'] || row['Guia'] || row['GUIA'] || '';
        const rawSacas = row['Quantidade de Sacas'] || row['Quantidade'] || row['Sacas'] || row['Qtd Sacas'] || row['SACAS'] || 0;
        const rawDataEnvio = row['Data de Envio'] || row['Data Envio'] || row['Envio'] || '';
        const rawDataInicio = row['Data Início processamento'] || row['Data Início'] || row['Data Inicio'] || '';
        const rawPrevisao = row['Previsão de Término'] || row['Previsão Término'] || row['Previsao'] || '';
        const rawStatus = row['Status'] || row['STATUS'] || 'Pendente';
        const rawProducao = row['Produção do dia'] || row['Producao do dia'] || row['Produção'] || 0;
        const rawDataProd = row['Data'] || row['DATA'] || '';

        if (!numeroGuia || !String(numeroGuia).trim()) continue;

        let statusFinal: GuiaStatus = 'Pendente';
        const statusUpper = String(rawStatus).trim().toUpperCase();
        if (statusUpper.includes('EXEC') || statusUpper.includes('ANDAMENTO')) {
          statusFinal = 'Em execução';
        } else if (statusUpper.includes('CONCLU') || statusUpper.includes('FINAL')) {
          statusFinal = 'Concluído';
        }

        parsedGuias.push({
          depositante: String(depositante).trim() || 'Depositante não informado',
          numeroGuia: String(numeroGuia).trim(),
          quantidadeSacas: Number(rawSacas) || 0,
          dataEnvio: String(rawDataEnvio).trim() || getHojeStr(),
          dataInicioProcessamento: rawDataInicio ? String(rawDataInicio).trim() : undefined,
          previsaoTermino: rawPrevisao ? String(rawPrevisao).trim() : undefined,
          status: statusFinal,
          producaoDia: rawProducao ? Number(rawProducao) : undefined,
          dataProducao: rawDataProd ? String(rawDataProd).trim() : undefined,
          criadoEm: new Date().toISOString()
        });
      }

      if (parsedGuias.length > 0) {
        await onBatchAddGuias(parsedGuias);
        alert(`${parsedGuias.length} guias importadas com sucesso!`);
      }
    } catch (err) {
      console.error('Erro na importação:', err);
      alert('Não foi possível ler o arquivo. Verifique o formato (.xlsx ou .csv).');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards Rápidos */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {/* Fila Ativa */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Fila Ativa</span>
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 font-mono">
            {stats.sacasFilaAtiva.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-500">sacas</span>
          </div>
          <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-1">
            {stats.pendentesCount + stats.emExecucaoCount} guias em processamento
          </div>
        </div>

        {/* Em Execução */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Em Maquinação</span>
            <PlayCircle size={14} className="text-indigo-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
            {stats.emExecucaoCount} <span className="text-xs font-normal text-slate-500">guias</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
            Produção em andamento
          </div>
        </div>

        {/* Pendentes */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Aguardando</span>
            <Clock size={14} className="text-amber-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {stats.pendentesCount} <span className="text-xs font-normal text-slate-500">guias</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
            Na fila de espera
          </div>
        </div>

        {/* Concluídas */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Concluídas</span>
            <CheckCircle2 size={14} className="text-emerald-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            {stats.concluidasCount} <span className="text-xs font-normal text-slate-500">guias</span>
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1">
            {stats.sacasConcluidas.toLocaleString('pt-BR')} sacas finalizadas
          </div>
        </div>
      </div>

      {/* Barra de Filtros e Ações */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Busca e Filtros */}
        <div className="flex items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por guia, depositante..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            {(['Todos', 'Pendente', 'Em execução', 'Concluído'] as const).map(st => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === st
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Botões de Ações (Import/Export e Novo) */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Input oculto para importação */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportFile}
            accept=".xlsx, .xls, .csv"
            className="hidden"
          />

          <button
            type="button"
            onClick={handleDownloadTemplate}
            title="Baixar Planilha Modelo (.xlsx)"
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Modelo</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Importar Planilha (.xlsx, .csv)"
            className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Upload size={14} />
            <span>Importar</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            title="Exportar para Excel (.xlsx)"
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileSpreadsheet size={14} />
            <span>Exportar</span>
          </button>

          <button
            type="button"
            onClick={() => { setEditingGuia(null); setIsModalOpen(true); }}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus size={15} />
            <span>Nova Guia</span>
          </button>
        </div>
      </div>

      {/* Tabela Principal da Fila de Maquinação */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[950px]">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px]">
                <th className="py-3 px-3 w-12 text-center">Fila</th>
                <th className="py-3 px-4">Depositante (Cliente)</th>
                <th className="py-3 px-3 text-center">Nº Guia</th>
                <th className="py-3 px-3 text-right">Qtd Sacas</th>
                <th className="py-3 px-3 text-center">Data Envio</th>
                <th className="py-3 px-3 text-center">Início Proc.</th>
                <th className="py-3 px-3 text-center">Prev. Término</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-right">Prod. Dia</th>
                <th className="py-3 px-3 text-center w-28">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredGuias.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <Layers size={36} className="mx-auto mb-2 text-slate-400 dark:text-slate-600" />
                    <p className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                      Nenhuma guia de rebenefício encontrada.
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                      Cadastre uma nova guia manualmente ou importe sua planilha do Excel.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredGuias.map((guia, idx) => {
                  const isEmExecucao = guia.status === 'Em execução';
                  const isConcluido = guia.status === 'Concluído';

                  return (
                    <tr
                      key={guia.id}
                      className={`transition-colors ${
                        isEmExecucao
                          ? 'bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-50/80 dark:hover:bg-amber-950/30'
                          : isConcluido
                          ? 'bg-slate-50/40 dark:bg-slate-900/30 text-slate-400 hover:bg-slate-50/70'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {/* Posição na Fila */}
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-400">
                        {isConcluido ? '-' : `#${idx + 1}`}
                      </td>

                      {/* Depositante */}
                      <td className="py-3 px-4 font-semibold">
                        <div className="flex flex-col">
                          <span className={isConcluido ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}>
                            {guia.depositante}
                          </span>
                          {guia.observacoes && (
                            <span className="text-[10px] text-slate-400 font-normal line-clamp-1">
                              {guia.observacoes}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Nº Guia */}
                      <td className="py-3 px-3 text-center font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                        {guia.numeroGuia}
                      </td>

                      {/* Quantidade de Sacas */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {Number(guia.quantidadeSacas).toLocaleString('pt-BR')}
                      </td>

                      {/* Data Envio */}
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">
                        {formatarDataBr(guia.dataEnvio)}
                      </td>

                      {/* Data Início Processamento */}
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">
                        {formatarDataBr(guia.dataInicioProcessamento)}
                      </td>

                      {/* Previsão Término */}
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">
                        {formatarDataBr(guia.previsaoTermino)}
                      </td>

                      {/* Status com Dropdown Rápido */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="inline-block relative">
                          <select
                            value={guia.status}
                            onChange={e => onStatusChange(guia.id, e.target.value as GuiaStatus)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer outline-none transition-all ${
                              guia.status === 'Em execução'
                                ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                                : guia.status === 'Concluído'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <option value="Pendente">Pendente</option>
                            <option value="Em execução">Em execução</option>
                            <option value="Concluído">Concluído</option>
                          </select>
                        </div>
                      </td>

                      {/* Produção do Dia */}
                      <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {guia.producaoDia ? `${Number(guia.producaoDia).toLocaleString('pt-BR')} sc` : '-'}
                      </td>

                      {/* Ações */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => { setEditingGuia(guia); setIsModalOpen(true); }}
                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg transition-colors cursor-pointer"
                            title="Editar Guia"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Excluir a guia ${guia.numeroGuia} de ${guia.depositante}?`)) {
                                onDeleteGuia(guia.id);
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                            title="Excluir Guia"
                          >
                            <Trash2 size={14} />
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

        {/* Rodapé da Tabela */}
        <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-3">
          <span>
            Exibindo <strong>{filteredGuias.length}</strong> de <strong>{guias.length}</strong> guias cadastradas
          </span>
          <div className="flex items-center gap-4 flex-wrap">
            <span>
              Fila Ativa: <strong className="text-amber-600 dark:text-amber-400 font-mono text-xs">{stats.sacasFilaAtiva.toLocaleString('pt-BR')} sacas</strong>
            </span>
            <span>
              Em Execução: <strong className="text-indigo-600 dark:text-indigo-400">{stats.emExecucaoCount}</strong>
            </span>
            <span>
              Concluídas: <strong className="text-emerald-600 dark:text-emerald-400">{stats.concluidasCount}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Modal de Criação / Edição */}
      <GuiaModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingGuia(null); }}
        onSave={guiaData => {
          if ('id' in guiaData) {
            onUpdateGuia(guiaData as GuiaRebeneficio);
          } else {
            onAddGuia(guiaData);
          }
        }}
        editingGuia={editingGuia}
      />
    </div>
  );
};
