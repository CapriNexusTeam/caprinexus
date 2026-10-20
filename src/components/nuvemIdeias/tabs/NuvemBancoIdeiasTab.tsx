import React, { useState, useMemo } from 'react';
import { NuvemIdeiaItem } from '../../../types';
import { STATUS_CONFIG, normalizarStatusIdeia } from '../types';
import { 
  Search, 
  Filter, 
  LayoutGrid, 
  Table as TableIcon, 
  Lightbulb, 
  Trash2, 
  SlidersHorizontal,
  Calendar,
  User,
  Building2,
  Sparkles,
  Plus,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  FileSpreadsheet
} from 'lucide-react';
import { NuvemIdeiaDetalhesModal } from '../components/NuvemIdeiaDetalhesModal';
import { useNotify } from '../../../context/NotificationContext';

interface NuvemBancoIdeiasTabProps {
  ideias: NuvemIdeiaItem[];
  onUpdateIdeia: (id: string, updated: Partial<NuvemIdeiaItem>) => Promise<void>;
  onDeleteIdeia: (id: string) => Promise<void>;
  onOpenNovaModal: () => void;
  canManage: boolean;
  currentUserName: string;
}

export const NuvemBancoIdeiasTab: React.FC<NuvemBancoIdeiasTabProps> = ({
  ideias,
  onUpdateIdeia,
  onDeleteIdeia,
  onOpenNovaModal,
  canManage,
  currentUserName
}) => {
  const { notify } = useNotify();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('TODOS');
  const [selectedSetor, setSelectedSetor] = useState<string>('TODOS');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  
  // Modal de Detalhes da Ideia
  const [selectedIdeiaForDetail, setSelectedIdeiaForDetail] = useState<NuvemIdeiaItem | null>(null);

  // Setores únicos derivados da base de dados
  const availableSetores = useMemo(() => {
    const set = new Set<string>();
    ideias.forEach(i => {
      if (i.setor) set.add(i.setor);
    });
    return Array.from(set).sort();
  }, [ideias]);

  // Lista Filtrada
  const filteredIdeias = useMemo(() => {
    return ideias.filter(item => {
      const st = normalizarStatusIdeia(item.status);

      const matchesSearch = 
        !searchTerm.trim() ||
        item.problema.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.ideia.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.colaborador.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.setor.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.acaoTomada && item.acaoTomada.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesStatus = selectedStatus === 'TODOS' || st === selectedStatus;
      const matchesSetor = selectedSetor === 'TODOS' || item.setor === selectedSetor;

      return matchesSearch && matchesStatus && matchesSetor;
    }).sort((a, b) => b.data.localeCompare(a.data));
  }, [ideias, searchTerm, selectedStatus, selectedSetor]);

  const handleUpdateStatus = async (
    id: string, 
    newStatus: string, 
    observacoes?: string, 
    responsavel?: string
  ) => {
    await onUpdateIdeia(id, {
      status: newStatus as any,
      acaoTomada: observacoes,
      responsavelAcao: responsavel,
      updatedAt: new Date().toISOString()
    });
    // Atualiza modal se estiver aberto com esse item
    if (selectedIdeiaForDetail && selectedIdeiaForDetail.id === id) {
      setSelectedIdeiaForDetail(prev => prev ? ({
        ...prev,
        status: newStatus as any,
        acaoTomada: observacoes,
        responsavelAcao: responsavel
      }) : null);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      
      {/* Barra de Filtros e Controles */}
      <div className="p-4 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
        
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          
          {/* Campo de Busca */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 text-slate-400" size={16} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por colaborador, setor, ideia ou problema..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          {/* Filtro de Setor */}
          <div className="flex items-center gap-2">
            <select
              value={selectedSetor}
              onChange={(e) => setSelectedSetor(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-semibold focus:ring-2 focus:ring-amber-500 cursor-pointer"
            >
              <option value="TODOS">Todos os Setores</option>
              {availableSetores.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {/* Alternador de Modo de Visualização: Tabela vs Cards */}
            <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-xl transition cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-900 text-amber-500 shadow-xs'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
                title="Modo Tabela Estruturada"
              >
                <TableIcon size={16} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-xl transition cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-amber-500 shadow-xs'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
                title="Modo Cards"
              >
                <LayoutGrid size={16} />
              </button>
            </div>
          </div>

        </div>

        {/* Filtros de Status Padronizados */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin text-xs">
          <button
            type="button"
            onClick={() => setSelectedStatus('TODOS')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap ${
              selectedStatus === 'TODOS'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Todos ({ideias.length})
          </button>

          {(['NOVA', 'EM_ANALISE', 'APROVADA', 'EM_IMPLANTACAO', 'IMPLEMENTADA', 'NAO_APROVADA'] as const).map(st => {
            const count = ideias.filter(i => normalizarStatusIdeia(i.status) === st).length;
            const cfg = STATUS_CONFIG[st];
            const isSel = selectedStatus === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStatus(st)}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 border ${
                  isSel 
                    ? `${cfg.badgeBg} ${cfg.badgeText} ${cfg.badgeBorder} ring-2 ring-amber-500/20`
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>{cfg.label}</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/10 dark:bg-white/10">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

      </div>

      {/* Exibição dos Registros: Tabela ou Cards */}
      {filteredIdeias.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white/60 dark:bg-slate-900/60 backdrop-blur-md border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <Lightbulb size={28} />
          </div>
          <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
            Nenhuma ideia encontrada
          </h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Não há registros correspondentes aos filtros selecionados. Tente ajustar os termos da busca.
          </p>
          <button
            type="button"
            onClick={onOpenNovaModal}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer"
          >
            Registrar Nova Ideia
          </button>
        </div>
      ) : viewMode === 'table' ? (
        
        /* MODO TABELA PADRÃO GLOBAL: Grade Completa, Linhas Verticais e Horizontais, Cabeçalho Fixo e Scroll Fino */
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto max-h-[540px] overflow-y-auto overscroll-contain scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
            <table className="w-full text-left text-xs border-collapse table-fixed min-w-[960px]">
              <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-950 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 shadow-xs">
                <tr className="text-slate-700 dark:text-slate-300 font-black uppercase text-[10px] tracking-wider divide-x divide-slate-200 dark:divide-slate-800">
                  <th className="py-3 px-3.5 w-24 text-center">Data</th>
                  <th className="py-3 px-3.5 w-[20%] text-center">Colaborador</th>
                  <th className="py-3 px-3.5 w-[16%] text-center">Setor</th>
                  <th className="py-3 px-3.5 w-[32%] text-center">Problema e Ideia</th>
                  <th className="py-3 px-3.5 w-32 text-center">Status</th>
                  <th className="py-3 px-3.5 w-24 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredIdeias.map(item => {
                  const st = normalizarStatusIdeia(item.status);
                  const cfg = STATUS_CONFIG[st] || STATUS_CONFIG.NOVA;
                  const dataFormatada = item.data.includes('-')
                    ? item.data.split('-').reverse().join('/')
                    : item.data;

                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedIdeiaForDetail(item)}
                      className="hover:bg-amber-50/40 dark:hover:bg-slate-800/50 transition-colors cursor-pointer divide-x divide-slate-200 dark:divide-slate-800"
                    >
                      {/* Data */}
                      <td className="py-2.5 px-3.5 text-center font-mono font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {dataFormatada}
                      </td>

                      {/* Colaborador */}
                      <td className="py-2.5 px-3.5 font-bold text-slate-900 dark:text-slate-100 truncate" title={item.colaborador}>
                        {item.colaborador}
                      </td>

                      {/* Setor */}
                      <td className="py-2.5 px-3.5 text-amber-600 dark:text-amber-400 font-semibold truncate" title={item.setor}>
                        {item.setor}
                      </td>

                      {/* Problema e Ideia */}
                      <td className="py-2.5 px-3.5 space-y-1">
                        <p className="text-slate-700 dark:text-slate-300 font-medium line-clamp-1" title={item.ideia}>
                          <strong className="text-amber-600 dark:text-amber-400 font-bold">Ideia:</strong> {item.ideia}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400 text-[11px] line-clamp-1" title={item.problema}>
                          <strong className="text-rose-500 font-semibold">Problema:</strong> {item.problema}
                        </p>
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${cfg.badgeBg} ${cfg.badgeText} ${cfg.badgeBorder}`}>
                          {cfg.label}
                        </span>
                      </td>

                      {/* Ações */}
                      <td className="py-2.5 px-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedIdeiaForDetail(item)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-slate-950 border border-amber-200 dark:border-amber-800 shadow-xs"
                            title="Abrir detalhes e gerenciar ideia"
                          >
                            <Eye size={13} />
                            <span>Detalhes</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Rodapé da Tabela */}
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>
              Total no Banco: <strong>{filteredIdeias.length}</strong> de <strong>{ideias.length}</strong> ideias
            </span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Clique em qualquer linha para abrir a central completa da ideia
            </span>
          </div>
        </div>

      ) : (

        /* MODO CARDS */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredIdeias.map(item => {
            const st = normalizarStatusIdeia(item.status);
            const cfg = STATUS_CONFIG[st] || STATUS_CONFIG.NOVA;
            const dataFormatada = item.data.includes('-')
              ? item.data.split('-').reverse().join('/')
              : item.data;

            return (
              <div
                key={item.id}
                onClick={() => setSelectedIdeiaForDetail(item)}
                className="p-5 rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-amber-500/50 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-400">{dataFormatada}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${cfg.badgeBg} ${cfg.badgeText} ${cfg.badgeBorder}`}>
                      {cfg.label}
                    </span>
                  </div>

                  <div>
                    <h5 className="font-bold text-slate-900 dark:text-slate-100 text-sm line-clamp-2">
                      {item.ideia}
                    </h5>
                    <p className="text-slate-500 text-xs line-clamp-2 mt-1">
                      {item.problema}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-semibold truncate max-w-[200px]">
                    <User size={13} className="text-amber-500 shrink-0" />
                    <span className="truncate">{item.colaborador}</span>
                  </div>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold text-[11px]">
                    {item.setor}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

      )}

      {/* Modal Centralizado de Detalhes da Ideia */}
      {selectedIdeiaForDetail && (
        <NuvemIdeiaDetalhesModal
          isOpen={!!selectedIdeiaForDetail}
          onClose={() => setSelectedIdeiaForDetail(null)}
          ideia={selectedIdeiaForDetail}
          onUpdateStatus={handleUpdateStatus}
          onDeleteIdeia={onDeleteIdeia}
          canManage={canManage}
          currentUserName={currentUserName}
        />
      )}

    </div>
  );
};
