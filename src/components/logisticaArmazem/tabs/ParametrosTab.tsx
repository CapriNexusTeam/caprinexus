import React, { useState } from 'react';
import { useNotify } from '../../../context/NotificationContext';
import { ParametrosConfig } from '../types';
import { DEFAULT_PARAMETROS } from '../constants';
import {
  Sliders,
  Settings,
  Scale,
  Boxes,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Info,
  Layers,
  Save
} from 'lucide-react';

interface ParametrosTabProps {
  config: ParametrosConfig;
  onUpdateConfig: (newConfig: ParametrosConfig) => void;
}

export const ParametrosTab: React.FC<ParametrosTabProps> = ({
  config,
  onUpdateConfig
}) => {
  const { notify } = useNotify();
  const [formConfig, setFormConfig] = useState<ParametrosConfig>({ ...config });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig(formConfig);
    notify.success({
      title: 'Parâmetros Salvos',
      message: 'Parâmetros operacionais salvos e recalculados em todas as 255 ruas!'
    });
  };

  const handleResetDefaults = () => {
    if (window.confirm('Deseja restaurar as configurações e fatores de conversão padrão da Capricornio Coffees?')) {
      setFormConfig({ ...DEFAULT_PARAMETROS });
      onUpdateConfig({ ...DEFAULT_PARAMETROS });
      notify.info({
        title: 'Padrões Restaurados',
        message: 'Configurações e fatores de conversão padrão restaurados com sucesso.'
      });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Settings size={22} className="text-amber-500" />
            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Parâmetros & Fatores de Engenharia de Armazenagem
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configuração de conversões de peso (Big Bag, Pallets 60kg e 30kg) e limites de alerta de ocupação de pátio.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
            Restaurar Padrões
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Bloco 1: Seleção de Cenário Palletizado Ativo */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Scale size={18} className="text-indigo-500" />
            <h4 className="text-sm font-black uppercase text-slate-900 dark:text-white">
              Cenário Ativo de Palletização (253 Posições)
            </h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                formConfig.cenarioPallet === '60kg'
                  ? 'border-amber-500 bg-amber-50/30 dark:bg-amber-950/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Cenário A: Saca 60 kg (22 sacas / pallet)
                </span>
                <input
                  type="radio"
                  name="cenarioPallet"
                  checked={formConfig.cenarioPallet === '60kg'}
                  onChange={() => setFormConfig({ ...formConfig, cenarioPallet: '60kg' })}
                  className="w-4 h-4 text-amber-600 focus:ring-amber-500"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                1.320 kg por pallet. Capacidade total do setor palletizado: <strong>333,96 toneladas</strong> (5.566 sacas de 60 kg).
              </p>
            </label>

            <label
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                formConfig.cenarioPallet === '30kg'
                  ? 'border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Cenário B: Saca Fracionada 30 kg (25 sacas / pallet)
                </span>
                <input
                  type="radio"
                  name="cenarioPallet"
                  checked={formConfig.cenarioPallet === '30kg'}
                  onChange={() => setFormConfig({ ...formConfig, cenarioPallet: '30kg' })}
                  className="w-4 h-4 text-indigo-600 focus:ring-indigo-500"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                750 kg por pallet. Capacidade total do setor palletizado: <strong>189,75 toneladas</strong> (6.325 sacas de 30 kg).
              </p>
            </label>
          </div>
        </div>

        {/* Bloco 2: Fatores de Conversão de Big Bag e Pallets */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Boxes size={18} className="text-amber-500" />
            <h4 className="text-sm font-black uppercase text-slate-900 dark:text-white">
              Fatores de Conversão Físico-Operacionais
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Peso Médio por Big Bag (kg):
              </label>
              <input
                type="number"
                value={formConfig.pesoPorBagKg}
                onChange={e => setFormConfig({ ...formConfig, pesoPorBagKg: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: 1.500 kg (1,5 t)</span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Bags Empilhados por Quadrado:
              </label>
              <input
                type="number"
                value={formConfig.bagsPorQuadrado}
                onChange={e => setFormConfig({ ...formConfig, bagsPorQuadrado: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: 3 bags (4,5 t / quadrado)</span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Sacas de 60 kg por Pallet:
              </label>
              <input
                type="number"
                value={formConfig.sacasPorPallet60kg}
                onChange={e => setFormConfig({ ...formConfig, sacasPorPallet60kg: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: 22 sacas (1.320 kg)</span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Sacas de 30 kg por Pallet:
              </label>
              <input
                type="number"
                value={formConfig.sacasPorPallet30kg}
                onChange={e => setFormConfig({ ...formConfig, sacasPorPallet30kg: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: 25 sacas (750 kg)</span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Alerta de Atenção (% Ocupação):
              </label>
              <input
                type="number"
                value={formConfig.limiteAtencaoPercent}
                onChange={e => setFormConfig({ ...formConfig, limiteAtencaoPercent: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: ≥ 80% (Alerta Amarelo)</span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Alerta de Crítico / Quase Cheio (%):
              </label>
              <input
                type="number"
                value={formConfig.limiteCriticoPercent}
                onChange={e => setFormConfig({ ...formConfig, limiteCriticoPercent: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: ≥ 95% (Alerta Vermelho)</span>
            </div>
          </div>
        </div>

        {/* Botão de Salvar */}
        <div className="flex justify-end">
          <button
            type="submit"
            className="flex items-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl font-black text-sm shadow-md transition-colors cursor-pointer"
          >
            <Save size={18} />
            Salvar e Aplicar Parâmetros
          </button>
        </div>
      </form>
    </div>
  );
};
