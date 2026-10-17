// src/components/produtividadeOperacional/components/MesaDensimetricaForm.tsx
// Formulário e Histórico da Mesa Densimétrica (Mesas 1, 2 e 3)

import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Layers, 
  Activity, 
  Clock, 
  AlertCircle 
} from 'lucide-react';
import { InspecaoMesaDensimetrica } from '../types';

interface MesaDensimetricaFormProps {
  numeroGuia: string;
  currentUser: string;
  inspecoes: InspecaoMesaDensimetrica[];
  peneirasAlvo: string[];
  defeitosMaximosReferencia?: number;
  onAddInspecao: (inspecao: InspecaoMesaDensimetrica) => void;
  onDeleteInspecao: (id: string) => void;
}

const MESAS_DISPONIVEIS = ['Mesa 1', 'Mesa 2', 'Mesa 3'];

export const MesaDensimetricaForm: React.FC<MesaDensimetricaFormProps> = ({
  numeroGuia,
  currentUser,
  inspecoes,
  peneirasAlvo,
  defeitosMaximosReferencia,
  onAddInspecao,
  onDeleteInspecao
}) => {
  const [data, setData] = useState(() => new Date().toISOString().split('T')[0]);
  const [hora, setHora] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [mesa, setMesa] = useState(MESAS_DISPONIVEIS[0]);
  const [peneira, setPeneira] = useState(peneirasAlvo[0] || '16/18');
  const [contagemDefeitos, setContagemDefeitos] = useState<number>(0);
  const [numeroRepasse, setNumeroRepasse] = useState(1);
  const [colaborador, setColaborador] = useState(currentUser);
  const [observacoes, setObservacoes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nova: InspecaoMesaDensimetrica = {
      id: `mesa-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      data,
      hora,
      mesa,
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
            <div className="w-9 h-9 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Activity size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 font-mono">
                  CHÃO DE FÁBRICA
                </span>
                <span className="text-[10px] font-bold text-slate-400">Separação por Densidade</span>
              </div>
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Mesa Densimétrica (Catador Gravimétrico)
              </h4>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            Guia: <strong className="text-slate-900 dark:text-white">{numeroGuia}</strong>
          </div>
        </div>

        {/* Parâmetro de Referência */}
        {defeitosMaximosReferencia !== undefined && (
          <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-800 dark:text-indigo-300 flex items-center justify-between">
            <span>Parâmetro de Referência Cadastrado:</span>
            <strong className="font-mono">Limite Máximo de Defeitos: {defeitosMaximosReferencia}</strong>
          </div>
        )}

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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-indigo-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Mesa Utilizada *
              </label>
              <select
                value={mesa}
                onChange={(e) => setMesa(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-indigo-500 cursor-pointer"
              >
                {MESAS_DISPONIVEIS.map(m => (
                  <option key={m} value={m} className="bg-slate-900 text-white">
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Peneira *
              </label>
              <select
                value={peneira}
                onChange={(e) => setPeneira(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-indigo-500 cursor-pointer"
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-indigo-500"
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-indigo-500"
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold outline-none focus:border-indigo-500"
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-indigo-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Observações e Ajustes
            </label>
            <input
              type="text"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ajuste de inclinação, regulagem do ar de flutuação, vibração da mesa..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
            >
              <Plus size={16} />
              <span>Registrar Inspeção de Mesa</span>
            </button>
          </div>
        </form>
      </div>

      {/* Histórico */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-indigo-500" />
            <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Histórico de Inspeções da Mesa ({inspecoes.length})
            </h4>
          </div>
        </div>

        {inspecoes.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            Nenhum apontamento de Mesa Densimétrica registrado para esta guia.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-950/50">
                  <th className="py-2.5 px-3">Data e Hora</th>
                  <th className="py-2.5 px-3">Equipamento</th>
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
                    <td className="py-2.5 px-3 font-bold text-indigo-600 dark:text-indigo-400">
                      {insp.mesa}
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
