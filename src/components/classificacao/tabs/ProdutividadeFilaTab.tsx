import React, { useState, useMemo } from 'react';
import { GuiaRebeneficio, ProducaoApontamento } from '../types';
import { formatarDataBr, getHojeStr } from '../calculations';
import { 
  TrendingUp, 
  Calendar, 
  Layers, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  Award, 
  Clock, 
  X, 
  Save, 
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface ProdutividadeFilaTabProps {
  guias: GuiaRebeneficio[];
  apontamentos: ProducaoApontamento[];
  onAddApontamento: (apontamento: Omit<ProducaoApontamento, 'id'>) => void;
  onUpdateApontamento: (apontamento: ProducaoApontamento) => void;
  onDeleteApontamento: (id: string) => void;
  currentUser?: string;
}

export const ProdutividadeFilaTab: React.FC<ProdutividadeFilaTabProps> = ({
  guias,
  apontamentos,
  onAddApontamento,
  onUpdateApontamento,
  onDeleteApontamento,
  currentUser = 'Operador'
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProducaoApontamento | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 30;

  // Estado do Formulário Modal
  const [formData, setFormData] = useState({
    data: getHojeStr(),
    guiaRef: '',
    depositante: '',
    sacasProduzidas: 0,
    observacoes: ''
  });

  // Abre modal para novo apontamento
  const handleOpenNew = () => {
    setEditingItem(null);
    setFormData({
      data: getHojeStr(),
      guiaRef: '',
      depositante: '',
      sacasProduzidas: 0,
      observacoes: ''
    });
    setIsModalOpen(true);
  };

  // Abre modal para edição
  const handleOpenEdit = (item: ProducaoApontamento) => {
    setEditingItem(item);
    setFormData({
      data: item.data || getHojeStr(),
      guiaRef: item.guiaRef || '',
      depositante: item.depositante || '',
      sacasProduzidas: item.sacasProduzidas || 0,
      observacoes: item.observacoes || ''
    });
    setIsModalOpen(true);
  };

  // Ao selecionar uma guia no dropdown, preenche automaticamente o Depositante
  const handleGuiaChange = (numeroGuia: string) => {
    const selected = guias.find(g => g.numeroGuia.trim().toUpperCase() === numeroGuia.trim().toUpperCase());
    setFormData(prev => ({
      ...prev,
      guiaRef: numeroGuia,
      depositante: selected ? selected.depositante : prev.depositante
    }));
  };

  // Submit do formulário
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.sacasProduzidas || formData.sacasProduzidas <= 0) {
      alert('Informe uma quantidade válida de sacas produzidas.');
      return;
    }

    if (editingItem) {
      onUpdateApontamento({
        ...editingItem,
        ...formData
      });
    } else {
      onAddApontamento({
        ...formData,
        criadoEm: new Date().toISOString(),
        criadoPor: currentUser
      });
    }

    setIsModalOpen(false);
    setEditingItem(null);
  };

  // Filtro de apontamentos
  const filteredApontamentos = useMemo(() => {
    return apontamentos.filter(item => {
      const matchSearch =
        (item.guiaRef && item.guiaRef.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.depositante && item.depositante.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.observacoes && item.observacoes.toLowerCase().includes(searchTerm.toLowerCase()));

      return matchSearch;
    }).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  }, [apontamentos, searchTerm]);

  // Paginação dos apontamentos (30 itens por página)
  const totalPages = Math.ceil(filteredApontamentos.length / pageSize) || 1;
  const paginatedApontamentos = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredApontamentos.slice(start, start + pageSize);
  }, [filteredApontamentos, currentPage]);

  // Cálculos de Indicadores de Produtividade Diária
  const metricas = useMemo(() => {
    if (apontamentos.length === 0) {
      return {
        mediaDiaria: 0,
        totalSacas: 0,
        diasComRegistro: 0,
        maiorProducaoDia: 0
      };
    }

    // Agrupa sacas por dia calendário
    const sacasPorDia = new Map<string, number>();
    let totalSacas = 0;

    apontamentos.forEach(item => {
      const qtd = Number(item.sacasProduzidas) || 0;
      totalSacas += qtd;
      const dia = item.data;
      if (dia) {
        sacasPorDia.set(dia, (sacasPorDia.get(dia) || 0) + qtd);
      }
    });

    const diasDistintos = sacasPorDia.size || 1;
    const mediaDiaria = Math.round(totalSacas / diasDistintos);

    let maiorProducaoDia = 0;
    sacasPorDia.forEach(val => {
      if (val > maiorProducaoDia) maiorProducaoDia = val;
    });

    return {
      mediaDiaria,
      totalSacas,
      diasComRegistro: diasDistintos,
      maiorProducaoDia
    };
  }, [apontamentos]);

  return (
    <div className="space-y-6">
      {/* Cards de Métricas e Indicadores de Produtividade */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Média Diária Calculada */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-amber-200 dark:border-amber-900/50 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Média Diária Real
            </span>
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <TrendingUp size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl lg:text-3xl font-black text-slate-900 dark:text-slate-100 font-mono">
              {metricas.mediaDiaria.toLocaleString('pt-BR')}
            </span>
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
              sacas / dia
            </span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Baseado nos apontamentos diários registrados
          </p>
        </div>

        {/* Card 2: Total Produzido */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Maquinado
            </span>
            <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Layers size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl lg:text-3xl font-black text-slate-900 dark:text-slate-100 font-mono">
              {metricas.totalSacas.toLocaleString('pt-BR')}
            </span>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              sacas no período
            </span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Volume acumulado em rebenefício
          </p>
        </div>

        {/* Card 3: Dias com Produção */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Dias Apontados
            </span>
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Calendar size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl lg:text-3xl font-black text-slate-900 dark:text-slate-100 font-mono">
              {metricas.diasComRegistro}
            </span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              dias de operação
            </span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Dias com atividade de maquinação apontada
          </p>
        </div>

        {/* Card 4: Recorde Diário */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Pico de Produção Diária
            </span>
            <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <Award size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl lg:text-3xl font-black text-slate-900 dark:text-slate-100 font-mono">
              {metricas.maiorProducaoDia.toLocaleString('pt-BR')}
            </span>
            <span className="text-xs font-bold text-purple-600 dark:text-purple-400">
              sacas / dia
            </span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Maior volume registrado em um único dia
          </p>
        </div>
      </div>

      {/* Barra de Ações e Filtro */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-4">
        {/* Busca */}
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder="Buscar por guia, depositante ou observação..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        {/* Botão Novo Apontamento */}
        <button
          type="button"
          onClick={handleOpenNew}
          className="px-4 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white rounded-xl text-xs font-bold shadow-md shadow-amber-600/25 flex items-center gap-2 transition-all cursor-pointer"
        >
          <Plus size={15} />
          <span>Novo Apontamento de Produção</span>
        </button>
      </div>

      {/* Tabela de Apontamentos de Produção */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px]">
                <th className="py-3 px-4 text-center w-28">Data</th>
                <th className="py-3 px-4 text-center w-32">Nº Guia</th>
                <th className="py-3 px-4">Depositante</th>
                <th className="py-3 px-4 text-right w-36">Sacas Produzidas</th>
                <th className="py-3 px-4">Observações</th>
                <th className="py-3 px-4 text-center w-32">Lançado por</th>
                <th className="py-3 px-3 text-center w-20">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedApontamentos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Clock size={36} className="mx-auto mb-2 text-slate-400 dark:text-slate-600" />
                    <p className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                      Nenhum apontamento de produção diária encontrado.
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                      Clique em "Novo Apontamento de Produção" para registrar as sacas maquinadas no dia.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedApontamentos.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    {/* Data */}
                    <td className="py-3 px-4 text-center font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatarDataBr(item.data)}
                    </td>

                    {/* Nº Guia */}
                    <td className="py-3 px-4 text-center font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                      {item.guiaRef || '-'}
                    </td>

                    {/* Depositante */}
                    <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                      {item.depositante || '-'}
                    </td>

                    {/* Sacas Produzidas */}
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {Number(item.sacasProduzidas).toLocaleString('pt-BR')} sc
                    </td>

                    {/* Observações */}
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-[260px] truncate" title={item.observacoes}>
                      {item.observacoes || '-'}
                    </td>

                    {/* Usuário / Lançado por */}
                    <td className="py-3 px-4 text-center text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {item.criadoPor || 'Sistema'}
                    </td>

                    {/* Ações */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg transition-colors cursor-pointer"
                          title="Editar Apontamento"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Excluir apontamento de ${item.sacasProduzidas} sacas do dia ${formatarDataBr(item.data)}?`)) {
                              onDeleteApontamento(item.id);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                          title="Excluir Apontamento"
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

        {/* Rodapé e Paginação da Tabela de Produtividade */}
        <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-3">
          <span>
            Exibindo <strong>{paginatedApontamentos.length}</strong> de <strong>{filteredApontamentos.length}</strong> apontamentos
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
              >
                <ChevronLeft size={13} />
                <span>Anterior</span>
              </button>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Página {currentPage} de {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
              >
                <span>Próxima</span>
                <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Registro de Apontamento de Produção */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                {editingItem ? 'Editar Apontamento de Produção' : 'Novo Apontamento de Produção'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-4">
                {/* Data do Apontamento */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Data do Apontamento *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.data}
                    onChange={e => setFormData({ ...formData, data: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none font-mono"
                  />
                </div>

                {/* Seleção de Guia */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Guia Associada (Opcional)
                  </label>
                  <input
                    type="text"
                    list="produtividade-guias-list"
                    value={formData.guiaRef}
                    onChange={e => handleGuiaChange(e.target.value)}
                    placeholder="Selecione ou digite o número da guia..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 font-mono focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                  <datalist id="produtividade-guias-list">
                    {guias.map(g => (
                      <option key={g.id} value={g.numeroGuia}>
                        {g.numeroGuia} - {g.depositante} ({g.quantidadeSacas} sc - {g.status})
                      </option>
                    ))}
                  </datalist>
                </div>

                {/* Depositante */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Depositante / Cliente
                  </label>
                  <input
                    type="text"
                    value={formData.depositante}
                    onChange={e => setFormData({ ...formData, depositante: e.target.value })}
                    placeholder="Nome do produtor / depositante..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>

                {/* Quantidade de Sacas Produzidas */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Sacas Maquinadas no Dia *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.sacasProduzidas || ''}
                    onChange={e => setFormData({ ...formData, sacasProduzidas: Number(e.target.value) || 0 })}
                    placeholder="Ex: 850"
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>

                {/* Observações */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Observações do Turno / Lote
                  </label>
                  <textarea
                    rows={2}
                    value={formData.observacoes}
                    onChange={e => setFormData({ ...formData, observacoes: e.target.value })}
                    placeholder="Turno, rendimento, padrão de peneira, etc..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none resize-none"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Save size={15} />
                  <span>Salvar Apontamento</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
