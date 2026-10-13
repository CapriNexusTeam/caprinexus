// src/components/warehouse/WarehouseGlpIntegrationTab.tsx
// Aba Oficial de Gestão Integrada: Registro Operacional • Consumo de GLP • Empilhadeiras • Horas-Homem

import React, { useState, useMemo } from 'react';
import { 
  ProductionEntry, 
  WarehouseSector, 
  WarehouseActivity,
  EquipeDisponivelDia 
} from '../../types';
import { GlpExchangeRecord, EquipmentInfo } from '../glp/types';
import { AssetRecord } from '../inventarioPatrimonial/types';
import { 
  calcularHorasHomemAtividade, 
  calcularProdutividadeSacasPorHh,
  calcularTaxasHorariasGlp,
  calcularCustoGlpAtividade,
  getEmpilhadeirasConsolidadas,
  timeStringToHours,
  hoursToTimeString,
  carregarEquipeDia,
  salvarEquipeDia,
  CUSTO_HORA_GLP_REFERENCIA
} from './utils/glpIntegrationUtils';
import { 
  Flame, 
  TrendingUp, 
  Users, 
  Clock, 
  Layers, 
  Truck, 
  Filter, 
  Download, 
  Calendar, 
  AlertTriangle, 
  CheckCircle2, 
  DollarSign, 
  BarChart3, 
  RefreshCw,
  Info,
  Sliders,
  ChevronDown,
  FileSpreadsheet
} from 'lucide-react';

