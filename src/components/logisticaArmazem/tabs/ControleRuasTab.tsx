import React, { useState, useMemo } from 'react';
import {
  ParametrosConfig,
  RuaArmazem,
  RuaCalculada,
  SetorArmazem,
  StatusOcupacao,
  TecnologiaArmazenagem
} from '../types';
import { calcularRua } from '../calculations';
import { SETOR_COLORS } from '../constants';
import {
  Search,
  Filter,
  Download,
  RotateCcw,
  Edit2,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Layers
} from 'lucide-react';

interface ControleRuasTabProps {
  ruas: RuaArmazem[];
  config: ParametrosConfig;
  onUpdateRua: (updatedRua: RuaArmazem) => void;
  onBatchUpdateRuas: (updatedRuas: RuaArmazem[]) => void;
  onResetAllRuas: () => void;
}

export const ControleRuasTab: React.FC<ControleRuasTabProps> = ({
  ruas,
  config,
  onUpdateRua,
  onBatchUpdateRuas,
  onResetAllRuas
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSetor, setSelectedSetor] = useState<SetorArmazem | 'TODOS'>('TODOS');
  const [selectedTecnologia, setSelectedTecnologia] = useState<TecnologiaArmazenagem | 'TODOS'>('TODOS');
  const [selectedStatus, setSelectedStatus] = useState<StatusOcupacao | 'TODOS'>('TODOS');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 30;

  // Selection state for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [editingRua, setEditingRua] = useState<RuaCalculada | null>(null);
  const [inputOcupadas, setInputOcupadas] = useState<number>(0);
  const [inputLote, setInputLote] = useState('');
  const [inputTipoCafe, setInputTipoCafe] = useState('');
  const [inputObs, setInputObs] = useState('');

  // Calcular todas as ruas
  const ruasCalculadas = useMemo(() => {
    return ruas.map(r => calcularRua(r, config));
  }, [ruas, config]);

  // Filtros combinados
  const filteredRuas = useMemo(() => {
    return ruasCalculadas.filter(r => {
      if (selectedSetor !== 'TODOS' && r.setor !== selectedSetor) return false;
      if (selectedTecnologia !== 'TODOS' && r.tecnologia !== selectedTecnologia) return false;
      if (selectedStatus !== 'TODOS' && r.status !== selectedStatus) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchCodigo = r.codigo.toLowerCase().includes(term);
        const matchRua = r.rua.toLowerCase().includes(term);
        const matchBloco = r.blocoFaixa.toLowerCase().includes(term);
        const matchLote = (r.loteAtual || '').toLowerCase().includes(term);
        const matchCafe = (r.tipoCafe || '').toLowerCase().includes(term);
        if (!matchCodigo && !matchRua && !matchBloco && !matchLote && !matchCafe) return false;
      }
      return true;
    });
  }, [ruasCalculadas, selectedSetor, selectedTecnologia, selectedStatus, searchTerm]);

  // Paginação
  const totalPages = Math.ceil(filteredRuas.length / itemsPerPage) || 1;
  const paginatedRuas = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRuas.slice(start, start + itemsPerPage);
  }, [filteredRuas, currentPage, itemsPerPage]);

  const isAllSelected = paginatedRuas.length > 0 && paginatedRuas.every(r => selectedIds.includes(r.id));
  const isSomeSelected = paginatedRuas.some(r => selectedIds.includes(r.id)) && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedRuas.map(r => r.id));
    }
  };

  const handleToggleSelectRow = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const singleSelectedRua = useMemo(() => {
    if (selectedIds.length === 1) {
      return ruasCalculadas.find(r => r.id === selectedIds[0]);
    }
    return null;
  }, [selectedIds, ruasCalculadas]);

  const handleBatchResetSelected = () => {
    if (window.confirm(`Deseja zerar a ocupação das ${selectedIds.length} ruas selecionadas?`)) {
      const updated = ruas.map(r => {
        if (selectedIds.includes(r.id)) {
          return { ...r, unidadesOcupadas: 0, loteAtual: undefined, tipoCafe: undefined };
        }
        return r;
      });
      onBatchUpdateRuas(updated);
      setSelectedIds([]);
    }
  };

  const handleOpenEdit = (rua: RuaCalculada) => {
    setEditingRua(rua);
    setInputOcupadas(rua.unidadesOcupadas);
    setInputLote(rua.loteAtual || '');
    setInputTipoCafe(rua.tipoCafe || '');
    setInputObs(rua.observacao || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRua) return;
    const updated: RuaArmazem = {
      ...editingRua,
      unidadesOcupadas: Math.max(0, Number(inputOcupadas)),
      loteAtual: inputLote.trim() || undefined,
      tipoCafe: inputTipoCafe.trim() || undefined,
      observacao: inputObs.trim() || undefined
    };
    onUpdateRua(updated);
    setEditingRua(null);
  };

  const handleQuickInlineChange = (rua: RuaCalculada, val: number) => {
    const safeVal = Math.max(0, Math.min(rua.capacidadeUnidades, val));
    onUpdateRua({
      ...rua,
      unidadesOcupadas: safeVal
    });
  };

  const handleFillSampleOccupancy = () => {
    if (window.confirm('Deseja preencher uma simulação de ocupação realista (distribuindo cafés em lotes de estoque, recebimento e exportação)?')) {
      const sampleRuas = ruas.map((r, idx) => {
        if (r.tecnologia === 'Apoio') return { ...r, unidadesOcupadas: 0 };
        // Gerar uma taxa realista de ocupação em ~30% a 70% das ruas
        if (idx % 3 === 0) {
          const ocup = Math.round(r.capacidadeUnidades * 0.85); // 85%
          return {
            ...r,
            unidadesOcupadas: ocup,
            loteAtual: `LT-${202600 + idx}`,
            tipoCafe: r.setor === 'Café Certificado' ? 'Café Orgânico / Rainforest' : 'Arábica Bebida Dura Padrão'
          };
        } else if (idx % 5 === 0) {
          const ocup = Math.round(r.capacidadeUnidades * 0.5);
          return {
            ...r,
            unidadesOcupadas: ocup,
            loteAtual: `LT-${202650 + idx}`,
            tipoCafe: 'Arábica Fino Exportação'
          };
        }
        return { ...r, unidadesOcupadas: 0, loteAtual: undefined, tipoCafe: undefined };
      });
      onBatchUpdateRuas(sampleRuas);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'Código',
      'Macroárea',
      'Setor',
      'Bloco/Faixa',
      'Rua',
      'Tecnologia',
      'Quadrados',
      'Unid/Quadrado',
      'Capacidade Unid',
      'Unid Ocupadas',
      'Unid Livres',
      'Capacidade (t)',
      'Peso Ocupado (t)',
      '% Ocupação',
      'Status',
      'Lote Atual',
      'Tipo de Café',
      'Observação'
    ];

    const rows = ruasCalculadas.map(r => [
      r.codigo,
      r.macroarea,
      r.setor,
      r.blocoFaixa,
      r.rua,
      r.tecnologia,
      r.quadrados,
      r.unidPorQuadrado,
      r.capacidadeUnidades,
      r.unidadesOcupadas,
      r.unidadesLivres,
      r.capacidadeTon,
      r.pesoOcupadoTon,
      `${r.ocupacaoPercent}%`,
      r.status,
      r.loteAtual || '',
      r.tipoCafe || '',
      r.observacao || ''
    ]);

    const csvContent = [headers.join(';'), ...rows.map(row => row.map(v => `"${v}"`).join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `controle_ruas_armazem_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header com Ações e Resumo de Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Controle de Ruas (255 Posições de Armazenagem)
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
              {filteredRuas.length} posições filtradas
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Cadastro mestre de slotting. A coluna <strong>Unidades Ocupadas</strong> é o motor de cálculo em tempo real do armazém.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleFillSampleOccupancy}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <Sparkles size={14} />
            Simular Ocupação Demo
          </button>

          <button
            onClick={onResetAllRuas}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
            Zerar Ocupação (Limpar)
          </button>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Download size={14} />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        {/* Busca Textual */}
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por código, rua, lote..."
            value={searchTerm}
            onChange={e => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        {/* Filtro por Setor */}
        <div>
          <select
            value={selectedSetor}
            onChange={e => {
              setSelectedSetor(e.target.value as any);
              setCurrentPage(1);
            }}
            className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 outline-none"
          >
            <option value="TODOS">Todos os Setores (10 zonas)</option>
            <option value="Mercado Interno">Mercado Interno (Ruas A-H)</option>
            <option value="Exportação">Exportação (Ruas I-Z)</option>
            <option value="Estoque">Estoque (Blocos 1 e 2)</option>
            <option value="Recebimento">Recebimento (Bloco 2 / Pátio)</option>
            <option value="Café Certificado">Café Certificado (Ruas 170-199)</option>
            <option value="Rebenefício">Rebenefício / Semiacabado</option>
            <option value="Expedição">Expedição (Docas)</option>
            <option value="Pulmão">Pulmão de Moega</option>
            <option value="Não Conformidade">Não Conformidade (Quarentena)</option>
            <option value="Embalagem">Embalagem (Apoio E01-E09)</option>
          </select>
        </div>

        {/* Filtro por Tecnologia */}
        <div>
          <select
            value={selectedTecnologia}
            onChange={e => {
              setSelectedTecnologia(e.target.value as any);
              setCurrentPage(1);
            }}
            className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 outline-none"
          >
            <option value="TODOS">Todas as Tecnologias</option>
            <option value="Bag">Big Bag (3 bags / quadrado)</option>
            <option value="Pallet">Palletizado (Sacas)</option>
            <option value="Apoio">Apoio Operacional / Sem Café</option>
          </select>
        </div>

        {/* Filtro por Status */}
        <div>
          <select
            value={selectedStatus}
            onChange={e => {
              setSelectedStatus(e.target.value as any);
              setCurrentPage(1);
            }}
            className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 outline-none"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="Vazio">Vazio (0% ocupado)</option>
            <option value="Normal">Normal (&lt; 80%)</option>
            <option value="Atenção">Atenção (80% a 94%)</option>
            <option value="Crítico">Crítico (≥ 95%)</option>
          </select>
        </div>
      </div>

      {/* Tabela Mestre das Ruas */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white font-bold uppercase tracking-wider text-[10px]">
                <th className="p-3 w-12 text-center">
                  <input 
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={handleToggleSelectAll}
                    disabled={paginatedRuas.length === 0}
                    className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                  />
                </th>
                <th className="p-3">Código</th>
                <th className="p-3">Setor / Posição</th>
                <th className="p-3 text-center">Tecnologia</th>
                <th className="p-3 text-right">Capacidade</th>
                <th className="p-3 text-center bg-amber-950/40 text-amber-300 font-black">
                  Ocupadas
                </th>
                <th className="p-3 text-right">Livres</th>
                <th className="p-3 text-right">Cap. (t)</th>
                <th className="p-3 text-right">Peso (t)</th>
                <th className="p-3 text-center">% Ocup.</th>
                <th className="p-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedRuas.length === 0 ? (
                <tr>
                  <td colSpan={12} className="p-8 text-center text-slate-400 font-semibold">
                    Nenhuma rua encontrada.
                  </td>
                </tr>
              ) : (
                paginatedRuas.map(rua => {
                  const isSelected = selectedIds.includes(rua.id);
                  return (
                    <tr
                      key={rua.id}
                      onClick={() => handleToggleSelectRow(rua.id)}
                      className={`cursor-pointer transition-colors select-none ${
                        isSelected ? 'bg-amber-500/10 dark:bg-amber-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="p-3 text-center" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(rua.id)}
                          className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                        />
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          {rua.codigo}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="font-bold">{rua.setor}</div>
                        <div className="text-[10px] text-slate-500">{rua.blocoFaixa} • {rua.rua}</div>
                      </td>
                      <td className="p-3 text-center">{rua.tecnologia}</td>
                      <td className="p-3 text-right">{rua.capacidadeUnidades}</td>
                      <td className="p-3 text-center font-black text-amber-600 dark:text-amber-400" onClick={e => e.stopPropagation()}>
                        {rua.tecnologia !== 'Apoio' ? (
                          <input
                            type="number"
                            value={rua.unidadesOcupadas}
                            onChange={e => handleQuickInlineChange(rua, Number(e.target.value))}
                            className="w-12 text-center bg-transparent border-b border-amber-500 outline-none"
                          />
                        ) : '-'}
                      </td>
                      <td className="p-3 text-right text-emerald-600 font-bold">{rua.unidadesLivres}</td>
                      <td className="p-3 text-right">{rua.capacidadeTon}t</td>
                      <td className="p-3 text-right font-bold">{rua.pesoOcupadoTon}t</td>
                      <td className="p-3 text-center font-bold">{rua.ocupacaoPercent}%</td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-1 rounded-full text-[9px] font-bold ${
                          rua.status === 'Crítico' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {rua.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700 flex items-center justify-between gap-4 max-w-2xl w-[92%]">
          <div className="flex items-center gap-3">
            <div className="text-xs font-black uppercase">{selectedIds.length} Posições Selecionadas</div>
          </div>
          <div className="flex items-center gap-2">
            {singleSelectedRua && (
              <button onClick={() => handleOpenEdit(singleSelectedRua)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs">
                Editar
              </button>
            )}
            <button onClick={handleBatchResetSelected} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs">
              Zerar Seleção
            </button>
            <button onClick={() => setSelectedIds([])} className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs">✕</button>
          </div>
        </div>
      )}

      {editingRua && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setEditingRua(null)}>
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl p-6" onClick={e => e.stopPropagation()}>
            <h4 className="text-base font-black mb-4">Editar {editingRua.codigo}</h4>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <input type="number" value={inputOcupadas} onChange={e => setInputOcupadas(Number(e.target.value))} className="w-full p-2 border rounded-xl" />
              <input type="text" value={inputLote} onChange={e => setInputLote(e.target.value)} className="w-full p-2 border rounded-xl" placeholder="Lote" />
              <button type="submit" className="w-full py-2 bg-indigo-600 text-white rounded-xl font-bold">Salvar</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
