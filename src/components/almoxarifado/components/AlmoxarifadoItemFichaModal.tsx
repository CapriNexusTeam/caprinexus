// src/components/almoxarifado/components/AlmoxarifadoItemFichaModal.tsx - Ficha 360º Completa do Item

import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Package, 
  MapPin, 
  DollarSign, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Wrench, 
  Clock, 
  Building2, 
  ShieldCheck, 
  FileText,
  Plus,
  Minus,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Activity,
  ShoppingCart,
  Calendar,
  Layers,
  BarChart3,
  Flame,
  Check,
  Info,
  Tag
} from 'lucide-react';
import { AlmoxarifadoItem, AlmoxarifadoMovimentacao } from '../../../types/almoxarifadoTypes';
import { almoxarifadoService } from '../../../services/almoxarifadoService';
import { manutencaoService } from '../../../services/manutencaoService';
import { useNotify } from '../../../context/NotificationContext';

interface AlmoxarifadoItemFichaModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: AlmoxarifadoItem | null;
  movimentacoes: AlmoxarifadoMovimentacao[];
  onOpenEntrada: (item: AlmoxarifadoItem) => void;
  onOpenSaida: (item: AlmoxarifadoItem) => void;
  onEditItem: (item: AlmoxarifadoItem) => void;
}