interface WarehouseGlpIntegrationTabProps {
  entries: ProductionEntry[];
  glpRecords?: GlpExchangeRecord[];
  glpEquipments?: EquipmentInfo[];
  patrimonioAssets?: AssetRecord[];
  selectedDate: string;
  onDateChange?: (date: string) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const WarehouseGlpIntegrationTab: React.FC<WarehouseGlpIntegrationTabProps> = ({
  entries,
  glpRecords = [],
  glpEquipments = [],
  patrimonioAssets = [],
  selectedDate,
  addNotification,
}) => {
  // --- FILTROS ---
  const [periodoFiltro, setPeriodoFiltro] = useState<'dia' | 'mes' | 'ano' | 'todos' | 'personalizado'>('mes');
  const [dataInicio, setDataInicio] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [dataFim, setDataFim] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [setorFiltro, setSetorFiltro] = useState<string>('TODOS');
  const [atividadeFiltro, setAtividadeFiltro] = useState<string>('TODAS');
  const [empilhadeiraFiltro, setEmpilhadeiraFiltro] = useState<string>('TODAS');
  const [termoBusca, setTermoBusca] = useState<string>('');

  // Taxas Horárias Reais do GLP (calculadas com base nos horímetros)
  const taxasGlp = useMemo(() => {
    return calcularTaxasHorariasGlp(glpRecords);
  }, [glpRecords]);

  // Lista Consolidada de Empilhadeiras
  const empilhadeirasDisponiveis = useMemo(() => {
    return getEmpilhadeirasConsolidadas(patrimonioAssets, glpEquipments);
  }, [patrimonioAssets, glpEquipments]);

  // Filtragem dos Registros Operacionais
  const entriesFiltradas = useMemo(() => {
    return entries.filter(e => {
      // 1. Filtro de Data
      if (periodoFiltro === 'dia') {
        if (e.data !== selectedDate) return false;
      } else if (periodoFiltro === 'mes') {
        const [anoSel, mesSel] = selectedDate.split('-');
        const [anoEntry, mesEntry] = e.data.split('-');
        if (anoEntry !== anoSel || mesEntry !== mesSel) return false;
      } else if (periodoFiltro === 'ano') {
        const anoSel = selectedDate.split('-')[0];
        const anoEntry = e.data.split('-')[0];
        if (anoEntry !== anoSel) return false;
      } else if (periodoFiltro === 'personalizado') {
        if (dataInicio && e.data < dataInicio) return false;
        if (dataFim && e.data > dataFim) return false;
      }

      // 2. Filtro de Setor
      if (setorFiltro !== 'TODOS' && e.setor !== setorFiltro) return false;

      // 3. Filtro de Atividade
      if (atividadeFiltro !== 'TODAS' && e.atividade !== atividadeFiltro) return false;

      // 4. Filtro de Empilhadeira
      if (empilhadeiraFiltro !== 'TODAS') {
        if (!e.empilhadeiraTag) return false;
        const normTag = e.empilhadeiraTag.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        const normFilter = empilhadeiraFiltro.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        if (normTag !== normFilter && e.empilhadeiraTag !== empilhadeiraFiltro) return false;
      }

      // 5. Termo de Busca
      if (termoBusca.trim()) {
        const q = termoBusca.toUpperCase();
        const matchGuia = e.numGuia?.toUpperCase().includes(q);
        const matchDetalhes = e.detalhes?.toUpperCase().includes(q);
        const matchAtividade = e.atividade?.toUpperCase().includes(q);
        const matchEmp = e.empilhadeiraTag?.toUpperCase().includes(q);
        if (!matchGuia && !matchDetalhes && !matchAtividade && !matchEmp) return false;
      }

      return true;
    });
  }, [entries, periodoFiltro, selectedDate, dataInicio, dataFim, setorFiltro, atividadeFiltro, empilhadeiraFiltro, termoBusca]);

  // Lista Única de Atividades presentes
  const listaAtividadesUnicas = useMemo(() => {
    const setAtiv = new Set<string>();
    entries.forEach(e => {
      if (e.atividade) setAtiv.add(e.atividade);
    });
    return Array.from(setAtiv).sort();
  }, [entries]);

  // --- CONSOLIDAÇÃO GERAL DOS INDICADORES ---
  const kpisConsolidados = useMemo(() => {
    let totalSacas = 0;
    let totalHorasHomem = 0;
    let totalHorasAtividade = 0;
    let totalHorasMaquina = 0;
    let totalCustoGlp = 0;
    let atividadesComEmpilhadeira = 0;

    entriesFiltradas.forEach(e => {
      totalSacas += e.qtddSacas || 0;
      const hh = calcularHorasHomemAtividade(e);
      totalHorasHomem += hh;
      totalHorasAtividade += timeStringToHours(e.horasProducao);

      if (e.empilhadeiraTag) {
        atividadesComEmpilhadeira++;
        const glpInfo = calcularCustoGlpAtividade(e, taxasGlp);
        totalHorasMaquina += glpInfo.horasMaquina;
        totalCustoGlp += glpInfo.custoGlpTotal;
      }
    });

    const produtividadeMediaHh = totalHorasHomem > 0 ? Number((totalSacas / totalHorasHomem).toFixed(2)) : 0;
    const custoGlpPorSacaGeral = totalSacas > 0 ? Number((totalCustoGlp / totalSacas).toFixed(4)) : 0;
    const custoMedioHoraGlp = totalHorasMaquina > 0 ? Number((totalCustoGlp / totalHorasMaquina).toFixed(2)) : CUSTO_HORA_GLP_REFERENCIA;

    return {
      totalRegistros: entriesFiltradas.length,
      totalSacas,
      totalHorasHomem,
      totalHorasAtividade,
      totalHorasMaquina,
      totalCustoGlp,
      atividadesComEmpilhadeira,
      produtividadeMediaHh,
      custoGlpPorSacaGeral,
      custoMedioHoraGlp
    };
  }, [entriesFiltradas, taxasGlp]);

  // --- CONSOLIDAÇÃO POR SETOR OPERACIONAL (MÉTRICAS INDIVIDUALIZADAS) ---
  const setoresMétricas = useMemo(() => {
    const setores: WarehouseSector[] = ['RECEBIMENTO', 'REBENEFÍCIO', 'EXPEDIÇÃO', 'EMBALAGEM'];
    return setores.map(setor => {
      const entriesDoSetor = entriesFiltradas.filter(e => e.setor === setor);
      let sacas = 0;
      let hh = 0;
      let horasAtividade = 0;
      let horasMaquina = 0;
      let custoGlp = 0;

      entriesDoSetor.forEach(e => {
        sacas += e.qtddSacas || 0;
        hh += calcularHorasHomemAtividade(e);
        horasAtividade += timeStringToHours(e.horasProducao);
        if (e.empilhadeiraTag) {
          const glpInfo = calcularCustoGlpAtividade(e, taxasGlp);
          horasMaquina += glpInfo.horasMaquina;
          custoGlp += glpInfo.custoGlpTotal;
        }
      });

      const produtividadeHh = hh > 0 ? Number((sacas / hh).toFixed(2)) : 0;
      const custoGlpPorSaca = sacas > 0 ? Number((custoGlp / sacas).toFixed(4)) : 0;

      return {
        setor,
        count: entriesDoSetor.length,
        sacas,
        hh,
        horasAtividade,
        horasMaquina,
        custoGlp,
        produtividadeHh,
        custoGlpPorSaca
      };
    });
  }, [entriesFiltradas, taxasGlp]);

  // --- CONSOLIDAÇÃO POR EQUIPAMENTO (EMPILHADEIRA) ---
  const equipamentosConsolidados = useMemo(() => {
    const map = new Map<string, {
      tag: string;
      nome: string;
      totalHoras: number;
      totalCustoGlp: number;
      atividadesAtendidas: number;
      sacasAtendidas: number;
      setores: Set<string>;
    }>();

    entriesFiltradas.forEach(e => {
      if (!e.empilhadeiraTag) return;
      const tag = e.empilhadeiraTag;
      const glpInfo = calcularCustoGlpAtividade(e, taxasGlp);
      const atual = map.get(tag) || {
        tag,
        nome: e.empilhadeiraNome || tag,
        totalHoras: 0,
        totalCustoGlp: 0,
        atividadesAtendidas: 0,
        sacasAtendidas: 0,
        setores: new Set<string>()
      };

      atual.totalHoras += glpInfo.horasMaquina;
      atual.totalCustoGlp += glpInfo.custoGlpTotal;
      atual.atividadesAtendidas++;
      atual.sacasAtendidas += e.qtddSacas || 0;
      if (e.setor) atual.setores.add(e.setor);

      map.set(tag, atual);
    });

    return Array.from(map.values()).sort((a, b) => b.totalHoras - a.totalHoras);
  }, [entriesFiltradas, taxasGlp]);

  // Equipe Disponível do Dia (para a data ativa)
  const equipeDia = useMemo(() => {
    return carregarEquipeDia(selectedDate);
  }, [selectedDate]);

  const [equipeModalOpen, setEquipeModalOpen] = useState(false);
  const [editColabNum, setEditColabNum] = useState<number>(equipeDia.colaboradoresDisponiveis);
  const [editJornadaNum, setEditJornadaNum] = useState<number>(equipeDia.jornadaPadraoHoras);

  const hhDisponiveisDia = Number((equipeDia.colaboradoresDisponiveis * equipeDia.jornadaPadraoHoras).toFixed(1));
  const entriesDiaSelecionado = useMemo(() => {
    return entries.filter(e => e.data === selectedDate);
  }, [entries, selectedDate]);

  const hhUtilizadasDia = useMemo(() => {
    return Number(entriesDiaSelecionado.reduce((acc, curr) => acc + calcularHorasHomemAtividade(curr), 0).toFixed(1));
  }, [entriesDiaSelecionado]);

  const saldoNaoAlocadoDia = Number((hhDisponiveisDia - hhUtilizadasDia).toFixed(1));

  const handleSalvarEquipe = () => {
    salvarEquipeDia({
      data: selectedDate,
      colaboradoresDisponiveis: Number(editColabNum) || 1,
      jornadaPadraoHoras: Number(editJornadaNum) || 8.8,
    });
    setEquipeModalOpen(false);
    addNotification?.('Equipe disponível do dia atualizada com sucesso!', 'success');
  };

  // Exportação dos dados consolidados para CSV
  const handleExportarCsv = () => {
    const headers = [
      'Data',
      'Atividade',
      'Setor',
      'Guia/Lote',
      'Sacas',
      'Duração Atividade (h)',
      'Nº Colaboradores',
      'Horas-Homem (H.H)',
      'Produtividade (Sacas/H.H)',
      'Empilhadeira',
      'Horas Empilhadeira',
      'Custo GLP Estimado (R$)',
      'Custo GLP por Saca (R$)',
      'Tipo Operação'
    ];

    const rows = entriesFiltradas.map(e => {
      const hh = calcularHorasHomemAtividade(e);
      const prod = calcularProdutividadeSacasPorHh(e);
      const glpInfo = calcularCustoGlpAtividade(e, taxasGlp);
      return [
        e.data,
        `"${e.atividade}"`,
        e.setor,
        `"${e.numGuia || '-'}"`,
        e.qtddSacas,
        timeStringToHours(e.horasProducao).toFixed(2),
        e.numColab,
        hh.toFixed(2),
        prod.toFixed(2),
        e.empilhadeiraTag || 'NÃO UTILIZOU',
        glpInfo.horasMaquina.toFixed(2),
        glpInfo.custoGlpTotal.toFixed(2),
        glpInfo.custoGlpPorSaca.toFixed(4),
        e.tipoOperacao || 'PROPRIA'
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio_integrado_operacao_glp_${selectedDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addNotification?.('Relatório consolidado exportado em CSV com sucesso!', 'success');
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. CABEÇALHO DO PAINEL INTEGRADO
         ========================================================================= */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border border-indigo-900/40 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-[11px] font-bold uppercase tracking-wider">
              <Flame size={13} className="text-amber-400" />
              Gestão Integrada • Produtividade, Equipe & GLP
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
              Registro Operacional & Consumo de GLP
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Cruzamento automático de produção, horas-homem (<span className="text-indigo-200 font-mono font-bold">H.H</span>), empilhadeiras do patrimônio e custos operacionais de gás GLP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEditColabNum(equipeDia.colaboradoresDisponiveis);
                setEditJornadaNum(equipeDia.jornadaPadraoHoras);
                setEquipeModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold transition flex items-center gap-2 cursor-pointer text-white shadow-xs"
              title="Ajustar equipe presente no dia"
            >
              <Users size={14} className="text-emerald-400" />
              <span>Equipe do Dia: {equipeDia.colaboradoresDisponiveis} colab</span>
            </button>

            <button
              type="button"
              onClick={handleExportarCsv}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-md shadow-emerald-600/30"
              title="Exportar planilha completa em CSV"
            >
              <Download size={14} />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. RÉGUA DIÁRIA: EQUIPE DISPONÍVEL vs UTILIZADA (REQUISITO 2)
         ========================================================================= */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-indigo-600 dark:text-indigo-400" />
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Equipe & Balanço de Horas-Homem no Dia ({selectedDate.split('-').reverse().join('/')})
            </h4>
          </div>
          <span className="text-[11px] text-slate-400">
            Jornada padrão: {equipeDia.jornadaPadraoHoras}h/colaborador
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Colaboradores Únicos</span>
            <span className="text-xl font-black text-slate-900 dark:text-white font-mono">{equipeDia.colaboradoresDisponiveis}</span>
            <span className="text-[10px] text-slate-400 block">presentes no dia</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Total H.H Disponíveis</span>
            <span className="text-xl font-black text-indigo-600 dark:text-indigo-400 font-mono">{hhDisponiveisDia} h</span>
            <span className="text-[10px] text-slate-400 block">{equipeDia.colaboradoresDisponiveis} × {equipeDia.jornadaPadraoHoras}h</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Total H.H Apontadas</span>
            <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{hhUtilizadasDia} h</span>
            <span className="text-[10px] text-slate-400 block">nas atividades do dia</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Saldo Não Alocado</span>
            <span className={`text-xl font-black font-mono ${saldoNaoAlocadoDia < 0 ? 'text-amber-500' : 'text-slate-700 dark:text-slate-300'}`}>
              {saldoNaoAlocadoDia} h
            </span>
            <span className="text-[10px] text-slate-400 block">intervalos / gerais</span>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <Info size={14} className="text-indigo-500 shrink-0 mt-0.5" />
          <span>
            <strong>Nota Operacional:</strong> A soma de participações nas atividades pode exceder o número de colaboradores disponíveis porque a mesma pessoa atua em diferentes setores no decorrer da jornada. O saldo de horas não alocadas não representa ociosidade automática (abrange intervalos de refeição, reuniões, DDS, manutenções e atividades não registradas).
          </span>
        </div>
      </div>

      {/* =========================================================================
          3. BARRA DE FILTROS GERENCIAIS
         ========================================================================= */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-slate-400" />
            <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-300">
              Filtros de Análise:
            </span>
          </div>

          {/* Seletor de Período */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(['dia', 'mes', 'ano', 'todos', 'personalizado'] as const).map(p => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriodoFiltro(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  periodoFiltro === p
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {p === 'dia' ? 'Dia Selecionado' : p === 'mes' ? 'Mês Vigente' : p === 'ano' ? 'Ano (2026)' : p === 'todos' ? 'Histórico Completo' : 'Período Livre'}
              </button>
            ))}
          </div>
        </div>

        {/* Linha com Seletores de Setor, Atividade, Empilhadeira e Datas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          {periodoFiltro === 'personalizado' && (
            <>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Data Início</label>
                <input
                  type="date"
                  value={dataInicio}
                  onChange={e => setDataInicio(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Data Fim</label>
                <input
                  type="date"
                  value={dataFim}
                  onChange={e => setDataFim(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200"
                />
              </div>
            </>
          )}

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Setor</label>
            <select
              value={setorFiltro}
              onChange={e => setSetorFiltro(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="TODOS">Todos os Setores</option>
              <option value="RECEBIMENTO">Recebimento</option>
              <option value="REBENEFÍCIO">Rebenefício</option>
              <option value="EXPEDIÇÃO">Expedição</option>
              <option value="EMBALAGEM">Embalagem</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Atividade</label>
            <select
              value={atividadeFiltro}
              onChange={e => setAtividadeFiltro(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer truncate"
            >
              <option value="TODAS">Todas as Atividades</option>
              {listaAtividadesUnicas.map(a => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Equipamento (Empilhadeira)</label>
            <select
              value={empilhadeiraFiltro}
              onChange={e => setEmpilhadeiraFiltro(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="TODAS">Todas as Empilhadeiras</option>
              {empilhadeirasDisponiveis.map(emp => (
                <option key={emp.tag} value={emp.tag}>{emp.nome}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Busca Rápida</label>
            <input
              type="text"
              placeholder="Guia, lote ou detalhe..."
              value={termoBusca}
              onChange={e => setTermoBusca(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200"
            />
          </div>
        </div>
      </div>

      {/* =========================================================================
          4. CARDS DE KPIS CONSOLIDADOS DO PERÍODO
         ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Produtividade H.H */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Produtividade Homem-Hora</span>
            <TrendingUp size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {kpisConsolidados.produtividadeMediaHh} <span className="text-xs text-slate-400 font-normal">sc/H.H</span>
          </div>
          <p className="text-[11px] text-slate-500">
            {kpisConsolidados.totalSacas.toLocaleString('pt-BR')} sacas em {kpisConsolidados.totalHorasHomem.toFixed(1)} H.H
          </p>
        </div>

        {/* Card 2: Horas de Empilhadeira em Operação */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Uso de Empilhadeiras</span>
            <Truck size={16} className="text-blue-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {kpisConsolidados.totalHorasMaquina.toFixed(1)} <span className="text-xs text-slate-400 font-normal">horas máquina</span>
          </div>
          <p className="text-[11px] text-slate-500">
            {kpisConsolidados.atividadesComEmpilhadeira} de {kpisConsolidados.totalRegistros} atividades utilizaram máquina
          </p>
        </div>

        {/* Card 3: Custo Total de GLP Alocado */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Custo Estimado de GLP</span>
            <Flame size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            R$ {kpisConsolidados.totalCustoGlp.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-500 flex items-center gap-1">
            <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 font-bold text-[9px]">
              Estimativa
            </span>
            <span>Média de R$ {kpisConsolidados.custoMedioHoraGlp.toFixed(2)}/h</span>
          </p>
        </div>

        {/* Card 4: Custo de GLP por Saca */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Custo de GLP por Saca</span>
            <DollarSign size={16} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            R$ {kpisConsolidados.custoGlpPorSacaGeral.toFixed(4)} <span className="text-xs text-slate-400 font-normal">/ saca</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Custo médio atribuído por saca movimentada
          </p>
        </div>
      </div>

      {/* =========================================================================
          5. INDICADORES POR SETOR OPERACIONAL (INDIVIDUALIZADOS)
         ========================================================================= */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-black uppercase text-slate-800 dark:text-slate-200">
              Produtividade e Custo de GLP por Setor Operacional
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Métricas 100% individualizadas por etapa do armazém
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {setoresMétricas.map(sm => (
            <div
              key={sm.setor}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded font-mono ${
                  sm.setor === 'RECEBIMENTO' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' :
                  sm.setor === 'REBENEFÍCIO' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                  sm.setor === 'EXPEDIÇÃO' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' :
                  'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                }`}>
                  {sm.setor}
                </span>
                <span className="text-[10px] text-slate-400 font-bold font-mono">
                  {sm.count} lançamentos
                </span>
              </div>

              <div className="space-y-2">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Volume do Setor</span>
                  <span className="text-lg font-black text-slate-900 dark:text-white font-mono">
                    {sm.sacas.toLocaleString('pt-BR')} <span className="text-xs text-slate-400 font-normal">sacas</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Horas-Homem:</span>
                    <strong className="font-mono text-slate-800 dark:text-slate-200">{sm.hh.toFixed(1)} H.H</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Produtividade:</span>
                    <strong className="font-mono text-emerald-600 dark:text-emerald-400">{sm.produtividadeHh} sc/HH</strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Uso Empilhadeira:</span>
                    <strong className="font-mono text-blue-600 dark:text-blue-400">{sm.horasMaquina.toFixed(1)} h</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Custo GLP Total:</span>
                    <strong className="font-mono text-amber-600 dark:text-amber-400">R$ {sm.custoGlp.toFixed(2)}</strong>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Custo GLP / Saca:</span>
                  <span className="font-mono font-black text-slate-900 dark:text-white">
                    R$ {sm.custoGlpPorSaca.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* =========================================================================
          6. UTILIZAÇÃO DE EMPILHADEIRAS (INTEGRAÇÃO COM PATRIMÔNIO & GLP)
         ========================================================================= */}
      {equipamentosConsolidados.length > 0 && (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Truck size={18} className="text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-black uppercase text-slate-800 dark:text-slate-200">
                Utilização das Empilhadeiras nas Atividades Operacionais
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">
              Equipamentos obtidos do Registro Patrimonial
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {equipamentosConsolidados.map(eq => (
              <div
                key={eq.tag}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-blue-600 text-white font-mono font-black text-xs flex items-center justify-center">
                      🚜
                    </span>
                    <div>
                      <strong className="text-xs text-slate-900 dark:text-white block font-mono">{eq.tag}</strong>
                      <span className="text-[10px] text-slate-400 truncate max-w-[180px] block">{eq.nome}</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-black">
                    {eq.totalHoras.toFixed(1)} h operadas
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1 border-t border-slate-200/80 dark:border-slate-700/80">
                  <div>
                    <span className="text-[9px] text-slate-400 block uppercase">Atividades</span>
                    <strong className="font-mono text-slate-800 dark:text-slate-200">{eq.atividadesAtendidas}</strong>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 block uppercase">Sacas</span>
                    <strong className="font-mono text-slate-800 dark:text-slate-200">{eq.sacasAtendidas.toLocaleString('pt-BR')}</strong>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 block uppercase">Custo GLP</span>
                    <strong className="font-mono text-amber-600 dark:text-amber-400">R$ {eq.totalCustoGlp.toFixed(2)}</strong>
                  </div>
                </div>

                <div className="text-[10px] text-slate-500 flex items-center gap-1 truncate pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                  <span className="font-bold text-slate-400">Setores:</span>
                  <span>{Array.from(eq.setores).join(', ') || 'N/A'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          7. TABELA DETALHADA COM LANÇAMENTOS, H.H E GLP
         ========================================================================= */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200">
              Extrato Detalhado de Atividades, Horas-Homem e Custo de GLP ({entriesFiltradas.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Custo GLP por Atividade = Horas Máquina × Taxa GLP / Hora
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-400 font-bold">
                <th className="p-2.5">Data</th>
                <th className="p-2.5">Setor</th>
                <th className="p-2.5">Atividade</th>
                <th className="p-2.5">Guia/Lote</th>
                <th className="p-2.5 text-right">Sacas</th>
                <th className="p-2.5 text-center">Duração</th>
                <th className="p-2.5 text-center">Colab.</th>
                <th className="p-2.5 text-center">H.H Total</th>
                <th className="p-2.5 text-right">Produtividade</th>
                <th className="p-2.5 text-center">Empilhadeira</th>
                <th className="p-2.5 text-center">Horas Máq.</th>
                <th className="p-2.5 text-right">Custo GLP</th>
                <th className="p-2.5 text-right">R$ / Saca</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {entriesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={13} className="p-8 text-center text-slate-400">
                    Nenhum registro encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                entriesFiltradas.map(entry => {
                  const hh = calcularHorasHomemAtividade(entry);
                  const prod = calcularProdutividadeSacasPorHh(entry);
                  const glpInfo = calcularCustoGlpAtividade(entry, taxasGlp);

                  return (
                    <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-850/60 transition">
                      <td className="p-2.5 font-mono whitespace-nowrap text-slate-600 dark:text-slate-400">
                        {entry.data.split('-').reverse().join('/')}
                      </td>
                      <td className="p-2.5">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase font-mono ${
                          entry.setor === 'RECEBIMENTO' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' :
                          entry.setor === 'REBENEFÍCIO' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                          entry.setor === 'EXPEDIÇÃO' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' :
                          'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                        }`}>
                          {entry.setor}
                        </span>
                      </td>
                      <td className="p-2.5 font-bold text-slate-800 dark:text-slate-200 max-w-[200px] truncate" title={entry.atividade}>
                        {entry.atividade}
                      </td>
                      <td className="p-2.5 font-mono text-slate-600 dark:text-slate-400">
                        {entry.numGuia || '-'}
                      </td>
                      <td className="p-2.5 text-right font-mono font-black text-slate-900 dark:text-white">
                        {entry.qtddSacas.toLocaleString('pt-BR')}
                      </td>
                      <td className="p-2.5 text-center font-mono text-slate-600 dark:text-slate-400">
                        {entry.horasProducao || '00:00'}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                        {entry.numColab || 1}
                      </td>
                      <td className="p-2.5 text-center font-mono font-black text-indigo-600 dark:text-indigo-400">
                        {hh.toFixed(1)} h
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {prod > 0 ? `${prod.toFixed(1)} sc/HH` : '—'}
                      </td>
                      <td className="p-2.5 text-center">
                        {entry.empilhadeiraTag ? (
                          <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-mono font-bold text-[10px]">
                            {entry.empilhadeiraTag}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[10px]">—</span>
                        )}
                      </td>
                      <td className="p-2.5 text-center font-mono text-slate-600 dark:text-slate-400">
                        {glpInfo.horasMaquina > 0 ? `${glpInfo.horasMaquina.toFixed(1)} h` : '—'}
                      </td>
                      <td className="p-2.5 text-right font-mono font-black text-amber-600 dark:text-amber-400">
                        {glpInfo.custoGlpTotal > 0 ? `R$ ${glpInfo.custoGlpTotal.toFixed(2)}` : '—'}
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                        {glpInfo.custoGlpPorSaca > 0 ? `R$ ${glpInfo.custoGlpPorSaca.toFixed(4)}` : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* =========================================================================
          8. MODAL DE AJUSTE DA EQUIPE DISPONÍVEL NO DIA
         ========================================================================= */}
      {equipeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Users size={20} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wide">
                  Equipe Disponível no Dia
                </h3>
                <p className="text-xs text-slate-500">
                  Data: {selectedDate.split('-').reverse().join('/')}
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <label className="text-xs font-bold uppercase text-slate-700 dark:text-slate-300 block mb-1">
                  Quantidade de Colaboradores Únicos Presentes:
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={editColabNum}
                  onChange={e => setEditColabNum(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono font-black text-slate-900 dark:text-white"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Informe o headcount real do armazém disponível para operações neste dia.
                </span>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-slate-700 dark:text-slate-300 block mb-1">
                  Jornada Padrão por Colaborador (Horas):
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="24"
                  value={editJornadaNum}
                  onChange={e => setEditJornadaNum(Math.max(1, parseFloat(e.target.value) || 8.8))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono font-black text-slate-900 dark:text-white"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Padrão Capricornio: 8.8 horas (Segunda a Sexta - 44h semanais).
                </span>
              </div>

              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-xs text-indigo-900 dark:text-indigo-200">
                <strong>Total Calculado:</strong> {(editColabNum * editJornadaNum).toFixed(1)} Horas-Homem (H.H) disponíveis no dia.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEquipeModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSalvarEquipe}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-indigo-600/30 cursor-pointer"
              >
                Salvar Equipe
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
