// src/components/almoxarifado/tabs/AlmoxarifadoEstoqueTab.tsx - Catálogo de Peças com Suporte Mobile Completo

import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { AlmoxarifadoItem, AlmoxarifadoAnaliseItem, AlmoxarifadoArea } from '../../../types/almoxarifadoTypes';
import { 
  Search, 
  Filter, 
  Plus, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Eye, 
  Edit3, 
  ArrowUpRight, 
  ArrowDownRight, 
  Package, 
  ArrowUpDown,
  Tag,
  MapPin,
  X,
  Boxes,
  Layers,
  Sparkles,
  Flame,
  Zap,
  TrendingUp,
  DollarSign,
  Trash2,
  ShoppingCart,
  QrCode,
  Camera,
  LayoutGrid,
  Table as TableIcon
} from 'lucide-react';
import { almoxarifadoService } from '../../../services/almoxarifadoService';
import { useNotify } from '../../../context/NotificationContext';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { OrdemServico } from '../../ordensServico/types';
import { AlmoxarifadoEtiquetaModal } from '../components/AlmoxarifadoEtiquetaModal';
import { AlmoxarifadoScannerModal } from '../components/AlmoxarifadoScannerModal';
import { AlmoxarifadoPedidoCompraModal } from '../components/AlmoxarifadoPedidoCompraModal';

interface AlmoxarifadoEstoqueTabProps {
  itens: AlmoxarifadoItem[];
  area?: AlmoxarifadoArea;
  onOpenNovoItem: () => void;
  onOpenEditarItem: (item: AlmoxarifadoItem) => void;
  onOpenFichaItem: (item: AlmoxarifadoItem) => void;
  onOpenMovimento: (tipo: 'ENTRADA' | 'SAIDA' | 'AJUSTE', item: AlmoxarifadoItem) => void;
}

type StatusFiltroEstoque = 'TODOS' | 'REPOSICAO_NECESSARIA' | 'ESTOQUE_BAIXO' | 'NORMAL' | 'SEM_ESTOQUE' | 'ALTO_GIRO';

