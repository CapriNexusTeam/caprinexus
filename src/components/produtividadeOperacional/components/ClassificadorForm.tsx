// src/components/produtividadeOperacional/components/ClassificadorForm.tsx
// Formulário e Histórico do Classificador de Peneiras

import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Sliders, 
  Layers, 
  Clock, 
  TrendingUp, 
  AlertCircle 
} from 'lucide-react';
import { InspecaoClassificador } from '../types';

interface ClassificadorFormProps {
  numeroGuia: string;
  currentUser: string;
  inspecoes: InspecaoClassificador[];
  peneirasAlvo: string[];
  distribuicaoPercentualPrevista: Record<string, number>;
  onAddInspecao: (inspecao: InspecaoClassificador) => void;
  onDeleteInspecao: (id: string) => void;
}

export const ClassificadorForm: React.FC<ClassificadorFormProps> = ({
  numeroGuia,
  currentUser,
  inspecoes,
  peneirasAlvo,
  distribuicaoPercentualPrevista,
  onAddInspecao,
  onDeleteInspecao
}) => {
  const [data, setData] = useState(() => new Date().toISOString().split('T')[0]);
  const [hora, setHora] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [peneira, setPeneira] = useState(peneirasAlvo[0] || '16/18');
  const [percentualRetencao, setPercentualRetencao] = useState<number>(0);
  const [numeroRepasse, setNumeroRepasse] = useState(1);
  const [colaborador, setColaborador] = useState(currentUser);
  const [observacoes, setObservacoes] = useState('');

  // Comparação com o percentual previsto na abertura da guia
  const percentualEsperado = distribuicaoPercentualPrevista[peneira] ?? null;
  const diferenca = percentualEsperado !== null ? Number((percentualRetencao - percentualEsperado).toFixed(1)) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nova: InspecaoClassificador = {
      id: `clas-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      data,
      peneira,
      hora,
      percentualRetencao,
      numeroRepasse,
      colaborador,
      observacoes: observacoes || undefined,
      criadoEm: new Date().toISOString()
    };
    onAddInspecao(nova);

    const d = new Date();
    setHora(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    setObservacoes('');
  };

  return (
    <div className="space-y-6">
      {/* Formulário de Apontamento */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Sliders size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono">
                  CHÃO DE FÁBRICA
                </span>
                <span className="text-[10px] font-bold text-slate-400">Classificação Granulométrica</span>
              </div>
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Classificador de Peneiras
              </h4>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            Guia: <strong className="text-slate-900 dark:text-white">{numeroGuia}</strong>
          </div>
        </div>

        {/* Quadro de Referências Cadastradas na Abertura */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/80">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
            Peneiras-Alvo Cadastradas na Abertura da Guia (Valores de Referência):
          </span>
          <div className="flex flex-wrap gap-2">
            {peneirasAlvo.map(pen => (
              <div 
                key={pen}
                onClick={() => setPeneira(pen)}
                className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer transition-all flex items-center gap-2 ${
                  peneira === pen
                    ? 'bg-amber-500/15 border-amber-500 text-amber-600 dark:text-amber-400 font-bold shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>Peneira {pen}:</span>
                <strong className="font-mono">{distribuicaoPercentualPrevista[pen] ?? '—'}%</strong>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Data *
              </label>
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-amber-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Hora da Inspeção *
              </label>
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-amber-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Peneira Avaliada *
              </label>
              <select
                value={peneira}
                onChange={(e) => setPeneira(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-amber-500 cursor-pointer"
              >
                {peneirasAlvo.map(p => (
                  <option key={p} value={p} className="bg-slate-900 text-white">
                    Peneira {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Número do Repasse
              </label>
              <input
                type="number"
                min="1"
                value={numeroRepasse}
                onChange={(e) => setNumeroRepasse(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Retenção Observada (%) *
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={percentualRetencao || ''}
                  onChange={(e) => setPercentualRetencao(Number(e.target.value) || 0)}
                  placeholder="0.0"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold outline-none focus:border-amber-500"
                  required
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400 font-mono">%</span>
              </div>
            </div>

            {/* Comparativo Imediato com Alvo */}
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-0.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Comparativo com Alvo ({peneira}):
              </span>
              <div className="flex items-center justify-between font-mono">
                <span>Esperado: <strong>{percentualEsperado !== null ? `${percentualEsperado}%` : 'Não def.'}</strong></span>
                {diferenca !== null && (
                  <span className={`font-bold ${diferenca >= 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                    {diferenca > 0 ? `+${diferenca}%` : `${diferenca}%`}
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Colaborador *
              </label>
              <input
                type="text"
                value={colaborador}
                onChange={(e) => setColaborador(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-amber-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Observações e Ações
            </label>
            <input
              type="text"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ajuste de peneiras, limpeza de telas, desvio granulométrico..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
            >
              <Plus size={16} />
              <span>Registrar Retenção de Peneira</span>
            </button>
          </div>
        </form>
      </div>

      {/* Histórico */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-amber-500" />
            <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Histórico de Inspeções do Classificador ({inspecoes.length})
            </h4>
          </div>
        </div>

        {inspecoes.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            Nenhum apontamento granulométrico do classificador registrado para esta guia.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-950/50">
                  <th className="py-2.5 px-3">Data e Hora</th>
                  <th className="py-2.5 px-3">Peneira</th>
                  <th className="py-2.5 px-3">Retenção Observada</th>
                  <th className="py-2.5 px-3">Alvo Cadastrado</th>
                  <th className="py-2.5 px-3">Variação</th>
                  <th className="py-2.5 px-3">Repasse</th>
                  <th className="py-2.5 px-3">Colaborador</th>
                  <th className="py-2.5 px-3">Observações</th>
                  <th className="py-2.5 px-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {inspecoes.map((insp) => {
                  const alvo = distribuicaoPercentualPrevista[insp.peneira] ?? null;
                  const dif = alvo !== null ? Number((insp.percentualRetencao - alvo).toFixed(1)) : null;

                  return (
                    <tr key={insp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {insp.data} às {insp.hora}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                        Peneira {insp.peneira}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-black text-amber-600 dark:text-amber-400 text-sm">
                        {insp.percentualRetencao}%
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">
                        {alvo !== null ? `${alvo}%` : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {dif !== null ? (
                          <span className={`font-bold ${dif >= 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                            {dif > 0 ? `+${dif}%` : `${dif}%`}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        #{insp.numeroRepasse}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-700 dark:text-slate-300">
                        {insp.colaborador}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate">
                        {insp.observacoes || '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteInspecao(insp.id)}
                          className="p-1 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                          title="Remover"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
