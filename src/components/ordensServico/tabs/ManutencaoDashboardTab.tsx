// src/components/ordensServico/tabs/ManutencaoDashboardTab.tsx - Dashboard Executivo e Operacional CMMS TALOS
import React, { useState, useMemo } from 'react';
import { OsStatusGiroflex, summarizeOsPendencies } from '../../manutencao/OsStatusGiroflex';
import { 
  Wrench, 
  Clock, 
  CheckCircle2, 
  DollarSign, 
  Activity, 
  Calendar, 
  Package, 
  ChevronRight,
  Filter,
  X,
  Building2,
  Tag,
  Layers,
  BarChart3,
  AlertCircle,
  FileText
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { OrdemServico, PlanoPreventiva } from '../types';
import { AssetRecord } from '../../inventarioPatrimonial/types';
import { DEFAULT_PLANO_PREVENTIVAS } from '../../../services/manutencaoService';

interface ManutencaoDashboardTabProps {
  orders: OrdemServico[];
  preventivas: PlanoPreventiva[];
  ativos: AssetRecord[];
  onOpenNovaOs: () => void;
  onOpenNovoPlano: () => void;
  onSelectOrder: (order: OrdemServico) => void;
  onSelectAtivo: (ativo: AssetRecord) => void;
  onNavigateToTab: (tabId: string) => void;
}

const normalizeDateToYmd = (raw?: string): string => {
  if (!raw) return '';
  const clean = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) return clean.substring(0, 10);
  const brMatch = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  const parsed = new Date(clean);
  if (!isNaN(parsed.getTime())) return parsed.toISOString().substring(0, 10);
  return '';
};

