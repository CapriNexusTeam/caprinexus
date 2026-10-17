// src/components/produtividadeOperacional/components/SelecionadorasForm.tsx
// Formulário e Histórico de Selecionadoras Ópticas (Eletrônicas)

import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Layers, 
  Eye, 
  Clock, 
  Sliders, 
  CheckCircle2 
} from 'lucide-react';
import { InspecaoSelecionadora } from '../types';

interface SelecionadorasFormProps {
  numeroGuia: string;
  currentUser: string;
  inspecoes: InspecaoSelecionadora[];
  peneirasAlvo: string[];
  onAddInspecao: (inspecao: InspecaoSelecionadora) => void;
  onDeleteInspecao: (id: string) => void;
}

const SELECIONADORAS_SUGESTOES = [
  'Selecionadora 1 (Bichromática)',
  'Selecionadora 2 (Full Color / Trichromática)',
  'Selecionadora 3 (Infravermelho NIR)',
  'Selecionadora 4 (Linha Rápida)'
];

export const SelecionadorasForm: React.FC<SelecionadorasFormProps> = ({
  numeroGuia,
  currentUser,
  inspecoes,
  peneirasAlvo,
  onAddInspecao,
  onDeleteInspecao
}) => {
  const [data, setData] = useState(() => new Date().toISOString().split('T')[0]);
  const [hora, setHora] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [selecionadora, setSelecionadora] = useState(SELECIONADORAS_SUGESTOES[0]);
  const [peneira, setPeneira] = useState(peneirasAlvo[0] || '16/18');
  const [contagemDefeitos, setContagemDefeitos] = useState<number>(0);
  const [numeroRepasse, setNumeroRepasse] = useState(1);
  const [colaborador, setColaborador] = useState(currentUser);
  const [observacoes, setObservacoes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nova: InspecaoSelecionadora = {
      id: `sel-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      data,
      hora,
      selecionadora,
      peneira,
      contagemDefeitos,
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
            <div className="w-9 h-9 rounded-lg bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-600 dark:text-teal-400">
              <Eye size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20 font-mono">
                  CHÃO DE FÁBRICA
                </span>
                <span className="text-[10px] font-bold text-slate-400">Inspeção Óptica / Cor</span>
              </div>
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Selecionadoras Ópticas
              </h4>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            Guia: <strong className="text-slate-900 dark:text-white">{numeroGuia}</strong>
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-teal-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Selecionadora Utilizada *
              </label>
              <div className="relative">
                <input
                  type="text"
                  list="selecionadoras-list"
                  value={selecionadora}
                  onChange={(e) => setSelecionadora(e.target.value)}
                  placeholder="Nome ou código da selecionadora"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-teal-500"
                  required
                />
                <datalist id="selecionadoras-list">
                  {SELECIONADORAS_SUGESTOES.map(s => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Peneira *
              </label>
              <select
                value={peneira}
                onChange={(e) => setPeneira(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-teal-500 cursor-pointer"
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Hora da Inspeção *
              </label>
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-teal-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Contagem de Defeitos (Amostra) *
              </label>
              <input
                type="number"
                min="0"
                value={contagemDefeitos}
                onChange={(e) => setContagemDefeitos(Number(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold outline-none focus:border-teal-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Colaborador *
              </label>
              <input
                type="text"
                value={colaborador}
                onChange={(e) => setColaborador(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-teal-500"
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
              placeholder="Sensibilidade de câmeras, ejeção de ar, limpeza dos vidros ópticos..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-teal-500"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
            >
              <Plus size={16} />
              <span>Registrar Inspeção Óptica</span>
            </button>
          </div>
        </form>
      </div>

      {/* Histórico */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-teal-500" />
            <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Histórico de Inspeções Ópticas ({inspecoes.length})
            </h4>
          </div>
        </div>

        {inspecoes.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            Nenhum apontamento das selecionadoras ópticas registrado para esta guia.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-950/50">
                  <th className="py-2.5 px-3">Data e Hora</th>
                  <th className="py-2.5 px-3">Selecionadora</th>
                  <th className="py-2.5 px-3">Peneira</th>
                  <th className="py-2.5 px-3">Contagem de Defeitos</th>
                  <th className="py-2.5 px-3">Repasse</th>
                  <th className="py-2.5 px-3">Colaborador</th>
                  <th className="py-2.5 px-3">Observações</th>
                  <th className="py-2.5 px-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {inspecoes.map((insp) => (
                  <tr key={insp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {insp.data} às {insp.hora}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-teal-600 dark:text-teal-400">
                      {insp.selecionadora}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-900 dark:text-white">
                      Peneira {insp.peneira}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-black text-slate-900 dark:text-white text-sm">
                      {insp.contagemDefeitos} defeitos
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
