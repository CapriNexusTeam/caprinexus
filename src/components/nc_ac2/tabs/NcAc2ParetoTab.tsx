import React, { useMemo } from 'react';
import { NcAc2Record } from '../../../types/ncAc2Types';
import { 
  TrendingUp, 
  Target, 
  AlertTriangle, 
  ArrowRight, 
  CheckCircle2, 
  Sparkles,
  Layers,
  HelpCircle
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  ComposedChart, 
  Bar, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  Legend 
} from 'recharts';

interface NcAc2ParetoTabProps {
  records: NcAc2Record[];
  onNavigateTab: (tab: any) => void;
}

export const NcAc2ParetoTab: React.FC<NcAc2ParetoTabProps> = ({
  records,
  onNavigateTab
}) => {
  // 1. Processa a frequência de causas por Categoria dos 6Ms
  const paretoData = useMemo(() => {
    const counts: Record<string, number> = {
      'Método': 0,
      'Máquina': 0,
      'Mão de Obra': 0,
      'Material': 0,
      'Medição': 0,
      'Meio Ambiente': 0
    };

    records.forEach(r => {
      // Incrementa por causas apontadas
      if (r.ishikawa.metodo?.length) counts['Método'] += r.ishikawa.metodo.length;
      if (r.ishikawa.maquina?.length) counts['Máquina'] += r.ishikawa.maquina.length;
      if (r.ishikawa.maoDeObra?.length) counts['Mão de Obra'] += r.ishikawa.maoDeObra.length;
      if (r.ishikawa.material?.length) counts['Material'] += r.ishikawa.material.length;
      if (r.ishikawa.medicao?.length) counts['Medição'] += r.ishikawa.medicao.length;
      if (r.ishikawa.meioAmbiente?.length) counts['Meio Ambiente'] += r.ishikawa.meioAmbiente.length;

      // Pondera mais a categoria principal da causa raiz
      if (r.ishikawa.categoriaPrincipal && counts[r.ishikawa.categoriaPrincipal] !== undefined) {
        counts[r.ishikawa.categoriaPrincipal] += 2;
      }
    });

    // Ordena decrescente por ocorrência (Princípio de Pareto)
    const sorted = Object.entries(counts)
      .map(([categoria, ocorrencias]) => ({ categoria, ocorrencias }))
      .sort((a, b) => b.ocorrencias - a.ocorrencias);

    const total = sorted.reduce((sum, item) => sum + item.ocorrencias, 0) || 1;

    let acumulado = 0;
    return sorted.map(item => {
      acumulado += item.ocorrencias;
      const pct = Math.round((item.ocorrencias / total) * 100);
      const pctAcumulado = Math.round((acumulado / total) * 100);
      return {
        ...item,
        percentual: pct,
        acumulado: pctAcumulado,
        vital: pctAcumulado <= 80 || (pctAcumulado - pct < 80)
      };
    });
  }, [records]);

  const causasVitais = paretoData.filter(p => p.vital);

  return (
    <div className="space-y-6">
      {/* CABEÇALHO EXPLICATIVO */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
            <TrendingUp size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Gráfico de Pareto 80/20 (Análise de Causas)
              <span className="text-xs px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 font-bold">
                Causas Vitais vs Triviais
              </span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              O Princípio de Pareto estabelece que aproximadamente 80% das não conformidades decorrem de 20% das causas raízes.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('plano5w2h')}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer shrink-0"
        >
          Criar Plano 5W2H para Causas Vitais
          <ArrowRight size={14} />
        </button>
      </div>

      {/* GRÁFICO COMBINADO DE PARETO (BARRAS + LINHA ACUMULADA) */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Target size={14} className="text-indigo-500" />
            Diagrama de Pareto dos 6Ms (Ocorrências e Curva Cumulativa)
          </h5>
          <span className="text-[11px] font-bold text-slate-400">
            Linha de 80% demarcada como limite de causas prioritárias
          </span>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={paretoData} margin={{ top: 20, right: 30, bottom: 20, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="categoria" tick={{ fontSize: 12, fontWeight: 'bold' }} />
              <YAxis 
                yAxisId="left" 
                allowDecimals={false} 
                tick={{ fontSize: 11 }}
                label={{ value: 'Ocorrências (Frequência)', angle: -90, position: 'insideLeft', style: { fontSize: 10, fill: '#94a3b8' } }}
              />
              <YAxis 
                yAxisId="right" 
                orientation="right" 
                domain={[0, 100]} 
                unit="%" 
                tick={{ fontSize: 11 }}
                label={{ value: 'Percentual Acumulado (%)', angle: 90, position: 'insideRight', style: { fontSize: 10, fill: '#94a3b8' } }}
              />
              <Tooltip 
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                formatter={(val: any, name: any) => [name === 'Percentual Acumulado' ? `${val}%` : val, name]}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Bar 
                yAxisId="left" 
                dataKey="ocorrencias" 
                name="Frequência de Ocorrência" 
                fill="#6366f1" 
                radius={[6, 6, 0, 0]} 
              />
              <Line 
                yAxisId="right" 
                type="monotone" 
                dataKey="acumulado" 
                name="Percentual Acumulado" 
                stroke="#ef4444" 
                strokeWidth={3} 
                dot={{ r: 5, fill: '#ef4444' }} 
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* TABELA DE ESTRATIFICAÇÃO ABC DE PARETO */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tabela de Dados */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-3">
            Tabela Analítica de Frequência e Impacto Acumulado
          </h5>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold bg-slate-50 dark:bg-slate-800/40">
                  <th className="py-2.5 px-3">Categoria (6M)</th>
                  <th className="py-2.5 px-3 text-center">Ocorrências</th>
                  <th className="py-2.5 px-3 text-center">% Relativo</th>
                  <th className="py-2.5 px-3 text-center">% Acumulado</th>
                  <th className="py-2.5 px-3 text-center">Classificação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paretoData.map((item, idx) => (
                  <tr key={item.categoria} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center text-[10px] font-mono">
                        {idx + 1}
                      </span>
                      {item.categoria}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                      {item.ocorrencias}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300">
                      {item.percentual}%
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {item.acumulado}%
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        item.vital
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}>
                        {item.vital ? 'Causa Vital (Prioridade A)' : 'Causa Secundária'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Card de Conclusões Estratégicas */}
        <div className="p-5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 flex flex-col justify-between">
          <div className="space-y-3">
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-2">
              <Sparkles size={15} />
              Recomendação de Gestão
            </span>

            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Foco Prioritário nas Causas Vitais
            </h4>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              As categorias <strong className="text-indigo-600 dark:text-indigo-400">{causasVitais.map(c => c.categoria).join(' e ')}</strong> representam a maior parte de todos os desvios registrados no sistema.
            </p>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Direcione os recursos de investimento e os Planos de Ação 5W2H primordialmente para o aprimoramento dessas categorias para obter a maior redução percentual de não conformidades.
            </p>
          </div>

          <div className="pt-4 border-t border-indigo-200 dark:border-indigo-800 mt-4">
            <button
              type="button"
              onClick={() => onNavigateTab('fmea')}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
            >
              Analisar Risco no FMEA
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
