import React, { useState } from 'react';
import {
  Calculator,
  DollarSign,
  TrendingUp,
  RotateCcw,
  Users,
  ShieldCheck,
  AlertCircle,
  Plus,
  Trash2,
  Sparkles,
  Info,
  CheckCircle2
} from 'lucide-react';
import { ServicePriceItem } from '../types';
import { formatCurrency, formatCurrency4, formatNumber, isServiceEligibleBase, isServiceDiarista } from '../utils';

interface MovimentacaoSimuladorTabProps {
  priceTable: ServicePriceItem[];
  activeYear?: number;
}

export const MovimentacaoSimuladorTab: React.FC<MovimentacaoSimuladorTabProps> = ({
  priceTable,
  activeYear = 2026
}) => {
  // Tamanho da equipe de movimentadores (n_colaboradores_fora_diaria)
  const [workersCount, setWorkersCount] = useState<number>(4);

  // Quantidades digitadas livremente por serviço (serviceName -> quantidade)
  const [quantities, setQuantities] = useState<Record<string, number>>({
    'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 1500,
    'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 600
  });

  const handleUpdateQuantity = (srvName: string, val: number) => {
    setQuantities(prev => ({
      ...prev,
      [srvName]: Math.max(0, val)
    }));
  };

  const handleReset = () => {
    setWorkersCount(4);
    setQuantities({
      'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 1500,
      'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 600
    });
  };

  const handleClearAll = () => {
    setWorkersCount(0);
    setQuantities({});
  };

  // Valor unitário vigente do serviço "diarista movimentador" (serviço 15) no motor de reajuste
  const diaristaMovimentadorSrv = priceTable.find(s =>
    s.name.toLowerCase().includes('diarista movimentador') && !s.name.toLowerCase().includes('hora extra') && !s.name.toLowerCase().includes('mínimo')
  );
  const valorDiariaMovimentador = diaristaMovimentadorSrv?.prices[activeYear] || 213.2475;

  // Cálculos oficiais da planilha:
  let totalProduction = 0;
  let custoBaseElegivel = 0;
  let totalVolume = 0;

  const simulationRows = priceTable.map(srv => {
    const qty = quantities[srv.name] || 0;
    const unitPrice = srv.prices[activeYear] || 0;
    const totalSrv = qty * unitPrice;
    const isEligible = isServiceEligibleBase(srv.name);
    const isDiarista = isServiceDiarista(srv.name);

    totalProduction += totalSrv;
    totalVolume += qty;
    if (isEligible) {
      custoBaseElegivel += totalSrv;
    }

    return {
      service: srv,
      quantity: qty,
      unitPrice,
      total: totalSrv,
      isEligible,
      isDiarista
    };
  });

  // complemento_diaria = MAX(0; n_colaboradores_fora_diaria * valor_diária_movimentador - custo_base_elegivel)
  const complementoDiaria = workersCount > 0
    ? Math.max(0, workersCount * valorDiariaMovimentador - custoBaseElegivel)
    : 0;

  // valor_final = total_dia_sem_complemento + complemento_diaria
  const totalCost = totalProduction + complementoDiaria;
  const costPerWorker = workersCount > 0 ? totalCost / workersCount : 0;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              SIMULADOR DE CUSTO • SANDBOX OPERACIONAL
            </span>
            <span className="text-xs text-slate-500 font-bold">Tarifas Vigentes ({activeYear})</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Calculator className="text-amber-500" size={20} />
            Simulador de Custo Diário & Complemento de Piso
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Digite quantidades livremente para simular cenários de produção. Usa sempre o valor unitário mais recente do Motor de Reajuste sem gravar no histórico.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleClearAll}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Zerar Quantidades
          </button>
          <button
            onClick={handleReset}
            className="px-3.5 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <RotateCcw size={14} />
            Exemplo Padrão
          </button>
        </div>
      </div>

      {/* KPI Result Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Geral Simulado */}
        <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 p-5 rounded-2xl shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-950 block">Valor Final Simulado</span>
          <span className="text-2xl font-black font-mono mt-1 block">{formatCurrency(totalCost)}</span>
          <span className="text-[11px] font-semibold text-amber-950/80 mt-1 block">Produção + Complemento</span>
        </div>

        {/* Produção por Volume */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Produção por Peça</span>
          <span className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1 block">
            {formatCurrency(totalProduction)}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            {formatNumber(totalVolume)} sacas/unidades
          </span>
        </div>

        {/* Complemento de Diária */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Complemento de Diária</span>
          <span className="text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400 mt-1 block">
            {formatCurrency(complementoDiaria)}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            {complementoDiaria > 0 ? 'Piso mínimo acionado' : 'Produção cobriu o piso'}
          </span>
        </div>

        {/* Custo Médio por Colaborador */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Média por Movimentador</span>
          <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
            {formatCurrency(costPerWorker)}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block font-mono">
            Piso: {formatCurrency4(valorDiariaMovimentador)}/dia
          </span>
        </div>
      </div>

      {/* Simulator Inputs & Rows */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-5 space-y-5">
        {/* Workers Slider / Input */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Users size={16} className="text-amber-500" />
              Nº de Colaboradores Não-Diaristas no Dia (Equipe de Movimentação)
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gera a garantia contratual: <code className="font-mono">{workersCount} × {formatCurrency4(valorDiariaMovimentador)} = {formatCurrency(workersCount * valorDiariaMovimentador)}</code>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="range"
              min="0"
              max="20"
              value={workersCount}
              onChange={e => setWorkersCount(Number(e.target.value))}
              className="w-36 accent-amber-500"
            />
            <input
              type="number"
              min="0"
              max="40"
              value={workersCount}
              onChange={e => setWorkersCount(Math.max(0, Number(e.target.value)))}
              className="w-20 p-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-600 font-mono font-bold text-center text-sm text-slate-900 dark:text-white"
            />
            <span className="text-xs font-bold text-slate-500">mov.</span>
          </div>
        </div>

        {/* Table of Services with Free Quantity Inputs */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-100/80 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-3 w-12 text-center">Nº</th>
                <th className="py-3 px-4 min-w-[260px]">Serviço / Atividade</th>
                <th className="py-3 px-2 text-center w-14">Unid.</th>
                <th className="py-3 px-3 text-right font-mono min-w-[110px]">Tarifa ({activeYear})</th>
                <th className="py-3 px-3 text-center min-w-[150px]">Quantidade Simulada</th>
                <th className="py-3 px-4 text-right font-mono font-bold min-w-[120px]">Custo Total</th>
                <th className="py-3 px-3 text-center w-28">Piso Elegível?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {simulationRows.map(({ service, quantity, unitPrice, total, isEligible, isDiarista }) => (
                <tr
                  key={service.name}
                  className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                    quantity > 0 ? 'bg-amber-500/5 dark:bg-amber-950/20' : ''
                  }`}
                >
                  <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-400">
                    {service.operationalNumber || service.code}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                    <div className="flex items-center gap-1.5">
                      <span>{service.name}</span>
                      {service.is50Percent && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                          +50%
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-500 font-bold">
                    {service.unit}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                    {formatCurrency4(unitPrice)}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 shadow-2xs">
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={quantity || ''}
                        placeholder="0"
                        onChange={e => handleUpdateQuantity(service.name, Number(e.target.value))}
                        className="w-24 text-right font-mono font-bold text-xs text-slate-900 dark:text-white outline-none"
                      />
                      <span className="text-[10px] font-bold text-slate-400 font-mono">{service.unit}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-black text-slate-900 dark:text-amber-300 text-sm">
                    {quantity > 0 ? formatCurrency(total) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {isEligible ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                        Sim (Base)
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[10px]">Não</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
