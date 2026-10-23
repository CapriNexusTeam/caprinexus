import React, { useState, useMemo, useEffect } from 'react';
import {
  MovimentacaoArmazem,
  ParametrosConfig,
  RuaArmazem,
  SetorArmazem,
  TipoEmbalagem,
  TipoMovimentacao
} from '../types';
import { SETOR_COLORS } from '../constants';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Plus,
  Search,
  Filter,
  Download,
  Calendar,
  Clock,
  User,
  Boxes,
  FileSpreadsheet,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { ConfirmDeleteModal } from '../../common';

interface MovimentacoesTabProps {
  movimentacoes: MovimentacaoArmazem[];
  ruas: RuaArmazem[];
  config: ParametrosConfig;
  onAddMovimentacao: (mov: MovimentacaoArmazem) => void;
  onDeleteMovimentacao: (id: string) => void;
  onClearMovimentacoes: () => void;
}

export const MovimentacoesTab: React.FC<MovimentacoesTabProps> = ({
  movimentacoes,
  ruas,
  config,
  onAddMovimentacao,
  onDeleteMovimentacao,
  onClearMovimentacoes
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTipo, setSelectedTipo] = useState<TipoMovimentacao | 'TODOS'>('TODOS');
  const [selectedSetor, setSelectedSetor] = useState<SetorArmazem | 'TODOS'>('TODOS');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Selection state for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState<{
    data: string;
    hora: string;
    tipo: TipoMovimentacao;
    codigoRua: string;
    lote: string;
    tipoCafe: string;
    unidade: TipoEmbalagem;
    quantidade: number;
    origem: string;
    destino: string;
    responsavel: string;
    observacao: string;
  }>({
    data: new Date().toISOString().slice(0, 10),
    hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    tipo: 'Entrada',
    codigoRua: ruas[10]?.codigo || 'RUA-01',
    lote: '',
    tipoCafe: 'Arábica Padrão',
    unidade: 'Big Bag 1500kg',
    quantidade: 1,
    origem: 'Recepção / Carreta Fazenda',
    destino: 'Armazenagem Bloco 1',
    responsavel: 'Operador de Empilhadeira',
    observacao: ''
  });

  const filteredMovs = useMemo(() => {
    return movimentacoes.filter(m => {
      if (selectedTipo !== 'TODOS' && m.tipo !== selectedTipo) return false;
      if (selectedSetor !== 'TODOS' && m.setor !== selectedSetor) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchLote = (m.lote || '').toLowerCase().includes(term);
        const matchRua = (m.rua || '').toLowerCase().includes(term) || (m.codigoRua || '').toLowerCase().includes(term);
        const matchResp = (m.responsavel || '').toLowerCase().includes(term);
        const matchCafe = (m.tipoCafe || '').toLowerCase().includes(term);
        const matchOrigem = (m.origem || '').toLowerCase().includes(term);
        const matchDestino = (m.destino || '').toLowerCase().includes(term);
        if (!matchLote && !matchRua && !matchResp && !matchCafe && !matchOrigem && !matchDestino) return false;
      }
      return true;
    });
  }, [movimentacoes, selectedTipo, selectedSetor, searchTerm]);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedTipo, selectedSetor, searchTerm]);

  const totalPages = Math.ceil(filteredMovs.length / pageSize) || 1;
  const paginatedMovs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredMovs.slice(start, start + pageSize);
  }, [filteredMovs, currentPage, pageSize]);

  const isAllSelected = filteredMovs.length > 0 && filteredMovs.every(m => selectedIds.includes(m.id));
  const isSomeSelected = filteredMovs.some(m => selectedIds.includes(m.id)) && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredMovs.map(m => m.id));
    }
  };

  const handleToggleSelectRow = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const singleSelectedMov = useMemo(() => {
    if (selectedIds.length === 1) {
      return movimentacoes.find(m => m.id === selectedIds[0]);
    }
    return null;
  }, [selectedIds, movimentacoes]);

  const handleConfirmBatchDelete = () => {
    selectedIds.forEach(id => onDeleteMovimentacao(id));
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ruaObj = ruas.find(r => r.codigo === formData.codigoRua) || ruas[0];

    const novaMov: MovimentacaoArmazem = {
      id: `mov_${Date.now()}`,
      data: formData.data,
      hora: formData.hora,
      tipo: formData.tipo,
      codigoRua: formData.codigoRua,
      rua: ruaObj.rua,
      setor: ruaObj.setor,
      lote: formData.lote.trim(),
      tipoCafe: formData.tipoCafe.trim(),
      unidade: formData.unidade,
      quantidade: Number(formData.quantidade),
      origem: formData.origem.trim(),
      destino: formData.destino.trim(),
      responsavel: formData.responsavel.trim(),
      observacao: formData.observacao.trim() || undefined,
      dataRegistro: new Date().toISOString()
    };

    onAddMovimentacao(novaMov);
    setIsModalOpen(false);
    // Reset form
    setFormData(prev => ({
      ...prev,
      lote: '',
      quantidade: 1,
      observacao: ''
    }));
  };

  const handleExportCSV = () => {
    const headers = [
      'Data',
      'Hora',
      'Tipo',
      'Código Rua',
      'Rua',
      'Setor',
      'Lote',
      'Tipo de Café',
      'Unidade Embalagem',
      'Quantidade',
      'Origem',
      'Destino',
      'Responsável',
      'Observações'
    ];

    const rows = movimentacoes.map(m => [
      m.data,
      m.hora,
      m.tipo,
      m.codigoRua,
      m.rua,
      m.setor,
      m.lote,
      m.tipoCafe || '',
      m.unidade,
      m.quantidade,
      m.origem,
      m.destino,
      m.responsavel,
      m.observacao || ''
    ]);

    const csvContent = [headers.join(';'), ...rows.map(row => row.map(v => `"${v}"`).join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `movimentacoes_armazem_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Movimentações — Livro de Registro de Cargas e Slotting
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300">
              {movimentacoes.length} registros
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Rastreamento de entradas, descargas, transferências e saídas para estufagem/expedição por lote.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {movimentacoes.length > 0 && (
            <button
              onClick={onClearMovimentacoes}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
              Limpar Histórico
            </button>
          )}

          <button
            onClick={handleExportCSV}
            disabled={movimentacoes.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
          >
            <Download size={14} />
            Exportar CSV
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md transition-colors cursor-pointer"
          >
            <Plus size={16} />
            Nova Movimentação
          </button>
        </div>
      </div>

      {/* Top Filter and Actions Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Buscar por lote, rua, operador, café, origem..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Exportar dados para CSV"
            >
              <Download size={14} />
              <span>Exportar</span>
            </button>

            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer shadow-indigo-600/20"
            >
              <Plus size={14} />
              <span>Nova Movimentação</span>
            </button>
          </div>
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <select
            value={selectedTipo}
            onChange={e => setSelectedTipo(e.target.value as any)}
            className="p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold cursor-pointer"
          >
            <option value="TODOS">Tipo: Todos</option>
            <option value="Entrada">Entrada</option>
            <option value="Saída">Saída</option>
            <option value="Transferência">Transferência</option>
          </select>

          <select
            value={selectedSetor}
            onChange={e => setSelectedSetor(e.target.value as any)}
            className="p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold cursor-pointer"
          >
            <option value="TODOS">Setor: Todos</option>
            <option value="Mercado Interno">Mercado Interno</option>
            <option value="Exportação">Exportação</option>
            <option value="Estoque">Estoque</option>
            <option value="Recebimento">Recebimento</option>
            <option value="Café Certificado">Café Certificado</option>
            <option value="Rebenefício">Rebenefício</option>
            <option value="Expedição">Expedição</option>
            <option value="Pulmão">Pulmão</option>
            <option value="Não Conformidade">Não Conformidade</option>
          </select>
        </div>
      </div>

      {/* Main Ledger Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-900 text-white font-bold uppercase tracking-wider text-[10px]">
                <th className="p-3 w-12 text-center">
                  <input 
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={handleToggleSelectAll}
                    disabled={filteredMovs.length === 0}
                    className="w-4 h-4 rounded border-slate-400 text-indigo-500 focus:ring-indigo-400 cursor-pointer"
                    title="Selecionar Todos"
                  />
                </th>
                <th className="p-3">Data / Hora</th>
                <th className="p-3 text-center">Tipo</th>
                <th className="p-3">Localização (Rua)</th>
                <th className="p-3">Setor</th>
                <th className="p-3">Lote / Tipo Café</th>
                <th className="p-3 text-right">Volume</th>
                <th className="p-3">Origem ➔ Destino</th>
                <th className="p-3">Responsável</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {filteredMovs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Nenhuma movimentação encontrada com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                paginatedMovs.map(m => {
                  const setorCores = SETOR_COLORS[m.setor] || SETOR_COLORS['Estoque'];
                  const isSelected = selectedIds.includes(m.id);

                  return (
                    <tr 
                      key={m.id} 
                      onClick={() => handleToggleSelectRow(m.id)}
                      className={`cursor-pointer transition-colors select-none ${
                        isSelected 
                          ? 'bg-indigo-500/10 dark:bg-indigo-950/30' 
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="p-3 text-center" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(m.id)}
                          className="w-4 h-4 rounded border-slate-400 text-indigo-500 focus:ring-indigo-400 cursor-pointer"
                        />
                      </td>

                      {/* Data / Hora */}
                      <td className="p-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        <div className="flex items-center gap-1 font-bold">
                          <Calendar size={12} className="text-slate-400" />
                          {m.data}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400">
                          <Clock size={10} />
                          {m.hora}
                        </div>
                      </td>

                      {/* Tipo */}
                      <td className="p-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                            m.tipo === 'Entrada'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : m.tipo === 'Saída'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}
                        >
                          {m.tipo === 'Entrada' && <ArrowDownLeft size={12} />}
                          {m.tipo === 'Saída' && <ArrowUpRight size={12} />}
                          {m.tipo === 'Transferência' && <ArrowLeftRight size={12} />}
                          {m.tipo}
                        </span>
                      </td>

                      {/* Rua */}
                      <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          {m.codigoRua}
                        </span>
                        <div className="text-[10px] text-slate-400 font-sans mt-0.5">{m.rua}</div>
                      </td>

                      {/* Setor */}
                      <td className="p-3">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${setorCores.badge}`}>
                          {m.setor}
                        </span>
                      </td>

                      {/* Lote e Café */}
                      <td className="p-3">
                        <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          {m.lote}
                        </div>
                        {m.tipoCafe && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {m.tipoCafe}
                          </div>
                        )}
                      </td>

                      {/* Volume */}
                      <td className="p-3 text-right">
                        <div className="font-extrabold text-slate-900 dark:text-white">
                          {m.quantidade} {m.unidade === 'Big Bag 1500kg' ? 'bags' : m.unidade === 'Saca 60kg' ? 'sacas 60k' : 'unid.'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {m.unidade}
                        </div>
                      </td>

                      {/* Origem e Destino */}
                      <td className="p-3 text-slate-700 dark:text-slate-300">
                        <div className="text-[11px] font-semibold">{m.origem}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <span>➔</span> {m.destino}
                        </div>
                      </td>

                      {/* Responsável */}
                      <td className="p-3 text-slate-700 dark:text-slate-300">
                        <div className="flex items-center gap-1 text-[11px] font-medium">
                          <User size={12} className="text-slate-400" />
                          {m.responsavel}
                        </div>
                        {m.observacao && (
                          <div className="text-[10px] text-slate-400 italic mt-0.5">
                            "{m.observacao}"
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé Oficial de Paginação */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Mostrando {filteredMovs.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredMovs.length)} de {filteredMovs.length} registros
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                title="Página Anterior"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="text-[11px] px-2 font-bold text-indigo-600 dark:text-indigo-400">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                title="Próxima Página"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Batch Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-between gap-4 max-w-2xl w-[92%] animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-mono font-bold text-xs">
              {selectedIds.length}
            </span>
            <div>
              <div className="text-xs font-black uppercase tracking-wide">
                {selectedIds.length} {selectedIds.length === 1 ? 'Movimentação Selecionada' : 'Movimentações Selecionadas'}
              </div>
              {singleSelectedMov && (
                <div className="text-[11px] text-slate-400 font-mono">
                  {singleSelectedMov.codigoRua} • Lote: {singleSelectedMov.lote} ({singleSelectedMov.tipo})
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsBatchDeleteModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-rose-600/20"
              title="Excluir movimentações selecionadas"
            >
              <Trash2 size={13} />
              <span>Excluir</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
              title="Desmarcar todas"
            >
              <span className="text-xs font-bold">✕</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão em Lote */}
      <ConfirmDeleteModal
        isOpen={isBatchDeleteModalOpen}
        onClose={() => setIsBatchDeleteModalOpen(false)}
        onConfirm={handleConfirmBatchDelete}
        title="Confirmar Exclusão de Movimentações"
        itemDescription={`${selectedIds.length} movimentação(ões) de carga selecionada(s)`}
        impactWarning="Os registros serão removidos do histórico de movimentações permanentemente."
      />

      {/* Modal de Lançamento de Nova Movimentação */}
      {isModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsModalOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 mb-4">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
                  Registrar Nova Movimentação de Café
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Lançamento no livro de controle de pátio e slotting de armazenagem.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Tipo de Movimentação */}
              <div className="grid grid-cols-3 gap-2">
                {(['Entrada', 'Saída', 'Transferência'] as TipoMovimentacao[]).map(tipo => (
                  <button
                    key={tipo}
                    type="button"
                    onClick={() => setFormData({ ...formData, tipo })}
                    className={`py-2.5 px-3 rounded-xl font-extrabold text-xs transition-all border ${
                      formData.tipo === tipo
                        ? tipo === 'Entrada'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : tipo === 'Saída'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {tipo}
                  </button>
                ))}
              </div>

              {/* Data e Hora */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data da Movimentação:
                  </label>
                  <input
                    type="date"
                    value={formData.data}
                    onChange={e => setFormData({ ...formData, data: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário:
                  </label>
                  <input
                    type="time"
                    value={formData.hora}
                    onChange={e => setFormData({ ...formData, hora: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                    required
                  />
                </div>
              </div>

              {/* Seleção de Rua / Posição */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Posição de Armazenagem (Rua / Bloco):
                </label>
                <select
                  value={formData.codigoRua}
                  onChange={e => setFormData({ ...formData, codigoRua: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                  required
                >
                  {ruas.filter(r => r.tecnologia !== 'Apoio').map(r => (
                    <option key={r.id} value={r.codigo}>
                      {r.codigo} — {r.rua} ({r.setor} | Cap: {r.capacidadeUnidades} unid. | Ocupado: {r.unidadesOcupadas})
                    </option>
                  ))}
                </select>
              </div>

              {/* Lote e Tipo de Café */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Identificador do Lote:
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: LT-2026/045"
                    value={formData.lote}
                    onChange={e => setFormData({ ...formData, lote: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Padrão de Café:
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Arábica Fino Exportação"
                    value={formData.tipoCafe}
                    onChange={e => setFormData({ ...formData, tipoCafe: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>

              {/* Unidade e Quantidade */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Embalagem:
                  </label>
                  <select
                    value={formData.unidade}
                    onChange={e => setFormData({ ...formData, unidade: e.target.value as any })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                  >
                    <option value="Big Bag 1500kg">Big Bag (1.500 kg)</option>
                    <option value="Saca 60kg">Saca (60 kg)</option>
                    <option value="Saca 30kg">Saca Fracionada (30 kg)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Quantidade Movimentada:
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formData.quantidade}
                    onChange={e => setFormData({ ...formData, quantidade: Number(e.target.value) })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                    required
                  />
                </div>
              </div>

              {/* Origem e Destino */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Origem:
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Carreta Placa ABC-1234"
                    value={formData.origem}
                    onChange={e => setFormData({ ...formData, origem: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Destino:
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Bloco 2 / Moega 01"
                    value={formData.destino}
                    onChange={e => setFormData({ ...formData, destino: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                    required
                  />
                </div>
              </div>

              {/* Responsável e Observações */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Operador / Responsável:
                </label>
                <input
                  type="text"
                  placeholder="Nome do conferente ou operador"
                  value={formData.responsavel}
                  onChange={e => setFormData({ ...formData, responsavel: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Observações:
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Carga com umidade 11.8%, sacaria nova, sem avarias."
                  value={formData.observacao}
                  onChange={e => setFormData({ ...formData, observacao: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-md transition-colors cursor-pointer"
                >
                  Salvar Movimentação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
