import React, { useMemo } from 'react';
import { ProductionEntry } from '../../types';
import { timeToHours, hoursToTime } from '../../services/warehouseData';
import { 
  Zap, 
  Flame, 
  Calculator, 
  Layers, 
  Clock, 
  DollarSign, 
  X, 
  ShieldAlert, 
  TrendingUp, 
  CheckCircle2, 
  Printer, 
  Share2,
  FileSpreadsheet
} from 'lucide-react';

interface WarehouseLotTraceAndCostModalProps {
  isOpen: boolean;
  entry: ProductionEntry | null;
  onClose: () => void;
  onOpenQuickNC?: (lot: string, sector: string, reason: string) => void;
  tarifaKwh?: number; // R$/kWh default 0.74
  tarifaKgGlp?: number; // R$/kg GLP default 6.50
}

export const WarehouseLotTraceAndCostModal: React.FC<WarehouseLotTraceAndCostModalProps> = ({
  isOpen,
  entry,
  onClose,
  onOpenQuickNC,
  tarifaKwh = 0.74,
  tarifaKgGlp = 6.50,
}) => {
  if (!isOpen || !entry) return null;

  // Real-time calculation of Utility Costs allocated to this specific lot:
  // 1. Horas de máquina rodadas
  const hProdDec = timeToHours(entry.horasProducao || '00:00');
  const sacasNum = entry.qtddSacas || 0;

  // 2. Potência média estimada por setor (kW)
  // Rebenefício completo: ~48 kW
  // Expedição / Embarque: ~18 kW
  // Recebimento: ~22 kW
  // Embalagem: ~12 kW
  const potenciaKw = useMemo(() => {
    switch (entry.setor) {
      case 'REBENEFÍCIO': return 48;
      case 'RECEBIMENTO': return 22;
      case 'EXPEDIÇÃO': return 18;
      case 'EMBALAGEM': return 12;
      default: return 20;
    }
  }, [entry.setor]);

  // Consumo Elétrico alocado ao lote
  const kwhEstimado = hProdDec * potenciaKw;
  const custoEnergiaRs = kwhEstimado * tarifaKwh;
  const kwhPorSaca = sacasNum > 0 ? kwhEstimado / sacasNum : 0;
  const custoEnergiaSacaRs = sacasNum > 0 ? custoEnergiaRs / sacasNum : 0;

  // 3. Consumo GLP Empilhadeiras alocado ao lote
  // Média de 2,35 kg de GLP por hora de empilhadeira em operação
  const kgGlpEstimado = hProdDec * 2.35;
  const litrosGlpEstimado = kgGlpEstimado / 0.54; // Densidade 0.54 kg/L
  const custoGlpRs = kgGlpEstimado * tarifaKgGlp;
  const custoGlpSacaRs = sacasNum > 0 ? custoGlpRs / sacasNum : 0;

  // Custo Operacional Total de Utilidades alocado ao lote
  const custoTotalUtilidades = custoEnergiaRs + custoGlpRs;
  const custoTotalSaca = sacasNum > 0 ? custoTotalUtilidades / sacasNum : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Calculator size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black uppercase tracking-wide">
                  Rateio Imediato de Utilidades & Custos por Lote
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-950 text-amber-300 border border-amber-800 font-bold">
                  {entry.numGuia || 'S/ GUIA'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Alocação de Energia Elétrica (kWh) e Gás GLP com base no tempo de máquina e volume processado.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          
          {/* Top Lote Summary Card */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
            <div>
              <span className="text-slate-400 block uppercase font-bold text-[10px]">Atividade:</span>
              <strong className="text-slate-900 dark:text-slate-100 font-bold truncate block">{entry.atividade}</strong>
            </div>
            <div>
              <span className="text-slate-400 block uppercase font-bold text-[10px]">Volume Total:</span>
              <strong className="text-emerald-600 dark:text-emerald-400 font-mono font-black text-sm">{entry.qtddSacas.toLocaleString('pt-BR')} sc</strong>
            </div>
            <div>
              <span className="text-slate-400 block uppercase font-bold text-[10px]">Tempo de Máquina:</span>
              <strong className="text-slate-900 dark:text-slate-100 font-mono font-bold">{entry.horasProducao || '00:00'} ({hProdDec.toFixed(1)} h)</strong>
            </div>
            <div>
              <span className="text-slate-400 block uppercase font-bold text-[10px]">Data & Turno:</span>
              <strong className="text-slate-700 dark:text-slate-300 font-mono">{entry.data.split('-').reverse().join('/')} ({entry.turno || '1º'})</strong>
            </div>
          </div>

          {/* Grand Total Cost Metric */}
          <div className="p-5 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 block">
                Custo Total de Utilidades Alocado ao Lote
              </span>
              <div className="text-3xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
                R$ {custoTotalUtilidades.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>

            <div className="text-left sm:text-right border-t sm:border-t-0 sm:border-l border-amber-300/40 dark:border-amber-700/40 pt-2 sm:pt-0 sm:pl-4">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Custo Rateado por Saca:</span>
              <span className="text-xl font-black font-mono text-amber-600 dark:text-amber-400">
                R$ {custoTotalSaca.toFixed(2)} <span className="text-xs font-normal text-slate-400">/ saca</span>
              </span>
            </div>
          </div>

          {/* Breakdown: Energia vs. Gás GLP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Energia Elétrica */}
            <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
                    <Zap size={16} />
                  </div>
                  <span className="font-black text-xs uppercase text-slate-900 dark:text-slate-100">
                    Energia Elétrica
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  R$ {tarifaKwh.toFixed(2)}/kWh
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Potência da Linha:</span>
                  <strong className="font-mono text-slate-700 dark:text-slate-200">{potenciaKw} kW</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Consumo Estimado:</span>
                  <strong className="font-mono text-amber-600 dark:text-amber-400 font-bold">{Math.round(kwhEstimado).toLocaleString('pt-BR')} kWh</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Eficiência Unitária:</span>
                  <strong className="font-mono text-slate-700 dark:text-slate-200">{kwhPorSaca.toFixed(2)} kWh/saca</strong>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-700 font-bold">
                  <span className="text-slate-700 dark:text-slate-300">Custo Total Energia:</span>
                  <span className="font-mono text-slate-900 dark:text-slate-100">
                    R$ {custoEnergiaRs.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Gás GLP Empilhadeiras */}
            <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-500">
                    <Flame size={16} />
                  </div>
                  <span className="font-black text-xs uppercase text-slate-900 dark:text-slate-100">
                    Gás GLP Empilhadeira
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  R$ {tarifaKgGlp.toFixed(2)}/kg
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Consumo em Massa:</span>
                  <strong className="font-mono text-orange-600 dark:text-orange-400 font-bold">{kgGlpEstimado.toFixed(1)} kg</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Volume em Litros:</span>
                  <strong className="font-mono text-slate-700 dark:text-slate-200">{litrosGlpEstimado.toFixed(1)} L</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Custo por Saca:</span>
                  <strong className="font-mono text-slate-700 dark:text-slate-200">R$ {custoGlpSacaRs.toFixed(2)} / sc</strong>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-700 font-bold">
                  <span className="text-slate-700 dark:text-slate-300">Custo Total GLP:</span>
                  <span className="font-mono text-slate-900 dark:text-slate-100">
                    R$ {custoGlpRs.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

          </div>

          {/* Quick Actions */}
          <div className="flex items-center justify-between pt-2">
            {onOpenQuickNC && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQuickNC(entry.numGuia, entry.setor, `Desvio de custo/eficiência no Lote ${entry.numGuia}`);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 font-bold text-xs border border-rose-200 dark:border-rose-800 transition-colors flex items-center gap-1.5"
              >
                <ShieldAlert size={14} />
                <span>Abrir Não Conformidade deste Lote</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-xl uppercase tracking-wider text-xs transition-all ml-auto"
            >
              Fechar
            </button>
          </div>

        </div>

      </div>
    </div>
  );
};
