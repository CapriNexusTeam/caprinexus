// src/components/ordensServico/tabs/ManutencaoHistoricoTab.tsx - Central de Relatórios Multicritério & Kardex de Peças e Insumos por O.S
import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  Download, 
  Printer, 
  Search, 
  Filter, 
  Calendar, 
  DollarSign, 
  Clock, 
  CheckCircle2, 
  Wrench, 
  Layers, 
  Sparkles,
  RotateCcw,
  Package,
  Activity,
  ChevronRight,
  ExternalLink,
  Boxes
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { OrdemServico, OS_DOCUMENT_CODE, OS_DOCUMENT_REV } from '../types';
import { DEPARTMENTS, MAINTENANCE_TYPES } from '../mockData';

interface ManutencaoHistoricoTabProps {
  orders: OrdemServico[];
  onOpenFicha: (order: OrdemServico) => void;
  onOpenAtivoPorTag?: (tag: string) => void;
}

interface ItemMovimentadoLinha {
  id: string;
  data: string;
  numeroOs: number;
  tipoManutencao: string;
  codigo: string;
  descricao: string;
  quantidade: number;
  unidade: string;
  custoUnitario: number;
  valorTotal: number;
  ativoTag?: string;
  equipamento: string;
  departamento: string;
  tecnico?: string;
  statusOs: string;
  orderRef: OrdemServico;
}

