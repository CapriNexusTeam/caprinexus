import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  AlmoxarifadoItem, 
  AlmoxarifadoMovimentacao,
  AlmoxarifadoArea
} from '../../../types/almoxarifadoTypes';
import { almoxarifadoService, SaldoEstornavelResult } from '../../../services/almoxarifadoService';
import { useNotify } from '../../../context/NotificationContext';
import { 
  ArrowLeftRight, 
  ArrowUpRight, 
  ArrowDownRight, 
  RotateCw, 
  Search, 
  Filter, 
  Calendar, 
  Wrench, 
  FileText, 
  User, 
  DollarSign, 
  Building2,
  X,
  Clock,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Eye,
  AlertTriangle,
  Layers,
  CheckCircle2,
  RotateCcw
} from 'lucide-react';
import { ConfirmDeleteModal, StandardDetailModal } from '../../common';
import { AlmoxarifadoEstornoParcialModal } from '../components/AlmoxarifadoEstornoParcialModal';
import { useAuth } from '../../../context/AuthContext';

interface AlmoxarifadoMovimentacoesTabProps {
  movimentacoes: AlmoxarifadoMovimentacao[];
  itens: AlmoxarifadoItem[];
  area?: AlmoxarifadoArea;
  onOpenMovimento: (tipo: 'ENTRADA' | 'SAIDA' | 'AJUSTE') => void;
  onOpenFichaItem: (item: AlmoxarifadoItem) => void;
}

type PeriodoKey = 'HOJE' | '7_DIAS' | '30_DIAS' | 'MES_ATUAL' | 'TODOS';

