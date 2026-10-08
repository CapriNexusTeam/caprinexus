import React, { useState, useMemo } from 'react';
import { NuvemIdeiaItem, IdeiaStatus } from '../../../types';
import { STATUS_CONFIG, SETORES_DISPONIVEIS, BENEFICIOS_DISPONIVEIS } from '../types';
import { 
  Search, 
  Filter, 
  LayoutGrid, 
  Table as TableIcon, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  XCircle, 
  Lightbulb, 
  Trash2, 
  SlidersHorizontal,
  Calendar,
  User,
  ShieldCheck,
  Plus,
  Copy,
  Check
} from 'lucide-react';
import { IdeiaAvaliacaoModal } from '../components/IdeiaAvaliacaoModal';
import { useNotify } from '../../../context/NotificationContext';

interface NuvemBancoIdeiasTabProps {
  ideias: NuvemIdeiaItem[];
  onUpdateIdeia: (id: string, updated: Partial<NuvemIdeiaItem>) => Promise<void>;
  onDeleteIdeia: (id: string) => Promise<void>;
  onNavigateToNova: () => void;
  canManage: boolean;
  currentUserName: string;
}

export const NuvemBancoIdeiasTab: React.FC<NuvemBancoIdeiasTabProps> = ({
  ideias,
  onUpdateIdeia,
  onDeleteIdeia,
  onNavigateToNova,
  canManage,
  currentUserName
}) => {
  const { notify } = useNotify();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('TODOS');
  const [selectedSetor, setSelectedSetor] = useState<string>('TODOS');
  const [selectedBeneficio, setSelectedBeneficio] = useState<string>('TODOS');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // Modal de Avaliação / Ação Tomada
  const [selectedIdeiaForEval, setSelectedIdeiaForEval] = useState<NuvemIdeiaItem | null>(null);

  const handleCopiarIdeia = async (item: NuvemIdeiaItem) => {
    try {
      const texto = `[${item.setor}] ${item.ideia}\nProblema: ${item.problema}`;
      await navigator.clipboard.writeText(texto);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2500);
      notify.success('Sugestão copiada para a área de transferência!');
    } catch (err) {
      console.error('Falha ao copiar ideia:', err);
      notify.error('Não foi possível copiar a sugestão.');
    }
  };

  // Filtros aplicados
  const filteredIdeias = useMemo(() => {
    return ideias.filter(item => {
      const matchesSearch = 
        !searchTerm.trim() ||
        item.problema.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.ideia.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.colaborador.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.setor.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.acaoTomada && item.acaoTomada.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesStatus = selectedStatus === 'TODOS' || item.status === selectedStatus;
      const matchesSetor = selectedSetor === 'TODOS' || item.setor === selectedSetor;
      const matchesBeneficio = selectedBeneficio === 'TODOS' || item.beneficioEsperado === selectedBeneficio;

      return matchesSearch && matchesStatus && matchesSetor && matchesBeneficio;
    });
  }, [ideias, searchTerm, selectedStatus, selectedSetor, selectedBeneficio]);

  const handleSaveEvaluation = async (updated: Partial<NuvemIdeiaItem>) => {
    if (!selectedIdeiaForEval) return;
    await onUpdateIdeia(selectedIdeiaForEval.id, updated);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Barra Superior de Filtros e Controles */}
      <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          
          {/* Campo de Busca */}
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por problema, ideia, colaborador, ação tomada..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                Limpar
              </button>
            )}
          </div>

          {/* Botões de Ação e Alternador de Visão */}
          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-xl transition-colors ${
                  viewMode === 'cards' 
                    ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-xs' 
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
                title="Visualização em Cards"
              >
                <LayoutGrid size={18} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-xl transition-colors ${
                  viewMode === 'table' 
                    ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-xs' 
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
                title="Visualização em Tabela"
              >
                <TableIcon size={18} />
              </button>
            </div>

            <button
              type="button"
              onClick={onNavigateToNova}
              className="px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus size={16} />
              <span>Nova Ideia</span>
            </button>
          </div>

        </div>

        {/* Linha de Filtros por Chips e Selects */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          
          <div className="flex items-center gap-1 text-slate-400 font-bold uppercase tracking-wider text-[10px] mr-1">
            <Filter size={12} />
            <span>Status:</span>
          </div>

          {['TODOS', 'EM_ANALISE', 'APLICADA', 'EM_IMPLANTACAO', 'RECUSADA'].map(st => {
            const isSelected = selectedStatus === st;
            const label = st === 'TODOS' ? 'Todos' : STATUS_CONFIG[st as IdeiaStatus]?.label || st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStatus(st)}
                className={`px-3 py-1 rounded-full font-bold transition-all ${
                  isSelected 
                    ? 'bg-amber-500 text-slate-950 shadow-xs' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            );
          })}

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {/* Select Setor */}
            <select
              value={selectedSetor}
              onChange={(e) => setSelectedSetor(e.target.value)}
              className="px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500"
            >
              <option value="TODOS">Todos os Setores</option>
              {SETORES_DISPONIVEIS.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {/* Select Benefício */}
            <select
              value={selectedBeneficio}
              onChange={(e) => setSelectedBeneficio(e.target.value)}
              className="px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500"
            >
              <option value="TODOS">Todos os Benefícios</option>
              {BENEFICIOS_DISPONIVEIS.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

        </div>

      </div>

      {/* Exibição dos Itens Filtrados */}
      {filteredIdeias.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white/60 dark:bg-slate-900/60 backdrop-blur-md border border-dashed border-slate-300 dark:border-slate-800 space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <Lightbulb size={28} />
          </div>
          <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
            Nenhuma ideia encontrada
          </h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Não há registros correspondentes aos filtros selecionados. Tente limpar os filtros ou registre uma nova sugestão.
          </p>
          <button
            type="button"
            onClick={onNavigateToNova}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase tracking-wider"
          >
            Registrar Primeira Ideia
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        
        /* MODO CARDS */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredIdeias.map(item => {
            const stConfig = STATUS_CONFIG[item.status] || STATUS_CONFIG.EM_ANALISE;
            return (
              <div
                key={item.id}
                className="p-6 rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-amber-500/40 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3.5">
                  
                  {/* Cabeçalho do Card: Setor, Benefício e Badge de Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <span className="inline-block text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-lg">
                        {item.setor}
                      </span>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {item.beneficioEsperado}
                      </p>
                    </div>

                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border ${stConfig.bg} ${stConfig.text} ${stConfig.border}`}>
                      {item.status === 'APLICADA' && <CheckCircle2 size={13} />}
                      {item.status === 'EM_ANALISE' && <Clock size={13} />}
                      {item.status === 'EM_IMPLANTACAO' && <AlertCircle size={13} />}
                      {item.status === 'RECUSADA' && <XCircle size={13} />}
                      <span>{stConfig.label}</span>
                    </span>
                  </div>

                  {/* Problema Identificado */}
                  <div className="p-3.5 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40 space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <span>Problema / Oportunidade</span>
                    </span>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                      {item.problema}
                    </p>
                  </div>

                  {/* Ideia Proposta */}
                  <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <Lightbulb size={12} />
                        <span>Ideia / Solução Sugerida</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopiarIdeia(item)}
                        className={`p-1 rounded-lg border transition cursor-pointer ${
                          copiedId === item.id
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                            : 'bg-white/80 dark:bg-slate-800 text-slate-500 hover:text-amber-600 dark:hover:text-amber-400 border-slate-200/80 dark:border-slate-700'
                        }`}
                        title="Copiar sugestão com 1 clique"
                      >
                        {copiedId === item.id ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                      </button>
                    </div>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-relaxed">
                      {item.ideia}
                    </p>
                  </div>

                  {/* O que foi feito / Ação Tomada (se preenchido) */}
                  {item.acaoTomada && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1">
                        <ShieldCheck size={12} className="text-emerald-500" />
                        <span>O que foi feito / Ação da Gestão:</span>
                      </span>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {item.acaoTomada}
                      </p>
                      <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500 border-t border-slate-200/50 dark:border-slate-700/50">
                        <span>Resp: <strong className="text-slate-700 dark:text-slate-300">{item.responsavelAcao || 'Operações'}</strong></span>
                        {item.dataAplicacao && (
                          <span>Data da Ação: <strong className="text-slate-700 dark:text-slate-300">{item.dataAplicacao.split('-').reverse().join('/')}</strong></span>
                        )}
                      </div>
                    </div>
                  )}

                </div>

                {/* Rodapé do Card: Autor, Data e Ações */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 font-bold">
                      <User size={13} className="text-slate-400" />
                      <span>{item.colaborador}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar size={12} />
                      <span>{item.data.split('-').reverse().join('/')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopiarIdeia(item)}
                      className={`p-1.5 rounded-xl border transition cursor-pointer ${
                        copiedId === item.id
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-amber-600 dark:hover:text-amber-400 border-slate-200/80 dark:border-slate-700'
                      }`}
                      title="Copiar sugestão com 1 clique"
                    >
                      {copiedId === item.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                    </button>

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setSelectedIdeiaForEval(item)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-slate-950 dark:hover:bg-amber-500 dark:hover:text-slate-950 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all cursor-pointer shadow-xs"
                      >
                        Avaliar / Ação
                      </button>
                    )}

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Deseja realmente excluir esta ideia?')) {
                            onDeleteIdeia(item.id);
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        title="Excluir Ideia"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>

              </div>
            );
          })}
        </div>

      ) : (

        /* MODO TABELA */
        <div className="rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-4">Data</th>
                  <th className="p-4">Colaborador</th>
                  <th className="p-4">Setor</th>
                  <th className="p-4">Problema & Solução</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">O Que Foi Feito</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredIdeias.map(item => {
                  const stConfig = STATUS_CONFIG[item.status] || STATUS_CONFIG.EM_ANALISE;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-4 whitespace-nowrap text-slate-500">
                        {item.data.split('-').reverse().join('/')}
                      </td>
                      <td className="p-4 whitespace-nowrap font-bold text-slate-900 dark:text-slate-100">
                        {item.colaborador}
                      </td>
                      <td className="p-4 whitespace-nowrap text-amber-600 dark:text-amber-400 font-semibold">
                        {item.setor}
                      </td>
                      <td className="p-4 max-w-xs space-y-1">
                        <p className="text-slate-500 line-clamp-1">
                          <strong className="text-rose-500">P:</strong> {item.problema}
                        </p>
                        <p className="text-slate-800 dark:text-slate-200 font-medium line-clamp-1">
                          <strong className="text-amber-500">I:</strong> {item.ideia}
                        </p>
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border ${stConfig.bg} ${stConfig.text} ${stConfig.border}`}>
                          {stConfig.label}
                        </span>
                      </td>
                      <td className="p-4 max-w-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.acaoTomada || '-'}
                      </td>
                      <td className="p-4 whitespace-nowrap text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => handleCopiarIdeia(item)}
                          className="p-1.5 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-800 rounded-lg transition-colors inline-flex items-center cursor-pointer"
                          title="Copiar sugestão com 1 clique"
                        >
                          {copiedId === item.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => setSelectedIdeiaForEval(item)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-[11px] uppercase tracking-wider"
                          >
                            Avaliar
                          </button>
                        )}
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Excluir esta ideia?')) onDeleteIdeia(item.id);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            title="Excluir"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      )}

      {/* Modal de Avaliação Gerencial */}
      {selectedIdeiaForEval && (
        <IdeiaAvaliacaoModal
          isOpen={!!selectedIdeiaForEval}
          onClose={() => setSelectedIdeiaForEval(null)}
          ideia={selectedIdeiaForEval}
          onSave={handleSaveEvaluation}
          currentUserName={currentUserName}
        />
      )}

    </div>
  );
};
