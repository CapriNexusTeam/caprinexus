import React, { useMemo, useState } from 'react';
import { 
  AlmoxarifadoItem, 
  AlmoxarifadoMovimentacao, 
  AlmoxarifadoSolicitacao,
  AlmoxarifadoArea
} from '../../../types/almoxarifadoTypes';
import { 
  Boxes, 
  DollarSign, 
  AlertTriangle, 
  XCircle, 
  ArrowUpRight, 
  ArrowDownRight, 
  RotateCw, 
  Clock, 
  Layers, 
  Wrench,
  TrendingUp,
  FileText,
  CheckCircle2,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  Flame,
  Activity,
  ShoppingCart,
  TrendingDown,
  Info,
  BarChart3
} from 'lucide-react';
import { almoxarifadoService } from '../../../services/almoxarifadoService';
import { AlmoxarifadoPedidoCompraModal } from '../components/AlmoxarifadoPedidoCompraModal';

interface AlmoxarifadoDashboardTabProps {
  itens: AlmoxarifadoItem[];
  movimentacoes: AlmoxarifadoMovimentacao[];
  solicitacoes: AlmoxarifadoSolicitacao[];
  area?: AlmoxarifadoArea;
  onOpenNovoItem: () => void;
  onOpenMovimento: (tipo?: 'ENTRADA' | 'SAIDA' | 'AJUSTE', itemPreSelecionado?: AlmoxarifadoItem) => void;
  onOpenFichaItem: (item: AlmoxarifadoItem) => void;
  onOpenNovaSolicitacao: () => void;
  onNavigateTab: (tabId: string) => void;
}

