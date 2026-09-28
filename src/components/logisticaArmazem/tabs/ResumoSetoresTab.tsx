import React from 'react';
import {
  ParametrosConfig,
  ResumoSetorCalculado,
  RuaArmazem
} from '../types';
import { calcularResumoSetores, calcularTotaisGlobais } from '../calculations';
import { SETOR_COLORS } from '../constants';
import {
  Layers,
  Boxes,
  Scale,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  ArrowRight
} from 'lucide-react';

interface ResumoSetoresTabProps {
  ruas: RuaArmazem[];
  config: ParametrosConfig;
  onNavigateToTab: (tabId: string) => void;
}

export const ResumoSetoresTab: React.FC<ResumoSetoresTabProps> = ({
  ruas,
  config,
  onNavigateToTab
}) => {
  const resumoSetores = calcularResumoSetores(ruas, config);
  const totais = calcularTotaisGlobais(ruas, config);

  // Cenário alternativo de Pallet para comparativo
  const config60kg: ParametrosConfig = { ...config, cenarioPallet: '60kg' };
  const config30kg: ParametrosConfig = { ...config, cenarioPallet: '30kg' };
  const totais60kg = calcularTotaisGlobais(ruas, config60kg);
  const totais30kg = calcularTotaisGlobais(ruas, config30kg);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider">
            Resumo por Setores e Zonas Funcionais
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Consolidação das 255 ruas divididas nas 10 zonas operacionais do armazém da Capricornio Coffees.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigateToTab('mapa')}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md transition-colors cursor-pointer"
          >
            Visualizar Mapa da Planta →
          </button>
        </div>
      </div>

      {/* Grid de Cards dos Setores */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {resumoSetores.map(setor => {
          const cores = SETOR_COLORS[setor.setor];
          return (
            <div
              key={setor.setor}
              className={`p-5 rounded-2xl border ${cores.border} ${cores.bg} shadow-sm flex flex-col justify-between transition-all hover:shadow-md`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cores.hex }} />
                    <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                      {setor.setor}
                    </h4>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      setor.statusGeral === 'Crítico'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                        : setor.statusGeral === 'Atenção'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : setor.statusGeral === 'Apoio'
                        ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {setor.statusGeral}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs mb-4">
                  <div className="bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Ruas / Posições</span>
                    <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                      {setor.totalRuas} ruas
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      ({setor.totalQuadrados} quadrados)
                    </span>
                  </div>

                  <div className="bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Tecnologia</span>
                    <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                      {setor.tecnologiaPrincipal}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      {setor.tecnologiaPrincipal === 'Bag' ? '3 bags / quad' : setor.tecnologiaPrincipal === 'Pallet' ? 'Palletizado' : 'Apoio s/ café'}
                    </span>
                  </div>
                </div>

                {/* Capacidade e Ocupação */}
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Capacidade Total:</span>
                    <strong className="text-slate-900 dark:text-white">
                      {setor.capacidadeTon.toLocaleString('pt-BR')} t ({setor.capacidadeUnidades.toLocaleString('pt-BR')} unid.)
                    </strong>
                  </div>

                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Ocupado Real:</span>
                    <strong className="text-slate-900 dark:text-white">
                      {setor.ocupadoTon.toLocaleString('pt-BR')} t ({setor.unidadesOcupadas.toLocaleString('pt-BR')} unid.)
                    </strong>
                  </div>

                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Espaço Disponível:</span>
                    <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                      {setor.livreTon.toLocaleString('pt-BR')} t ({setor.unidadesLivres.toLocaleString('pt-BR')} unid.)
                    </strong>
                  </div>
                </div>
              </div>

              {/* Barra de Progresso de Ocupação */}
              <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-700/60">
                <div className="flex justify-between items-center text-xs mb-1 font-bold">
                  <span className="text-slate-500">Taxa de Ocupação</span>
                  <span className="text-slate-900 dark:text-white">{setor.ocupacaoPercent}%</span>
                </div>
                <div className="w-full bg-slate-200/70 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      setor.ocupacaoPercent >= config.limiteCriticoPercent
                        ? 'bg-rose-500'
                        : setor.ocupacaoPercent >= config.limiteAtencaoPercent
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, setor.ocupacaoPercent)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* COMPARATIVO DE CENÁRIOS DE PALLET (60KG vs 30KG) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
            <Scale size={22} />
          </div>
          <div>
            <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Comparativo de Cenários de Palletização (60 kg vs 30 kg)
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Análise comparativa para as 26 ruas palletizadas (Mercado Interno: 82 pallets + Exportação: 171 pallets = 253 pallets).
            </p>
          </div>
        </div>

        {/* Nota de Alerta Importante */}
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Nota Operacional de Engenharia:</strong> Os cenários de saca de 60 kg e saca de 30 kg são <strong>alternativas mutuamente exclusivas</strong> para a mesma área física de 253 pallets. Eles representam diferentes arranjos de empilhamento e <strong>NÃO DEVEM SER SOMADOS</strong>.
          </div>
        </div>

        {/* Comparativo Lado a Lado */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
          {/* Cenário A: Sacas de 60 kg */}
          <div className={`p-5 rounded-2xl border transition-all ${
            config.cenarioPallet === '60kg'
              ? 'border-amber-500 bg-amber-50/20 dark:bg-amber-950/20 shadow-md ring-2 ring-amber-400/40'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-amber-500 text-slate-950">
                Cenário A: Saca Padrão 60 kg
              </span>
              {config.cenarioPallet === '60kg' && (
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <CheckCircle2 size={14} /> Ativo no Sistema
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Arranjo de Pallet:</span>
                <strong className="text-slate-800 dark:text-slate-200">22 sacas de 60 kg / pallet</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Peso por Pallet:</span>
                <strong className="text-slate-800 dark:text-slate-200">1.320 kg / pallet</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Total Sacas em 253 Pallets:</span>
                <strong className="text-slate-800 dark:text-slate-200">5.566 sacas 60 kg</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Capacidade Pallets (t):</span>
                <strong className="text-amber-600 dark:text-amber-400 font-extrabold">333,96 toneladas</strong>
              </div>
              <div className="flex justify-between py-1 text-slate-700 dark:text-slate-300 font-bold">
                <span>Capacidade Total Armazém:</span>
                <span className="text-base text-slate-900 dark:text-white">11.403,96 t</span>
              </div>
            </div>
          </div>

          {/* Cenário B: Sacas Fracionadas de 30 kg */}
          <div className={`p-5 rounded-2xl border transition-all ${
            config.cenarioPallet === '30kg'
              ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20 shadow-md ring-2 ring-indigo-400/40'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-indigo-600 text-white">
                Cenário B: Saca Especial 30 kg
              </span>
              {config.cenarioPallet === '30kg' && (
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                  <CheckCircle2 size={14} /> Ativo no Sistema
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Arranjo de Pallet:</span>
                <strong className="text-slate-800 dark:text-slate-200">25 sacas de 30 kg / pallet</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Peso por Pallet:</span>
                <strong className="text-slate-800 dark:text-slate-200">750 kg / pallet</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Total Sacas em 253 Pallets:</span>
                <strong className="text-slate-800 dark:text-slate-200">6.325 sacas 30 kg</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Capacidade Pallets (t):</span>
                <strong className="text-indigo-600 dark:text-indigo-400 font-extrabold">189,75 toneladas</strong>
              </div>
              <div className="flex justify-between py-1 text-slate-700 dark:text-slate-300 font-bold">
                <span>Capacidade Total Armazém:</span>
                <span className="text-base text-slate-900 dark:text-white">11.259,75 t</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
