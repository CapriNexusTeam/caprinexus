import React, { useState, useMemo } from 'react';
import { GuiaRebeneficio, ProducaoApontamento, TipoProducaoApontamento } from '../types';
import { formatarDataBr, getHojeStr, calcularMetricasApontamentos, normalizarNomeCliente } from '../calculations';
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
  ChevronRight, 
  AlertTriangle, 
  CheckCircle2,
  ArrowUpDown
} from 'lucide-react';

const NOMES_MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

function getMesAnoFormatado(ym: string) {
  const [ano, mes] = ym.split('-');
  const mIndex = parseInt(mes, 10) - 1;
  const nomeMes = NOMES_MESES[mIndex] || mes;
  const ultimoDia = new Date(parseInt(ano, 10), parseInt(mes, 10), 0).getDate();
  return {
    nomeMes,
    ano,
    labelCompleto: `${nomeMes} de ${ano}`,
    rangeDias: `01/${mes}/${ano} a ${String(ultimoDia).padStart(2, '0')}/${mes}/${ano}`
  };
}

interface ProdutividadeFilaTabProps {
  guias: GuiaRebeneficio[];
  apontamentos: ProducaoApontamento[];
  onAddApontamento: (apontamento: Omit<ProducaoApontamento, 'id'>) => void;
  onUpdateApontamento: (apontamento: ProducaoApontamento) => void;
  onDeleteApontamento: (id: string) => void;
  currentUser?: string;
  operacaoNome?: string;
  operacaoTipo?: 'RECEBIMENTO' | 'EXPEDICAO' | 'REBENEFICIO';
  subTipo?: 'MERCADO_INTERNO' | 'EXPORTACAO';
}