export const AlmoxarifadoDashboardTab: React.FC<AlmoxarifadoDashboardTabProps> = ({
  itens,
  movimentacoes,
  solicitacoes,
  area = 'armazem',
  onOpenNovoItem,
  onOpenMovimento,
  onOpenFichaItem,
  onOpenNovaSolicitacao,
  onNavigateTab
}) => {
  const [isPedidoModalOpen, setIsPedidoModalOpen] = useState(false);
  // Cálculos de Indicadores
  const stats = useMemo(() => {
    const totalItens = itens.length;
    let saldoTotalPecas = 0;
    let valorTotalEstoque = 0;
    let itensCriticosCount = 0;
    let itensZeradosCount = 0;

    itens.forEach(it => {
      const qtd = it.quantidade ?? it.estoqueAtual ?? 0;
      const preco = it.custoUnitario || it.custoMedio || it.precoMedio || 0;
      saldoTotalPecas += qtd;
      valorTotalEstoque += (qtd * preco);

      if (qtd <= 0) {
        itensZeradosCount++;
      } else if (qtd <= (it.estoqueMinimo || 0)) {
        itensCriticosCount++;
      }
    });

    // Taxa de Disponibilidade (%)
    const taxaDisponibilidade = totalItens > 0 
      ? (((totalItens - (itensCriticosCount + itensZeradosCount)) / totalItens) * 100) 
      : 100;

    // Movimentações no mês atual
    const now = new Date();
    const anoAtual = now.getFullYear();
    const mesAtual = now.getMonth();

    let entradasMesQtd = 0;
    let entradasMesValor = 0;
    let saidasMesQtd = 0;
    let saidasMesValor = 0;
    let custoPecasOsMes = 0;

    movimentacoes.forEach(m => {
      const dataMov = new Date(m.data || m.dataHora);
      if (!isNaN(dataMov.getTime()) && dataMov.getFullYear() === anoAtual && dataMov.getMonth() === mesAtual) {
        if (m.tipo === 'ENTRADA') {
          entradasMesQtd += (m.quantidade || 0);
          entradasMesValor += (m.valorTotal || 0);
        } else if (m.tipo === 'SAIDA') {
          saidasMesQtd += (m.quantidade || 0);
          saidasMesValor += (m.valorTotal || 0);
          if (m.numeroOs) {
            custoPecasOsMes += (m.valorTotal || 0);
          }
        }
      }
    });

    const solicitacoesPendentes = solicitacoes.filter(s => s.status === 'PENDENTE' || s.status === 'SEPARACAO').length;

    return {
      totalItens,
      saldoTotalPecas,
      valorTotalEstoque,
      itensCriticosCount,
      itensZeradosCount,
      taxaDisponibilidade,
      entradasMesQtd,
      entradasMesValor,
      saidasMesQtd,
      saidasMesValor,
      custoPecasOsMes,
      solicitacoesPendentes
    };
  }, [itens, movimentacoes, solicitacoes]);

  // Análise Avançada de Catálogo, Giro e Criticidade
  const analiseGeral = useMemo(() => {
    return almoxarifadoService.analisarCatalogoCompleto(area);
  }, [itens, movimentacoes, area]);

  // Movimentações recentes
  const ultimasMovimentacoes = useMemo(() => {
    return [...movimentacoes]
      .sort((a, b) => new Date(b.dataHora || b.data).getTime() - new Date(a.dataHora || a.data).getTime())
      .slice(0, 6);
  }, [movimentacoes]);

  // Distribuição por Categoria
  const categoriasResumo = useMemo(() => {
    const mapa: Record<string, { count: number; valor: number }> = {};
    itens.forEach(it => {
      const cat = it.categoria || 'Geral';
      if (!mapa[cat]) {
        mapa[cat] = { count: 0, valor: 0 };
      }
      mapa[cat].count++;
      const qtd = it.quantidade ?? it.estoqueAtual ?? 0;
      const preco = it.custoUnitario || it.custoMedio || it.precoMedio || 0;
      mapa[cat].valor += (qtd * preco);
    });

    return Object.entries(mapa)
      .map(([nome, dados]) => ({
        nome,
        count: dados.count,
        valor: dados.valor,
        pct: stats.valorTotalEstoque > 0 ? (dados.valor / stats.valorTotalEstoque) * 100 : 0
      }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5);
  }, [itens, stats.valorTotalEstoque]);

  // Monitoramento de NR-6 (C.A de EPIs) e Validades de Lotes
  const alertasValidadeENR6 = useMemo(() => {
    const hoje = new Date().setHours(0, 0, 0, 0);
    const diasLimiteAlerta = 45; // 45 dias para alerta preventivo

    const episCaVencido: { item: AlmoxarifadoItem; dias: number; dataFormatada: string }[] = [];
    const episCaVencendo: { item: AlmoxarifadoItem; dias: number; dataFormatada: string }[] = [];
    const itensLoteVencido: { item: AlmoxarifadoItem; dias: number; dataFormatada: string }[] = [];
    const itensLoteVencendo: { item: AlmoxarifadoItem; dias: number; dataFormatada: string }[] = [];

    itens.forEach(it => {
      // 1. Checa CA
      if (it.caValidade) {
        const caDate = new Date(it.caValidade).getTime();
        if (!isNaN(caDate)) {
          const diffDias = Math.ceil((caDate - hoje) / (1000 * 60 * 60 * 24));
          const dataFormatada = new Date(it.caValidade).toLocaleDateString('pt-BR');
          if (diffDias < 0) {
            episCaVencido.push({ item: it, dias: Math.abs(diffDias), dataFormatada });
          } else if (diffDias <= diasLimiteAlerta) {
            episCaVencendo.push({ item: it, dias: diffDias, dataFormatada });
          }
        }
      }

      // 2. Checa Validade de Lote / Químico
      const val = it.dataValidade || it.validade;
      if (val) {
        const valDate = new Date(val).getTime();
        if (!isNaN(valDate)) {
          const diffDias = Math.ceil((valDate - hoje) / (1000 * 60 * 60 * 24));
          const dataFormatada = new Date(val).toLocaleDateString('pt-BR');
          if (diffDias < 0) {
            itensLoteVencido.push({ item: it, dias: Math.abs(diffDias), dataFormatada });
          } else if (diffDias <= diasLimiteAlerta) {
            itensLoteVencendo.push({ item: it, dias: diffDias, dataFormatada });
          }
        }
      }
    });

    const totalProblemas = episCaVencido.length + itensLoteVencido.length;
    const totalAlertas = episCaVencendo.length + itensLoteVencendo.length;

    return {
      episCaVencido,
      episCaVencendo,
      itensLoteVencido,
      itensLoteVencendo,
      totalProblemas,
      totalAlertas,
      temAlertas: (totalProblemas + totalAlertas) > 0
    };
  }, [itens]);

  // Curva ABC de Estoque (Classe A: ~75%, Classe B: ~17%, Classe C: ~8%)
  const curvaABCResumo = useMemo(() => {
    const { classeA, classeB, classeC } = analiseGeral.curvaABC;
    const valorA = classeA.reduce((sum, i) => sum + i.valorTotalEstoque, 0);
    const valorB = classeB.reduce((sum, i) => sum + i.valorTotalEstoque, 0);
    const valorC = classeC.reduce((sum, i) => sum + i.valorTotalEstoque, 0);
    const total = valorA + valorB + valorC || 1;

    return {
      classeA,
      classeB,
      classeC,
      valorA,
      valorB,
      valorC,
      pctA: (valorA / total) * 100,
      pctB: (valorB / total) * 100,
      pctC: (valorC / total) * 100,
      countA: classeA.length,
      countB: classeB.length,
      countC: classeC.length,
    };
  }, [analiseGeral.curvaABC]);

  // Helper para localizar o objeto item original a partir do id ou código
  const getItemOriginal = (itemIdOrCode: string): AlmoxarifadoItem | undefined => {
    return itens.find(it => it.id === itemIdOrCode || it.codigo === itemIdOrCode);
  };

  return (
    <div className="space-y-5">
      {/* 1. Grade de KPIs Principais Operacionais & Inteligência (6 Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total de Peças */}
        <div 
          onClick={() => onNavigateTab('estoque')}
          className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group hover:border-rose-500/40 transition-all cursor-pointer min-h-[104px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total de Peças</span>
            <div className="p-1.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <Boxes size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-none">
              {stats.totalItens} <span className="text-[11px] font-semibold text-slate-400">itens</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Físico: <strong className="text-slate-800 dark:text-slate-200">{stats.saldoTotalPecas.toLocaleString('pt-BR')}</strong> un.
            </p>
          </div>
        </div>

        {/* Custo Total do Estoque */}
        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group hover:border-emerald-500/40 transition-all min-h-[104px] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Custo do Estoque</span>
            <div className="p-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <DollarSign size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 truncate leading-none">
              R$ {stats.valorTotalEstoque.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Valor em prateleira
            </p>
          </div>
        </div>

        {/* Reposição Necessária / Ruptura */}
        <div 
          onClick={() => onNavigateTab('estoque')}
          className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group hover:border-amber-500/40 transition-all cursor-pointer min-h-[104px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Abaixo do Mínimo</span>
            <div className="p-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <AlertTriangle size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 leading-none">
              {stats.itensCriticosCount} <span className="text-[11px] font-semibold text-slate-400">críticos</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Reposição imediata
            </p>
          </div>
        </div>

        {/* Peças Zeradas */}
        <div 
          onClick={() => onNavigateTab('estoque')}
          className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group hover:border-rose-500/40 transition-all cursor-pointer min-h-[104px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Estoque Zerado</span>
            <div className="p-1.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <XCircle size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 leading-none">
              {stats.itensZeradosCount} <span className="text-[11px] font-semibold text-slate-400">zerados</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Ruptura operacional
            </p>
          </div>
        </div>

        {/* Peças de Alto Consumo */}
        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group hover:border-orange-500/40 transition-all min-h-[104px] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Alto Consumo</span>
            <div className="p-1.5 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400">
              <Flame size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-orange-600 dark:text-orange-400 leading-none">
              {analiseGeral.itensAltoConsumo.length} <span className="text-[11px] font-semibold text-slate-400">peças</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Giro elevado
            </p>
          </div>
        </div>

        {/* Peças com Tendência de Alta */}
        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group hover:border-blue-500/40 transition-all min-h-[104px] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Aceleração</span>
            <div className="p-1.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <TrendingUp size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400 leading-none">
              {analiseGeral.itensTendenciaAlta.length} <span className="text-[11px] font-semibold text-slate-400">em alta</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Demanda crescente
            </p>
          </div>
        </div>
      </div>

      {/* Banner de Conformidade Normativa NR-6 (C.A de EPIs) & Monitoramento de Validades */}
      {alertasValidadeENR6.temAlertas && (
        <div className="p-4 rounded-3xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 shadow-xs space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-amber-200/60 dark:border-amber-900/40">
            <div className="flex items-center gap-2">
              <ShieldCheck className="text-amber-600 dark:text-amber-400" size={18} />
              <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wide">
                Conformidade Normativa NR-6 & Rastreabilidade de Validades
              </h3>
            </div>
            <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
              {alertasValidadeENR6.totalProblemas > 0 ? `${alertasValidadeENR6.totalProblemas} Vencidos` : `${alertasValidadeENR6.totalAlertas} Próximos do Vencimento`}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {alertasValidadeENR6.episCaVencido.map(({ item, dias, dataFormatada }) => (
              <div 
                key={item.id} 
                onClick={() => onOpenFichaItem(item)}
                className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 hover:border-rose-400 cursor-pointer transition-all flex items-start justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-300 text-[11px]">
                    <span className="bg-rose-100 dark:bg-rose-900/60 px-1.5 py-0.5 rounded font-mono">{item.codigo}</span>
                    <span>C.A VENCIDO ({dataFormatada})</span>
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 font-semibold mt-1 truncate max-w-[220px]">
                    {item.descricao}
                  </p>
                  <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5">
                    CA nº {item.caNumero || '—'} expirou há {dias} dias. Proibido fornecer (NR-6).
                  </p>
                </div>
                <ChevronRight size={14} className="text-rose-400 shrink-0 mt-1" />
              </div>
            ))}

            {alertasValidadeENR6.episCaVencendo.map(({ item, dias, dataFormatada }) => (
              <div 
                key={item.id} 
                onClick={() => onOpenFichaItem(item)}
                className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 hover:border-amber-400 cursor-pointer transition-all flex items-start justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300 text-[11px]">
                    <span className="bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.5 rounded font-mono">{item.codigo}</span>
                    <span>C.A VENCE EM {dias} DIAS</span>
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 font-semibold mt-1 truncate max-w-[220px]">
                    {item.descricao}
                  </p>
                  <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                    CA nº {item.caNumero || '—'} vence em {dataFormatada}. Acionar SESMT.
                  </p>
                </div>
                <ChevronRight size={14} className="text-amber-400 shrink-0 mt-1" />
              </div>
            ))}

            {alertasValidadeENR6.itensLoteVencido.map(({ item, dias, dataFormatada }) => (
              <div 
                key={item.id} 
                onClick={() => onOpenFichaItem(item)}
                className="p-3 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/60 hover:border-orange-400 cursor-pointer transition-all flex items-start justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-orange-700 dark:text-orange-300 text-[11px]">
                    <span className="bg-orange-100 dark:bg-orange-900/60 px-1.5 py-0.5 rounded font-mono">{item.codigo}</span>
                    <span>LOTE VENCIDO ({dataFormatada})</span>
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 font-semibold mt-1 truncate max-w-[220px]">
                    {item.descricao}
                  </p>
                  <p className="text-[10px] text-orange-600 dark:text-orange-400 mt-0.5">
                    Lote {item.lote || '—'} expirado. Saldo: {item.estoqueAtual} {item.unidade}.
                  </p>
                </div>
                <ChevronRight size={14} className="text-orange-400 shrink-0 mt-1" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Seção Central: Peças que Merecem Atenção (Score Multicritério) + Resumo do Mês */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Peças Críticas que Merecem Atenção (Prioridade de Reposição) */}
        <div className="lg:col-span-2 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-amber-500" size={18} />
              <div>
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                  Peças que Merecem Atenção (Prioridade de Reposição)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Priorizadas por score multicritério: ruptura + giro de consumo + valor unitário
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPedidoModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white text-xs font-black flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                title="Abrir Central de Cotação e Pedido de Compra Automatizado"
              >
                <ShoppingCart size={13} />
                <span className="hidden sm:inline">Gerar Pedido de Compra</span>
                <span className="sm:hidden">Pedido</span>
                {analiseGeral.itensCriticos.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-black">
                    {analiseGeral.itensCriticos.length}
                  </span>
                )}
              </button>

              <button 
                onClick={() => onNavigateTab('estoque')}
                className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer flex items-center gap-1 shrink-0"
              >
                <span>Catálogo</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/60">
            {analiseGeral.itensCriticos.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                <CheckCircle2 size={32} className="mx-auto text-emerald-500 mb-2 opacity-80" />
                Nenhuma peça em situação crítica ou risco iminente de ruptura. Estoque em perfeita conformidade!
              </div>
            ) : (
              analiseGeral.itensCriticos.slice(0, 6).map(a => {
                const itemOriginal = getItemOriginal(a.itemId);
                const isZerado = a.estoqueAtual <= 0;

                return (
                  <div key={a.itemId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 px-2 rounded-xl transition-colors">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                          {a.codigo}
                        </span>
                        <span 
                          onClick={() => itemOriginal && onOpenFichaItem(itemOriginal)}
                          className="font-bold text-xs text-slate-900 dark:text-white truncate hover:text-rose-600 cursor-pointer"
                        >
                          {a.descricao}
                        </span>

                        {/* Badge de Grau de Criticidade */}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          a.grauCriticidade === 'CRITICO' ? 'bg-rose-500/10 text-rose-600 border border-rose-500/20' :
                          a.grauCriticidade === 'ALTO' ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20' :
                          'bg-blue-500/10 text-blue-600 border border-blue-500/20'
                        }`}>
                          {a.grauCriticidade === 'CRITICO' ? 'Risco Crítico' : a.grauCriticidade === 'ALTO' ? 'Atenção Alta' : 'Monitorar'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                        <span>Saldo: <strong className={isZerado ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}>{a.estoqueAtual}</strong> / Mín: <strong className="text-slate-700 dark:text-slate-300">{a.estoqueMinimoAtual}</strong></span>
                        <span>Média Consumo: <strong className="text-slate-700 dark:text-slate-300">{a.mediaMensalConsumo} un/mês</strong></span>
                        {a.sugestaoCompraQtd > 0 && (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded">
                            <ShoppingCart size={11} />
                            Comprar: +{a.sugestaoCompraQtd} un.
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {itemOriginal && (
                        <>
                          <button
                            onClick={() => onOpenFichaItem(itemOriginal)}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
                          >
                            Ficha
                          </button>
                          <button
                            onClick={() => onOpenMovimento('ENTRADA', itemOriginal)}
                            title="Registrar Entrada Imediata"
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1"
                          >
                            <ArrowUpRight size={13} />
                            <span>Entrada</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Resumo Financeiro do Mês Atual + Categorias */}
        <div className="space-y-4">
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <TrendingUp size={16} className="text-rose-500" />
              <span>Movimento do Mês Atual</span>
            </h3>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/40 dark:border-emerald-800/40">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-600">
                    <ArrowUpRight size={17} />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Entradas / Compras</div>
                    <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                      R$ {stats.entradasMesValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  +{stats.entradasMesQtd} un.
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/40 dark:border-rose-800/40">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-rose-500/20 text-rose-600">
                    <ArrowDownRight size={17} />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Baixas / Saídas</div>
                    <div className="text-xs font-black text-rose-600 dark:text-rose-400">
                      R$ {stats.saidasMesValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  -{stats.saidasMesQtd} un.
                </div>
              </div>
            </div>

            {/* Ações Rápidas */}
            <div className="pt-2 grid grid-cols-2 gap-2">
              <button
                onClick={() => onOpenMovimento('ENTRADA')}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase transition-all shadow-xs cursor-pointer"
              >
                <ArrowUpRight size={14} />
                <span>Entrada</span>
              </button>

              <button
                onClick={() => onOpenMovimento('SAIDA')}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase transition-all shadow-xs cursor-pointer"
              >
                <ArrowDownRight size={14} />
                <span>Baixa</span>
              </button>
            </div>
          </div>

          {/* Categorias - Distribuição */}
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <Layers size={16} className="text-indigo-500" />
              <span>Valor por Categoria</span>
            </h3>

            <div className="mt-3 space-y-2.5">
              {categoriasResumo.length === 0 ? (
                <div className="text-center py-3 text-xs text-slate-400">Nenhum item categorizado.</div>
              ) : (
                categoriasResumo.map(cat => (
                  <div key={cat.nome} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-300">{cat.nome}</span>
                      <span className="text-slate-500 font-mono text-[11px]">R$ {cat.valor.toLocaleString('pt-BR', { minimumFractionDigits: 0 })} ({cat.pct.toFixed(0)}%)</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-indigo-500 rounded-full" 
                        style={{ width: `${Math.min(cat.pct, 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Seção de Inteligência Financeira & Análise de Giro (Valor × Consumo × Estoque) */}
      <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles className="text-rose-500" size={18} />
            <div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                Inteligência de Estoque & Análise de Giro (Valor × Consumo)
              </h3>
              <p className="text-[11px] text-slate-400">
                Segmentação automática para otimizar compras e evitar capital parado
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Coluna 1: Itens de Alto Consumo */}
          <div className="p-4 rounded-2xl bg-orange-50/50 dark:bg-orange-950/20 border border-orange-200/50 dark:border-orange-800/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-orange-600 dark:text-orange-400 font-bold text-xs uppercase tracking-wide">
                <Flame size={15} />
                <span>Maior Demanda / Alto Consumo</span>
              </div>
              <span className="text-[10px] font-extrabold bg-orange-500/20 text-orange-700 dark:text-orange-300 px-2 py-0.5 rounded-full">
                {analiseGeral.itensAltoConsumo.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Itens com ritmo acelerado de saída que exigem monitoramento contínuo.
            </p>

            <div className="space-y-2 divide-y divide-orange-100 dark:divide-orange-900/30">
              {analiseGeral.itensAltoConsumo.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">Nenhum item com consumo elevado registrado.</div>
              ) : (
                analiseGeral.itensAltoConsumo.slice(0, 4).map(a => {
                  const it = getItemOriginal(a.itemId);
                  return (
                    <div key={a.itemId} className="pt-2 flex items-center justify-between text-xs">
                      <div className="min-w-0 flex-1 pr-2">
                        <div 
                          onClick={() => it && onOpenFichaItem(it)}
                          className="font-bold text-slate-800 dark:text-slate-200 truncate cursor-pointer hover:text-orange-600"
                        >
                          {a.descricao}
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">{a.codigo}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-extrabold text-orange-600 dark:text-orange-400">
                          {a.mediaMensalConsumo} un/mês
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Saldo: {a.estoqueAtual}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Coluna 2: Itens Baratos de Alto Giro */}
          <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-800/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold text-xs uppercase tracking-wide">
                <Sparkles size={15} />
                <span>Baratos de Alto Giro (Essenciais)</span>
              </div>
              <span className="text-[10px] font-extrabold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                {analiseGeral.itensBaratosAltoGiro.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Peças de baixo custo e alta rotatividade. Não podem faltar na manutenção.
            </p>

            <div className="space-y-2 divide-y divide-emerald-100 dark:divide-emerald-900/30">
              {analiseGeral.itensBaratosAltoGiro.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">Nenhum item nesta categoria ainda.</div>
              ) : (
                analiseGeral.itensBaratosAltoGiro.slice(0, 4).map(a => {
                  const it = getItemOriginal(a.itemId);
                  return (
                    <div key={a.itemId} className="pt-2 flex items-center justify-between text-xs">
                      <div className="min-w-0 flex-1 pr-2">
                        <div 
                          onClick={() => it && onOpenFichaItem(it)}
                          className="font-bold text-slate-800 dark:text-slate-200 truncate cursor-pointer hover:text-emerald-600"
                        >
                          {a.descricao}
                        </div>
                        <span className="text-[10px] text-slate-400">Unit: R$ {a.custoUnitario.toFixed(2)}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-extrabold text-emerald-600 dark:text-emerald-400">
                          {a.mediaMensalConsumo} un/mês
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Saldo: {a.estoqueAtual}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Coluna 3: Itens Caros de Baixo Giro */}
          <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-800/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase tracking-wide">
                <DollarSign size={15} />
                <span>Caros de Baixo Giro (Capital Imobilizado)</span>
              </div>
              <span className="text-[10px] font-extrabold bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">
                {analiseGeral.itensCarosBaixoGiro.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Peças de maior valor com saída pontual. Atenção para não inflar estoque.
            </p>

            <div className="space-y-2 divide-y divide-indigo-100 dark:divide-indigo-900/30">
              {analiseGeral.itensCarosBaixoGiro.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">Nenhum item com capital imobilizado crítico.</div>
              ) : (
                analiseGeral.itensCarosBaixoGiro.slice(0, 4).map(a => {
                  const it = getItemOriginal(a.itemId);
                  return (
                    <div key={a.itemId} className="pt-2 flex items-center justify-between text-xs">
                      <div className="min-w-0 flex-1 pr-2">
                        <div 
                          onClick={() => it && onOpenFichaItem(it)}
                          className="font-bold text-slate-800 dark:text-slate-200 truncate cursor-pointer hover:text-indigo-600"
                        >
                          {a.descricao}
                        </div>
                        <span className="text-[10px] text-slate-400">Unit: R$ {a.custoUnitario.toFixed(2)}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-extrabold text-indigo-600 dark:text-indigo-400">
                          R$ {a.valorTotalEstoque.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Saldo: {a.estoqueAtual}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Curva ABC de Estoque (Classificação Financeira 80/15/5) */}
      <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="text-indigo-500" size={18} />
            <div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                Classificação Curva ABC (Impacto Financeiro no Estoque)
              </h3>
              <p className="text-[11px] text-slate-400">
                Segmentação Pareto: Classe A (80% do capital), Classe B (15%) e Classe C (5%)
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateTab('estoque')}
            className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer flex items-center gap-1"
          >
            <span>Ver peças no catálogo</span>
            <ChevronRight size={14} />
          </button>
        </div>

        {/* Barra Visual de Distribuição ABC */}
        <div className="space-y-2">
          {curvaABCResumo.valorA + curvaABCResumo.valorB + curvaABCResumo.valorC > 0 ? (
            <div className="w-full h-4 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex shadow-inner">
              {curvaABCResumo.pctA > 0 && (
                <div 
                  style={{ width: `${curvaABCResumo.pctA}%` }} 
                  className="bg-emerald-500 h-full transition-all flex items-center justify-center text-[9px] font-black text-white"
                  title={`Classe A: ${curvaABCResumo.pctA.toFixed(1)}% do valor total`}
                >
                  {curvaABCResumo.pctA >= 8 && `A (${curvaABCResumo.pctA.toFixed(0)}%)`}
                </div>
              )}
              {curvaABCResumo.pctB > 0 && (
                <div 
                  style={{ width: `${curvaABCResumo.pctB}%` }} 
                  className="bg-amber-500 h-full transition-all flex items-center justify-center text-[9px] font-black text-white"
                  title={`Classe B: ${curvaABCResumo.pctB.toFixed(1)}% do valor total`}
                >
                  {curvaABCResumo.pctB >= 8 && `B (${curvaABCResumo.pctB.toFixed(0)}%)`}
                </div>
              )}
              {curvaABCResumo.pctC > 0 && (
                <div 
                  style={{ width: `${curvaABCResumo.pctC}%` }} 
                  className="bg-slate-400 dark:bg-slate-600 h-full transition-all flex items-center justify-center text-[9px] font-black text-white"
                  title={`Classe C: ${curvaABCResumo.pctC.toFixed(1)}% do valor total`}
                >
                  {curvaABCResumo.pctC >= 8 && `C (${curvaABCResumo.pctC.toFixed(0)}%)`}
                </div>
              )}
            </div>
          ) : (
            <div className="w-full h-4 bg-slate-100 dark:bg-slate-800/80 rounded-full overflow-hidden flex items-center justify-center text-[10px] text-slate-400 dark:text-slate-500 font-medium">
              Nenhum item com valor em estoque para cálculo da Curva ABC
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {/* Classe A */}
            <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-black text-xs text-emerald-700 dark:text-emerald-300 uppercase flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                  <span>Classe A (Alto Impacto)</span>
                </span>
                <span className="text-[10px] font-extrabold bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 px-2 py-0.5 rounded-full">
                  {curvaABCResumo.countA} itens ({((curvaABCResumo.countA / (itens.length || 1)) * 100).toFixed(0)}%)
                </span>
              </div>
              <div className="text-base font-black text-emerald-600 dark:text-emerald-400">
                R$ {curvaABCResumo.valorA.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                <span className="text-xs font-bold text-slate-400 ml-1.5">({curvaABCResumo.pctA.toFixed(1)}%)</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Representam a maior fatia do capital investido. Exigem controle rígido de compras.
              </p>
            </div>

            {/* Classe B */}
            <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-black text-xs text-amber-700 dark:text-amber-300 uppercase flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
                  <span>Classe B (Impacto Médio)</span>
                </span>
                <span className="text-[10px] font-extrabold bg-amber-500/20 text-amber-800 dark:text-amber-200 px-2 py-0.5 rounded-full">
                  {curvaABCResumo.countB} itens ({((curvaABCResumo.countB / (itens.length || 1)) * 100).toFixed(0)}%)
                </span>
              </div>
              <div className="text-base font-black text-amber-600 dark:text-amber-400">
                R$ {curvaABCResumo.valorB.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                <span className="text-xs font-bold text-slate-400 ml-1.5">({curvaABCResumo.pctB.toFixed(1)}%)</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Itens intermediários em valor e consumo. Monitoramento padrão de reposição.
              </p>
            </div>

            {/* Classe C */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-black text-xs text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block"></span>
                  <span>Classe C (Baixo Impacto)</span>
                </span>
                <span className="text-[10px] font-extrabold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-full">
                  {curvaABCResumo.countC} itens ({((curvaABCResumo.countC / (itens.length || 1)) * 100).toFixed(0)}%)
                </span>
              </div>
              <div className="text-base font-black text-slate-700 dark:text-slate-300">
                R$ {curvaABCResumo.valorC.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                <span className="text-xs font-bold text-slate-400 ml-1.5">({curvaABCResumo.pctC.toFixed(1)}%)</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Maioria quantitativa do almoxarifado mas menor impacto financeiro acumulado.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Últimas Movimentações */}
      <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Clock className="text-slate-500" size={17} />
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
              Últimas Movimentações Registradas
            </h3>
          </div>
          <button 
            onClick={() => onNavigateTab('movimentacoes')}
            className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer flex items-center gap-1"
          >
            <span>Ver histórico completo</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="mt-3 overflow-x-auto">
          {ultimasMovimentacoes.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              Nenhuma movimentação registrada no almoxarifado ainda.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-800/40">
                <tr>
                  <th className="p-2.5 text-center">Data/Hora</th>
                  <th className="p-2.5 text-center">Tipo</th>
                  <th className="p-2.5 text-center">Peça / Código</th>
                  <th className="p-2.5 text-center">Qtd</th>
                  <th className="p-2.5 text-center">Valor Total</th>
                  <th className="p-2.5 text-center">O.S / Ref</th>
                  <th className="p-2.5 text-center">Responsável</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {ultimasMovimentacoes.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="p-2.5 text-left text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                      {new Date(m.dataHora || m.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="p-2.5 text-left">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        m.tipo === 'ENTRADA' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                        m.tipo === 'SAIDA' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                        'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                      }`}>
                        {m.tipo}
                      </span>
                    </td>
                    <td className="p-2.5 text-left font-bold text-slate-800 dark:text-slate-200">
                      <div className="flex items-center gap-1.5 justify-start">
                        <span className="font-mono text-slate-400 text-xs">{m.codigoItem || m.codigo}</span>
                        <span>-</span>
                        <span className="truncate max-w-[220px]">{m.descricaoItem || m.descricao}</span>
                      </div>
                    </td>
                    <td className="p-2.5 text-left font-black text-slate-900 dark:text-white">
                      {m.tipo === 'ENTRADA' ? `+${m.quantidade}` : m.tipo === 'SAIDA' ? `-${m.quantidade}` : m.quantidade}
                    </td>
                    <td className="p-2.5 text-left text-slate-700 dark:text-slate-300 font-semibold">
                      R$ {(m.valorTotal || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-2.5 text-left">
                      {m.numeroOs ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold text-[11px]">
                          <Wrench size={11} />
                          OS #{m.numeroOs}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="p-2.5 text-left text-slate-500 dark:text-slate-400">
                      {m.usuarioNome || m.usuario || m.responsavel || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal da Central de Pedido de Compra / Cotação */}
      <AlmoxarifadoPedidoCompraModal
        isOpen={isPedidoModalOpen}
        onClose={() => setIsPedidoModalOpen(false)}
        itens={itens}
      />
    </div>
  );
};