export const ManutencaoHistoricoTab: React.FC<ManutencaoHistoricoTabProps> = ({
  orders,
  onOpenFicha,
  onOpenAtivoPorTag
}) => {
  // Filtros Combinados
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [pecaFiltro, setPecaFiltro] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('TODOS');
  const [departamentoFiltro, setDepartamentoFiltro] = useState('TODOS');
  const [statusFiltro, setStatusFiltro] = useState('TODOS');
  const [ativoFiltro, setAtivoFiltro] = useState('');
  const [buscaTexto, setBuscaTexto] = useState('');
  const [viewMode, setViewMode] = useState<'kardex_pecas' | 'ordens'>('kardex_pecas');

  const handleSetPeriodoRapido = (tipo: 'HOJE' | '30DIAS' | 'MES_ATUAL' | 'MES_ANTERIOR' | 'ANO_VIGENTE' | 'LIMPAR') => {
    const hoje = new Date();
    const format = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    if (tipo === 'HOJE') {
      const hStr = format(hoje);
      setDataInicio(hStr);
      setDataFim(hStr);
    } else if (tipo === '30DIAS') {
      const d30 = new Date();
      d30.setDate(hoje.getDate() - 30);
      setDataInicio(format(d30));
      setDataFim(format(hoje));
    } else if (tipo === 'MES_ATUAL') {
      const dInicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      const dFim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
      setDataInicio(format(dInicio));
      setDataFim(format(dFim));
    } else if (tipo === 'MES_ANTERIOR') {
      const dInicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
      const dFim = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
      setDataInicio(format(dInicio));
      setDataFim(format(dFim));
    } else if (tipo === 'ANO_VIGENTE') {
      const dInicio = new Date(hoje.getFullYear(), 0, 1);
      const dFim = new Date(hoje.getFullYear(), 11, 31);
      setDataInicio(format(dInicio));
      setDataFim(format(dFim));
    } else if (tipo === 'LIMPAR') {
      setDataInicio('');
      setDataFim('');
    }
  };

  // Reset Completo de Filtros
  const handleResetFiltros = () => {
    setDataInicio('');
    setDataFim('');
    setPecaFiltro('');
    setTipoFiltro('TODOS');
    setDepartamentoFiltro('TODOS');
    setStatusFiltro('TODOS');
    setAtivoFiltro('');
    setBuscaTexto('');
  };

  // 1. Filtragem das Ordens de Serviço
  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      if (dataInicio && o.dataAbertura < dataInicio) return false;
      if (dataFim && o.dataAbertura > dataFim) return false;
      if (tipoFiltro !== 'TODOS' && o.tipoManutencao !== tipoFiltro) return false;
      if (departamentoFiltro !== 'TODOS' && o.departamento !== departamentoFiltro) return false;
      if (statusFiltro !== 'TODOS' && o.status !== statusFiltro) return false;

      if (ativoFiltro.trim()) {
        const af = ativoFiltro.toLowerCase();
        const tag = (o.ativoTag || o.equipamentoTag || '').toLowerCase();
        const equip = (o.equipamento || '').toLowerCase();
        if (!tag.includes(af) && !equip.includes(af)) return false;
      }

      if (buscaTexto.trim()) {
        const q = buscaTexto.toLowerCase();
        const matchesNum = String(o.numeroOs).includes(q);
        const matchesEquip = (o.equipamento || '').toLowerCase().includes(q);
        const matchesTag = (o.ativoTag || o.equipamentoTag || '').toLowerCase().includes(q);
        const matchesSol = (o.solicitante || '').toLowerCase().includes(q);
        const matchesTec = (o.tecnicoResponsavel || o.responsavel || '').toLowerCase().includes(q);
        const matchesDesc = (o.descricaoOcorrencia || o.acoesRealizadas || '').toLowerCase().includes(q);
        if (!matchesNum && !matchesEquip && !matchesTag && !matchesSol && !matchesTec && !matchesDesc) {
          return false;
        }
      }

      return true;
    });
  }, [orders, dataInicio, dataFim, tipoFiltro, departamentoFiltro, statusFiltro, ativoFiltro, buscaTexto]);

  // 2. Extração Achatada de Peças & Insumos Movimentados por O.S (Kardex Detalhado)
  const itensMovimentados = useMemo<ItemMovimentadoLinha[]>(() => {
    const lista: ItemMovimentadoLinha[] = [];

    filteredOrders.forEach(ord => {
      // Prioriza pecasUtilizadas se houver, ou recorre a pecasRequisitadas
      const pecas = (ord.pecasUtilizadas && ord.pecasUtilizadas.length > 0)
        ? ord.pecasUtilizadas
        : (ord.pecasRequisitadas || []);

      pecas.forEach((p, idx) => {
        const custoUnit = Number(p.custoUnitario || 0);
        const total = Number(p.valorTotal || (custoUnit * p.quantidade) || 0);

        lista.push({
          id: `${ord.id || ord.numeroOs}_peca_${p.codigo || idx}_${idx}`,
          data: ord.dataAbertura,
          numeroOs: ord.numeroOs,
          tipoManutencao: ord.tipoManutencao,
          codigo: p.codigo || 'S/COD',
          descricao: p.descricao || 'Peça / Insumo sem descrição',
          quantidade: p.quantidade || 0,
          unidade: p.unidade || 'UN',
          custoUnitario: custoUnit,
          valorTotal: total,
          ativoTag: ord.ativoTag || ord.equipamentoTag,
          equipamento: ord.equipamento,
          departamento: ord.departamento,
          tecnico: ord.tecnicoResponsavel || ord.responsavel,
          statusOs: ord.status,
          orderRef: ord
        });
      });
    });

    // Filtra pelo termo de peça, se informado
    if (pecaFiltro.trim()) {
      const q = pecaFiltro.toLowerCase();
      return lista.filter(item => 
        item.codigo.toLowerCase().includes(q) || 
        item.descricao.toLowerCase().includes(q)
      );
    }

    return lista;
  }, [filteredOrders, pecaFiltro]);

  // 3. Totais Consolidados Financeiros e Fiscais
  const totais = useMemo(() => {
    let totalPecasQtd = 0;
    let valorTotalPecas = 0;
    const osDistintas = new Set<number>();
    const ativosDistintos = new Set<string>();

    itensMovimentados.forEach(item => {
      const isCancelada = (item.statusOs || '').toUpperCase() === 'CANCELADA' || (item.statusOs || '').toUpperCase() === 'CANCELADO';
      if (!isCancelada) {
        totalPecasQtd += item.quantidade;
        valorTotalPecas += item.valorTotal;
      }
      osDistintas.add(item.numeroOs);
      if (item.ativoTag) ativosDistintos.add(item.ativoTag);
    });

    // Custo geral das ordens filtradas (Peças + MO + Terceiros) excluindo O.S canceladas
    let custoGeralOrdens = 0;
    let downtimeGeral = 0;
    filteredOrders.forEach(o => {
      const st = (o.status || '').toUpperCase();
      if (st === 'CANCELADA' || st === 'CANCELADO') return;
      custoGeralOrdens += Number(o.custo || 0);
      downtimeGeral += Number(o.tempoParadaHoras || 0);
    });

    return {
      totalPecasQtd,
      valorTotalPecas,
      totalOsComPecas: osDistintas.size,
      totalAtivosAtendidos: ativosDistintos.size,
      totalOrdensFiltradas: filteredOrders.length,
      custoGeralOrdens,
      downtimeGeral
    };
  }, [itensMovimentados, filteredOrders]);

  // Exportação para CSV / Excel
  const handleExportCsv = () => {
    if (viewMode === 'kardex_pecas') {
      if (itensMovimentados.length === 0) return;

      const headers = [
        'Data',
        'Numero O.S',
        'Tipo O.S',
        'Status O.S',
        'Codigo Item',
        'Descricao Peca / Insumo',
        'Quantidade',
        'Unidade',
        'Valor Unitario (R$)',
        'Valor Total (R$)',
        'TAG Ativo',
        'Equipamento',
        'Setor / Linha',
        'Tecnico Responsavel'
      ];

      const rows = itensMovimentados.map(item => [
        item.data,
        item.orderRef.numeroOSFormatado || `OS-${String(item.numeroOs).padStart(2, '0')}`,
        item.tipoManutencao,
        item.statusOs,
        item.codigo,
        `"${item.descricao.replace(/"/g, '""')}"`,
        item.quantidade,
        item.unidade,
        item.custoUnitario.toFixed(2),
        item.valorTotal.toFixed(2),
        item.ativoTag || '',
        `"${(item.equipamento || '').replace(/"/g, '""')}"`,
        `"${(item.departamento || '').replace(/"/g, '""')}"`,
        `"${(item.tecnico || '').replace(/"/g, '""')}"`
      ]);

      const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `kardex_pecas_manutencao_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
    } else {
      if (filteredOrders.length === 0) return;

      const headers = [
        'Numero OS',
        'Data Abertura',
        'Data Fechamento',
        'Tipo Manutencao',
        'Status',
        'Prioridade',
        'TAG Ativo',
        'Equipamento',
        'Setor',
        'Solicitante',
        'Tecnico',
        'Downtime Horas',
        'Custo Pecas',
        'Custo Mao de Obra',
        'Custo Terceiros',
        'Custo Total',
        'Descricao Ocorrencia'
      ];

      const rows = filteredOrders.map(o => [
        o.numeroOSFormatado || `OS-${String(o.numeroOs).padStart(2, '0')}`,
        o.dataAbertura,
        o.dataFechamento || '',
        o.tipoManutencao,
        o.status,
        o.prioridade,
        o.ativoTag || o.equipamentoTag || '',
        `"${(o.equipamento || '').replace(/"/g, '""')}"`,
        `"${(o.departamento || '').replace(/"/g, '""')}"`,
        `"${(o.solicitante || '').replace(/"/g, '""')}"`,
        `"${(o.tecnicoResponsavel || o.responsavel || '').replace(/"/g, '""')}"`,
        o.tempoParadaHoras || 0,
        o.custoPecas || 0,
        o.custoMaoDeObra || 0,
        o.custoTerceiros || 0,
        o.custo || 0,
        `"${(o.descricaoOcorrencia || '').replace(/"/g, '""')}"`
      ]);

      const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `relatorio_ordens_servico_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
    }
  };

  // Exportação para PDF Formatado com jsPDF + autoTable
  const handleExportPdf = () => {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });

    const now = new Date();
    const dataEmissao = now.toLocaleDateString('pt-BR');
    const horaEmissao = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    // Cabeçalho Oficial
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, 297, 24, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('CAPRI NEXUS • ENGENHARIA DE MANUTENÇÃO E CONFIABILIDADE INDUSTRIAL', 14, 10);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Central de Relatórios Multicritério • Kardex de Peças e Insumos por Ordem de Serviço', 14, 17);

    doc.setFontSize(8);
    doc.text(`Emissão: ${dataEmissao} às ${horaEmissao} | DOC: F-013`, 220, 17);

    // Barra de Métricas Resumo
    let startY = 28;
    doc.setFillColor(241, 245, 249);
    doc.rect(14, startY, 269, 10, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.rect(14, startY, 269, 10, 'S');

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(`Total de Peças: ${totais.totalPecasQtd}`, 18, startY + 6.5);
    doc.text(`Custo Peças: R$ ${totais.valorTotalPecas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 70, startY + 6.5);
    doc.text(`O.S Vinculadas: ${totais.totalOsComPecas}`, 140, startY + 6.5);
    doc.text(`Custo Geral de Manutenção: R$ ${totais.custoGeralOrdens.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 190, startY + 6.5);

    startY += 14;

    if (viewMode === 'kardex_pecas') {
      const tableRows = itensMovimentados.map(item => [
        item.data,
        item.orderRef.numeroOSFormatado || `OS-${String(item.numeroOs).padStart(2, '0')}`,
        item.codigo,
        item.descricao,
        `${item.quantidade} ${item.unidade}`,
        `R$ ${item.custoUnitario.toFixed(2)}`,
        `R$ ${item.valorTotal.toFixed(2)}`,
        item.ativoTag ? `[${item.ativoTag}]` : '-',
        item.departamento
      ]);

      autoTable(doc, {
        startY,
        head: [[
          'Data',
          'O.S #',
          'Código',
          'Descrição da Peça',
          'Qtd',
          'Valor Unit.',
          'Valor Total',
          'Ativo',
          'Setor'
        ]],
        body: tableRows,
        styles: { fontSize: 7, cellPadding: 2 },
        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] }
      });
    } else {
      const tableRows = filteredOrders.map(o => [
        o.numeroOSFormatado || `OS-${String(o.numeroOs).padStart(2, '0')}`,
        o.dataAbertura,
        o.tipoManutencao,
        o.status,
        o.ativoTag ? `[${o.ativoTag}] ${o.equipamento}` : o.equipamento,
        o.departamento,
        o.tempoParadaHoras ? `${o.tempoParadaHoras}h` : '-',
        `R$ ${Number(o.custoPecas || 0).toFixed(2)}`,
        `R$ ${Number(o.custo || 0).toFixed(2)}`
      ]);

      autoTable(doc, {
        startY,
        head: [[
          'O.S #',
          'Data',
          'Tipo',
          'Status',
          'Equipamento / TAG',
          'Setor',
          'Downtime',
          'Custo Peças',
          'Custo Total'
        ]],
        body: tableRows,
        styles: { fontSize: 7, cellPadding: 2 },
        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] }
      });
    }

    doc.save(`kardex_manutencao_talos_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="space-y-6">
      
      {/* 1. PAINEL DE FILTROS MULTICRITÉRIO */}
      <div className="bg-[#F8FAFC]/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-md p-5 shadow-sm space-y-4">
        
        {/* Cabeçalho do Painel + Ações Rápidas de Período */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Filter size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Filtros Multicritério de Manutenção & Almoxarifado
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Cruze dados por datas, peças aplicadas, ativos, tipos de intervenção e setores.
              </p>
            </div>
          </div>

          {/* Atalhos Rápidos de Datas */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">Período Rápido:</span>
            <button
              type="button"
              onClick={() => handleSetPeriodoRapido('HOJE')}
              className="px-2.5 py-1 text-[10px] font-bold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => handleSetPeriodoRapido('30DIAS')}
              className="px-2.5 py-1 text-[10px] font-bold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition"
            >
              Últimos 30 Dias
            </button>
            <button
              type="button"
              onClick={() => handleSetPeriodoRapido('MES_ATUAL')}
              className="px-2.5 py-1 text-[10px] font-bold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition"
            >
              Mês Atual
            </button>
            <button
              type="button"
              onClick={() => handleSetPeriodoRapido('MES_ANTERIOR')}
              className="px-2.5 py-1 text-[10px] font-bold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition"
            >
              Mês Anterior
            </button>
            <button
              type="button"
              onClick={() => handleSetPeriodoRapido('ANO_VIGENTE')}
              className="px-2.5 py-1 text-[10px] font-bold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition"
            >
              Ano Vigente
            </button>
            <button
              type="button"
              onClick={handleResetFiltros}
              className="px-2 py-1 text-[10px] font-bold rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition flex items-center gap-1"
              title="Limpar todos os filtros"
            >
              <RotateCcw size={12} />
              Limpar
            </button>
          </div>
        </div>

        {/* Grade de Seletores */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          {/* Data Início */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Data Inicial:</label>
            <input
              type="date"
              value={dataInicio}
              onChange={e => setDataInicio(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white text-xs"
            />
          </div>

          {/* Data Fim */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Data Final:</label>
            <input
              type="date"
              value={dataFim}
              onChange={e => setDataFim(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white text-xs"
            />
          </div>

          {/* Filtro por Peça / Item */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Peça / Insumo:</label>
            <input
              type="text"
              value={pecaFiltro}
              onChange={e => setPecaFiltro(e.target.value)}
              placeholder="Ex: PEC-001, Correia..."
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white text-xs"
            />
          </div>

          {/* Tipo de O.S */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Tipo de O.S:</label>
            <select
              value={tipoFiltro}
              onChange={e => setTipoFiltro(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white text-xs"
            >
              <option value="TODOS">Todos os Tipos</option>
              {MAINTENANCE_TYPES.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {/* Setor / Linha */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Setor / Linha:</label>
            <select
              value={departamentoFiltro}
              onChange={e => setDepartamentoFiltro(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white text-xs"
            >
              <option value="TODOS">Todos os Setores</option>
              {DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Ativo / TAG */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Ativo / TAG:</label>
            <input
              type="text"
              value={ativoFiltro}
              onChange={e => setAtivoFiltro(e.target.value)}
              placeholder="Ex: BAL-01, MESA..."
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white text-xs"
            />
          </div>
        </div>

        {/* Linha de Busca Textual Global */}
        <div className="relative pt-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={buscaTexto}
            onChange={e => setBuscaTexto(e.target.value)}
            placeholder="Buscar por descrição da ocorrência, solicitante, técnico responsável ou motivo..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-md text-xs dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

      </div>

      {/* 2. CARDS CONSOLIDADOS DE TOTAIS FINANCEIROS E FISCAIS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Total Peças */}
        <div className="p-4 rounded-md bg-[#F8FAFC]/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Peças Aplicadas</span>
            <Package size={16} />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totais.totalPecasQtd} <span className="text-xs font-semibold text-slate-400">itens</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Em {totais.totalOsComPecas} O.S com insumos
          </p>
        </div>

        {/* Valor Total Peças */}
        <div className="p-4 rounded-md bg-[#F8FAFC]/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Custo de Peças</span>
            <DollarSign size={16} />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            R$ {totais.valorTotalPecas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Baixas do Almoxarifado
          </p>
        </div>

        {/* O.S Filtradas */}
        <div className="p-4 rounded-md bg-[#F8FAFC]/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-blue-600 dark:text-blue-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Ordens de Serviço</span>
            <Wrench size={16} />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totais.totalOrdensFiltradas} <span className="text-xs font-semibold text-slate-400">O.S</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Downtime total: {totais.downtimeGeral}h
          </p>
        </div>

        {/* Custo Geral */}
        <div className="p-4 rounded-md bg-[#F8FAFC]/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Custo Geral Manutenção</span>
            <DollarSign size={16} />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            R$ {totais.custoGeralOrdens.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Peças + Mão de Obra + Terceiros
          </p>
        </div>
      </div>

      {/* 3. BARRA DE CONTROLE DA GRADE E BOTÕES DE EXPORTAÇÃO */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#F8FAFC]/95 dark:bg-slate-900/90 p-3 rounded-md border border-slate-200 dark:border-slate-800">
        
        {/* Toggle de Visão */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-md text-xs font-bold w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setViewMode('kardex_pecas')}
            className={`px-3 py-1.5 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'kardex_pecas'
                ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Boxes size={14} />
            <span>Kardex de Peças & Insumos ({itensMovimentados.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('ordens')}
            className={`px-3 py-1.5 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'ordens'
                ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Wrench size={14} />
            <span>Ordens de Serviço ({filteredOrders.length})</span>
          </button>
        </div>

        {/* Botões de Ação e Exportação */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            title="Exportar dados filtrados para Excel / CSV"
          >
            <Download size={14} />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-black transition flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Gerar Relatório Formatado em PDF"
          >
            <Printer size={14} />
            <span>Gerar PDF Oficial</span>
          </button>
        </div>

      </div>

      {/* 4. GRADE DE RESULTADOS */}
      {viewMode === 'kardex_pecas' ? (
        /* GRADE KARDEX DE PEÇAS APLICADAS */
        itensMovimentados.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md shadow-xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-200/70 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-3.5">Data O.S</th>
                  <th className="p-3.5">Código Item</th>
                  <th className="p-3.5">Descrição da Peça / Insumo</th>
                  <th className="p-3.5 text-center">Quantidade</th>
                  <th className="p-3.5 text-right">Valor Unitário</th>
                  <th className="p-3.5 text-right">Valor Total</th>
                  <th className="p-3.5">O.S Vinculada</th>
                  <th className="p-3.5">Ativo / Equipamento</th>
                  <th className="p-3.5">Setor / Linha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {itensMovimentados.map((item, idx) => (
                  <tr 
                    key={item.id} 
                    className={`${
                      idx % 2 === 0
                        ? 'bg-[#F8FAFC] dark:bg-slate-900/95'
                        : 'bg-[#EEF2F6] dark:bg-slate-800/50'
                    } hover:bg-blue-100/50 dark:hover:bg-slate-700/60 transition`}
                  >
                    <td className="p-3.5 whitespace-nowrap text-slate-500">
                      {item.data}
                    </td>

                    <td className="p-3.5 font-mono font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                      {item.codigo}
                    </td>

                    <td className="p-3.5 font-semibold text-slate-900 dark:text-white max-w-xs truncate" title={item.descricao}>
                      {item.descricao}
                    </td>

                    <td className="p-3.5 text-center font-black text-slate-900 dark:text-white">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                        {item.quantidade} {item.unidade}
                      </span>
                    </td>

                    <td className="p-3.5 text-right font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      R$ {item.custoUnitario.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>

                    <td className="p-3.5 text-right font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      R$ {item.valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>

                    <td className="p-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenFicha(item.orderRef)}
                        className="font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        title="Ver Ficha F_013 desta O.S"
                      >
                        <span>{item.orderRef.numeroOSFormatado || `OS-${String(item.numeroOs).padStart(2, '0')}`}</span>
                        <ExternalLink size={11} />
                      </button>
                    </td>

                    <td className="p-3.5 max-w-[180px] truncate">
                      <div className="flex items-center gap-1.5 truncate">
                        {item.ativoTag && (
                          <button
                            type="button"
                            onClick={() => onOpenAtivoPorTag && onOpenAtivoPorTag(item.ativoTag!)}
                            className="font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0 cursor-pointer"
                            title="Ver Ficha 360º do Ativo"
                          >
                            [{item.ativoTag}]
                          </button>
                        )}
                        <span className="truncate" title={item.equipamento}>{item.equipamento}</span>
                      </div>
                    </td>

                    <td className="p-3.5 text-slate-500 whitespace-nowrap">
                      {item.departamento}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center bg-[#F8FAFC]/80 dark:bg-slate-900/60 rounded-md border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
            <Package size={36} className="mx-auto text-slate-400" />
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
              Nenhuma movimentação de peça localizada com os filtros informados.
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Ajuste o período, limpe o filtro de peças ou certifique-se de que as Ordens de Serviço possuem insumos vinculados.
            </p>
          </div>
        )
      ) : (
        /* GRADE CONSOLIDADA POR O.S */
        filteredOrders.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md shadow-xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-200/70 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-3.5">O.S #</th>
                  <th className="p-3.5">Data Abertura</th>
                  <th className="p-3.5">Tipo</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Equipamento / TAG</th>
                  <th className="p-3.5">Setor</th>
                  <th className="p-3.5 text-center">Downtime</th>
                  <th className="p-3.5 text-right">Custo Peças</th>
                  <th className="p-3.5 text-right">Custo Total</th>
                  <th className="p-3.5 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {filteredOrders.map((order, idx) => (
                  <tr 
                    key={order.id || order.numeroOs}
                    className={`${
                      idx % 2 === 0
                        ? 'bg-[#F8FAFC] dark:bg-slate-900/95'
                        : 'bg-[#EEF2F6] dark:bg-slate-800/50'
                    } hover:bg-blue-100/50 dark:hover:bg-slate-700/60 transition`}
                  >
                    <td className="p-3.5 font-mono font-black text-blue-600 dark:text-blue-400">
                      {order.numeroOSFormatado || `OS-${String(order.numeroOs).padStart(2, '0')}`}
                    </td>

                    <td className="p-3.5 whitespace-nowrap text-slate-500">
                      {order.dataAbertura}
                    </td>

                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded-full font-medium text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                        {order.tipoManutencao}
                      </span>
                    </td>

                    <td className="p-3.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                        {order.status}
                      </span>
                    </td>

                    <td className="p-3.5 font-medium max-w-[200px] truncate" title={order.equipamento}>
                      {order.ativoTag && <span className="font-mono text-indigo-600 mr-1">[{order.ativoTag}]</span>}
                      {order.equipamento}
                    </td>

                    <td className="p-3.5 text-slate-500 whitespace-nowrap">
                      {order.departamento}
                    </td>

                    <td className="p-3.5 text-center font-semibold">
                      {order.tempoParadaHoras ? `${order.tempoParadaHoras}h` : '-'}
                    </td>

                    <td className="p-3.5 text-right font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      R$ {Number(order.custoPecas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>

                    <td className="p-3.5 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                      R$ {Number(order.custo || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>

                    <td className="p-3.5 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenFicha(order)}
                        className="px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-md transition cursor-pointer"
                      >
                        Ver Ficha
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center bg-[#F8FAFC]/80 dark:bg-slate-900/60 rounded-md border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
            <Wrench size={36} className="mx-auto text-slate-400" />
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
              Nenhuma Ordem de Serviço localizada no período.
            </h3>
          </div>
        )
      )}

    </div>
  );
};
