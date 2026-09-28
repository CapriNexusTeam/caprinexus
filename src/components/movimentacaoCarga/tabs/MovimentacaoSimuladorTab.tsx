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
  Sparkles
} from 'lucide-react';
import { ServicePriceItem } from '../types';
import { formatCurrency, formatNumber } from '../utils';
import { CURRENT_GUARANTEED_DAILY_RATE, CURRENT_YEAR } from '../mockData';

interface MovimentacaoSimuladorTabProps {
  priceTable: ServicePriceItem[];
  guaranteedDailyRate: number;
}

interface SimulationItem {
  id: string;
  serviceCode: string;
  quantity: number;
}

export const MovimentacaoSimuladorTab: React.FC<MovimentacaoSimuladorTabProps> = ({
  priceTable,
  guaranteedDailyRate = CURRENT_GUARANTEED_DAILY_RATE
}) => {
  const [workersCount, setWorkersCount] = useState<number>(4);
  const [simulationItems, setSimulationItems] = useState<SimulationItem[]>([
    { id: '1', serviceCode: 'SRV-01', quantity: 1500 }, // Descarga de sacaria
    { id: '2', serviceCode: 'SRV-05', quantity: 600 }   // Ensaque
  ]);

  const handleAddItem = () => {
    setSimulationItems(prev => [
      ...prev,
      { id: Date.now().toString(), serviceCode: priceTable[0]?.code || 'SRV-01', quantity: 500 }
    ]);
  };

  const handleRemoveItem = (id: string) => {
    setSimulationItems(prev => prev.filter(i => i.id !== id));
  };

  const handleUpdateItem = (id: string, field: 'serviceCode' | 'quantity', value: any) => {
    setSimulationItems(prev =>
      prev.map(i => (i.id === id ? { ...i, [field]: value } : i))
    );
  };

  const handleReset = () => {
    setWorkersCount(4);
    setSimulationItems([
      { id: '1', serviceCode: 'SRV-01', quantity: 1500 },
      { id: '2', serviceCode: 'SRV-05', quantity: 600 }
    ]);
  };

  // Cálculo da simulação
  let totalProduction = 0;
  const detailedItems = simulationItems.map(item => {
    const srv = priceTable.find(s => s.code === item.serviceCode);
    const unitPrice = srv ? srv.prices[CURRENT_YEAR] || 0 : 0;
    const total = (Number(item.quantity) || 0) * unitPrice;
    totalProduction += total;

    return {
      ...item,
      serviceName: srv ? srv.name : 'Serviço não encontrado',
      unit: srv ? srv.unit : 'UN',
      unitPrice,
      total
    };
  });

  const guaranteedFloor = workersCount * guaranteedDailyRate;
  const complement = Math.max(0, guaranteedFloor - totalProduction);
  const totalCost = totalProduction + complement;
  const costPerWorker = workersCount > 0 ? totalCost / workersCount : 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              SIMULADOR DE CUSTO • SANDBOX
            </span>
            <span className="text-xs text-slate-500">Calculadora Independente</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Calculator className="text-amber-500" size={20} />
            Simulador de Custos de Movimentação & Mão de Obra
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Teste cenários de volume de carga e equipe sem alterar a base de registros reais da empresa.
          </p>
        </div>

        <button
          onClick={handleReset}
          className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RotateCcw size={15} />
          Restaurar Padrão
        </button>
      </div>

      {/* KPI Result Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 p-5 rounded-2xl shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-950 block">Custo Total Simulado</span>
          <span className="text-2xl font-black font-mono mt-1 block">{formatCurrency(totalCost)}</span>
          <span className="text-[11px] font-semibold text-amber-950/80 mt-1 block">Produção + Piso Mínimo</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Produção por Peça</span>
          <span className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1 block">
            {formatCurrency(totalProduction)}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">Soma dos Volumes</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Complemento de Piso</span>
          <span className="text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400 mt-1 block">
            {formatCurrency(complement)}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            {complement > 0 ? 'Ativado pelo piso salarial' : 'Produção superou o piso'}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Ganho Médio / Diarista</span>
          <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
            {formatCurrency(costPerWorker)}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            Piso: {formatCurrency(guaranteedDailyRate)}/dia
          </span>
        </div>
      </div>

      {/* Simulator Inputs & Rows */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-5 space-y-5">
        {/* Workers Slider */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Users size={16} className="text-amber-500" />
              Tamanho da Equipe de Ajudantes / Movimentadores
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Impacta diretamente o valor total do piso mínimo garantido ({formatCurrency(guaranteedDailyRate)} × colaboradores).
            </p>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="range"
              min="1"
              max="20"
              value={workersCount}
              onChange={e => setWorkersCount(Number(e.target.value))}
              className="w-36 accent-amber-500"
            />
            <span className="px-3 py-1 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-600 font-mono font-bold text-sm min-w-[60px] text-center">
              {workersCount} mov.
            </span>
          </div>
        </div>

        {/* Dynamic Services Rows */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Serviços Previstos no Cenário
            </h3>
            <button
              onClick={handleAddItem}
              className="px-3 py-1 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-1"
            >
              <Plus size={14} />
              Adicionar Serviço
            </button>
          </div>

          <div className="space-y-2">
            {detailedItems.map(item => (
              <div
                key={item.id}
                className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
              >
                <div className="sm:col-span-6">
                  <select
                    value={item.serviceCode}
                    onChange={e => handleUpdateItem(item.id, 'serviceCode', e.target.value)}
                    className="w-full py-1.5 px-2.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white"
                  >
                    {priceTable.map(s => (
                      <option key={s.code} value={s.code}>
                        [{s.code}] {s.name} ({formatCurrency(s.prices[CURRENT_YEAR])}/{s.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3 flex items-center gap-1.5">
                  <input
                    type="number"
                    value={item.quantity}
                    onChange={e => handleUpdateItem(item.id, 'quantity', Number(e.target.value))}
                    min="0"
                    step="10"
                    placeholder="Qtd."
                    className="w-full py-1.5 px-2.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white font-mono font-bold text-right"
                  />
                  <span className="text-xs font-mono text-slate-500 w-12">{item.unit}</span>
                </div>

                <div className="sm:col-span-2 text-right font-mono font-bold text-xs text-slate-900 dark:text-white">
                  {formatCurrency(item.total)}
                </div>

                <div className="sm:col-span-1 text-right">
                  <button
                    onClick={() => handleRemoveItem(item.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                    title="Remover Serviço"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