export const AlmoxarifadoItemFichaModal: React.FC<AlmoxarifadoItemFichaModalProps> = ({
  isOpen,
  onClose,
  item,
  movimentacoes,
  onOpenEntrada,
  onOpenSaida,
  onEditItem,
}) => {
  if (!isOpen || !item) return null;

  // Movimentações deste item específico
  const itemMovs = useMemo(() => {
    return movimentacoes.filter(m => m.itemId === item.id || m.codigo === item.codigo);
  }, [movimentacoes, item]);

  // Ordens de serviço onde este item foi utilizado com rastreabilidade do equipamento
  const ordensServicoUtilizadas = useMemo(() => {
    const osMap = new Map<string, { 
      numeroOs: string; 
      data: string; 
      solicitante: string; 
      totalQtd: number; 
      valorTotal: number;
      equipamento?: string;
      ativoTag?: string;
    }>();

    itemMovs.filter(m => m.tipo === 'SAIDA' && m.numeroOs).forEach(m => {
      const key = String(m.numeroOs);
      const curr = osMap.get(key) || {
        numeroOs: key,
        data: m.data,
        solicitante: m.solicitante || m.usuario,
        totalQtd: 0,
        valorTotal: 0,
        equipamento: m.equipamento,
        ativoTag: m.ativoTag
      };
      curr.totalQtd += m.quantidade;
      curr.valorTotal += m.valorTotal;

      // Se a movimentação legada não tiver equipamento, consulta a O.S no serviço
      if (!curr.equipamento || !curr.ativoTag) {
        const ord = manutencaoService.getOrdem(m.numeroOs);
        if (ord) {
          curr.equipamento = ord.equipamento;
          curr.ativoTag = ord.ativoTag;
        }
      }

      osMap.set(key, curr);
    });
    return Array.from(osMap.values());
  }, [itemMovs]);

  const { notify } = useNotify();
  const [isApplyingSugestao, setIsApplyingSugestao] = useState(false);

  // Análise analítica profunda de consumo e sugestão inteligente
  const analise = useMemo(() => {
    try {
      return almoxarifadoService.analisarConsumoItem(item.id);
    } catch (_) {
      return null;
    }
  }, [item, movimentacoes]);

  const handleApplySugestao = async () => {
    if (!analise || analise.estoqueMinimoSugerido === null) return;
    setIsApplyingSugestao(true);
    try {
      await almoxarifadoService.atualizarEstoqueMinimo(item.id, analise.estoqueMinimoSugerido);
      notify.success({
        title: 'Estoque Mínimo Atualizado',
        message: `Estoque mínimo de ${item.codigo} atualizado para ${analise.estoqueMinimoSugerido} ${item.unidade} com sucesso!`
      });
    } catch (err: any) {
      notify.error({ title: 'Erro ao Atualizar', message: err?.message || 'Falha ao atualizar estoque mínimo.' });
    } finally {
      setIsApplyingSugestao(false);
    }
  };

  const valorTotalEstoque = (item.estoqueAtual || 0) * (item.custoMedio || item.custoUnitario || 0);

  const modalContent = (
    <div 
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in p-3 sm:p-6 overflow-y-auto"
    >
      <div 
        role="dialog"
        aria-modal="true"
        className="bg-white dark:bg-slate-900 w-full max-w-4xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-reveal-down"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50/70 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
              <Package size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold">
                  {item.codigo}
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                  {item.categoria}
                </span>
                {item.status === 'SEM_ESTOQUE' && (
                  <span className="text-xs px-2.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 font-bold flex items-center gap-1">
                    <XCircle size={12} /> Sem Estoque
                  </span>
                )}
                {item.status === 'ABAIXO_MINIMO' && (
                  <span className="text-xs px-2.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 font-bold flex items-center gap-1">
                    <AlertTriangle size={12} /> Abaixo do Mínimo
                  </span>
                )}
                {item.status === 'NORMAL' && (
                  <span className="text-xs px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 size={12} /> Conforme
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1">
                {item.descricao}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEditItem(item)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Editar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Action Bar */}
        <div className="px-6 py-3 bg-slate-100/60 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 flex-wrap">
          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <MapPin size={14} className="text-rose-500" />
              Localização: <strong className="text-slate-900 dark:text-white">{item.localizacao || 'Geral'}</strong>
            </span>
            {item.fornecedorPadrao && (
              <span className="flex items-center gap-1 hidden sm:flex">
                <Building2 size={14} className="text-slate-400" />
                Fornecedor: <strong className="text-slate-900 dark:text-white">{item.fornecedorPadrao}</strong>
              </span>
            )}
            {item.caNumero && (
              <span className="flex items-center gap-1">
                <ShieldCheck size={14} className="text-emerald-500" />
                CA: <strong className="text-slate-900 dark:text-white">{item.caNumero}</strong> (Val: {item.caValidade || '—'})
              </span>
            )}
            {item.lote && (
              <span className="flex items-center gap-1">
                <Tag size={14} className="text-blue-500" />
                Lote: <strong className="text-slate-900 dark:text-white">{item.lote}</strong>
              </span>
            )}
            {(item.dataValidade || item.validade) && (
              <span className="flex items-center gap-1">
                <Clock size={14} className="text-amber-500" />
                Validade: <strong className="text-slate-900 dark:text-white">{item.dataValidade || item.validade}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenEntrada(item)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer shadow-xs"
            >
              <Plus size={14} />
              <span>Entrada</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenSaida(item)}
              disabled={item.estoqueAtual <= 0}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer shadow-xs"
            >
              <Minus size={14} />
              <span>Saída</span>
            </button>
          </div>
        </div>

        {/* Content Scroll */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Top 4 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Saldo Atual</span>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {item.estoqueAtual} <span className="text-xs font-normal text-slate-500">{item.unidade}</span>
              </p>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Mínimo: <strong>{item.estoqueMinimo} {item.unidade}</strong>
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Valor Unitário</span>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                R$ {(item.custoUnitario || item.custoMedio || 0).toFixed(2)}
              </p>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Custo médio: R$ {(item.custoMedio || item.custoUnitario || 0).toFixed(2)}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Valor em Estoque</span>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
                R$ {valorTotalEstoque.toFixed(2)}
              </p>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Estoque × Valor Unitário
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Giro de Consumo</span>
              <div className="mt-1">
                {analise?.classificacaoConsumo === 'CONSUMO_MUITO_ALTO' && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-black bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300">
                    <Flame size={13} /> Muito Alto
                  </span>
                )}
                {analise?.classificacaoConsumo === 'ALTO_CONSUMO' && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-black bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300">
                    <Activity size={13} /> Alto
                  </span>
                )}
                {analise?.classificacaoConsumo === 'CONSUMO_NORMAL' && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-black bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                    Normal
                  </span>
                )}
                {analise?.classificacaoConsumo === 'BAIXO_CONSUMO' && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-black bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300">
                    Baixo
                  </span>
                )}
                {(!analise || analise.classificacaoConsumo === 'DADOS_INSUFICIENTES') && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-500">
                    Sem histórico
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">
                {analise?.totalSaidasCount || 0} saídas registradas
              </span>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* ÁREA DE INTELIGÊNCIA DE ESTOQUE, ANÁLISE DE CONSUMO & SUGESTÃO INTELIGENTE */}
          {/* ========================================================================= */}
          <div className="p-5 rounded-3xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/90 dark:border-slate-700/80 space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-700/70">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                    Inteligência de Estoque & Análise de Consumo
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cálculos baseados em dados reais de movimentações e comportamento de saídas
                  </p>
                </div>
              </div>

              {analise && analise.temHistoricoSuficiente && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-500">Tendência:</span>
                  {analise.tendencia === 'ALTA' && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                      <TrendingUp size={13} /> Aumento (+{analise.tendenciaPercentual}%)
                    </span>
                  )}
                  {analise.tendencia === 'BAIXA' && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center gap-1">
                      <TrendingDown size={13} /> Redução ({analise.tendenciaPercentual}%)
                    </span>
                  )}
                  {analise.tendencia === 'ESTAVEL' && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      ➔ Estável
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Grade de Indicadores de Consumo */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Consumido</span>
                <span className="text-base font-black text-slate-900 dark:text-white">
                  {analise?.totalConsumidoGeral || 0} <span className="text-[10px] font-normal text-slate-400">{item.unidade}</span>
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Histórico geral</span>
              </div>

              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Consumo no Mês</span>
                <span className="text-base font-black text-slate-900 dark:text-white">
                  {analise?.consumoMesAtual || 0} <span className="text-[10px] font-normal text-slate-400">{item.unidade}</span>
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Mês corrente</span>
              </div>

              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Últimos 3 Meses</span>
                <span className="text-base font-black text-slate-900 dark:text-white">
                  {analise?.consumoUltimos3Meses || 0} <span className="text-[10px] font-normal text-slate-400">{item.unidade}</span>
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Trimestre</span>
              </div>

              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Média Mensal</span>
                <span className="text-base font-black text-rose-600 dark:text-rose-400">
                  {analise?.mediaMensalConsumo || 0} <span className="text-[10px] font-normal text-slate-400">{item.unidade}</span>
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{analise?.mediaDiariaConsumo || 0}/dia</span>
              </div>

              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Qtd de Saídas</span>
                <span className="text-base font-black text-slate-900 dark:text-white">
                  {analise?.totalSaidasCount || 0} <span className="text-[10px] font-normal text-slate-400">ocorrências</span>
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{ordensServicoUtilizadas.length} em O.S</span>
              </div>

              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Última Saída</span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                  {analise?.ultimaSaidaData || 'Sem registro'}
                </span>
                <span className="text-[10px] text-slate-400 block truncate mt-0.5" title={analise?.ultimaSaidaMotivo || ''}>
                  {analise?.ultimaSaidaMotivo || 'Nenhum'}
                </span>
              </div>
            </div>

            {/* Box Inteligente: Estoque Mínimo Atual vs Sugestão do Sistema */}
            <div className={`p-4 rounded-2xl border transition-all ${
              analise?.temHistoricoSuficiente && analise.estoqueMinimoSugerido !== null
                ? 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-900/50 shadow-xs'
                : 'bg-slate-100/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
            }`}>
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="space-y-1.5 flex-1 min-w-[280px]">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Estoque Mínimo Inteligente
                    </span>
                    {analise?.temHistoricoSuficiente && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/40">
                        Cálculo Automatizado
                      </span>
                    )}
                  </div>

                  {analise?.temHistoricoSuficiente && analise.estoqueMinimoSugerido !== null ? (
                    <div>
                      <div className="flex items-center gap-6 mt-1 flex-wrap">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">Estoque Mínimo Atual</span>
                          <span className="text-lg font-black text-slate-700 dark:text-slate-300">
                            {item.estoqueMinimo} <span className="text-xs font-normal text-slate-400">{item.unidade}</span>
                          </span>
                        </div>
                        <div className="text-slate-400 font-black">→</div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block flex items-center gap-1">
                            <Sparkles size={12} /> Sugestão do Sistema
                          </span>
                          <span className="text-xl font-black text-rose-600 dark:text-rose-400">
                            {analise.estoqueMinimoSugerido} <span className="text-xs font-normal text-rose-500">{item.unidade}</span>
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                        <strong>Motivo:</strong> {analise.motivoSugestao}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <Info size={16} className="text-slate-400 shrink-0" />
                      <span>
                        <strong>Dados insuficientes para calcular o estoque mínimo sugerido.</strong> O usuário poderá definir o mínimo manualmente através da edição. Conforme novas saídas ocorrerem, o sistema gerará a sugestão automaticamente.
                      </span>
                    </div>
                  )}
                </div>

                {analise?.temHistoricoSuficiente && analise.estoqueMinimoSugerido !== null && (
                  <div className="shrink-0 flex flex-col items-end justify-center">
                    <button
                      type="button"
                      onClick={handleApplySugestao}
                      disabled={isApplyingSugestao || item.estoqueMinimo === analise.estoqueMinimoSugerido}
                      className="px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
                    >
                      <Check size={15} />
                      <span>{isApplyingSugestao ? 'Atualizando...' : item.estoqueMinimo === analise.estoqueMinimoSugerido ? 'Sugestão já Aplicada' : 'Aceitar e Aplicar Sugestão'}</span>
                    </button>
                    <span className="text-[10px] text-slate-400 mt-1">
                      Não altera sem sua aprovação expressa
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Card de Sugestão de Compra / Reposição (Recomendação) */}
            {analise && (analise.sugestaoCompraQtd > 0 || item.estoqueAtual <= item.estoqueMinimo) && (
              <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 flex items-start justify-between gap-4 flex-wrap">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ShoppingCart size={16} className="text-amber-600 dark:text-amber-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Recomendação de Compra / Reposição
                    </span>
                  </div>
                  <p className="text-xs text-amber-900 dark:text-amber-200">
                    {analise.classificacaoConsumo === 'ALTO_CONSUMO' || analise.classificacaoConsumo === 'CONSUMO_MUITO_ALTO'
                      ? 'Este item apresenta consumo elevado nas manutenções operacionais.'
                      : 'Este item atingiu o nível crítico de segurança do estoque.'} Considere repor antes de ruptura.
                  </p>
                  <div className="flex items-center gap-4 text-xs font-bold text-slate-700 dark:text-slate-300 pt-1">
                    <span>Consumo médio: <strong>{analise.mediaMensalConsumo} {item.unidade}/mês</strong></span>
                    <span>•</span>
                    <span>Estoque atual: <strong>{item.estoqueAtual} {item.unidade}</strong></span>
                    <span>•</span>
                    <span>Estoque mínimo: <strong>{item.estoqueMinimo} {item.unidade}</strong></span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400 block">
                    Sugestão de Reposição
                  </span>
                  <span className="text-xl font-black text-amber-700 dark:text-amber-300">
                    +{analise.sugestaoCompraQtd || (item.estoqueMinimo - item.estoqueAtual + 5)} {item.unidade}
                  </span>
                  <span className="text-[10px] text-amber-600/80 dark:text-amber-400/70 block mt-0.5">
                    Recomendação de pedido
                  </span>
                </div>
              </div>
            )}

            {/* Gráfico Visual Simples de Consumo Mensal por Período */}
            {analise && analise.historicoMensal.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <BarChart3 size={15} className="text-rose-500" />
                    <span>Consumo Mensal por Período (Últimos 6 Meses)</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Quantidades baixadas no estoque
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                  {(() => {
                    const meses = [...analise.historicoMensal].reverse();
                    const maxQtd = Math.max(...meses.map(m => m.quantidade), 1);

                    return (
                      <div className="grid grid-cols-6 gap-2 items-end h-28 pt-4">
                        {meses.map(m => {
                          const pct = (m.quantidade / maxQtd) * 100;
                          return (
                            <div key={m.mesAno} className="flex flex-col items-center gap-1.5 h-full justify-end group">
                              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity">
                                {m.quantidade}
                              </span>
                              <div className="w-full max-w-[40px] bg-slate-100 dark:bg-slate-800 rounded-t-lg overflow-hidden h-16 flex items-end">
                                <div 
                                  className={`w-full rounded-t-lg transition-all ${
                                    m.quantidade > 0 ? 'bg-rose-500 dark:bg-rose-400' : 'bg-transparent'
                                  }`}
                                  style={{ height: `${Math.max(pct, m.quantidade > 0 ? 10 : 0)}%` }}
                                  title={`${m.mesRotulo}: ${m.quantidade} ${item.unidade} (R$ ${m.valorTotal.toFixed(2)})`}
                                />
                              </div>
                              <span className="text-[10px] font-semibold text-slate-500 truncate">
                                {m.mesRotulo}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>

          {/* Lista Técnica de Equipamentos Compatíveis (BOM) e Ordens de Serviço (O.S) - Exclusivo do Armazém */}
          {(item.area || 'armazem') === 'armazem' && (
            <>
              {/* Lista Técnica de Equipamentos Compatíveis (BOM) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <Layers size={16} className="text-blue-500" />
                    <span>Lista Técnica de Equipamentos (BOM)</span>
                  </h3>
                  <span className="text-xs font-bold text-slate-500">
                    {item.equipamentosCompativeis?.length || 0} máquinas vinculadas
                  </span>
                </div>

                {item.equipamentosCompativeis && item.equipamentosCompativeis.length > 0 ? (
                  <div className="p-4 rounded-2xl bg-blue-50/40 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/50">
                    <div className="flex flex-wrap gap-2">
                      {item.equipamentosCompativeis.map(eq => (
                        <div
                          key={eq}
                          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-800 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 shadow-xs"
                        >
                          <span className="p-1 rounded-md bg-blue-50 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400">
                            ⚙️
                          </span>
                          <span>{eq}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span>Nenhum equipamento vinculado à lista técnica desta peça ainda.</span>
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold border border-blue-200/60 hover:bg-blue-100 cursor-pointer"
                    >
                      + Vincular no Cadastro
                    </button>
                  </div>
                )}
              </div>

              {/* Vínculo com Ordens de Serviço (O.S) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <Wrench size={16} className="text-amber-500" />
                    <span>Ordens de Serviço Onde Esta Peça Foi Aplicada</span>
                  </h3>
                  <span className="text-xs font-bold text-slate-500">
                    {ordensServicoUtilizadas.length} O.S registradas
                  </span>
                </div>

                {ordensServicoUtilizadas.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
                    Nenhuma Ordem de Serviço utilizou esta peça até o momento.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-900">
                    {ordensServicoUtilizadas.map(os => (
                      <div key={os.numeroOs} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <div className="flex items-start sm:items-center gap-3">
                          <span className="font-mono font-black text-amber-600 dark:text-amber-400 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 shrink-0">
                            O.S #{os.numeroOs}
                          </span>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white text-xs">
                                {os.equipamento || 'Equipamento Geral'}
                              </span>
                              {os.ativoTag && (
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                                  TAG: {os.ativoTag}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-slate-400 text-[11px] mt-0.5">
                              <span>Data: {os.data}</span>
                              <span>•</span>
                              <span>Técnico: {os.solicitante}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-left sm:text-right shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100 dark:border-slate-800">
                          <span className="font-bold text-slate-900 dark:text-white block text-sm">
                            {os.totalQtd} {item.unidade}
                          </span>
                          <span className="text-slate-500 font-mono text-[11px] block">
                            Total: R$ {os.valorTotal.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Histórico Transacional (Kardex do Item) */}
          <div className="space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Clock size={16} className="text-rose-500" />
              <span>Histórico de Entradas, Saídas e Ajustes</span>
            </h3>

            {itemMovs.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
                Nenhuma movimentação registrada para este item.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 border-b border-slate-200 dark:border-slate-700 uppercase font-black tracking-wider text-[10px]">
                    <tr>
                      <th className="px-3.5 py-3">Tipo</th>
                      <th className="px-3.5 py-3">Data/Hora</th>
                      <th className="px-3.5 py-3">Qtd</th>
                      <th className="px-3.5 py-3">Saldo</th>
                      <th className="px-3.5 py-3">Destino/Origem</th>
                      <th className="px-3.5 py-3">Responsável</th>
                      <th className="px-3.5 py-3">O.S</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {itemMovs.map(m => (
                      <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2.5">
                          {m.tipo === 'ENTRADA' && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                              <ArrowDownLeft size={11} /> Entrada
                            </span>
                          )}
                          {m.tipo === 'SAIDA' && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 font-bold inline-flex items-center gap-1">
                              <ArrowUpRight size={11} /> Saída
                            </span>
                          )}
                          {m.tipo === 'AJUSTE' && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-bold">
                              Ajuste
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 font-medium text-slate-700 dark:text-slate-300">
                          {m.data} {m.dataHora ? m.dataHora.substring(11, 16) : ''}
                        </td>
                        <td className="px-3.5 py-2.5 font-bold text-slate-900 dark:text-white">
                          {m.tipo === 'SAIDA' ? `-${m.quantidade}` : `+${m.quantidade}`} {item.unidade}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-600 dark:text-slate-400">
                          {m.saldoResultante} {item.unidade}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                          {m.destino || m.origem || 'Almoxarifado'}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400">
                          {m.solicitante || m.usuario}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {m.numeroOs ? (
                            <div>
                              <span className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400 block">
                                #{m.numeroOs}
                              </span>
                              {m.equipamento && (
                                <span className="text-[10px] text-slate-400 truncate block max-w-[120px]" title={m.equipamento}>
                                  {m.equipamento}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