export const ProdutividadeFilaTab: React.FC<ProdutividadeFilaTabProps> = ({
  guias,
  apontamentos,
  onAddApontamento,
  onUpdateApontamento,
  onDeleteApontamento,
  currentUser = 'Operador',
  operacaoNome = 'Rebenefício',
  operacaoTipo,
  subTipo
}) => {
  const isExpedicao = operacaoNome === 'Expedição' || operacaoNome === 'Mercado Interno' || operacaoNome === 'Exportação' || operacaoTipo === 'EXPEDICAO';
  const isRecebimento = operacaoNome === 'Recebimento' || operacaoTipo === 'RECEBIMENTO';

  const termoOperacao = isExpedicao ? 'expedição' : isRecebimento ? 'recebimento' : 'rebenefício';
  const termoAtividade = isExpedicao ? 'expedição' : isRecebimento ? 'recebimento' : 'maquinação';
  const termoAtividadeCapitalizado = isExpedicao ? 'Expedido' : isRecebimento ? 'Recebido' : 'Maquinado';
  const termoParticípio = isExpedicao ? 'expedidas' : isRecebimento ? 'recebidas' : 'maquinadas';
  const termoParticípioCapitalizado = isExpedicao ? 'Expedidas' : isRecebimento ? 'Recebidas' : 'Maquinadas';

  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProducaoApontamento | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');
  const pageSize = 20;

  // Confirmação Segura de Exclusão (Digitando "EXCLUIR")
  const [itemToDelete, setItemToDelete] = useState<ProducaoApontamento | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // Estado do Formulário Modal com Tipo (Própria/Terceiro) e Cliente
  const [formData, setFormData] = useState<{
    data: string;
    guiaRef: string;
    tipo: TipoProducaoApontamento;
    cliente: string;
    sacasProduzidas: number;
    observacoes: string;
  }>({
    data: getHojeStr(),
    guiaRef: '',
    tipo: 'Própria',
    cliente: 'CAPRICORNIO',
    sacasProduzidas: 0,
    observacoes: 'CAPRICORNIO'
  });

  // Abre modal para novo apontamento (inicia automaticamente como Própria e CAPRICORNIO)
  const handleOpenNew = () => {
    setEditingItem(null);
    setFormData({
      data: getHojeStr(),
      guiaRef: '',
      tipo: 'Própria',
      cliente: 'CAPRICORNIO',
      sacasProduzidas: 0,
      observacoes: 'CAPRICORNIO'
    });
    setIsModalOpen(true);
  };

  // Abre modal para edição preservando todos os campos
  const handleOpenEdit = (item: ProducaoApontamento) => {
    setEditingItem(item);
    const itemTipo: TipoProducaoApontamento = item.tipo || (item.cliente && item.cliente.toUpperCase() !== 'CAPRICORNIO' ? 'Terceiro' : 'Própria');
    const itemCliente = item.cliente || item.depositante || (itemTipo === 'Própria' ? 'CAPRICORNIO' : '');
    setFormData({
      data: item.data || getHojeStr(),
      guiaRef: item.guiaRef || '',
      tipo: itemTipo,
      cliente: itemCliente,
      sacasProduzidas: item.sacasProduzidas || 0,
      observacoes: item.observacoes || (itemTipo === 'Própria' ? 'CAPRICORNIO' : itemCliente)
    });
    setIsModalOpen(true);
  };

  // Alterna Tipo entre Própria e Terceiro
  const handleTipoChange = (newTipo: TipoProducaoApontamento) => {
    if (newTipo === 'Própria') {
      setFormData(prev => ({
        ...prev,
        tipo: 'Própria',
        cliente: 'CAPRICORNIO',
        observacoes: 'CAPRICORNIO'
      }));
    } else {
      setFormData(prev => {
        const clienteLimpo = prev.cliente === 'CAPRICORNIO' ? '' : prev.cliente;
        return {
          ...prev,
          tipo: 'Terceiro',
          cliente: clienteLimpo,
          observacoes: clienteLimpo
        };
      });
    }
  };

  // Ao digitar o nome do cliente no Tipo Terceiro, envia automaticamente para Observações em maiúsculo
  const handleClienteChange = (nomeCliente: string) => {
    const limpo = nomeCliente.toUpperCase();
    setFormData(prev => ({
      ...prev,
      cliente: limpo,
      observacoes: limpo
    }));
  };

  // Ao selecionar uma guia no dropdown, preenche automaticamente o Depositante/Cliente e Tipo
  const handleGuiaChange = (numeroGuia: string) => {
    const selected = guias.find(g => g.numeroGuia.trim().toUpperCase() === numeroGuia.trim().toUpperCase());
    setFormData(prev => {
      if (selected) {
        const depNorm = normalizarNomeCliente(selected.depositante);
        const isCapricornio = depNorm === 'CAPRICORNIO';
        const autoTipo: TipoProducaoApontamento = isCapricornio ? 'Própria' : 'Terceiro';
        const autoCliente = depNorm;
        return {
          ...prev,
          guiaRef: numeroGuia,
          tipo: autoTipo,
          cliente: autoCliente,
          observacoes: autoCliente
        };
      }
      return {
        ...prev,
        guiaRef: numeroGuia
      };
    });
  };

  // Submit do formulário
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.sacasProduzidas || formData.sacasProduzidas <= 0) {
      alert('Informe uma quantidade válida de sacas produzidas.');
      return;
    }

    if (formData.tipo === 'Terceiro' && !formData.cliente.trim()) {
      alert('Informe o nome do Cliente para produções de Terceiro.');
      return;
    }

    const clienteFinal = normalizarNomeCliente(formData.tipo === 'Própria' ? 'CAPRICORNIO' : formData.cliente);
    const payload = {
      data: formData.data,
      guiaRef: formData.guiaRef.trim(),
      tipo: formData.tipo,
      cliente: clienteFinal,
      depositante: clienteFinal,
      sacasProduzidas: Number(formData.sacasProduzidas),
      observacoes: formData.observacoes.trim() || clienteFinal
    };

    if (editingItem) {
      onUpdateApontamento({
        ...editingItem,
        ...payload,
        atualizadoEm: new Date().toISOString()
      });
    } else {
      onAddApontamento({
        ...payload,
        criadoEm: new Date().toISOString(),
        criadoPor: currentUser
      });
    }

    setIsModalOpen(false);
    setEditingItem(null);
  };

  // 1. Identificar meses disponíveis para paginação mensal (cada página = 1 mês completo)
  const mesesDisponiveis = useMemo(() => {
    const setMeses = new Set<string>();
    const hoje = getHojeStr();
    setMeses.add(hoje.substring(0, 7)); // 'YYYY-MM'

    apontamentos.forEach(item => {
      if (item.data && /^\d{4}-\d{2}/.test(item.data)) {
        setMeses.add(item.data.substring(0, 7));
      }
    });

    // Ordenados do mais recente para o mais antigo: ex: ['2026-09', '2026-08', '2026-07']
    return Array.from(setMeses).sort().reverse();
  }, [apontamentos]);

  const totalPages = mesesDisponiveis.length || 1;
  const currentMonthKey = mesesDisponiveis[currentPage - 1] || mesesDisponiveis[0] || getHojeStr().substring(0, 7);
  const infoMes = useMemo(() => getMesAnoFormatado(currentMonthKey), [currentMonthKey]);

  // 2. Apontamentos do mês da página atual
  const apontamentosDoMes = useMemo(() => {
    return apontamentos.filter(item => {
      if (!item.data) return false;
      return item.data.startsWith(currentMonthKey);
    });
  }, [apontamentos, currentMonthKey]);

  // 3. Resumo estatístico do mês da página
  const resumoMes = useMemo(() => {
    const totalSacas = apontamentosDoMes.reduce((acc, item) => acc + (Number(item.sacasProduzidas) || 0), 0);
    const diasComApontamento = new Set(apontamentosDoMes.map(item => item.data.substring(0, 10))).size;
    const mediaPorDiaTrabalhado = diasComApontamento > 0 ? Math.round(totalSacas / diasComApontamento) : 0;
    const diasNoMes = parseInt(infoMes.rangeDias.split(' a ')[1]?.substring(0, 2) || '30', 10);
    const mediaPorDiaCivil = diasNoMes > 0 ? Math.round(totalSacas / diasNoMes) : 0;
    return {
      totalSacas,
      diasComApontamento,
      mediaPorDiaTrabalhado,
      mediaPorDiaCivil,
      diasNoMes
    };
  }, [apontamentosDoMes, infoMes]);

  // 4. Apontamentos da página do mês filtrados por busca e ordenados
  const paginatedApontamentos = useMemo(() => {
    return apontamentosDoMes.filter(item => {
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      return (
        (item.guiaRef && item.guiaRef.toLowerCase().includes(term)) ||
        (item.depositante && item.depositante.toLowerCase().includes(term)) ||
        (item.observacoes && item.observacoes.toLowerCase().includes(term)) ||
        (item.data && item.data.includes(term))
      );
    }).sort((a, b) => {
      const cmp = (a.data || '').localeCompare(b.data || '');
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [apontamentosDoMes, searchTerm, sortDirection]);

  // 5. Cálculos de Indicadores de Produtividade Diária (Últimos 30 Dias + Totais Gerais)
  const metricas = useMemo(() => {
    return calcularMetricasApontamentos(apontamentos);
  }, [apontamentos]);

  return (
    <div className="space-y-6">
      {/* Cards de Métricas e Indicadores de Produtividade */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Média Diária Calculada dos Últimos 30 Dias */}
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
            {metricas.diasApontados30Dias > 0 ? (
              <>
                <span className="text-2xl lg:text-3xl font-black text-slate-900 dark:text-slate-100 font-mono">
                  {metricas.media30DiasReal.toLocaleString('pt-BR')}
                </span>
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  sc / dia produtivo
                </span>
              </>
            ) : (
              <span className="text-2xl lg:text-3xl font-black text-slate-400 dark:text-slate-500 font-mono">
                Sem histórico
              </span>
            )}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] space-y-0.5 text-slate-500 dark:text-slate-400">
            <p>
              Base: <strong className="text-slate-700 dark:text-slate-300 font-mono">{metricas.totalSacas30Dias.toLocaleString('pt-BR')} sc</strong> em {metricas.diasApontados30Dias} dias nos últimos 30 dias
            </p>
            <p className="text-[10px]">
              Base 30 dias corridos: <strong className="font-mono text-slate-600 dark:text-slate-400">
                {metricas.diasApontados30Dias > 0 
                  ? `${metricas.media30DiasCorridosReal.toLocaleString('pt-BR')} sc/dia` 
                  : '—'}
              </strong>
            </p>
            {metricas.diasApontados30Dias === 0 && (
              <p className="text-[10px] text-amber-700 dark:text-amber-400 pt-0.5 font-medium">
                Capacidade nominal p/ simulação: <strong className="font-mono">{metricas.capacidadeConfigurada.toLocaleString('pt-BR')} sc/dia</strong> (utilizada em projeções na ausência de histórico)
              </p>
            )}
          </div>
        </div>

        {/* Card 2: Total Produzido */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total {termoAtividadeCapitalizado}
            </span>
            <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Layers size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl lg:text-3xl font-black text-slate-900 dark:text-slate-100 font-mono">
              {metricas.totalSacasGeral.toLocaleString('pt-BR')}
            </span>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              sacas no período
            </span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Volume acumulado em {termoOperacao}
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
              {metricas.diasApontadosGeral}
            </span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              dias de operação
            </span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Dias com atividade de {termoAtividade} apontada
          </p>
        </div>

        {/* Card 4: Recorde Diário com Ação de Clique para Filtrar */}
        <div 
          onClick={() => {
            if (metricas.dataMaiorProducaoDia) {
              setSearchTerm(metricas.dataMaiorProducaoDia);
              setCurrentPage(1);
            }
          }}
          className={`bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs relative overflow-hidden group transition-all ${
            metricas.dataMaiorProducaoDia ? 'cursor-pointer hover:border-purple-400 dark:hover:border-purple-600 hover:shadow-md' : ''
          }`}
          title={metricas.dataMaiorProducaoDia ? `Filtrar dia ${formatarDataBr(metricas.dataMaiorProducaoDia)} na tabela` : undefined}
        >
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
            {metricas.dataMaiorProducaoDia 
              ? `Recorde em ${formatarDataBr(metricas.dataMaiorProducaoDia)} (Clique p/ filtrar)`
              : 'Maior volume registrado em um único dia'}
          </p>
        </div>
      </div>

      {/* Banner de Navegação Mensal da Produção (Cada página = 1 mês completo de apontamentos) */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-4">
        {/* Controle e Seletor do Mês da Página */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              title="Mês Anterior (próxima página)"
            >
              <ChevronLeft size={16} />
            </button>

            <select
              value={currentMonthKey}
              onChange={(e) => {
                const idx = mesesDisponiveis.indexOf(e.target.value);
                if (idx !== -1) setCurrentPage(idx + 1);
              }}
              className="bg-transparent font-bold text-xs text-slate-900 dark:text-slate-100 px-2 py-1 outline-none cursor-pointer"
            >
              {mesesDisponiveis.map((ym, index) => {
                const f = getMesAnoFormatado(ym);
                return (
                  <option key={ym} value={ym} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                    Página {index + 1}: {f.labelCompleto}
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              title="Próximo Mês (página anterior)"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="text-xs">
            <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Calendar size={14} className="text-amber-500" />
              <span>{infoMes.labelCompleto}</span>
              <span className="text-[10px] text-slate-400 font-mono font-normal">
                ({infoMes.rangeDias})
              </span>
            </div>
          </div>
        </div>

        {/* Resumo do Mês em Destaque */}
        <div className="flex items-center gap-3 text-xs flex-wrap">
          <div className="bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-200/60 dark:border-emerald-800/60">
            <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400 block">Total no Mês</span>
            <strong className="font-mono text-emerald-800 dark:text-emerald-300 font-black">
              {resumoMes.totalSacas.toLocaleString('pt-BR')} sacas
            </strong>
          </div>

          <div className="bg-slate-100 dark:bg-slate-800/70 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Dias Apontados</span>
            <strong className="font-mono text-slate-800 dark:text-slate-200 font-black">
              {resumoMes.diasComApontamento} de {resumoMes.diasNoMes} dias
            </strong>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 rounded-xl border border-amber-200/60 dark:border-amber-800/60">
            <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400 block">Média do Mês</span>
            <strong className="font-mono text-amber-800 dark:text-amber-300 font-black">
              {resumoMes.mediaPorDiaTrabalhado.toLocaleString('pt-BR')} sc/dia
            </strong>
          </div>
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
            placeholder="Buscar por data, guia, tipo, cliente ou observação..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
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
      </div>

      {/* Tabela de Apontamentos de Produção */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[980px]">
            <thead className="bg-slate-900 dark:bg-slate-950 text-white font-bold uppercase text-[10px] tracking-wider select-none">
              <tr>
                <th 
                  onClick={() => setSortDirection(prev => prev === 'desc' ? 'asc' : 'desc')}
                  className="py-3 px-3 text-center border-r border-slate-800 w-28 cursor-pointer hover:bg-slate-800 transition-colors select-none"
                  title={`Ordenar por data (${sortDirection === 'desc' ? 'Mais recentes primeiro' : 'Mais antigas primeiro'})`}
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>Data</span>
                    <ArrowUpDown size={11} className="opacity-80" />
                  </div>
                </th>
                <th className="py-3 px-3 text-center border-r border-slate-800 w-28">Nº Guia</th>
                <th className="py-3 px-3 text-center border-r border-slate-800 w-24">Tipo</th>
                <th className="py-3 px-4 border-r border-slate-800">Cliente / Produtor</th>
                <th className="py-3 px-4 text-right border-r border-slate-800 w-36">Sacas {termoParticípioCapitalizado}</th>
                <th className="py-3 px-4 border-r border-slate-800">Observações</th>
                <th className="py-3 px-3 text-center border-r border-slate-800 w-28">Lançado por</th>
                <th className="py-3 px-3 text-center w-20">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedApontamentos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Clock size={36} className="mx-auto mb-2 text-slate-400 dark:text-slate-600" />
                    <p className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                      Nenhum apontamento de produção diária encontrado.
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                      Clique em "Novo Apontamento de {termoOperacao === 'rebenefício' ? 'Produção' : operacaoNome || 'Operação'}" para registrar as sacas {termoParticípio} no dia.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedApontamentos.map(item => {
                  const itemTipo = item.tipo || (item.cliente && item.cliente.toUpperCase() !== 'CAPRICORNIO' ? 'Terceiro' : 'Própria');
                  const itemCliente = item.cliente || item.depositante || (itemTipo === 'Própria' ? 'CAPRICORNIO' : '-');

                  return (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      {/* Data */}
                      <td className="py-3 px-3 text-center font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        {formatarDataBr(item.data)}
                      </td>

                      {/* Nº Guia */}
                      <td className="py-3 px-3 text-center font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        {item.guiaRef || '-'}
                      </td>

                      {/* Tipo: Própria ou Terceiro */}
                      <td className="py-3 px-3 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          itemTipo === 'Própria'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                            : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800'
                        }`}>
                          {itemTipo}
                        </span>
                      </td>

                      {/* Cliente / Produtor */}
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800/60">
                        {itemCliente}
                      </td>

                      {/* Sacas Maquinadas */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        {Number(item.sacasProduzidas).toLocaleString('pt-BR')} sc
                      </td>

                      {/* Observações */}
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-[260px] truncate border-r border-slate-100 dark:border-slate-800/60" title={item.observacoes}>
                        {item.observacoes || '-'}
                      </td>

                      {/* Usuário / Lançado por */}
                      <td className="py-3 px-3 text-center text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        {item.criadoPor || 'Wilianjcr'}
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
                              setItemToDelete(item);
                              setDeleteConfirmText('');
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                            title="Excluir Apontamento"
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

        {/* Rodapé e Paginação Mensal da Tabela de Produtividade */}
        <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-3">
          <span>
            Exibindo <strong>{paginatedApontamentos.length}</strong> apontamento(s) de <strong>{infoMes.labelCompleto}</strong> (Total histórico cadastrado: {apontamentos.length})
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5 font-medium"
            >
              <ChevronLeft size={13} />
              <span>Mês Anterior</span>
            </button>
            <span className="font-semibold text-slate-700 dark:text-slate-300 px-2 font-mono">
              Página {currentPage} de {totalPages} ({infoMes.nomeMes}/{infoMes.ano})
            </span>
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5 font-medium"
            >
              <span>Próximo Mês</span>
              <ChevronRight size={13} />
            </button>
          </div>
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

                {/* Nº da Guia */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nº da Guia (Opcional)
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

                {/* Tipo: Própria ou Terceiro (inicia como Própria) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Produção *
                  </label>
                  <select
                    value={formData.tipo}
                    onChange={e => handleTipoChange(e.target.value as TipoProducaoApontamento)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer"
                  >
                    <option value="Própria">Própria (CAPRICORNIO)</option>
                    <option value="Terceiro">Terceiro (Cliente Externo)</option>
                  </select>
                </div>

                {/* Campo Adicional Cliente (exibido apenas quando Tipo === 'Terceiro') */}
                {formData.tipo === 'Terceiro' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Cliente *
                      </label>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="text-slate-400">Sugestões:</span>
                        <button
                          type="button"
                          onClick={() => handleClienteChange('EISA')}
                          className="px-2 py-0.5 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 font-bold border border-amber-500/30 transition-colors cursor-pointer"
                        >
                          EISA
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClienteChange('CAPRICORNIO')}
                          className="px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/30 transition-colors cursor-pointer"
                        >
                          CAPRICORNIO
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      required
                      list="produtividade-clientes-sugestoes"
                      value={formData.cliente}
                      onChange={e => handleClienteChange(e.target.value)}
                      onBlur={() => {
                        if (formData.cliente) {
                          handleClienteChange(normalizarNomeCliente(formData.cliente));
                        }
                      }}
                      placeholder="Ex: EISA, CAPRICORNIO..."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 uppercase font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                    <datalist id="produtividade-clientes-sugestoes">
                      <option value="EISA" />
                      <option value="CAPRICORNIO" />
                    </datalist>
                  </div>
                )}

                {/* Quantidade de Sacas */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Quantidade de Sacas {termoParticípioCapitalizado} no Dia *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.sacasProduzidas || ''}
                    onChange={e => setFormData({ ...formData, sacasProduzidas: Number(e.target.value) || 0 })}
                    placeholder="Ex: 850"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>

                {/* Observações */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Observações
                  </label>
                  <textarea
                    rows={2}
                    value={formData.observacoes}
                    onChange={e => setFormData({ ...formData, observacoes: e.target.value })}
                    placeholder="Observações do lote, cliente, etc..."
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

      {/* Modal de Confirmação Segura de Exclusão (Digitar "EXCLUIR") */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-rose-100 dark:border-rose-950/40 bg-rose-50/50 dark:bg-rose-950/20 flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-sm">
                <AlertTriangle size={18} />
                <span>Confirmar Exclusão de Apontamento</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setItemToDelete(null);
                  setDeleteConfirmText('');
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-400">
                Você está prestes a excluir permanentemente o apontamento de{' '}
                <strong className="text-slate-900 dark:text-slate-100 font-mono">
                  {Number(itemToDelete.sacasProduzidas).toLocaleString('pt-BR')} sacas
                </strong>{' '}
                do dia{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatarDataBr(itemToDelete.data)}
                </strong>
                {itemToDelete.depositante ? ` (${itemToDelete.depositante})` : ''}.
              </p>

              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl space-y-2">
                <label className="block text-[11px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider">
                  Para confirmar, digite <span className="underline font-mono">EXCLUIR</span> abaixo:
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={e => setDeleteConfirmText(e.target.value)}
                  placeholder="EXCLUIR"
                  autoFocus
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 rounded-lg text-sm font-mono font-bold text-slate-900 dark:text-slate-100 uppercase tracking-widest text-center outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setItemToDelete(null);
                  setDeleteConfirmText('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim().toUpperCase() !== 'EXCLUIR'}
                onClick={() => {
                  if (itemToDelete) {
                    onDeleteApontamento(itemToDelete.id);
                    setItemToDelete(null);
                    setDeleteConfirmText('');
                  }
                }}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 size={14} />
                <span>Excluir Definitivamente</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