export const AlmoxarifadoMovimentacoesTab: React.FC<AlmoxarifadoMovimentacoesTabProps> = ({
  movimentacoes,
  itens,
  area = 'armazem',
  onOpenMovimento,
  onOpenFichaItem,
}) => {
  const { user } = useAuth();
  const [busca, setBusca] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState<'TODOS' | 'ENTRADA' | 'SAIDA' | 'AJUSTE'>('TODOS');
  const [apenasComOs, setApenasComOs] = useState(false);
  const [periodoFiltro, setPeriodoFiltro] = useState<PeriodoKey>('TODOS');

  const { notify } = useNotify();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [movimentacaoParaDetalhes, setMovimentacaoParaDetalhes] = useState<AlmoxarifadoMovimentacao | null>(null);
  const [movimentacaoParaExcluir, setMovimentacaoParaExcluir] = useState<AlmoxarifadoMovimentacao | null>(null);
  const [movimentacaoParaEstornoParcial, setMovimentacaoParaEstornoParcial] = useState<AlmoxarifadoMovimentacao | null>(null);
  const [isLoteExcluirOpen, setIsLoteExcluirOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reverterSaldo, setReverterSaldo] = useState(true);

  // Seleção múltipla com caixa de seleção
  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleConfirmarExclusaoUnica = async () => {
    if (!movimentacaoParaExcluir) return;
    setIsDeleting(true);
    try {
      await almoxarifadoService.deleteMovimentacao(movimentacaoParaExcluir.id, reverterSaldo);
      notify.success({
        title: 'Movimentação Excluída',
        message: `Movimentação ${movimentacaoParaExcluir.codigoItem || movimentacaoParaExcluir.codigo} foi excluída ${reverterSaldo ? 'com estorno de saldo' : ''}.`
      });
      setSelectedIds(prev => prev.filter(id => id !== movimentacaoParaExcluir.id));
      setMovimentacaoParaExcluir(null);
    } catch (err: any) {
      console.error('Erro ao excluir movimentação:', err);
      notify.error({
        title: 'Erro ao Excluir',
        message: err?.message || 'Falha ao excluir movimentação.'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmarExclusaoEmLote = async () => {
    if (selectedIds.length === 0) return;
    setIsDeleting(true);
    try {
      const count = await almoxarifadoService.deleteMultipleMovimentacoes(selectedIds, reverterSaldo);
      notify.success({
        title: 'Exclusão em Lote Concluída',
        message: `${count} movimentações foram excluídas ${reverterSaldo ? 'com estorno automático de estoque' : ''}.`
      });
      setSelectedIds([]);
      setIsLoteExcluirOpen(false);
    } catch (err: any) {
      console.error('Erro ao excluir em lote:', err);
      notify.error({
        title: 'Erro ao Excluir',
        message: err?.message || 'Falha ao excluir movimentações selecionadas.'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Mapa de itens para lookup instantâneo
  const itensMap = useMemo(() => {
    const map = new Map<string, AlmoxarifadoItem>();
    itens.forEach(it => {
      map.set(it.id, it);
      if (it.codigo) map.set(it.codigo, it);
    });
    return map;
  }, [itens]);

  // Filtragem
  const movimentacoesFiltradas = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    return movimentacoes.filter(m => {
      // Tipo
      if (tipoFiltro !== 'TODOS' && m.tipo !== tipoFiltro) {
        return false;
      }

      // Apenas com O.S
      if (apenasComOs && !m.numeroOs) {
        return false;
      }

      // Período com tratamento seguro de fuso local para datas "YYYY-MM-DD" e ISO
      const rawData = m.dataHora || m.data || '';
      let dataTime = NaN;
      if (rawData) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(rawData)) {
          // Campo somente data: interpreta no início do dia local
          const [ano, mes, dia] = rawData.split('-').map(Number);
          dataTime = new Date(ano, mes - 1, dia, 12, 0, 0).getTime();
        } else {
          dataTime = new Date(rawData).getTime();
        }
      }

      if (!isNaN(dataTime)) {
        if (periodoFiltro === 'HOJE') {
          // Verifica se a data local é exatamente hoje
          const dObj = new Date(dataTime);
          const isSameDay = dObj.getFullYear() === now.getFullYear() &&
                            dObj.getMonth() === now.getMonth() &&
                            dObj.getDate() === now.getDate();
          if (!isSameDay) return false;
        } else if (periodoFiltro === '7_DIAS') {
          const seteDiasAtras = now.getTime() - (7 * 24 * 60 * 60 * 1000);
          if (dataTime < seteDiasAtras) return false;
        } else if (periodoFiltro === '30_DIAS') {
          const trintaDiasAtras = now.getTime() - (30 * 24 * 60 * 60 * 1000);
          if (dataTime < trintaDiasAtras) return false;
        } else if (periodoFiltro === 'MES_ATUAL') {
          const dataObj = new Date(dataTime);
          if (dataObj.getFullYear() !== now.getFullYear() || dataObj.getMonth() !== now.getMonth()) {
            return false;
          }
        }
      }

      // Busca textual
      if (busca.trim()) {
        const termo = busca.toLowerCase();
        const matchCod = (m.codigoItem || m.codigo || '').toLowerCase().includes(termo);
        const matchDesc = (m.descricaoItem || m.descricao || '').toLowerCase().includes(termo);
        const matchOs = (m.numeroOs || '').toLowerCase().includes(termo);
        const matchResp = (m.responsavel || m.usuarioNome || m.usuario || '').toLowerCase().includes(termo);
        const matchObs = (m.observacoes || m.motivo || m.observacao || '').toLowerCase().includes(termo);
        const matchDoc = (m.documento || '').toLowerCase().includes(termo);

        if (!matchCod && !matchDesc && !matchOs && !matchResp && !matchObs && !matchDoc) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => new Date(b.dataHora || b.data).getTime() - new Date(a.dataHora || a.data).getTime());
  }, [movimentacoes, tipoFiltro, apenasComOs, periodoFiltro, busca]);

  // Totais do Período Filtrado
  const totais = useMemo(() => {
    let entradasQtd = 0;
    let entradasValor = 0;
    let saidasQtd = 0;
    let saidasValor = 0;
    let ajustesCount = 0;

    movimentacoesFiltradas.forEach(m => {
      if (m.tipo === 'ENTRADA') {
        entradasQtd += (m.quantidade || 0);
        entradasValor += (m.valorTotal || 0);
      } else if (m.tipo === 'SAIDA') {
        saidasQtd += (m.quantidade || 0);
        saidasValor += (m.valorTotal || 0);
      } else if (m.tipo === 'AJUSTE') {
        ajustesCount++;
      }
    });

    return {
      entradasQtd,
      entradasValor,
      saidasQtd,
      saidasValor,
      ajustesCount,
      totalMovs: movimentacoesFiltradas.length
    };
  }, [movimentacoesFiltradas]);

  // Seleção única para ações contextuais rápidas
  const singleSelectedMov = useMemo(() => {
    if (selectedIds.length === 1) {
      return movimentacoes.find(m => m.id === selectedIds[0]) || null;
    }
    return null;
  }, [selectedIds, movimentacoes]);

  // Mapa com a reconciliação autoritativa do saldo estornável de todas as saídas
  const saldosEstornaveisMap = useMemo(() => {
    const map = new Map<string, SaldoEstornavelResult>();
    for (const m of movimentacoes) {
      if (m.tipo === 'SAIDA') {
        map.set(m.id, almoxarifadoService.calcularSaldoEstornavelSaida(m, movimentacoes));
      }
    }
    return map;
  }, [movimentacoes]);

  const handleToggleSelectAll = () => {
    if (selectedIds.length === movimentacoesFiltradas.length && movimentacoesFiltradas.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(movimentacoesFiltradas.map(m => m.id));
    }
  };

  const isAllSelected = movimentacoesFiltradas.length > 0 && selectedIds.length === movimentacoesFiltradas.length;
  const isSomeSelected = selectedIds.length > 0 && selectedIds.length < movimentacoesFiltradas.length;

  const singleSelectedMovItem = useMemo(() => {
    if (!singleSelectedMov) return null;
    return itensMap.get(singleSelectedMov.itemId) || null;
  }, [singleSelectedMov, itensMap]);

  // Paginação Padronizada (12 itens por página)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    setCurrentPage(1);
  }, [tipoFiltro, apenasComOs, periodoFiltro, busca]);

  const totalPages = Math.ceil(movimentacoesFiltradas.length / pageSize) || 1;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedMovimentacoes = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return movimentacoesFiltradas.slice(start, start + pageSize);
  }, [movimentacoesFiltradas, safePage]);

  const startIndex = movimentacoesFiltradas.length > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const endIndex = Math.min(safePage * pageSize, movimentacoesFiltradas.length);

  return (
    <div className="space-y-4">
      {/* Botões de Ação Rápida de Lançamento */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          onClick={() => onOpenMovimento('ENTRADA')}
          className="flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer"
        >
          <ArrowUpRight size={17} />
          <span>+ Registrar Entrada</span>
        </button>

        <button
          onClick={() => onOpenMovimento('SAIDA')}
          className="flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer"
        >
          <ArrowDownRight size={17} />
          <span>- Registrar Baixa</span>
        </button>

        <button
          onClick={() => onOpenMovimento('AJUSTE')}
          className="flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer"
        >
          <RotateCw size={17} />
          <span>± Ajuste Físico</span>
        </button>
      </div>

      {/* Mini-KPIs de Resumo do Período */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs min-h-[104px] flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold uppercase tracking-wider text-[10px]">Entradas</span>
            <ArrowUpRight size={15} className="text-emerald-500" />
          </div>
          <div className="mt-1 text-lg font-black text-emerald-600 dark:text-emerald-400">
            +{totais.entradasQtd.toLocaleString('pt-BR')} <span className="text-xs font-normal">un.</span>
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">
            R$ {totais.entradasValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </p>
        </div>

        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs min-h-[104px] flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold uppercase tracking-wider text-[10px]">Baixas / Consumo</span>
            <ArrowDownRight size={15} className="text-rose-500" />
          </div>
          <div className="mt-1 text-lg font-black text-rose-600 dark:text-rose-400">
            -{totais.saidasQtd.toLocaleString('pt-BR')} <span className="text-xs font-normal">un.</span>
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">
            R$ {totais.saidasValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </p>
        </div>

        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs min-h-[104px] flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold uppercase tracking-wider text-[10px]">Ajustes</span>
            <RotateCw size={15} className="text-blue-500" />
          </div>
          <div className="mt-1 text-lg font-black text-blue-600 dark:text-blue-400">
            {totais.ajustesCount}
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">
            Contagens e acertos
          </p>
        </div>

        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs min-h-[104px] flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold uppercase tracking-wider text-[10px]">Lançamentos</span>
            <FileText size={15} className="text-slate-400" />
          </div>
          <div className="mt-1 text-lg font-black text-slate-800 dark:text-slate-200">
            {totais.totalMovs}
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">
            Registros auditados
          </p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3 mb-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por código, peça, número de O.S, fornecedor ou responsável..."
            className="w-full pl-10 pr-10 h-10 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/60 text-slate-900 dark:text-white text-sm placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500/50 focus:border-rose-500 transition-all"
          />
          {busca && (
            <button
              type="button"
              onClick={() => setBusca('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Linha de Filtros Táteis */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          {/* Tipo Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setTipoFiltro('TODOS')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                tipoFiltro === 'TODOS'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setTipoFiltro('ENTRADA')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1 ${
                tipoFiltro === 'ENTRADA'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100'
              }`}
            >
              <ArrowUpRight size={13} />
              <span>Entradas</span>
            </button>
            <button
              onClick={() => setTipoFiltro('SAIDA')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1 ${
                tipoFiltro === 'SAIDA'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 hover:bg-rose-100'
              }`}
            >
              <ArrowDownRight size={13} />
              <span>Baixas</span>
            </button>
            <button
              onClick={() => setTipoFiltro('AJUSTE')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1 ${
                tipoFiltro === 'AJUSTE'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 hover:bg-blue-100'
              }`}
            >
              <RotateCw size={13} />
              <span>Ajustes</span>
            </button>
          </div>

          {/* Período e O.S Switch */}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {/* Seletor de Período */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
              <button
                onClick={() => setPeriodoFiltro('HOJE')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  periodoFiltro === 'HOJE' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                Hoje
              </button>
              <button
                onClick={() => setPeriodoFiltro('7_DIAS')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  periodoFiltro === '7_DIAS' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                7 Dias
              </button>
              <button
                onClick={() => setPeriodoFiltro('30_DIAS')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  periodoFiltro === '30_DIAS' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                30 Dias
              </button>
              <button
                onClick={() => setPeriodoFiltro('TODOS')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  periodoFiltro === 'TODOS' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                Tudo
              </button>
            </div>

            {/* Switch Apenas O.S - Exclusivo Armazém */}
            {area === 'armazem' && (
              <button
                onClick={() => setApenasComOs(!apenasComOs)}
                className={`flex items-center gap-1.5 px-3 h-10 rounded-xl border font-bold transition-all cursor-pointer ${
                  apenasComOs
                    ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Wrench size={13} />
                <span>Vínculo O.S</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* --- ESTADO VAZIO --- */}
      {movimentacoesFiltradas.length === 0 ? (
        <div className="bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-10 sm:p-14 text-center shadow-xs space-y-4">
          <ArrowLeftRight size={44} className="mx-auto text-slate-300 dark:text-slate-600" />
          <div className="space-y-1">
            <p className="text-base font-bold text-slate-800 dark:text-slate-200">
              {movimentacoes.length > 0 
                ? 'Nenhuma movimentação corresponde aos filtros selecionados' 
                : `Nenhuma movimentação registrada no Almoxarifado ${area === 'armazem' ? 'do Armazém' : area === 'embalagem' ? 'da Embalagem' : 'Administrativo'}`}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {movimentacoes.length > 0 
                ? `Existem ${movimentacoes.length} movimentações registradas neste almoxarifado fora do filtro ativo (${periodoFiltro === 'HOJE' ? 'Hoje' : periodoFiltro === '7_DIAS' ? 'Últimos 7 dias' : periodoFiltro === '30_DIAS' ? 'Últimos 30 dias' : periodoFiltro === 'MES_ATUAL' ? 'Mês atual' : 'Todos'}).` 
                : 'Utilize os botões de ação para lançar entradas, saídas com requisição ou ajustes de inventário.'}
            </p>
          </div>
          {movimentacoes.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setBusca('');
                setTipoFiltro('TODOS');
                setPeriodoFiltro('TODOS');
                setApenasComOs(false);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-xl transition-all cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Limpar Filtros e Ver Todas as Movimentações ({movimentacoes.length})</span>
            </button>
          ) : (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenMovimento('ENTRADA')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition shadow-sm cursor-pointer"
              >
                <ArrowUpRight size={14} />
                <span>Registrar Entrada</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenMovimento('SAIDA')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl transition shadow-sm cursor-pointer"
              >
                <ArrowDownRight size={14} />
                <span>Registrar Saída</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* ========================================================================= */}
          {/* 1. MODO MOBILE: TIMELINE VERTICAL TOUCH (Exibição apenas em telas < md)    */}
          {/* ========================================================================= */}
          <div className="block md:hidden space-y-3">
            {paginatedMovimentacoes.map(m => {
              const item = itensMap.get(m.itemId);
              const isEntrada = m.tipo === 'ENTRADA';
              const isSaida = m.tipo === 'SAIDA';

              return (
                <div 
                  key={m.id}
                  onClick={() => setMovimentacaoParaDetalhes(m)}
                  className="bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 transition-all p-4 shadow-xs space-y-2.5 relative cursor-pointer hover:border-rose-300 dark:hover:border-rose-900"
                >
                  {/* Topo: Tipo Badge e Data */}
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                      isEntrada ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                      isSaida ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                      'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                    }`}>
                      {isEntrada ? <ArrowUpRight size={11} /> : isSaida ? <ArrowDownRight size={11} /> : <RotateCw size={11} />}
                      <span>{m.tipo}</span>
                    </span>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-slate-400">
                        {new Date(m.dataHora || m.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMovimentacaoParaDetalhes(m);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 transition cursor-pointer"
                        title="Ver detalhes"
                      >
                        <Eye size={12} />
                        <span>Ver detalhes</span>
                      </button>
                    </div>
                  </div>

                  {/* Peça e Código */}
                  <div className="flex items-start gap-2 text-left">
                    <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-lg shrink-0">
                      {m.codigoItem || m.codigo}
                    </span>
                    <h4 
                      onClick={(e) => { e.stopPropagation(); item && onOpenFichaItem(item); }}
                      className={`text-sm font-bold text-slate-900 dark:text-white leading-tight ${item ? 'cursor-pointer active:text-rose-600' : ''}`}
                    >
                      {m.descricaoItem || m.descricao}
                    </h4>
                  </div>

                  {/* Destaque de Qtd e Saldos */}
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800/60 text-left">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Movimentado</span>
                      <span className={`text-base font-black ${
                        isEntrada ? 'text-emerald-600 dark:text-emerald-400' :
                        isSaida ? 'text-rose-600 dark:text-rose-400' :
                        'text-blue-600 dark:text-blue-400'
                      }`}>
                        {isEntrada ? `+${m.quantidade}` : isSaida ? `-${m.quantidade}` : m.quantidade} {item?.unidade || 'UN'}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Saldo</span>
                      <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                        {m.saldoAnterior !== undefined ? `${m.saldoAnterior} → ` : ''}
                        <strong className="text-slate-900 dark:text-white font-black">{m.saldoResultante ?? m.saldoNovo ?? '-'}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Vínculo O.S e Responsável */}
                  <div className="flex items-center justify-between text-xs pt-1 text-left">
                    {m.numeroOs ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold text-[11px]">
                        <Wrench size={11} />
                        <span>OS #{m.numeroOs}</span>
                      </span>
                    ) : m.fornecedor ? (
                      <span className="text-slate-400 truncate text-[11px]">
                        Fornecedor: <strong className="text-slate-600 dark:text-slate-300">{m.fornecedor}</strong>
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[11px]">-</span>
                    )}

                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      {m.usuarioNome || m.usuario || m.responsavel || 'Operador'}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Paginação Mobile */}
            <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>{startIndex}–{endIndex} de {movimentacoesFiltradas.length}</span>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="p-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="font-bold">{safePage}/{totalPages}</span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="p-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* 2. MODO DESKTOP: TABELA TÉCNICA PADRONIZADA (Referência Cadastro)        */}
          {/* ========================================================================= */}
          <div className="hidden md:block rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 shadow-xs overflow-hidden capri-table-container">
            <div className="overflow-x-auto max-h-[580px] overflow-y-auto capri-table-scroll">
              <table className="w-full text-xs text-center border-collapse min-w-[1100px]">
                <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-950 text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider shadow-xs">
                  <tr className="border-b border-slate-200 dark:border-slate-800 divide-x divide-slate-200 dark:divide-slate-800">
                    <th className="py-3 px-3 text-center font-bold w-28 whitespace-nowrap">Código</th>
                    <th className="py-3 px-4 text-center font-bold whitespace-nowrap">Descrição da Peça</th>
                    <th className="py-3 px-3 text-center font-bold whitespace-nowrap w-36">Data / Hora</th>
                    <th className="py-3 px-3 text-center font-bold whitespace-nowrap w-24">Tipo</th>
                    <th className="py-3 px-3 text-center font-bold whitespace-nowrap w-24">Qtd</th>
                    <th className="py-3 px-3 text-center font-bold whitespace-nowrap w-36">Saldo Resultante</th>
                    <th className="py-3 px-3 text-center font-bold whitespace-nowrap w-28">Valor Total</th>
                    <th className="py-3 px-3 text-center font-bold whitespace-nowrap w-32">Vínculo O.S / Doc</th>
                    <th className="py-3 px-4 text-center font-bold whitespace-nowrap">Responsável / Motivo</th>
                    <th className="py-3 px-3 text-center font-bold whitespace-nowrap w-36">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {paginatedMovimentacoes.map((m) => {
                    const item = itensMap.get(m.itemId);
                    const isEntrada = m.tipo === 'ENTRADA';
                    const isSaida = m.tipo === 'SAIDA';
                    const infoSaldo = isSaida ? saldosEstornaveisMap.get(m.id) : undefined;
                    const qtdEstornada = infoSaldo ? infoSaldo.quantidadeEstornada : (m.quantidadeEstornada || 0);

                    return (
                      <tr 
                        key={m.id} 
                        onClick={() => setMovimentacaoParaDetalhes(m)}
                        className="transition-colors divide-x divide-slate-200 dark:divide-slate-800 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        {/* Código da Peça */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200/50 dark:border-rose-900/40 inline-block">
                            {m.codigoItem || m.codigo}
                          </span>
                        </td>

                        {/* Descrição da Peça */}
                        <td className="py-2.5 px-4 text-center whitespace-nowrap">
                          <div className="flex flex-col items-center justify-center">
                            <span 
                              onClick={(e) => { e.stopPropagation(); item && onOpenFichaItem(item); }}
                              className={`font-bold text-slate-900 dark:text-white transition-colors truncate max-w-[280px] inline-block ${item ? 'cursor-pointer hover:text-rose-600' : ''}`}
                            >
                              {m.descricaoItem || m.descricao}
                            </span>
                            {m.fornecedor && (
                              <span className="text-[10px] text-slate-400 mt-0.5 inline-flex items-center justify-center gap-1">
                                <Building2 size={10} />
                                <span>{m.fornecedor}</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Data / Hora */}
                        <td className="py-2.5 px-3 text-center text-slate-500 dark:text-slate-400 font-mono text-[11px] whitespace-nowrap">
                          {new Date(m.dataHora || m.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                        </td>

                        {/* Tipo Badge */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          {m.subtipo === 'DEVOLUCAO_PARCIAL' || Boolean(m.movimentoOrigemId) ? (
                            <span 
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30"
                              title={m.movimentoOrigemId ? `Devolução vinculada à saída (Ref: ${m.movimentoOrigemId})` : 'Devolução Parcial'}
                            >
                              <RotateCcw size={11} />
                              <span>Devolução</span>
                            </span>
                          ) : (
                            <span className={`inline-flex items-center justify-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isEntrada ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                              isSaida ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                              'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                            }`}>
                              {isEntrada ? <ArrowUpRight size={11} /> : isSaida ? <ArrowDownRight size={11} /> : <RotateCw size={11} />}
                              <span>{m.tipo}</span>
                            </span>
                          )}
                        </td>

                        {/* Qtd Movimentada */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          {isSaida && qtdEstornada > 0 ? (
                            <div className="flex flex-col items-center">
                              <span className="font-black text-sm text-rose-600 dark:text-rose-400">
                                -{m.quantidade} {item?.unidade || 'UN'}
                              </span>
                              <span 
                                className="text-[10px] font-bold text-amber-600 dark:text-amber-400" 
                                title={`Devolvido ao estoque: ${qtdEstornada} un. Saldo líquido consumido: ${m.quantidade - qtdEstornada} un`}
                              >
                                (Devolvido: {qtdEstornada})
                              </span>
                            </div>
                          ) : (
                            <span className={`font-black text-sm ${
                              isEntrada ? 'text-emerald-600 dark:text-emerald-400' :
                              isSaida ? 'text-rose-600 dark:text-rose-400' :
                              'text-blue-600 dark:text-blue-400'
                            }`}>
                              {isEntrada ? `+${m.quantidade}` : isSaida ? `-${m.quantidade}` : m.quantidade} {item?.unidade || 'UN'}
                            </span>
                          )}
                        </td>

                        {/* Saldo Resultante */}
                        <td className="py-2.5 px-3 text-center font-mono text-slate-500 dark:text-slate-400 text-[11px] whitespace-nowrap">
                          {m.saldoAnterior !== undefined && (m.saldoResultante !== undefined || m.saldoNovo !== undefined) ? (
                            <span>{m.saldoAnterior} → <strong className="text-slate-900 dark:text-white font-bold">{m.saldoResultante ?? m.saldoNovo}</strong></span>
                          ) : (
                            '-'
                          )}
                        </td>

                        {/* Preço e Valor Total */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-white">
                            R$ {(m.valorTotal || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </div>
                          {m.custoUnitario !== undefined && m.custoUnitario > 0 && (
                            <div className="text-[10px] text-slate-400">
                              Unit: R$ {m.custoUnitario.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </div>
                          )}
                        </td>

                        {/* Vínculo O.S */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          {m.numeroOs ? (
                            <span className="inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold text-xs">
                              <Wrench size={11} />
                              <span>OS #{m.numeroOs}</span>
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        {/* Responsável e Motivo */}
                        <td className="py-2.5 px-4 text-center whitespace-nowrap">
                          <div className="flex flex-col items-center justify-center">
                            <div className="text-slate-800 dark:text-slate-200 font-medium">
                              {m.usuarioNome || m.usuario || m.responsavel || 'Operador'}
                            </div>
                            {(m.motivo || m.observacao || m.observacoes) && (
                              <div className="text-[10px] text-slate-400 truncate max-w-[200px]" title={m.motivo || m.observacao || m.observacoes}>
                                {m.motivo || m.observacao || m.observacoes}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Ações Padronizadas: Ação Principal é Ver detalhes */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => setMovimentacaoParaDetalhes(m)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/80 border border-rose-200 dark:border-rose-800 rounded-lg transition-colors cursor-pointer"
                              title="Ver detalhes completos do lançamento"
                            >
                              <Eye size={13} className="text-rose-600 dark:text-rose-400" />
                              <span>Ver detalhes</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Rodapé Oficial da Tabela */}
            <div className="p-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                Mostrando {startIndex}–{endIndex} de {movimentacoesFiltradas.length} registros
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={14} /> Anterior
                  </button>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Página {safePage} de {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Próxima <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ========================================================================= */}
      {/* MODAL PADRONIZADO DE DETALHES DA MOVIMENTAÇÃO                             */}
      {/* ========================================================================= */}
      {movimentacaoParaDetalhes && (() => {
        const item = itensMap.get(movimentacaoParaDetalhes.itemId);
        const isSaida = movimentacaoParaDetalhes.tipo === 'SAIDA';
        const isEntrada = movimentacaoParaDetalhes.tipo === 'ENTRADA';
        const infoSaldo = isSaida ? saldosEstornaveisMap.get(movimentacaoParaDetalhes.id) : undefined;
        const isDevolvidoTotal = infoSaldo ? infoSaldo.isEstornadoTotal : false;
        const saldoEstornavel = infoSaldo ? infoSaldo.saldoEstornavel : (movimentacaoParaDetalhes.quantidade - (movimentacaoParaDetalhes.quantidadeEstornada || 0));
        const qtdEstornada = infoSaldo ? infoSaldo.quantidadeEstornada : (movimentacaoParaDetalhes.quantidadeEstornada || 0);

        return (
          <StandardDetailModal
            isOpen={Boolean(movimentacaoParaDetalhes)}
            onClose={() => setMovimentacaoParaDetalhes(null)}
            title={`Lançamento ${movimentacaoParaDetalhes.codigoItem || movimentacaoParaDetalhes.codigo}`}
            subtitle={movimentacaoParaDetalhes.descricaoItem || movimentacaoParaDetalhes.descricao || 'Item de Almoxarifado'}
            badge={
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold uppercase ${
                isEntrada ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' :
                isSaida ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30' :
                'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30'
              }`}>
                {isEntrada ? <ArrowUpRight size={12} /> : isSaida ? <ArrowDownRight size={12} /> : <RotateCw size={12} />}
                <span>{movimentacaoParaDetalhes.tipo}</span>
              </span>
            }
            onDelete={() => {
              const mov = movimentacaoParaDetalhes;
              setMovimentacaoParaDetalhes(null);
              setMovimentacaoParaExcluir(mov);
            }}
            deleteLabel="Excluir Registro"
            customActions={
              <div className="flex items-center gap-2">
                {isSaida && (
                  <button
                    type="button"
                    disabled={isDevolvidoTotal}
                    onClick={() => {
                      const mov = movimentacaoParaDetalhes;
                      setMovimentacaoParaDetalhes(null);
                      setMovimentacaoParaEstornoParcial(mov);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs border ${
                      isDevolvidoTotal
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 opacity-60 cursor-not-allowed'
                        : 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 cursor-pointer active:scale-95'
                    }`}
                    title={isDevolvidoTotal ? "Esta saída já foi integralmente devolvida ao estoque" : `Devolução Parcial de Material (${saldoEstornavel} un disponíveis)`}
                  >
                    <RotateCcw size={14} />
                    <span>{isDevolvidoTotal ? 'Devolvido (Saldo 0)' : `Devolver (${saldoEstornavel} un disp.)`}</span>
                  </button>
                )}
                {item && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenFichaItem(item);
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 transition flex items-center gap-1.5 cursor-pointer"
                    title="Visualizar Ficha Técnica 360º da Peça"
                  >
                    <Eye size={14} />
                    <span>Ficha da Peça</span>
                  </button>
                )}
              </div>
            }
          >
            <div className="space-y-4 text-xs">
              {/* Informações Principais da Peça e Movimento */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div>
                  <span className="text-slate-400 block text-[11px]">Código da Peça:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                    {movimentacaoParaDetalhes.codigoItem || movimentacaoParaDetalhes.codigo}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400 block text-[11px]">Descrição:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {movimentacaoParaDetalhes.descricaoItem || movimentacaoParaDetalhes.descricao}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Data e Hora:</span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {new Date(movimentacaoParaDetalhes.dataHora || movimentacaoParaDetalhes.data).toLocaleString('pt-BR')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Quantidade Movimentada:</span>
                  <span className={`font-black text-sm ${
                    isEntrada ? 'text-emerald-600 dark:text-emerald-400' :
                    isSaida ? 'text-rose-600 dark:text-rose-400' :
                    'text-blue-600 dark:text-blue-400'
                  }`}>
                    {isEntrada ? `+${movimentacaoParaDetalhes.quantidade}` : isSaida ? `-${movimentacaoParaDetalhes.quantidade}` : movimentacaoParaDetalhes.quantidade} {item?.unidade || 'UN'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Saldo Físico Resultante:</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {movimentacaoParaDetalhes.saldoAnterior !== undefined ? `${movimentacaoParaDetalhes.saldoAnterior} → ` : ''}
                    <strong className="text-slate-900 dark:text-white font-black">{movimentacaoParaDetalhes.saldoResultante ?? movimentacaoParaDetalhes.saldoNovo ?? '-'}</strong>
                  </span>
                </div>
              </div>

              {/* Informações Financeiras e Vínculos */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div>
                  <span className="text-slate-400 block text-[11px]">Valor Total:</span>
                  <span className="font-bold text-slate-900 dark:text-white text-sm">
                    R$ {(movimentacaoParaDetalhes.valorTotal || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                  {movimentacaoParaDetalhes.custoUnitario !== undefined && movimentacaoParaDetalhes.custoUnitario > 0 && (
                    <span className="text-[10px] text-slate-400 block">
                      Unit: R$ {movimentacaoParaDetalhes.custoUnitario.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Vínculo O.S / Documento:</span>
                  {movimentacaoParaDetalhes.numeroOs ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold text-xs mt-0.5">
                      <Wrench size={12} />
                      <span>OS #{movimentacaoParaDetalhes.numeroOs}</span>
                    </span>
                  ) : movimentacaoParaDetalhes.documento ? (
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{movimentacaoParaDetalhes.documento}</span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Responsável / Operador:</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {movimentacaoParaDetalhes.usuarioNome || movimentacaoParaDetalhes.usuario || movimentacaoParaDetalhes.responsavel || 'Operador'}
                  </span>
                </div>
              </div>

              {/* Motivo e Observações */}
              {(movimentacaoParaDetalhes.motivo || movimentacaoParaDetalhes.observacao || movimentacaoParaDetalhes.observacoes) && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block text-[11px] mb-1">Motivo / Observações:</span>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {movimentacaoParaDetalhes.motivo || movimentacaoParaDetalhes.observacao || movimentacaoParaDetalhes.observacoes}
                  </p>
                </div>
              )}

              {/* Status de Estorno / Devolução para Saídas */}
              {isSaida && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <RotateCcw size={14} />
                      <span>Reconciliação de Devoluções e Estornos</span>
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isDevolvidoTotal ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' : 'bg-amber-200 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                    }`}>
                      {isDevolvidoTotal ? 'Totalmente Estornada' : 'Saldo Estornável Disponível'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Qtd Original:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{movimentacaoParaDetalhes.quantidade} {item?.unidade || 'UN'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Total Devolvido / Estornado:</span>
                      <strong className="text-amber-700 dark:text-amber-400">{qtdEstornada} {item?.unidade || 'UN'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Saldo Disponível p/ Devolução:</span>
                      <strong className="text-emerald-600 dark:text-emerald-400 font-black">{saldoEstornavel} {item?.unidade || 'UN'}</strong>
                    </div>
                  </div>
                  {infoSaldo?.motivoEstornoHistorico && (
                    <div className="text-[10px] text-amber-700 dark:text-amber-300 italic pt-1 border-t border-amber-200/60 dark:border-amber-800/40">
                      Histórico: {infoSaldo.motivoEstornoHistorico}
                    </div>
                  )}
                </div>
              )}
            </div>
          </StandardDetailModal>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO INDIVIDUAL COM ESTORNO                  */}
      {/* ========================================================================= */}
      <ConfirmDeleteModal
        isOpen={!!movimentacaoParaExcluir}
        onClose={() => !isDeleting && setMovimentacaoParaExcluir(null)}
        onConfirm={handleConfirmarExclusaoUnica}
        title="Excluir Movimentação de Estoque"
        itemDescription={movimentacaoParaExcluir ? `${movimentacaoParaExcluir.tipo} - ${movimentacaoParaExcluir.codigoItem || movimentacaoParaExcluir.codigo} - ${movimentacaoParaExcluir.descricaoItem || movimentacaoParaExcluir.descricao} (${movimentacaoParaExcluir.quantidade} un)` : ''}
        impactWarning="Esta ação é irreversível e removerá permanentemente o lançamento com estorno automático no saldo físico da peça."
        isLoading={isDeleting}
        customAlert={movimentacaoParaExcluir?.tipo === 'SAIDA' ? (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-xs">
              <RotateCcw size={16} />
              <span>Deseja devolver parte da quantidade ao estoque?</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              A exclusão remove o registro permanentemente com estorno integral. Se você deseja apenas devolver unidades não aplicadas mantendo o histórico da O.S., utilize o fluxo oficial de <strong>Devolução Parcial</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                const mov = movimentacaoParaExcluir;
                setMovimentacaoParaExcluir(null);
                setMovimentacaoParaEstornoParcial(mov);
              }}
              className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer transition active:scale-95"
            >
              <RotateCcw size={14} />
              <span>Fazer Devolução Parcial em vez de Excluir</span>
            </button>
          </div>
        ) : undefined}
      />

      {/* ========================================================================= */}
      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO EM LOTE COM ESTORNO                     */}
      {/* ========================================================================= */}
      <ConfirmDeleteModal
        isOpen={isLoteExcluirOpen}
        onClose={() => !isDeleting && setIsLoteExcluirOpen(false)}
        onConfirm={handleConfirmarExclusaoEmLote}
        title="Excluir Movimentações em Lote"
        itemDescription={`${selectedIds.length} lançamento(s) selecionado(s)`}
        impactWarning="Esta ação é irreversível e removerá permanentemente todos os lançamentos selecionados com estorno nos saldos físicos das peças."
        isLoading={isDeleting}
      />

      {/* ========================================================================= */}
      {/* MODAL DE DEVOLUÇÃO / ESTORNO PARCIAL DE SAÍDA                             */}
      {/* ========================================================================= */}
      <AlmoxarifadoEstornoParcialModal
        isOpen={!!movimentacaoParaEstornoParcial}
        onClose={() => setMovimentacaoParaEstornoParcial(null)}
        movimentacao={movimentacaoParaEstornoParcial}
        movimentacoes={movimentacoes}
        item={movimentacaoParaEstornoParcial ? itensMap.get(movimentacaoParaEstornoParcial.itemId || movimentacaoParaEstornoParcial.codigo || '') : null}
        usuarioLogado={user?.username || user?.email || 'Operador'}
      />
    </div>
  );
};
