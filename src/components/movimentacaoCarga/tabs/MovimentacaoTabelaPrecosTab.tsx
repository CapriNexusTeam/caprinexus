import React, { useState } from 'react';
import {
  FileText,
  DollarSign,
  TrendingUp,
  ShieldCheck,
  Plus,
  Percent,
  History,
  Lock,
  Sparkles,
  Info,
  CheckCircle2,
  RotateCcw,
  Sliders,
  Calendar,
  Layers,
  ArrowRight,
  AlertTriangle
} from 'lucide-react';
import { ServicePriceItem, MotorReajusteState, GuaranteedDailyRateConfig } from '../types';
import { formatCurrency4, formatCurrency, formatNumber, roundUp4 } from '../utils';
import {
  OFFICIAL_MASTER_SERVICES,
  INITIAL_MOTOR_REAJUSTE_STATE,
  EXACT_HISTORICAL_PRICES,
  buildServicePriceTable
} from '../mockData';

interface MovimentacaoTabelaPrecosTabProps {
  priceTable: ServicePriceItem[];
  motorState: MotorReajusteState;
  onUpdateMotorState: (newState: MotorReajusteState) => void;
  onResetMotorState?: () => void;
}

export const MovimentacaoTabelaPrecosTab: React.FC<MovimentacaoTabelaPrecosTabProps> = ({
  priceTable,
  motorState,
  onUpdateMotorState,
  onResetMotorState
}) => {
  // Ano selecionado para edição e conferência
  const [selectedYear, setSelectedYear] = useState<number>(motorState.activeYear || 2026);
  // Modo de visualização: 'detailed' (ano a ano com detalhes de reajuste) ou 'matrix' (colunas 2021..2026)
  const [viewMode, setViewMode] = useState<'detailed' | 'matrix'>('detailed');
  // Modal ou estado para adicionar novo ano
  const [isAddYearModalOpen, setIsAddYearModalOpen] = useState(false);
  const [newYearInput, setNewYearInput] = useState<number>(() => Math.max(...motorState.years) + 1);

  // Anos ordenados
  const sortedYears = [...motorState.years].sort((a, b) => a - b);
  const isBaseYear = selectedYear === sortedYears[0]; // 2021 é o ano base inicial

  // Ano anterior ao selecionado
  const prevYear = isBaseYear ? null : sortedYears[sortedYears.indexOf(selectedYear) - 1];

  // Configuração de índices do ano selecionado
  const currentYearConfig = motorState.yearConfigs[selectedYear] || {
    year: selectedYear,
    cestaBasicaPct: 0.0,
    inpcPct: 7.0,
    notes: ''
  };

  const reajustePadraoAno = Number((Number(currentYearConfig.cestaBasicaPct || 0) + Number(currentYearConfig.inpcPct || 0)).toFixed(2));
  const currentOverrides = motorState.serviceOverrides[selectedYear] || {};

  // Handlers para atualizar índices do ano
  const handleUpdateYearIndex = (field: 'cestaBasicaPct' | 'inpcPct', value: number) => {
    const updatedConfigs = {
      ...motorState.yearConfigs,
      [selectedYear]: {
        ...currentYearConfig,
        [field]: value
      }
    };
    onUpdateMotorState({
      ...motorState,
      yearConfigs: updatedConfigs
    });
  };

  // Handler para atualizar o % de reajuste de um serviço específico no ano
  const handleUpdateServicePercent = (serviceName: string, pct: number) => {
    const updatedOverridesForYear = {
      ...(motorState.serviceOverrides[selectedYear] || {})
    };

    // Se o valor digitado for igual ao padrão, remove do override para manter herdado
    if (pct === reajustePadraoAno) {
      delete updatedOverridesForYear[serviceName];
    } else {
      updatedOverridesForYear[serviceName] = pct;
    }

    onUpdateMotorState({
      ...motorState,
      serviceOverrides: {
        ...motorState.serviceOverrides,
        [selectedYear]: updatedOverridesForYear
      }
    });
  };

  // Redefinir todos os serviços do ano para o reajuste global padrão
  const handleApplyGlobalToAll = () => {
    if (window.confirm(`Deseja aplicar o reajuste padrão de ${reajustePadraoAno}% a todos os 17 serviços do ano ${selectedYear}?`)) {
      const updatedOverrides = { ...motorState.serviceOverrides };
      delete updatedOverrides[selectedYear];
      onUpdateMotorState({
        ...motorState,
        serviceOverrides: updatedOverrides
      });
    }
  };

  // Adicionar um novo ano de reajuste
  const handleConfirmAddYear = () => {
    if (motorState.years.includes(newYearInput)) {
      alert(`O ano ${newYearInput} já existe no histórico.`);
      return;
    }
    const updatedYears = [...motorState.years, newYearInput].sort((a, b) => a - b);
    const updatedConfigs = {
      ...motorState.yearConfigs,
      [newYearInput]: {
        year: newYearInput,
        cestaBasicaPct: 0.0,
        inpcPct: 5.0,
        notes: `Reajuste anual ${newYearInput}`
      }
    };

    onUpdateMotorState({
      ...motorState,
      years: updatedYears,
      activeYear: newYearInput,
      yearConfigs: updatedConfigs
    });

    setSelectedYear(newYearInput);
    setIsAddYearModalOpen(false);
  };

  // Diária do movimentador vigente no ano selecionado (item 15)
  const diaristaMovimentadorSrv = priceTable.find(s =>
    s.name.toLowerCase().includes('diarista movimentador') && !s.name.toLowerCase().includes('hora extra') && !s.name.toLowerCase().includes('mínimo')
  );
  const valorDiariaVigente = diaristaMovimentadorSrv?.prices[selectedYear] || 213.2475;

  return (
    <div className="space-y-6">
      {/* Top Banner / Motor de Reajuste Header */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              F_060 • MOTOR DE REAJUSTE DE VALORES
            </span>
            <span className="text-xs text-slate-500">Histórico Anual de Preços Unitários</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <DollarSign className="text-amber-500" size={20} />
            Matriz de Reajuste Anual & Tarifário Vigente
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            O valor unitário do ano mais recente ({motorState.activeYear}) alimenta automaticamente os Lançamentos, Apuração Semanal e Simulador de Custo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Alternador de Modo de Exibição */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setViewMode('detailed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'detailed'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Motor por Ano ({selectedYear})
            </button>
            <button
              onClick={() => setViewMode('matrix')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'matrix'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Matriz Geral (2021..{Math.max(...sortedYears)})
            </button>
          </div>

          <button
            onClick={() => {
              setNewYearInput(Math.max(...motorState.years) + 1);
              setIsAddYearModalOpen(true);
            }}
            className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 border border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Adicionar Novo Ano de Reajuste"
          >
            <Plus size={14} className="text-amber-400" />
            + Adicionar Ano
          </button>

          {onResetMotorState && (
            <button
              onClick={onResetMotorState}
              className="p-2 text-slate-400 hover:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
              title="Restaurar Parâmetros Oficiais de Fábrica"
            >
              <RotateCcw size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Year Selector Tabs Bar */}
      <div className="flex items-center justify-between gap-3 overflow-x-auto pb-1">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">Ano em Análise:</span>
          {sortedYears.map(yr => {
            const isSelected = selectedYear === yr;
            const isVigente = yr === motorState.activeYear;

            return (
              <button
                key={yr}
                onClick={() => setSelectedYear(yr)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <span>{yr}</span>
                {isVigente && (
                  <span className={`text-[9px] font-sans font-bold px-1.5 py-0.2 rounded-full ${
                    isSelected ? 'bg-slate-950 text-amber-300' : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                  }`}>
                    Vigente
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {selectedYear !== motorState.activeYear && (
          <button
            onClick={() => onUpdateMotorState({ ...motorState, activeYear: selectedYear })}
            className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 size={14} />
            Definir {selectedYear} como Ano Vigente do Sistema
          </button>
        )}
      </div>

      {viewMode === 'detailed' ? (
        <>
          {/* Painel do Motor de Reajuste do Ano Selecionado */}
          {!isBaseYear ? (
            <div className="bg-gradient-to-br from-amber-500/10 via-slate-50 dark:via-slate-900/60 to-transparent p-5 rounded-2xl border border-amber-500/30 dark:border-amber-500/20 shadow-xs space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Sliders className="text-amber-600 dark:text-amber-400" size={18} />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      Parâmetros Oficiais de Reajuste do Ano {selectedYear} (Base: {prevYear})
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    Fórmula oficial: <code className="font-mono font-bold bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded text-amber-900 dark:text-amber-300 border border-slate-200 dark:border-slate-700">
                      ROUNDUP( valor_anterior * (1 + reajuste) ; 4 )
                    </code>
                  </p>
                </div>

                {/* Índices Editáveis do Ano */}
                <div className="flex flex-wrap items-center gap-3">
                  {/* Cesta Básica (%) */}
                  <div className="px-3.5 py-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                    <label className="text-[10px] font-bold text-slate-400 uppercase block">Cesta Básica (%)</label>
                    <div className="flex items-center gap-1 mt-0.5">
                      <input
                        type="number"
                        step="0.1"
                        value={currentYearConfig.cestaBasicaPct}
                        onChange={e => handleUpdateYearIndex('cestaBasicaPct', Number(e.target.value))}
                        className="w-16 font-mono font-black text-sm text-slate-900 dark:text-white bg-transparent outline-none"
                      />
                      <span className="text-xs text-slate-400 font-bold">%</span>
                    </div>
                  </div>

                  <span className="text-slate-400 font-black">+</span>

                  {/* INPC / Ajuste Real (%) */}
                  <div className="px-3.5 py-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                    <label className="text-[10px] font-bold text-slate-400 uppercase block">INPC / Ajuste Real (%)</label>
                    <div className="flex items-center gap-1 mt-0.5">
                      <input
                        type="number"
                        step="0.1"
                        value={currentYearConfig.inpcPct}
                        onChange={e => handleUpdateYearIndex('inpcPct', Number(e.target.value))}
                        className="w-16 font-mono font-black text-sm text-slate-900 dark:text-white bg-transparent outline-none"
                      />
                      <span className="text-xs text-slate-400 font-bold">%</span>
                    </div>
                  </div>

                  <span className="text-slate-400 font-black">=</span>

                  {/* Reajuste Padrão Somado */}
                  <div className="px-4 py-2 bg-amber-500/15 dark:bg-amber-950/40 rounded-xl border border-amber-300 dark:border-amber-700 text-center shadow-xs">
                    <label className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase block">Reajuste Padrão</label>
                    <span className="text-base font-black font-mono text-amber-700 dark:text-amber-300">
                      +{reajustePadraoAno.toFixed(2)}%
                    </span>
                  </div>

                  {/* Ação rápida para aplicar reajuste geral */}
                  <button
                    onClick={handleApplyGlobalToAll}
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-300 dark:border-slate-700 cursor-pointer"
                    title="Remover overrides pontuais e aplicar o % padrão a todos os 17 serviços"
                  >
                    Aplicar Global a Todos
                  </button>
                </div>
              </div>

              {/* Informação sobre os dois tipos de variação suportados */}
              <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2 pt-2 border-t border-amber-500/20">
                <Info size={14} className="text-amber-500 shrink-0" />
                <span>
                  <strong>Variações Contratuais Suportadas:</strong> Você pode ajustar o reajuste global acima ou editar individualmente o % de qualquer um dos 17 serviços na coluna abaixo (ex: 2026 com maioria 7% e serviço específico a 5%, ou 2025 com 5 serviços a 10%).
                </span>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-3">
              <Lock className="text-slate-400" size={18} />
              <div>
                <strong className="text-slate-900 dark:text-white block">Ano Base Inicial: {selectedYear}</strong>
                Os valores deste ano representam a base de partida contratual sem reajuste anterior. Para ver o motor de reajuste em ação, selecione 2022 ou anos posteriores.
              </div>
            </div>
          )}

          {/* Tabela dos 17 Serviços: Valor Anterior → % Aplicado → Valor Novo Calculado → Variação % */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <FileText size={15} className="text-amber-500" />
                  Tabela Mestre de Reajuste • 17 Serviços ({selectedYear})
                </h3>
                <p className="text-[11px] text-slate-500">
                  {prevYear ? `Comparação direta: Ano Anterior (${prevYear}) → Ano Calculado (${selectedYear})` : `Ano Base Inicial ${selectedYear}`}
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800/50">
                  Piso Diário {selectedYear}: {formatCurrency4(valorDiariaVigente)}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-100/80 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 font-semibold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-3 w-14 text-center">Cód.</th>
                    <th className="py-3 px-4 min-w-[280px]">Serviço / Atividade Homologada</th>
                    <th className="py-3 px-2 text-center w-16">Unid.</th>
                    <th className="py-3 px-3 text-right font-mono min-w-[120px]">
                      {prevYear ? `Valor (${prevYear})` : 'Valor Base'}
                    </th>
                    {!isBaseYear && (
                      <th className="py-3 px-3 text-center min-w-[140px] bg-amber-50/40 dark:bg-amber-950/20 text-amber-900 dark:text-amber-300">
                        % Reajuste Aplicado
                      </th>
                    )}
                    <th className="py-3 px-4 text-right font-mono font-bold min-w-[130px] bg-amber-100/60 dark:bg-amber-950/40 text-slate-900 dark:text-amber-200">
                      Valor Novo ({selectedYear})
                    </th>
                    {!isBaseYear && (
                      <th className="py-3 px-3 text-right font-mono min-w-[110px] text-slate-500">
                        Variação Resultante
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {priceTable.map((srv, idx) => {
                    const priceSelected = srv.prices[selectedYear] || 0;
                    const pricePrev = prevYear ? (srv.prices[prevYear] || 0) : priceSelected;
                    const hasOverride = currentOverrides[srv.name] !== undefined;
                    const appliedPercent = hasOverride ? currentOverrides[srv.name] : reajustePadraoAno;

                    // Variação % resultante (para conferência): (valor_novo / valor_anterior - 1) * 100
                    const variacaoResultante = pricePrev > 0
                      ? ((priceSelected / pricePrev) - 1) * 100
                      : 0;

                    return (
                      <tr
                        key={srv.name}
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                          hasOverride ? 'bg-amber-500/5 dark:bg-amber-950/20' : ''
                        }`}
                      >
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-500">
                          {srv.code}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                          <div className="flex items-center gap-2">
                            <span>{srv.name}</span>
                            {srv.is50Percent && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                                +50%
                              </span>
                            )}
                            {hasOverride && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200">
                                Override
                              </span>
                            )}
                          </div>
                          {srv.description && (
                            <div className="text-[10px] text-slate-400 mt-0.5">{srv.description}</div>
                          )}
                        </td>
                        <td className="py-3 px-2 text-center font-mono text-slate-500 font-bold">
                          {srv.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-500">
                          {formatCurrency4(pricePrev)}
                        </td>

                        {!isBaseYear && (
                          <td className="py-2.5 px-3 text-center bg-amber-50/20 dark:bg-amber-950/10">
                            <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 shadow-2xs">
                              <input
                                type="number"
                                step="0.1"
                                value={appliedPercent}
                                onChange={e => handleUpdateServicePercent(srv.name, Number(e.target.value))}
                                className="w-14 text-center font-mono font-bold text-xs text-slate-900 dark:text-white outline-none"
                              />
                              <span className="text-[10px] font-bold text-slate-400">%</span>
                            </div>
                          </td>
                        )}

                        <td className="py-3 px-4 text-right font-mono font-black text-slate-900 dark:text-amber-300 bg-amber-100/40 dark:bg-amber-950/30 text-sm">
                          {formatCurrency4(priceSelected)}
                        </td>

                        {!isBaseYear && (
                          <td className="py-3 px-3 text-right font-mono text-[11px]">
                            <span className={variacaoResultante >= 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-600 dark:text-rose-400 font-bold'}>
                              {variacaoResultante >= 0 ? '+' : ''}{variacaoResultante.toFixed(2)}%
                            </span>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Modo Matriz Geral Completa (2021 a 2026+) */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Layers size={15} className="text-amber-500" />
              Série Histórica Completa de Preços Unitários (Ano a Ano)
            </h3>
            <span className="text-xs text-slate-500">17 Serviços Mestre</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-100/80 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-3 w-12 text-center">Cód.</th>
                  <th className="py-3 px-4 min-w-[260px]">Serviço / Atividade</th>
                  <th className="py-3 px-2 text-center w-14">Unid.</th>
                  {sortedYears.map(yr => (
                    <th
                      key={yr}
                      className={`py-3 px-3 text-right font-mono min-w-[100px] ${
                        yr === motorState.activeYear
                          ? 'bg-amber-100/70 dark:bg-amber-950/40 text-amber-950 dark:text-amber-300 font-black'
                          : ''
                      }`}
                    >
                      {yr} {yr === motorState.activeYear && '(Vigente)'}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {priceTable.map(srv => (
                  <tr key={srv.name} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-500">
                      {srv.code}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                      {srv.name}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-500 font-bold">
                      {srv.unit}
                    </td>
                    {sortedYears.map(yr => (
                      <td
                        key={yr}
                        className={`py-2.5 px-3 text-right font-mono ${
                          yr === motorState.activeYear
                            ? 'font-black text-slate-950 dark:text-amber-300 bg-amber-50/40 dark:bg-amber-950/20'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {formatCurrency4(srv.prices[yr] || 0)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal para Adicionar Novo Ano de Reajuste */}
      {isAddYearModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Calendar size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Adicionar Novo Ano de Reajuste
                </h3>
                <p className="text-xs text-slate-500">
                  O novo ano herdará os valores do ano anterior e calculará os novos preços unitários com ROUNDUP(x; 4).
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Ano de Vigência
              </label>
              <input
                type="number"
                value={newYearInput}
                onChange={e => setNewYearInput(Number(e.target.value))}
                min={Math.max(...motorState.years) + 1}
                max={2040}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-base"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsAddYearModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmAddYear}
                className="px-4 py-2 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus size={15} /> Confirmar e Criar Ano {newYearInput}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