export const AlmoxarifadoEstoqueTab: React.FC<AlmoxarifadoEstoqueTabProps> = ({
  itens,
  area = 'armazem',
  onOpenNovoItem,
  onOpenEditarItem,
  onOpenFichaItem,
  onOpenMovimento
}) => {
  const [busca, setBusca] = useState('');
  const { notify } = useNotify();
  const [itemParaExcluir, setItemParaExcluir] = useState<AlmoxarifadoItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isLoteExcluirOpen, setIsLoteExcluirOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Modo de visualização: Tabela técnica quadrada, Cards em grade ou Por estante/localização
  const [viewMode, setViewMode] = useState<'TABELA' | 'CARDS' | 'LOCALIZACAO'>('TABELA');

  // Estados de Etiquetas, Scanner de Câmera e Cotação de Compras
  const [isEtiquetaModalOpen, setIsEtiquetaModalOpen] = useState(false);
  const [itensParaEtiqueta, setItensParaEtiqueta] = useState<AlmoxarifadoItem[]>([]);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isPedidoCompraModalOpen, setIsPedidoCompraModalOpen] = useState(false);
  const [itensParaPedido, setItensParaPedido] = useState<AlmoxarifadoItem[]>([]);

  const handleOpenEtiquetaIndividual = (item: AlmoxarifadoItem) => {
    setItensParaEtiqueta([item]);
    setIsEtiquetaModalOpen(true);
  };

  const handleOpenEtiquetasEmLote = () => {
    const selecionados = itens.filter(i => selectedIds.includes(i.id));
    if (selecionados.length === 0) return;
    setItensParaEtiqueta(selecionados);
    setIsEtiquetaModalOpen(true);
  };

  const handleScanCode = (scannedCode: string) => {
    setBusca(scannedCode);
    const clean = scannedCode.toLowerCase().trim();
    const found = itens.find(i => (i.codigo || '').toLowerCase() === clean || (i.id || '').toLowerCase() === clean);
    if (found) {
      notify.success({
        title: 'Peça Identificada via Scanner',
        message: `${found.codigo} - ${found.descricao}`
      });
    } else {
      notify.info({
        title: 'Código Escaneado',
        message: `Filtrando resultados por "${scannedCode}"`
      });
    }
  };

  // Integração com O.S para cálculo de Estoque Reservado em tempo real (EXCLUSIVO ao Almoxarifado do Armazém)
  const { data: ordensServico } = useFirestoreCollection<OrdemServico>('ordens_servico');

  const reservasMap = useMemo(() => {
    const map = new Map<string, { totalReservado: number; ordens: number[] }>();
    if (area !== 'armazem') return map;

    (ordensServico || []).forEach(os => {
      // Considera apenas O.S em andamento ou abertas (não concluídas nem canceladas)
      if (
        os.status === 'CONCLUIDA' || 
        os.status === 'CANCELADA' || 
        os.status === 'Concluído' || 
        os.status === 'Cancelado'
      ) {
        return;
      }
      
      // Peças requisitadas na abertura
      os.pecasRequisitadas?.forEach(p => {
        const key = p.itemId || p.codigo;
        if (!key) return;
        const cur = map.get(key) || { totalReservado: 0, ordens: [] };
        cur.totalReservado += p.quantidade;
        if (os.numeroOs && !cur.ordens.includes(os.numeroOs)) cur.ordens.push(os.numeroOs);
        map.set(key, cur);
        if (p.codigo && p.codigo !== key) map.set(p.codigo, cur);
      });

      // Peças adicionadas no atendimento que ainda não foram baixadas
      os.pecasUtilizadas?.forEach(p => {
        if (!p.baixadaNoAlmoxarifado) {
          const key = p.itemId || p.codigo;
          if (!key) return;
          const cur = map.get(key) || { totalReservado: 0, ordens: [] };
          cur.totalReservado += p.quantidade;
          if (os.numeroOs && !cur.ordens.includes(os.numeroOs)) cur.ordens.push(os.numeroOs);
          map.set(key, cur);
          if (p.codigo && p.codigo !== key) map.set(p.codigo, cur);
        }
      });
    });
    return map;
  }, [ordensServico, area]);

  const handleQuickSolicitacaoCompra = async (item: AlmoxarifadoItem) => {
    const qtdAtual = item.quantidade ?? item.estoqueAtual ?? 0;
    const min = item.estoqueMinimo || 0;
    const max = item.estoqueMaximo || 0;
    const qtdSugerida = Math.max(1, (max > 0 ? max : (min * 2 || 10)) - qtdAtual);

    try {
      await almoxarifadoService.criarSolicitacao({
        solicitante: 'Almoxarifado (Automático)',
        setor: 'Manutenção / Almoxarifado',
        itens: [{
          itemId: item.id,
          quantidade: qtdSugerida
        }],
        observacoes: `Solicitação gerada por alerta de estoque baixo/zerado (${item.codigo} - ${item.descricao}). Saldo atual: ${qtdAtual} ${item.unidade} (Mín: ${min}). Fornecedor sugerido: ${item.fornecedorPadrao || item.fornecedor || 'Padrão'}.`
      });
      notify.success({
        title: 'Solicitação Criada',
        message: `Solicitação de compra gerada com sucesso para ${qtdSugerida} ${item.unidade} de ${item.codigo}.`
      });
    } catch (err: any) {
      console.error('Erro ao gerar solicitação de compra:', err);
      notify.error({
        title: 'Erro ao Solicitar',
        message: err?.message || 'Não foi possível gerar a solicitação de compra.'
      });
    }
  };

  // Seleção múltipla com caixa de seleção
  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleConfirmarExclusao = async () => {
    if (!itemParaExcluir) return;
    setIsDeleting(true);
    try {
      await almoxarifadoService.deleteItem(itemParaExcluir.id);
      notify.success({
        title: 'Peça Excluída',
        message: `A peça ${itemParaExcluir.codigo} - ${itemParaExcluir.descricao} foi excluída com sucesso.`
      });
      setSelectedIds(prev => prev.filter(id => id !== itemParaExcluir.id));
      setItemParaExcluir(null);
    } catch (err: any) {
      console.error('Erro ao excluir peça:', err);
      notify.error({
        title: 'Erro ao Excluir',
        message: err?.message || 'Falha ao remover item do catálogo.'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmarExclusaoEmLote = async () => {
    if (selectedIds.length === 0) return;
    setIsDeleting(true);
    try {
      const count = await almoxarifadoService.deleteMultipleItens(selectedIds);
      notify.success({
        title: 'Peças Excluídas',
        message: `${count} peças foram excluídas do catálogo com sucesso.`
      });
      setSelectedIds([]);
      setIsLoteExcluirOpen(false);
    } catch (err: any) {
      console.error('Erro ao excluir peças em lote:', err);
      notify.error({
        title: 'Erro ao Excluir',
        message: err?.message || 'Falha ao remover peças selecionadas.'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('TODAS');
  const [localFiltro, setLocalFiltro] = useState<string>('TODOS');
  const [statusFiltro, setStatusFiltro] = useState<StatusFiltroEstoque>('TODOS');
  const [ordenacao, setOrdenacao] = useState<'codigo' | 'descricao' | 'menor_saldo' | 'maior_saldo' | 'maior_valor'>('descricao');

  // Obter categorias únicas disponíveis
  const categorias = useMemo(() => {
    const set = new Set<string>();
    itens.forEach(it => {
      if (it.categoria) set.add(it.categoria);
    });
    return Array.from(set).sort();
  }, [itens]);

  // Obter localizações únicas
  const localizacoes = useMemo(() => {
    const set = new Set<string>();
    itens.forEach(it => {
      if (it.localizacao) set.add(it.localizacao);
    });
    return Array.from(set).sort();
  }, [itens]);

  // Pré-computar análises de giro para cada item (O(N))
  const analisesMap = useMemo(() => {
    const map = new Map<string, AlmoxarifadoAnaliseItem>();
    itens.forEach(it => {
      try {
        map.set(it.id, almoxarifadoService.analisarConsumoItem(it.id));
      } catch (err) {
        console.warn('Aviso ao analisar consumo do item:', it.id, err);
      }
    });
    return map;
  }, [itens]);

  // Contadores de status em tempo real
  const contadores = useMemo(() => {
    let normais = 0;
    let estoqueBaixo = 0;
    let reposicaoNecessaria = 0;
    let semEstoque = 0;
    let altoGiro = 0;

    itens.forEach(it => {
      const qtd = it.quantidade ?? it.estoqueAtual ?? 0;
      const min = it.estoqueMinimo || 0;
      const analise = analisesMap.get(it.id);

      if (qtd <= 0) {
        semEstoque++;
      } else if (qtd <= min) {
        reposicaoNecessaria++;
      } else if (qtd <= min * 1.25) {
        estoqueBaixo++;
      } else {
        normais++;
      }

      if (analise && (analise.classificacaoConsumo === 'ALTO_CONSUMO' || analise.classificacaoConsumo === 'CONSUMO_MUITO_ALTO')) {
        altoGiro++;
      }
    });

    return {
      total: itens.length,
      normais,
      estoqueBaixo,
      reposicaoNecessaria,
      semEstoque,
      altoGiro
    };
  }, [itens, analisesMap]);

  // Filtragem e ordenação
  const itensFiltrados = useMemo(() => {
    return itens
      .filter(item => {
        // Busca textual
        if (busca.trim()) {
          const termo = busca.toLowerCase();
          const matchCodigo = (item.codigo || '').toLowerCase().includes(termo);
          const matchDesc = (item.descricao || '').toLowerCase().includes(termo);
          const matchLocal = (item.localizacao || '').toLowerCase().includes(termo);
          const matchFornec = (item.fornecedor || item.fornecedorPadrao || '').toLowerCase().includes(termo);
          const matchCa = (item.ca || item.caNumero || '').toLowerCase().includes(termo);
          if (!matchCodigo && !matchDesc && !matchLocal && !matchFornec && !matchCa) {
            return false;
          }
        }

        // Categoria
        if (categoriaFiltro !== 'TODAS' && item.categoria !== categoriaFiltro) {
          return false;
        }

        // Localização
        if (localFiltro !== 'TODOS' && item.localizacao !== localFiltro) {
          return false;
        }

        // Status
        const qtd = item.quantidade ?? item.estoqueAtual ?? 0;
        const min = item.estoqueMinimo || 0;
        const analise = analisesMap.get(item.id);

        if (statusFiltro === 'SEM_ESTOQUE' && qtd > 0) return false;
        if (statusFiltro === 'REPOSICAO_NECESSARIA' && (qtd > min || qtd <= 0)) return false;
        if (statusFiltro === 'ESTOQUE_BAIXO' && (qtd <= min || qtd > min * 1.25)) return false;
        if (statusFiltro === 'NORMAL' && qtd <= min * 1.25) return false;
        if (statusFiltro === 'ALTO_GIRO') {
          if (!analise || (analise.classificacaoConsumo !== 'ALTO_CONSUMO' && analise.classificacaoConsumo !== 'CONSUMO_MUITO_ALTO')) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (ordenacao === 'codigo') {
          return (a.codigo || '').localeCompare(b.codigo || '');
        }
        if (ordenacao === 'descricao') {
          return (a.descricao || '').localeCompare(b.descricao || '');
        }
        if (ordenacao === 'menor_saldo') {
          return (a.quantidade ?? a.estoqueAtual ?? 0) - (b.quantidade ?? b.estoqueAtual ?? 0);
        }
        if (ordenacao === 'maior_saldo') {
          return (b.quantidade ?? b.estoqueAtual ?? 0) - (a.quantidade ?? a.estoqueAtual ?? 0);
        }
        if (ordenacao === 'maior_valor') {
          const valorA = (a.quantidade ?? a.estoqueAtual ?? 0) * (a.custoUnitario || a.custoMedio || a.precoMedio || 0);
          const valorB = (b.quantidade ?? b.estoqueAtual ?? 0) * (b.custoUnitario || b.custoMedio || b.precoMedio || 0);
          return valorB - valorA;
        }
        return 0;
      });
  }, [itens, busca, categoriaFiltro, localFiltro, statusFiltro, ordenacao, analisesMap]);

  // Item individual selecionado (quando selectedIds.length === 1)
  const singleSelectedItem = useMemo(() => {
    if (selectedIds.length === 1) {
      return itens.find(i => i.id === selectedIds[0]) || null;
    }
    return null;
  }, [selectedIds, itens]);

  const handleToggleSelectAll = () => {
    if (selectedIds.length === itensFiltrados.length && itensFiltrados.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(itensFiltrados.map(i => i.id));
    }
  };

  const isAllSelected = itensFiltrados.length > 0 && selectedIds.length === itensFiltrados.length;
  const isSomeSelected = selectedIds.length > 0 && selectedIds.length < itensFiltrados.length;

  // Agrupamento por localização física / estante para a visão por local
  const itensAgrupadosPorLocalizacao = useMemo(() => {
    const grupos = new Map<string, AlmoxarifadoItem[]>();
    itensFiltrados.forEach(item => {
      const loc = (item.localizacao || 'Almoxarifado Geral (Sem Local Definido)').trim();
      const list = grupos.get(loc) || [];
      list.push(item);
      grupos.set(loc, list);
    });
    return Array.from(grupos.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [itensFiltrados]);

  return (
    <div className="space-y-4">
      {/* Barra de Busca, Ações e Filtros Oficiais (Bordas sutis rounded-md no padrão de Manutenção) */}
      <div className="bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md p-4 rounded-md border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Campo de Busca Inteligente */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Pesquisar por código, peça, estante, fornecedor ou CA..."
              className="w-full pl-10 pr-10 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-900 dark:text-white text-sm placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500 transition-all"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Botões de Ação da Barra */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Seletor de Modo de Visualização (Tabela, Cards, Estantes) */}
            <div className="flex items-center bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-md border border-slate-300 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('TABELA')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'TABELA'
                    ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Tabela Técnica Quadrada com Zebrado"
              >
                <TableIcon size={14} />
                <span className="hidden sm:inline">Tabela</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('CARDS')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'CARDS'
                    ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Grade de Cards com Nível Visual"
              >
                <LayoutGrid size={14} />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('LOCALIZACAO')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'LOCALIZACAO'
                    ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Agrupamento por Estantes e Localização Física"
              >
                <Boxes size={14} />
                <span className="hidden sm:inline">Estantes</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 font-bold text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer"
              title="Escanear QR Code ou Código de Barras com Câmera"
            >
              <Camera size={15} className="text-rose-500" />
              <span>Escanear</span>
            </button>

            {/* Botão de Solicitação de Cotação e Lista de Compras para Fornecedores */}
            <button
              type="button"
              onClick={() => {
                setItensParaPedido([]);
                setIsPedidoCompraModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-md bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold text-xs uppercase tracking-wider shadow-xs shadow-amber-600/20 transition-all cursor-pointer"
              title="Gerar Lista de Compras e Baixar Cotação em PDF para Fornecedores"
            >
              <ShoppingCart size={15} />
              <span>Solicitar Cotação</span>
              {(contadores.semEstoque + contadores.reposicaoNecessaria + contadores.estoqueBaixo) > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-amber-800/80 text-[10px] font-mono leading-none">
                  {contadores.semEstoque + contadores.reposicaoNecessaria + contadores.estoqueBaixo}
                </span>
              )}
            </button>

            {/* Botão Novo Item */}
            <button
              onClick={onOpenNovoItem}
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold text-xs uppercase tracking-wider shadow-xs shadow-rose-600/20 transition-all cursor-pointer"
            >
              <Plus size={15} />
              <span>Cadastrar Peça</span>
            </button>
          </div>
        </div>

        {/* Linha de Filtros Rápidos (Chips Táteis com bordas suaves rounded-md) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200/60 dark:border-slate-800 text-xs">
          {/* Status Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setStatusFiltro('TODOS')}
              className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFiltro === 'TODOS'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'bg-slate-200/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Todos</span>
              <span className="text-[10px] opacity-75 font-mono">({contadores.total})</span>
            </button>

            <button
              onClick={() => setStatusFiltro('REPOSICAO_NECESSARIA')}
              className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFiltro === 'REPOSICAO_NECESSARIA'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100'
              }`}
            >
              <AlertTriangle size={13} />
              <span>Reposição</span>
              <span className="text-[10px] opacity-80 font-mono">({contadores.reposicaoNecessaria})</span>
            </button>

            <button
              onClick={() => setStatusFiltro('ESTOQUE_BAIXO')}
              className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFiltro === 'ESTOQUE_BAIXO'
                  ? 'bg-yellow-500 text-white shadow-xs'
                  : 'bg-yellow-50 dark:bg-yellow-950/30 text-yellow-700 dark:text-yellow-400 hover:bg-yellow-100'
              }`}
            >
              <AlertTriangle size={13} />
              <span>Estoque Baixo</span>
              <span className="text-[10px] opacity-80 font-mono">({contadores.estoqueBaixo})</span>
            </button>

            <button
              onClick={() => setStatusFiltro('NORMAL')}
              className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFiltro === 'NORMAL'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100'
              }`}
            >
              <CheckCircle2 size={13} />
              <span>Conforme</span>
              <span className="text-[10px] opacity-80 font-mono">({contadores.normais})</span>
            </button>

            <button
              onClick={() => setStatusFiltro('SEM_ESTOQUE')}
              className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFiltro === 'SEM_ESTOQUE'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 hover:bg-rose-100'
              }`}
            >
              <XCircle size={13} />
              <span>Zerado</span>
              <span className="text-[10px] opacity-80 font-mono">({contadores.semEstoque})</span>
            </button>

            <button
              onClick={() => setStatusFiltro('ALTO_GIRO')}
              className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFiltro === 'ALTO_GIRO'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-400 hover:bg-orange-100'
              }`}
            >
              <Flame size={13} />
              <span>Alto Giro</span>
              <span className="text-[10px] opacity-80 font-mono">({contadores.altoGiro})</span>
            </button>
          </div>

          {/* Filtros Dropdowns e Ordenação */}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {/* Categoria */}
            <div className="flex items-center gap-1">
              <select
                value={categoriaFiltro}
                onChange={(e) => setCategoriaFiltro(e.target.value)}
                className="py-1 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium focus:ring-1 focus:ring-rose-500 cursor-pointer"
              >
                <option value="TODAS">Todas Categorias</option>
                {categorias.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Localização */}
            {localizacoes.length > 0 && (
              <div className="flex items-center gap-1 hidden sm:flex">
                <select
                  value={localFiltro}
                  onChange={(e) => setLocalFiltro(e.target.value)}
                  className="py-1 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium focus:ring-1 focus:ring-rose-500 cursor-pointer"
                >
                  <option value="TODOS">Todos Locais</option>
                  {localizacoes.map(loc => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Ordenação */}
            <div className="flex items-center gap-1">
              <select
                value={ordenacao}
                onChange={(e) => setOrdenacao(e.target.value as any)}
                className="py-1 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium focus:ring-1 focus:ring-rose-500 cursor-pointer"
              >
                <option value="descricao">Nome (A-Z)</option>
                <option value="codigo">Código</option>
                <option value="menor_saldo">Menor Saldo</option>
                <option value="maior_saldo">Maior Saldo</option>
                <option value="maior_valor">Maior Valor em R$</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* --- ESTADO VAZIO --- */}
      {itensFiltrados.length === 0 ? (
        <div className="bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md rounded-md border border-slate-200 dark:border-slate-800 p-12 text-center shadow-xs">
          <Package size={48} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
          <p className="text-base font-bold text-slate-700 dark:text-slate-300">Nenhuma peça localizada</p>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            Ajuste os filtros de pesquisa ou cadastre uma nova peça para compor o estoque do almoxarifado.
          </p>
          <button
            onClick={onOpenNovoItem}
            className="mt-4 px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider cursor-pointer shadow-xs transition-all"
          >
            + Cadastrar Primeira Peça
          </button>
        </div>
      ) : (
        <>
          {/* ========================================================================= */}
          {/* BARRA DE AÇÕES CONTEXTUAL INTEGRADA ACIONADA PELA FLAG (CHECKBOX)         */}
          {/* ========================================================================= */}
          {selectedIds.length > 0 && (
            <div className="bg-[#1E293B] text-white p-3 rounded-md shadow-md border border-slate-700 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-md bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                  {selectedIds.length}
                </span>
                <div>
                  <div className="text-xs font-black uppercase tracking-wide flex items-center gap-2 flex-wrap">
                    <span>
                      {selectedIds.length === 1 
                        ? `Peça: ${singleSelectedItem?.codigo || ''} - ${singleSelectedItem?.descricao || ''}` 
                        : `${selectedIds.length} Peças Marcadas`}
                    </span>
                    {singleSelectedItem && (
                      <span className="text-[11px] font-normal text-slate-300">
                        (Saldo: <strong className="text-white">{singleSelectedItem.quantidade ?? singleSelectedItem.estoqueAtual ?? 0} {singleSelectedItem.unidade}</strong>)
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {selectedIds.length === 1 ? 'Ações imediatas disponíveis para a peça selecionada' : 'Ações em lote para as peças marcadas'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {singleSelectedItem && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenMovimento('ENTRADA', singleSelectedItem)}
                      className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="Lançar Entrada no Estoque"
                    >
                      <ArrowUpRight size={14} />
                      <span>Entrada</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenMovimento('SAIDA', singleSelectedItem)}
                      disabled={(singleSelectedItem.quantidade ?? singleSelectedItem.estoqueAtual ?? 0) <= 0}
                      className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="Lançar Baixa / Saída de Estoque"
                    >
                      <ArrowDownRight size={14} />
                      <span>Baixa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenFichaItem(singleSelectedItem)}
                      className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-slate-700"
                      title="Abrir Ficha Técnica 360º"
                    >
                      <Eye size={14} />
                      <span>Ficha 360º</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEtiquetaIndividual(singleSelectedItem)}
                      className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-slate-700"
                      title="Gerar e Imprimir Etiqueta com QR Code"
                    >
                      <QrCode size={14} />
                      <span>Etiqueta QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setItensParaPedido([singleSelectedItem]);
                        setIsPedidoCompraModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="Gerar Cotação / Pedido em PDF para esta Peça"
                    >
                      <ShoppingCart size={14} />
                      <span>Cotar (PDF)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditarItem(singleSelectedItem)}
                      className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-blue-400 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-slate-700"
                      title="Editar Cadastro da Peça"
                    >
                      <Edit3 size={14} />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setItemParaExcluir(singleSelectedItem)}
                      className="px-3 py-1.5 rounded-md bg-rose-950/80 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                      title="Excluir Peça do Catálogo"
                    >
                      <Trash2 size={14} />
                      <span>Excluir</span>
                    </button>
                  </>
                )}

                {selectedIds.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const selecionados = itens.filter(i => selectedIds.includes(i.id));
                        setItensParaPedido(selecionados);
                        setIsPedidoCompraModalOpen(true);
                      }}
                      className="px-3.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="Gerar Solicitação de Cotação em PDF das Peças Selecionadas"
                    >
                      <ShoppingCart size={14} />
                      <span>Cotar {selectedIds.length} Peças (PDF)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenEtiquetasEmLote}
                      className="px-3.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCode size={14} />
                      <span>Imprimir {selectedIds.length} Etiquetas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsLoteExcluirOpen(true)}
                      className="px-3.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 size={14} />
                      <span>Excluir {selectedIds.length} Peças</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1.5 rounded-md border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-bold transition cursor-pointer flex items-center gap-1"
                  title="Desmarcar todas as peças"
                >
                  <X size={14} />
                  <span>Desmarcar</span>
                </button>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* MODO MOBILE (< md)                                                        */}
          {/* ========================================================================= */}
          <div className="block md:hidden space-y-3">
            {itensFiltrados.map(item => {
              const qtd = item.quantidade ?? item.estoqueAtual ?? 0;
              const min = item.estoqueMinimo || 0;
              const max = item.estoqueMaximo || 0;
              const unitCost = Number(item.custoUnitario || item.custoMedio || item.precoMedio || 0);
              const medCost = Number(item.custoMedio || unitCost);
              const valorTotal = qtd * (medCost || unitCost);

              const isZerado = qtd <= 0;
              const isRepor = !isZerado && qtd <= min;
              const isBaixo = !isZerado && !isRepor && qtd <= min * 1.25;

              const reserva = reservasMap.get(item.id) || reservasMap.get(item.codigo);
              const qtdReservada = reserva?.totalReservado || 0;
              const qtdDisponivel = Math.max(0, qtd - qtdReservada);
              const analise = analisesMap.get(item.id);

              return (
                <div
                  key={item.id}
                  className={`bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md rounded-md border p-4 shadow-xs space-y-3 relative transition-all ${
                    selectedIds.includes(item.id)
                      ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/25 ring-1 ring-rose-500/40'
                      : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div onClick={e => e.stopPropagation()} className="inline-flex items-center">
                          <input 
                            type="checkbox"
                            checked={selectedIds.includes(item.id)}
                            onChange={() => handleToggleSelect(item.id)}
                            className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500 cursor-pointer mr-1"
                          />
                        </div>
                        <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded">
                          {item.codigo}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-200/60 dark:bg-slate-800 px-2 py-0.5 rounded">
                          {item.categoria}
                        </span>
                        {analise && (analise.classificacaoConsumo === 'CONSUMO_MUITO_ALTO' || analise.classificacaoConsumo === 'ALTO_CONSUMO') && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-orange-500/15 text-orange-600 dark:text-orange-400">
                            <Flame size={10} />
                            Alto Giro
                          </span>
                        )}
                      </div>
                      <h4 
                        onClick={() => onOpenFichaItem(item)}
                        className="font-bold text-sm text-slate-900 dark:text-white mt-1.5 leading-snug cursor-pointer active:text-rose-600"
                      >
                        {item.descricao}
                      </h4>
                    </div>

                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                      isZerado ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                      isRepor ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' :
                      isBaixo ? 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400' :
                      'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    }`}>
                      {isZerado ? <XCircle size={11} /> : isRepor ? <AlertTriangle size={11} /> : isBaixo ? <AlertTriangle size={11} /> : <CheckCircle2 size={11} />}
                      <span>{isZerado ? 'Zerado' : isRepor ? 'Reposição' : isBaixo ? 'Estoque Baixo' : 'Normal'}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-3 rounded-md bg-white dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800/60">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Saldo Físico</span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className={`text-xl font-black ${
                          isZerado ? 'text-rose-600 dark:text-rose-400' :
                          isRepor ? 'text-amber-600 dark:text-amber-400' :
                          isBaixo ? 'text-yellow-600 dark:text-yellow-400' :
                          'text-slate-900 dark:text-white'
                        }`}>
                          {qtd}
                        </span>
                        <span className="text-xs font-bold text-slate-400">{item.unidade}</span>
                      </div>
                      {qtdReservada > 0 && (
                        <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                          {qtdReservada} reserv. (O.S #{reserva?.ordens.join(', #')})
                        </div>
                      )}
                      <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                        Mín: {min} {max > 0 ? `/ Máx: ${max}` : ''}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Valor Unitário</span>
                      <div className="text-sm font-black text-slate-800 dark:text-slate-200 mt-0.5">
                        R$ {unitCost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5 font-bold">
                        Total: R$ {valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5 truncate">
                      <MapPin size={13} className="text-rose-500 shrink-0" />
                      <span className="truncate">{item.localizacao || 'Almoxarifado Geral'}</span>
                    </span>
                    {item.caNumero && (
                      <span className="text-[11px] font-mono text-slate-400 shrink-0">
                        CA: <strong className="text-slate-600 dark:text-slate-300">{item.caNumero}</strong>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ========================================================================= */}
          {/* MODO DESKTOP (>= md): CONFORME viewMode SELECIONADO                       */}
          {/* ========================================================================= */}
          
          {/* 1. MODO TABELA OFICIAL (Referência Cadastro -> Colaboradores com borda completa, divisórias e centralização) */}
          {viewMode === 'TABELA' && (
            <div className="hidden md:block rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden capri-table-container">
              <div className="overflow-x-auto max-h-[580px] overflow-y-auto capri-table-scroll">
                <table className="w-full text-xs text-center border-collapse select-none min-w-[1100px]">
                  <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-950 text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider shadow-xs">
                    <tr className="border-b border-slate-200 dark:border-slate-800 divide-x divide-slate-200 dark:divide-slate-800">
                      <th className="py-3 px-3 text-center font-bold w-28">Código</th>
                      <th className="py-3 px-4 text-center font-bold">Descrição da Peça</th>
                      <th className="py-3 px-3 text-center font-bold w-36">Categoria</th>
                      <th className="py-3 px-3 text-center font-bold w-36">Localização</th>
                      <th className="py-3 px-3 text-center font-bold w-28">Saldo Físico</th>
                      <th className="py-3 px-3 text-center font-bold w-24">Mín / Máx</th>
                      <th className="py-3 px-3 text-center font-bold w-28">Valor Unitário</th>
                      <th className="py-3 px-3 text-center font-bold w-28">Valor Total</th>
                      <th className="py-3 px-3 text-center font-bold w-28">Status</th>
                      <th className="py-3 px-3 text-center font-bold w-36">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {itensFiltrados.map((item) => {
                      const qtd = item.quantidade ?? item.estoqueAtual ?? 0;
                      const min = item.estoqueMinimo || 0;
                      const max = item.estoqueMaximo || 0;
                      const unitCost = Number(item.custoUnitario || item.custoMedio || item.precoMedio || 0);
                      const medCost = Number(item.custoMedio || unitCost);
                      const valorTotal = qtd * (medCost || unitCost);

                      const isZerado = qtd <= 0;
                      const isRepor = !isZerado && qtd <= min;
                      const isBaixo = !isZerado && !isRepor && qtd <= min * 1.25;

                      const reserva = reservasMap.get(item.id) || reservasMap.get(item.codigo);
                      const qtdReservada = reserva?.totalReservado || 0;
                      const analise = analisesMap.get(item.id);

                      return (
                        <tr 
                          key={item.id} 
                          onClick={() => onOpenFichaItem(item)}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors divide-x divide-slate-200 dark:divide-slate-800 cursor-pointer"
                        >
                          {/* Código da Peça */}
                          <td className="py-2.5 px-3 text-center">
                            <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200/50 dark:border-rose-900/40 inline-block">
                              {item.codigo}
                            </span>
                          </td>

                          {/* Descrição da Peça */}
                          <td className="py-2.5 px-4 text-center">
                            <div className="flex flex-col items-center justify-center gap-1">
                              <div className="flex items-center justify-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors truncate max-w-[320px]">
                                  {item.descricao}
                                </span>
                                {analise && analise.classificacaoConsumo === 'CONSUMO_MUITO_ALTO' && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 flex items-center gap-0.5">
                                    <Flame size={10} />
                                    Muito Alto
                                  </span>
                                )}
                                {analise && analise.classificacaoConsumo === 'ALTO_CONSUMO' && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 flex items-center gap-0.5">
                                    <Zap size={10} />
                                    Alto Giro
                                  </span>
                                )}
                              </div>
                              {item.caNumero && (
                                <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1.5">
                                  <span>CA: <strong className="text-slate-600 dark:text-slate-300">{item.caNumero}</strong></span>
                                  {item.caValidade && <span>• Val: {item.caValidade}</span>}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Categoria */}
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {item.categoria || 'Geral'}
                            </span>
                          </td>

                          {/* Localização */}
                          <td className="py-2.5 px-3 text-center text-slate-600 dark:text-slate-400">
                            {item.localizacao ? (
                              <div className="flex items-center justify-center gap-1 text-xs">
                                <MapPin size={13} className="text-rose-500 shrink-0" />
                                <span className="font-medium text-slate-700 dark:text-slate-300">{item.localizacao}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Padrão</span>
                            )}
                          </td>

                          {/* Saldo Físico */}
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex flex-col items-center justify-center">
                              <div className="flex items-center justify-center gap-1">
                                <span className={`font-black text-sm ${
                                  isZerado ? 'text-rose-600 dark:text-rose-400' :
                                  isRepor ? 'text-amber-600 dark:text-amber-400' :
                                  isBaixo ? 'text-yellow-600 dark:text-yellow-400' :
                                  'text-slate-900 dark:text-white'
                                }`}>
                                  {qtd}
                                </span>
                                <span className="text-[10px] text-slate-400 font-bold">{item.unidade}</span>
                              </div>
                              {qtdReservada > 0 && (
                                <span 
                                  className="text-[9px] font-bold px-1 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 mt-0.5"
                                  title={`Reservado em O.S ativas: #${reserva?.ordens.join(', #')}`}
                                >
                                  {qtdReservada} reserv.
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Mínimo e Máximo */}
                          <td className="py-2.5 px-3 text-center text-slate-500 font-mono text-[11px]">
                            <span>{min}</span>
                            <span className="text-slate-400 mx-0.5">/</span>
                            <span>{max > 0 ? max : '∞'}</span>
                          </td>

                          {/* Valor Unitário */}
                          <td className="py-2.5 px-3 text-center">
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              R$ {unitCost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </td>

                          {/* Valor Total */}
                          <td className="py-2.5 px-3 text-center font-black text-slate-900 dark:text-white">
                            R$ {valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>

                          {/* Status */}
                          <td className="py-2.5 px-3 text-center">
                            <span className={`inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              isZerado ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                              isRepor ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' :
                              isBaixo ? 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400' :
                              'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            }`}>
                              {isZerado ? <XCircle size={10} /> : isRepor ? <AlertTriangle size={10} /> : isBaixo ? <AlertTriangle size={10} /> : <CheckCircle2 size={10} />}
                              <span>{isZerado ? 'Zerado' : isRepor ? 'Repor' : isBaixo ? 'Baixo' : 'Conforme'}</span>
                            </span>
                          </td>

                          {/* Ações Individuais */}
                          <td className="py-2.5 px-3 text-center" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => onOpenMovimento('ENTRADA', item)}
                                className="p-1 rounded-md text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                                title="Lançar Entrada"
                              >
                                <ArrowUpRight size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenMovimento('SAIDA', item)}
                                disabled={qtd <= 0}
                                className="p-1 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 transition cursor-pointer"
                                title="Lançar Baixa / Saída"
                              >
                                <ArrowDownRight size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenFichaItem(item)}
                                className="p-1 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition cursor-pointer"
                                title="Ficha Técnica 360º"
                              >
                                <Eye size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEtiquetaIndividual(item)}
                                className="p-1 rounded-md text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition cursor-pointer"
                                title="Etiqueta com QR Code"
                              >
                                <QrCode size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenEditarItem(item)}
                                className="p-1 rounded-md text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer"
                                title="Editar Cadastro"
                              >
                                <Edit3 size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setItemParaExcluir(item)}
                                className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
                                title="Excluir Peça"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. MODO CARDS EM GRADE (Visualização Rápida e Frequente) */}
          {viewMode === 'CARDS' && (
            <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {itensFiltrados.map(item => {
                const qtd = item.quantidade ?? item.estoqueAtual ?? 0;
                const min = item.estoqueMinimo || 0;
                const max = item.estoqueMaximo || 0;
                const unitCost = Number(item.custoUnitario || item.custoMedio || item.precoMedio || 0);
                const valorTotal = qtd * unitCost;

                const isZerado = qtd <= 0;
                const isRepor = !isZerado && qtd <= min;
                const isBaixo = !isZerado && !isRepor && qtd <= min * 1.25;
                const isSelected = selectedIds.includes(item.id);

                // Cálculo da barra de progresso do estoque
                const targetRef = max > 0 ? max : (min > 0 ? min * 2 : 20);
                const percentualEstoque = Math.min(100, Math.max(0, Math.round((qtd / targetRef) * 100)));

                return (
                  <div
                    key={item.id}
                    onClick={() => handleToggleSelect(item.id)}
                    className={`bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md rounded-md border p-4 shadow-xs transition hover:shadow-md cursor-pointer flex flex-col justify-between space-y-3 ${
                      isSelected
                        ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/25 ring-1 ring-rose-500/40'
                        : 'border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    <div>
                      {/* Topo do Card */}
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelect(item.id)}
                            className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500 cursor-pointer"
                          />
                          <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded">
                            {item.codigo}
                          </span>
                        </div>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          isZerado ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                          isRepor ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' :
                          isBaixo ? 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400' :
                          'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        }`}>
                          {isZerado ? 'Zerado' : isRepor ? 'Reposição' : isBaixo ? 'Baixo' : 'Normal'}
                        </span>
                      </div>

                      {/* Descrição */}
                      <h4 
                        onClick={(e) => { e.stopPropagation(); onOpenFichaItem(item); }}
                        className="font-bold text-sm text-slate-900 dark:text-white mt-2 leading-snug line-clamp-2 hover:text-rose-600 transition-colors"
                        title={item.descricao}
                      >
                        {item.descricao}
                      </h4>

                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1 truncate">
                        <MapPin size={12} className="text-rose-500 shrink-0" />
                        <span className="truncate">{item.localizacao || 'Almoxarifado Central'}</span>
                      </div>
                    </div>

                    {/* Barra Visual de Nível de Estoque */}
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="text-slate-400 uppercase">Capacidade / Saldo</span>
                        <span className={isZerado ? 'text-rose-600' : isRepor ? 'text-amber-600' : 'text-slate-700 dark:text-slate-300'}>
                          {qtd} / {max > 0 ? max : (min * 2 || 10)} {item.unidade}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all rounded-full ${
                            isZerado ? 'bg-rose-500 w-0' :
                            isRepor ? 'bg-amber-500' :
                            isBaixo ? 'bg-yellow-400' :
                            'bg-emerald-500'
                          }`}
                          style={{ width: `${percentualEstoque}%` }}
                        />
                      </div>
                    </div>

                    {/* Saldo e Valor */}
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Valor Unitário</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          R$ {unitCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Total em Estoque</span>
                        <span className="font-black text-slate-900 dark:text-white">
                          R$ {valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. MODO LOCALIZAÇÃO (Agrupado por Estante / Corredor) */}
          {viewMode === 'LOCALIZACAO' && (
            <div className="hidden md:block space-y-4">
              {itensAgrupadosPorLocalizacao.map(([loc, itensLoc]) => {
                const totalQtd = itensLoc.reduce((acc, it) => acc + (it.quantidade ?? it.estoqueAtual ?? 0), 0);
                const totalVal = itensLoc.reduce((acc, it) => acc + ((it.quantidade ?? it.estoqueAtual ?? 0) * (it.custoUnitario || it.custoMedio || 0)), 0);

                return (
                  <div key={loc} className="rounded-none border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/90 shadow-xs overflow-hidden">
                    {/* Cabeçalho da Estante / Localização */}
                    <div className="flex items-center justify-between bg-slate-200/80 dark:bg-slate-800/90 px-4 py-2.5 border-b border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-2">
                        <MapPin size={16} className="text-rose-500" />
                        <h4 className="font-black text-xs text-slate-900 dark:text-white uppercase tracking-wider">{loc}</h4>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/80 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                          {itensLoc.length} {itensLoc.length === 1 ? 'peça cadastrada' : 'peças cadastradas'}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">
                          Itens Físicos: <strong className="text-slate-900 dark:text-white font-bold">{totalQtd}</strong>
                        </span>
                        <span className="text-slate-600 dark:text-slate-400 font-medium">
                          Valor na Estante: <strong className="text-emerald-600 dark:text-emerald-400 font-black">R$ {totalVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                        </span>
                      </div>
                    </div>

                    {/* Tabela dos Itens da Localização */}
                    <div className="overflow-x-auto capri-table-scroll">
                      <table className="w-full text-xs text-center border-collapse select-none min-w-[900px]">
                        <thead className="text-[10px] font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider bg-slate-100/90 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                          <tr className="divide-x divide-slate-200 dark:divide-slate-800">
                            <th className="py-2.5 px-3 text-center font-bold w-28">Código</th>
                            <th className="py-2.5 px-4 text-center font-bold">Descrição da Peça</th>
                            <th className="py-2.5 px-3 text-center font-bold w-36">Categoria</th>
                            <th className="py-2.5 px-3 text-center font-bold w-28">Saldo Físico</th>
                            <th className="py-2.5 px-3 text-center font-bold w-28">Valor Unitário</th>
                            <th className="py-2.5 px-3 text-center font-bold w-28">Valor Total</th>
                            <th className="py-2.5 px-3 text-center font-bold w-28">Status</th>
                            <th className="py-2.5 px-3 text-center font-bold w-24">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                          {itensLoc.map((item) => {
                            const qtd = item.quantidade ?? item.estoqueAtual ?? 0;
                            const min = item.estoqueMinimo || 0;
                            const unitCost = Number(item.custoUnitario || item.custoMedio || item.precoMedio || 0);
                            const isZerado = qtd <= 0;
                            const isRepor = !isZerado && qtd <= min;
                            const isBaixo = !isZerado && !isRepor && qtd <= min * 1.25;

                            return (
                              <tr 
                                key={item.id} 
                                onClick={() => onOpenFichaItem(item)}
                                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors divide-x divide-slate-200 dark:divide-slate-800 cursor-pointer"
                              >
                                <td className="py-2 px-3 text-center">
                                  <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200/50 dark:border-rose-900/40 inline-block">
                                    {item.codigo}
                                  </span>
                                </td>
                                <td className="py-2 px-4 text-center">
                                  <span className="font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 truncate max-w-[280px] inline-block">{item.descricao}</span>
                                </td>
                                <td className="py-2 px-3 text-center text-slate-600 dark:text-slate-400">{item.categoria || 'Geral'}</td>
                                <td className="py-2 px-3 text-center font-bold text-slate-900 dark:text-white">{qtd} {item.unidade}</td>
                                <td className="py-2 px-3 text-center text-slate-700 dark:text-slate-300">R$ {unitCost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td className="py-2 px-3 text-center font-bold text-slate-900 dark:text-white">R$ {(qtd * unitCost).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td className="py-2 px-3 text-center">
                                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                    isZerado ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' :
                                    isRepor ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                                    isBaixo ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300' :
                                    'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  }`}>
                                    {isZerado ? 'Zerado' : isRepor ? 'Repor' : isBaixo ? 'Baixo' : 'Normal'}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-center" onClick={e => e.stopPropagation()}>
                                  <div className="flex items-center justify-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => onOpenFichaItem(item)}
                                      className="p-1 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition cursor-pointer"
                                      title="Ficha Técnica 360º"
                                    >
                                      <Eye size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onOpenEditarItem(item)}
                                      className="p-1 rounded-md text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer"
                                      title="Editar Cadastro"
                                    >
                                      <Edit3 size={14} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}



      {/* ========================================================================= */}
      {/* 4. MODAL DE CONFIRMAÇÃO DE EXCLUSÃO EM LOTE DE PEÇAS                     */}
      {/* ========================================================================= */}
      {isLoteExcluirOpen && (typeof document !== 'undefined' ? createPortal(
        <div 
          onClick={(e) => { if (e.target === e.currentTarget && !isDeleting) setIsLoteExcluirOpen(false); }}
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in p-4"
        >
          <div className="bg-white dark:bg-slate-900 max-w-md w-full rounded-md p-6 border border-rose-200 dark:border-rose-900/60 shadow-2xl space-y-4 animate-reveal-down">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
                <Layers size={20} />
              </div>
              <div>
                <h4 className="font-black text-base text-slate-900 dark:text-white">Excluir {selectedIds.length} Peças</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">Operação em lote no Catálogo</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Você selecionou <strong>{selectedIds.length}</strong> peças para exclusão. Elas serão permanentemente removidas do catálogo do Almoxarifado. Deseja prosseguir?
            </p>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsLoteExcluirOpen(false)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusaoEmLote}
                disabled={isDeleting}
                className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black uppercase tracking-wider shadow-sm shadow-rose-600/20 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <Trash2 size={14} />
                <span>{isDeleting ? 'Excluindo...' : `Excluir ${selectedIds.length} Peças`}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE PEÇA */}
      {itemParaExcluir && (typeof document !== 'undefined' ? createPortal(
        <div 
          onClick={(e) => { if (e.target === e.currentTarget && !isDeleting) setItemParaExcluir(null); }}
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in p-4"
        >
          <div className="bg-white dark:bg-slate-900 max-w-md w-full rounded-md p-6 border border-rose-200 dark:border-rose-900/60 shadow-2xl space-y-4 animate-reveal-down">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <h4 className="font-black text-base text-slate-900 dark:text-white">Excluir Peça do Catálogo</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">Esta ação não pode ser desfeita no estoque.</p>
              </div>
            </div>

            <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded">
                  {itemParaExcluir.codigo}
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {itemParaExcluir.descricao}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span>Saldo Físico: <strong>{itemParaExcluir.quantidade ?? itemParaExcluir.estoqueAtual ?? 0} {itemParaExcluir.unidade}</strong></span>
                <span>•</span>
                <span>Categoria: {itemParaExcluir.categoria || 'Geral'}</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Tem certeza que deseja excluir esta peça? Ela será permanentemente removida do banco de dados do Almoxarifado.
            </p>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setItemParaExcluir(null)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusao}
                disabled={isDeleting}
                className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black uppercase tracking-wider shadow-sm shadow-rose-600/20 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <Trash2 size={14} />
                <span>{isDeleting ? 'Excluindo...' : 'Sim, Excluir Peça'}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* 5. MODAL DE ETIQUETAS DE IDENTIFICAÇÃO COM QR CODE */}
      <AlmoxarifadoEtiquetaModal
        isOpen={isEtiquetaModalOpen}
        onClose={() => setIsEtiquetaModalOpen(false)}
        itens={itensParaEtiqueta}
      />

      {/* 6. MODAL DE SCANNER DE CÂMERA (QR CODE E CÓDIGO DE BARRAS) */}
      <AlmoxarifadoScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleScanCode}
      />

      {/* 7. MODAL DE SOLICITAÇÃO DE COMPRA E COTAÇÃO PARA FORNECEDORES EM PDF */}
      <AlmoxarifadoPedidoCompraModal
        isOpen={isPedidoCompraModalOpen}
        onClose={() => {
          setIsPedidoCompraModalOpen(false);
          setItensParaPedido([]);
        }}
        itens={itens}
        itensPreSelecionados={itensParaPedido.length > 0 ? itensParaPedido : undefined}
      />
    </div>
  );
};