export const ManutencaoDashboardTab: React.FC<ManutencaoDashboardTabProps> = ({
  orders,
  preventivas,
  ativos,
  onOpenNovaOs,
  onOpenNovoPlano,
  onSelectOrder,
  onSelectAtivo,
  onNavigateToTab
}) => {
  // Estados da Barra de Filtros
  const [filtroAno, setFiltroAno] = useState<string>('');
  const [filtroDataInicio, setFiltroDataInicio] = useState<string>('');
  const [filtroDataFim, setFiltroDataFim] = useState<string>('');
  const [filtroTipo, setFiltroTipo] = useState<string>('');

  // Anos disponíveis para seleção a partir do histórico
  const anosDisponiveis = useMemo(() => {
    const set = new Set<string>();
    orders.forEach(o => {
      const ymd = normalizeDateToYmd(o.dataAbertura || o.criadoEm);
      if (ymd) {
        const ano = ymd.substring(0, 4);
        if (ano && ano.length === 4 && !isNaN(Number(ano))) {
          set.add(ano);
        }
      }
    });
    set.add(new Date().getFullYear().toString());
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [orders]);

  // Tipos de manutenção cadastrados
  const tiposManutencaoCadastrados = useMemo(() => {
    const defaultTypes = [
      'Preventiva',
      'Corretiva',
      'Preditiva',
      'Emergencial',
      'Manutenção de Processo',
      'Predial',
      'Instalação / Melhoria'
    ];
    const set = new Set<string>(defaultTypes);
    orders.forEach(o => {
      if (o.tipoManutencao && o.tipoManutencao.trim()) {
        set.add(o.tipoManutencao.trim());
      }
    });
    return Array.from(set);
  }, [orders]);

  // Filtragem Dinâmica das Ordens de Serviço
  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const dataYmd = normalizeDateToYmd(o.dataAbertura || o.criadoEm || '');
      
      // 1. Filtro por Ano
      if (filtroAno) {
        if (!dataYmd.startsWith(filtroAno)) return false;
      }

      // 2. Filtro por Data Início (YYYY-MM-DD)
      if (filtroDataInicio) {
        if (!dataYmd || dataYmd < filtroDataInicio) return false;
      }

      // 3. Filtro por Data Fim (YYYY-MM-DD)
      if (filtroDataFim) {
        if (!dataYmd || dataYmd > filtroDataFim) return false;
      }

      // 4. Filtro por Tipo de Manutenção
      if (filtroTipo) {
        if (o.tipoManutencao?.toLowerCase() !== filtroTipo.toLowerCase()) return false;
      }

      return true;
    });
  }, [orders, filtroAno, filtroDataInicio, filtroDataFim, filtroTipo]);

  const hasActiveFilters = Boolean(filtroAno || filtroDataInicio || filtroDataFim || filtroTipo);

  const handleLimparFiltros = () => {
    setFiltroAno('');
    setFiltroDataInicio('');
    setFiltroDataFim('');
    setFiltroTipo('');
  };

  // Cálculos de Indicadores Globais a partir das Ordens Filtradas
  const stats = useMemo(() => {
    let abertas = 0;
    let emExecucao = 0;
    let concluidas = 0;
    let custoTotal = 0;
    let custoPecas = 0;
    let custoMO = 0;
    let custoTerceiros = 0;
    let custoOutros = 0;
    let totalDowntime = 0;
    let preventivasCount = 0;
    let corretivasCount = 0;

    filteredOrders.forEach(o => {
      const st = (o.status || '').toUpperCase();
      const isCancelada = st === 'CANCELADA' || st === 'CANCELADO';

      if (st === 'CONCLUIDA' || st === 'CONCLUÍDO') concluidas++;
      else if (st === 'EM_EXECUCAO' || st === 'EM EXECUÇÃO' || st === 'ATRIBUIDA') emExecucao++;
      else if (!isCancelada) abertas++;

      // O.S cancelada não deve contabilizar custos nem tempo de parada no consolidado
      if (!isCancelada) {
        custoTotal += (o.custo || 0);
        custoPecas += (o.custoPecas || 0);
        custoMO += (o.custoMaoDeObra || 0);
        custoTerceiros += (o.custoTerceiros || 0);
        custoOutros += (o.custoOutros || 0);
        totalDowntime += (o.tempoParadaHoras || 0);
      }

      if (o.tipoManutencao === 'Preventiva') preventivasCount++;
      else corretivasCount++;
    });

    const totalOrders = filteredOrders.length;
    const taxaConclusao = totalOrders > 0 ? ((concluidas / totalOrders) * 100).toFixed(0) : '0';
    const mttrMedio = totalOrders > 0 ? (totalDowntime / (totalOrders || 1)).toFixed(1) : '0';
    const outrosCustos = custoMO + custoTerceiros + custoOutros;
    const custoPecasExibicao = custoPecas;
    const outrosCustosExibicao = outrosCustos > 0 ? outrosCustos : Math.max(0, custoTotal - custoPecas);

    return {
      totalOrders,
      abertas,
      emExecucao,
      concluidas,
      taxaConclusao,
      custoTotal,
      custoPecas: custoPecasExibicao,
      custoMO,
      custoTerceiros,
      custoOutros,
      outrosCustos: outrosCustosExibicao,
      totalDowntime,
      mttrMedio,
      preventivasCount,
      corretivasCount,
    };
  }, [filteredOrders]);

  // Tabela 1: Análise por Tipo de Manutenção (com status Em Aberto e Concluídas)
  interface AnaliseTipoItem {
    tipo: string;
    emAberto: number;
    concluidas: number;
    total: number;
  }

  const analisePorTipo = useMemo<AnaliseTipoItem[]>(() => {
    return tiposManutencaoCadastrados.map(tipo => {
      let emAberto = 0;
      let concluidas = 0;

      filteredOrders.forEach(o => {
        if (o.tipoManutencao?.toLowerCase() === tipo.toLowerCase()) {
          const st = (o.status || '').toUpperCase();
          if (st === 'CONCLUIDA' || st === 'CONCLUÍDO') {
            concluidas++;
          } else if (st !== 'CANCELADA' && st !== 'CANCELADO') {
            emAberto++;
          }
        }
      });

      return {
        tipo,
        emAberto,
        concluidas,
        total: emAberto + concluidas
      };
    });
  }, [filteredOrders, tiposManutencaoCadastrados]);

  // Tabela 2: Análise por Departamento (Quantidade de O.S e Custo por Departamento)
  interface AnaliseDeptoItem {
    departamento: string;
    quantidade: number;
    custo: number;
    emAberto: number;
    concluidas: number;
  }

  const analisePorDepartamento = useMemo(() => {
    const map = new Map<string, AnaliseDeptoItem>();

    const defaultDeptos = [
      'Administração',
      'Armazém',
      'Capricornio (Prédio)',
      'Classificação',
      'Portaria',
      'Recepção Funcionários'
    ];

    defaultDeptos.forEach(d => {
      map.set(d, {
        departamento: d,
        quantidade: 0,
        custo: 0,
        emAberto: 0,
        concluidas: 0
      });
    });

    filteredOrders.forEach(o => {
      const deptoRaw = o.departamento || o.setor || 'Geral';
      const key = deptoRaw.trim();
      const existing = map.get(key) || {
        departamento: key,
        quantidade: 0,
        custo: 0,
        emAberto: 0,
        concluidas: 0
      };

      existing.quantidade++;
      const st = (o.status || '').toUpperCase();
      const isCancelada = st === 'CANCELADA' || st === 'CANCELADO';
      if (!isCancelada) {
        existing.custo += (o.custo || 0);
      }

      if (st === 'CONCLUIDA' || st === 'CONCLUÍDO') {
        existing.concluidas++;
      } else if (!isCancelada) {
        existing.emAberto++;
      }

      map.set(key, existing);
    });

    const list = Array.from(map.values())
      .filter(item => item.quantidade > 0 || defaultDeptos.includes(item.departamento))
      .sort((a, b) => b.quantidade - a.quantidade || b.custo - a.custo);

    const totalQtd = list.reduce((acc, curr) => acc + curr.quantidade, 0);
    const totalCusto = list.reduce((acc, curr) => acc + curr.custo, 0);

    return {
      list,
      totalQtd,
      totalCusto
    };
  }, [filteredOrders]);

  // Top 5 Ativos com mais manutenções
  interface AtivoFalhaItem {
    count: number;
    downtime: number;
    custo: number;
    tag: string;
    desc: string;
    ativoRef?: AssetRecord;
  }

  const topAtivosComMaisFalhas = useMemo<AtivoFalhaItem[]>(() => {
    const map = new Map<string, AtivoFalhaItem>();

    filteredOrders.forEach(o => {
      const st = (o.status || '').toUpperCase();
      const isCancelada = st === 'CANCELADA' || st === 'CANCELADO';

      const key = o.ativoTag || o.equipamentoTag || o.equipamento || 'Geral';
      const existing: AtivoFalhaItem = map.get(key) || { 
        count: 0, 
        downtime: 0, 
        custo: 0, 
        tag: o.ativoTag || o.equipamentoTag || key, 
        desc: o.ativoDescricao || o.equipamento || 'Equipamento',
        ativoRef: undefined
      };
      existing.count += 1;
      if (!isCancelada) {
        existing.downtime += (o.tempoParadaHoras || 0);
        existing.custo += (o.custo || 0);
      }

      if (!existing.ativoRef && ativos) {
        existing.ativoRef = ativos.find(a => a.tag === existing.tag || a.id === o.ativoId);
      }

      map.set(key, existing);
    });

    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [filteredOrders, ativos]);

  // Peças mais consumidas do Almoxarifado
  const topPecasConsumidas = useMemo(() => {
    const map = new Map<string, { codigo: string; descricao: string; qtd: number; unidade: string; total: number }>();

    filteredOrders.forEach(o => {
      const st = (o.status || '').toUpperCase();
      if (st === 'CANCELADA' || st === 'CANCELADO') return;

      (o.pecasUtilizadas || []).forEach(p => {
        // Contabiliza peças que foram efetivamente baixadas no estoque
        if (!p.baixadaNoAlmoxarifado && st !== 'CONCLUIDA' && st !== 'CONCLUÍDO') return;
        const key = p.codigo || p.descricao;
        const ex = map.get(key) || { codigo: p.codigo, descricao: p.descricao, qtd: 0, unidade: p.unidade || 'UN', total: 0 };
        ex.qtd += (p.quantidade || 1);
        ex.total += (p.valorTotal || (p.quantidade * p.custoUnitario) || 0);
        map.set(key, ex);
      });
    });

    return Array.from(map.values())
      .sort((a, b) => b.qtd - a.qtd)
      .slice(0, 10);
  }, [filteredOrders]);

  const rotinasExibicao = useMemo(() => {
    if (preventivas && preventivas.length > 0) return preventivas;
    return DEFAULT_PLANO_PREVENTIVAS;
  }, [preventivas]);

  // Exportação Oficial do Relatório Executivo de Manutenção em PDF
  const handleExportRelatorioExecutivoPDF = () => {
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const now = new Date();
      const dataStr = now.toLocaleDateString('pt-BR');
      const horaStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      // Cabeçalho Corporativo
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 26, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('CAPRICORNIO • CMMS INDUSTRIAL TALOS', 14, 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(203, 213, 225);
      doc.text(`RELATÓRIO EXECUTIVO DE MANUTENÇÃO • Emitido em ${dataStr} às ${horaStr}`, 14, 18);

      // Caixa de Filtros
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(14, 30, 182, 16, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text('FILTROS ATIVOS:', 18, 36);
      doc.setFont('helvetica', 'normal');
      doc.text(`Ano: ${filtroAno || 'Todos'} | Período: ${filtroDataInicio || 'Início'} até ${filtroDataFim || 'Hoje'} | Tipo: ${filtroTipo || 'Todos'}`, 45, 36);

      doc.setFont('helvetica', 'bold');
      doc.text('TOTAL DE O.S ANALISADAS:', 18, 42);
      doc.setFont('helvetica', 'normal');
      doc.text(`${stats.totalOrders} ordens de serviço`, 65, 42);

      // Caixa de Indicadores Chave
      const kpis = [
        ['O.S Concluídas', `${stats.concluidas} (${stats.taxaConclusao}%)`],
        ['O.S Em Aberto', `${stats.abertas}`],
        ['MTTR Médio', `${stats.mttrMedio} h/OS`],
        ['Horas Paradas (Downtime)', `${stats.totalDowntime}h`],
        ['Preventivas / Corretivas', `${stats.preventivasCount} / ${stats.corretivasCount}`],
        ['Custo Total Acumulado', `R$ ${stats.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`]
      ];

      autoTable(doc, {
        startY: 50,
        head: [['Indicador de Performance (KPI)', 'Resultado no Período']],
        body: kpis,
        headStyles: {
          fillColor: [37, 99, 235],
          textColor: [255, 255, 255],
          fontSize: 8.5,
          fontStyle: 'bold'
        },
        bodyStyles: {
          fontSize: 8,
          textColor: [15, 23, 42]
        },
        columnStyles: {
          0: { cellWidth: 100, fontStyle: 'bold' },
          1: { cellWidth: 82, fontStyle: 'bold', halign: 'right' }
        },
        theme: 'grid'
      });

      // Tabela de Tipos de Manutenção
      let currentY = (doc as any).lastAutoTable.finalY + 6;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('DISTRIBUIÇÃO POR TIPO DE MANUTENÇÃO', 14, currentY);

      const rowsTipos = analisePorTipo.map(t => [
        t.tipo,
        t.emAberto.toString(),
        t.concluidas.toString(),
        t.total.toString(),
        t.total > 0 ? `${Math.round((t.concluidas / t.total) * 100)}%` : '0%'
      ]);

      autoTable(doc, {
        startY: currentY + 2,
        head: [['Tipo de Manutenção', 'Em Aberto', 'Concluídas', 'Total', 'Taxa de Conclusão']],
        body: rowsTipos,
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontSize: 8,
          fontStyle: 'bold',
          halign: 'center'
        },
        bodyStyles: {
          fontSize: 7.5,
          textColor: [15, 23, 42]
        },
        columnStyles: {
          0: { cellWidth: 50, fontStyle: 'bold' },
          1: { halign: 'center', cellWidth: 32 },
          2: { halign: 'center', cellWidth: 32 },
          3: { halign: 'center', cellWidth: 32, fontStyle: 'bold' },
          4: { halign: 'center', cellWidth: 36, fontStyle: 'bold', textColor: [16, 185, 129] }
        },
        theme: 'grid'
      });

      // Tabela de Departamentos
      currentY = (doc as any).lastAutoTable.finalY + 6;
      if (currentY > 230) {
        doc.addPage();
        currentY = 20;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('DEMONSTRATIVO POR SETOR / DEPARTAMENTO', 14, currentY);

      const rowsDeptos = analisePorDepartamento.list.map(d => [
        d.departamento,
        d.quantidade.toString(),
        d.emAberto.toString(),
        d.concluidas.toString(),
        `R$ ${d.custo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      ]);

      autoTable(doc, {
        startY: currentY + 2,
        head: [['Departamento / Setor', 'Qtd O.S', 'Em Aberto', 'Concluídas', 'Custo Total R$']],
        body: rowsDeptos,
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontSize: 8,
          fontStyle: 'bold',
          halign: 'center'
        },
        bodyStyles: {
          fontSize: 7.5,
          textColor: [15, 23, 42]
        },
        columnStyles: {
          0: { cellWidth: 55, fontStyle: 'bold' },
          1: { halign: 'center', cellWidth: 28 },
          2: { halign: 'center', cellWidth: 28 },
          3: { halign: 'center', cellWidth: 28 },
          4: { halign: 'right', cellWidth: 43, fontStyle: 'bold', textColor: [37, 99, 235] }
        },
        theme: 'grid'
      });

      // Rodapé
      const pageCount = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `TALOS CMMS • Relatório Gerencial Executivo • Página ${i} de ${pageCount}`,
          14,
          290
        );
      }

      const nomeArquivo = `relatorio_executivo_manutencao_${now.toISOString().split('T')[0]}.pdf`;
      doc.save(nomeArquivo);
    } catch (err: any) {
      console.error('Erro ao gerar relatório em PDF:', err);
    }
  };

  return (
    <div className="space-y-4">
      
      {/* Barra de Filtros e Ações de O.S Integradas na Lateral */}
      <div className="bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-4 shadow-xs mb-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4">
          
          {/* Filtros Estendidos na Lateral */}
          <div className="flex flex-wrap items-center gap-2 text-xs flex-1">
            
            {/* 1. Filtro por Ano */}
            <div className="flex items-center gap-2 bg-[#F1F5F9] dark:bg-slate-800/80 px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Ano:</span>
              <select
                value={filtroAno}
                onChange={e => setFiltroAno(e.target.value)}
                className="text-xs font-bold bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer h-full"
              >
                <option value="" className="bg-white dark:bg-slate-900">Todos</option>
                {anosDisponiveis.map(ano => (
                  <option key={ano} value={ano} className="bg-white dark:bg-slate-900">{ano}</option>
                ))}
              </select>
            </div>

            {/* 2. Filtro Data Início */}
            <div className="flex items-center gap-2 bg-[#F1F5F9] dark:bg-slate-800/80 px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">De:</span>
              <input
                type="date"
                value={filtroDataInicio}
                onChange={e => setFiltroDataInicio(e.target.value)}
                className="text-xs bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer h-full"
              />
            </div>

            {/* 3. Filtro Data Fim */}
            <div className="flex items-center gap-2 bg-[#F1F5F9] dark:bg-slate-800/80 px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Até:</span>
              <input
                type="date"
                value={filtroDataFim}
                onChange={e => setFiltroDataFim(e.target.value)}
                className="text-xs bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer h-full"
              />
            </div>

            {/* 4. Filtro Tipo de Manutenção */}
            <div className="flex items-center gap-2 bg-[#F1F5F9] dark:bg-slate-800/80 px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Tipo:</span>
              <select
                value={filtroTipo}
                onChange={e => setFiltroTipo(e.target.value)}
                className="text-xs font-bold bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer max-w-[140px] truncate h-full"
              >
                <option value="" className="bg-white dark:bg-slate-900">Todos</option>
                {tiposManutencaoCadastrados.map(tipo => (
                  <option key={tipo} value={tipo} className="bg-white dark:bg-slate-900">{tipo}</option>
                ))}
              </select>
            </div>

            {/* Botão Limpar Filtros */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleLimparFiltros}
                className="px-3 h-10 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 rounded-xl border border-rose-200 dark:border-rose-900/50 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="Limpar todos os filtros"
              >
                <X size={13} />
                <span>Limpar</span>
              </button>
            )}

            {/* Contador Compacto */}
            <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 pl-1 hidden sm:block">
              ({filteredOrders.length}/{orders.length} O.S)
            </div>

          </div>

          {/* Botões de Ação na Direita */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0 justify-end">
            {/* Relatório Executivo em PDF */}
            <button
              type="button"
              onClick={handleExportRelatorioExecutivoPDF}
              className="group flex-1 sm:flex-none bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 text-slate-200 hover:text-white rounded-xl px-4 h-10 text-sm font-medium transition-all duration-200 flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-95"
              title="Baixar Relatório Executivo Mensal de Manutenção em PDF com 1 clique"
            >
              <FileText size={16} className="text-slate-400 group-hover:text-blue-400 transition-colors" />
              <span>Relatório Executivo (PDF)</span>
            </button>

            <button
              type="button"
              onClick={onOpenNovoPlano}
              className="group flex-1 sm:flex-none bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 text-slate-200 hover:text-white rounded-xl px-4 h-10 text-sm font-medium transition-all duration-200 flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-95"
            >
              <Calendar size={16} className="text-slate-400 group-hover:text-blue-400 transition-colors" />
              <span>Plano Preventivo</span>
            </button>

            <button
              type="button"
              onClick={onOpenNovaOs}
              className="flex-1 sm:flex-none bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-semibold rounded-xl px-5 h-10 shadow-md shadow-blue-950/50 border border-blue-400/20 transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wrench size={16} />
              <span>Abrir Ordem de Serviço</span>
            </button>
          </div>

        </div>
      </div>

      {/* Grid de 6 KPIs Principais (Polidos com rounded-2xl e gap-3.5) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 mb-6">
        
        {/* KPI 1: Total de OS */}
        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-sm border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between min-h-[104px]">
          <div className="flex items-center justify-between text-blue-600 dark:text-blue-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total de O.S</span>
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/50">
              <Wrench size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-none">
              {stats.totalOrders}
            </div>
          </div>
        </div>

        {/* KPI 2: Em Aberto */}
        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-sm border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between min-h-[104px]">
          <div className="flex items-center justify-between text-sky-600 dark:text-sky-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              {stats.abertas > 0 && (() => {
                const s = summarizeOsPendencies(orders);
                return (
                  <OsStatusGiroflex
                    status="ABERTA"
                    forceColor={s.vencidas > 0 ? 'red' : s.proximas > 0 ? 'orange' : 'emerald'}
                    compact
                  />
                );
              })()}
              <span>Em Aberto</span>
            </span>
            <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/50">
              <AlertCircle size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400 leading-none">
              {stats.abertas}
            </div>
          </div>
        </div>

        {/* KPI 3: Em Execução */}
        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-sm border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between min-h-[104px]">
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              {stats.emExecucao > 0 && <OsStatusGiroflex status="EM_EXECUCAO" compact />}
              <span>Em Execução</span>
            </span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/50">
              <Clock size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 leading-none">
              {stats.emExecucao}
            </div>
          </div>
        </div>

        {/* KPI 4: Concluídas */}
        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-sm border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between min-h-[104px]">
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Concluídas</span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 leading-none">
              {stats.concluidas}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Taxa de resolução: <strong>{stats.taxaConclusao}%</strong>
            </p>
          </div>
        </div>

        {/* KPI 5: MTTR / Paradas */}
        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-sm border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between min-h-[104px]">
          <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">MTTR / Paradas</span>
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50">
              <Activity size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-none">
              {stats.mttrMedio} <span className="text-xs font-bold text-slate-500">h/OS</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Total de downtime: <strong>{stats.totalDowntime} horas</strong>
            </p>
          </div>
        </div>

        {/* KPI 6: Custo Geral Total */}
        <div className="col-span-2 sm:col-span-1 lg:col-span-1 p-4 rounded-2xl bg-slate-950 text-white shadow-lg flex flex-col justify-between border-2 border-red-400/80 dark:border-red-500/80 shadow-[0_0_15px_rgba(239,68,68,0.12)] min-h-[104px]">
          <div className="flex items-center justify-between text-emerald-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Custo Geral Total</span>
            <div className="p-2 rounded-xl bg-red-950/40 border border-red-800/40 text-red-400">
              <DollarSign size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black text-emerald-400 leading-tight">
              R$ {stats.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-300 mt-1.5 font-medium">
              <span>Peças: <strong className="text-white">R$ {stats.custoPecas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></span>
              <span className="text-slate-600">•</span>
              <span>Outros: <strong className="text-white">R$ {stats.outrosCustos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></span>
            </div>
          </div>
        </div>

      </div>

      {/* Linha 2: Análise por Tipo de Manutenção + Análise por Departamento */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Tabela 1: Análise por Tipo de Manutenção (6 colunas - rounded-2xl) */}
        <div className="lg:col-span-6 bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Análise por Tipo de Manutenção
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {tiposManutencaoCadastrados.length} tipos cadastrados
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribuição e status das ordens por tipo de atendimento técnico
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="pb-2.5">Tipo de Manutenção</th>
                  <th className="pb-2.5 text-center">Em Aberto</th>
                  <th className="pb-2.5 text-center">Concluídas</th>
                  <th className="pb-2.5 text-right font-bold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analisePorTipo.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition">
                    <td className="py-2.5 font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0"></span>
                      <span>{item.tipo}</span>
                    </td>
                    <td className="py-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        item.emAberto > 0 
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300' 
                          : 'text-slate-400'
                      }`}>
                        {item.emAberto}
                      </span>
                    </td>
                    <td className="py-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        item.concluidas > 0 
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' 
                          : 'text-slate-400'
                      }`}>
                        {item.concluidas}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-bold text-slate-900 dark:text-white">
                      {item.total}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-blue-500/40 dark:border-blue-500/50 font-black text-slate-900 dark:text-white bg-blue-50/60 dark:bg-blue-950/40 shadow-xs">
                <tr>
                  <td className="py-3 px-3 uppercase text-[11px] tracking-wider font-extrabold text-slate-900 dark:text-white">
                    Total Consolidado
                  </td>
                  <td className="py-3 text-center text-amber-600 dark:text-amber-400 font-black text-sm">
                    {analisePorTipo.reduce((acc, curr) => acc + curr.emAberto, 0)}
                  </td>
                  <td className="py-3 text-center text-emerald-600 dark:text-emerald-400 font-black text-sm">
                    {analisePorTipo.reduce((acc, curr) => acc + curr.concluidas, 0)}
                  </td>
                  <td className="py-3 px-3 text-right font-black text-blue-600 dark:text-blue-400 text-sm">
                    {analisePorTipo.reduce((acc, curr) => acc + curr.total, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Tabela 2: Análise por Departamento (6 colunas - rounded-2xl) */}
        <div className="lg:col-span-6 bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Análise por Departamento
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {analisePorDepartamento.list.length} setores
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Demandas registradas e custos totais aplicados por setor
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="pb-2.5">Departamento</th>
                  <th className="pb-2.5 text-center">Quantidade de O.S</th>
                  <th className="pb-2.5 text-right">Custo por Departamento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analisePorDepartamento.list.map((depto, idx) => (
                  <tr key={idx} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition">
                    <td className="py-2.5 font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Building2 size={13} className="text-slate-400 shrink-0" />
                      <span>{depto.departamento}</span>
                    </td>
                    <td className="py-2.5 text-center">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                        {depto.quantidade} O.S
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-bold text-slate-900 dark:text-white">
                      R$ {depto.custo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-emerald-500/40 dark:border-emerald-500/50 font-black text-slate-900 dark:text-white bg-emerald-50/60 dark:bg-emerald-950/40 shadow-xs">
                <tr>
                  <td className="py-3 px-3 uppercase text-[11px] tracking-wider font-extrabold text-slate-900 dark:text-white">
                    Custo Geral Total
                  </td>
                  <td className="py-3 text-center text-blue-600 dark:text-blue-400 font-black text-sm">
                    {analisePorDepartamento.totalQtd} O.S
                  </td>
                  <td className="py-3 px-3 text-right font-black text-emerald-600 dark:text-emerald-400 text-sm">
                    R$ {analisePorDepartamento.totalCusto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

      </div>

      {/* Linha 3: Top 10 Ativos + Materiais e Peças Consumidos (Almoxarifado) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Top 10 Ativos com mais manutenções - 5 colunas */}
        <div className="lg:col-span-5 bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Top 10 Ativos com Mais Ocorrências
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToTab('ativos')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Ver Ativos <ChevronRight size={14} />
            </button>
          </div>

          <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
            {topAtivosComMaisFalhas.length > 0 ? (
              topAtivosComMaisFalhas.map((at, idx) => (
                <div 
                  key={idx}
                  onClick={() => at.ativoRef && onSelectAtivo(at.ativoRef)}
                  className={`p-3 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-[#F1F5F9] dark:bg-slate-800/40 flex items-center justify-between transition gap-3 ${
                    at.ativoRef ? 'hover:border-blue-300 dark:hover:border-blue-700 cursor-pointer' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      {at.desc}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Downtime: {at.downtime}h • Custo: R$ {at.custo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/80 text-blue-700 dark:text-blue-300 shadow-xs">
                      <span className="font-mono text-sm font-black">{at.count}</span>
                      <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">
                        {at.count === 1 ? 'O.S.' : 'O.S.'}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-xs text-slate-400">
                Ainda não há dados suficientes para ranking de falhas.
              </div>
            )}
          </div>
        </div>

        {/* Materiais e Peças Consumidos (Almoxarifado) - 7 colunas */}
        <div className="lg:col-span-7 bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Top 10 Materiais e Peças Mais Consumidos (Almoxarifado)
              </h3>
            </div>
          </div>

          {topPecasConsumidas.length > 0 ? (
            <div className="overflow-x-auto max-h-[400px] overflow-y-auto pr-1">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-[#F8FAFC] dark:bg-slate-900/95 backdrop-blur-xs">
                  <tr>
                    <th className="pb-2">Código</th>
                    <th className="pb-2">Descrição</th>
                    <th className="pb-2 text-center">Quantidade</th>
                    <th className="pb-2 text-right">Custo Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {topPecasConsumidas.map((peca, idx) => (
                    <tr key={idx} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 font-mono font-bold text-blue-600 dark:text-blue-400">{peca.codigo}</td>
                      <td className="py-2.5 text-slate-800 dark:text-slate-200">{peca.descricao}</td>
                      <td className="py-2.5 text-center font-semibold">{peca.qtd} {peca.unidade}</td>
                      <td className="py-2.5 text-right font-bold text-slate-900 dark:text-white">
                        R$ {peca.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-400">
              Nenhuma peça foi baixada do almoxarifado em ordens de serviço no período selecionado.
            </div>
          )}
        </div>

      </div>

      {/* Linha 4: Resumo de Rotinas Preventivas */}
      <div className="bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Rotinas de Manutenção Preventiva Ativas ({rotinasExibicao.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateToTab('preventivas')}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            Gerenciar Planos <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {rotinasExibicao.slice(0, 4).map(p => (
            <div 
              key={p.id} 
              onClick={() => onNavigateToTab('preventivas')}
              className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-[#F1F5F9] dark:bg-slate-800/50 flex flex-col justify-between space-y-2.5 hover:border-emerald-400 dark:hover:border-emerald-600 transition shadow-xs cursor-pointer group"
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40">
                    {p.periodicidade || p.periodicidadeLabel || 'Mensal'}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-slate-500">
                    Resp: {p.responsavel || p.responsavelPadrao || 'Equipe'}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  {p.titulo}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                  <span>Equipamento:</span>
                  <strong className="text-slate-700 dark:text-slate-300 truncate">
                    {p.ativoNome || p.ativoDescricao || p.ativoTag || 'Ativo'}
                  </strong>
                </p>
              </div>
              <div className="text-right pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Próxima:</span>
                <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {p.proximaExecucao}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};
