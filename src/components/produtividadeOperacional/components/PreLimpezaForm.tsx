// src/components/produtividadeOperacional/components/PreLimpezaForm.tsx
// Formulário e Histórico de Pré-Limpeza (PL) e Separador de Pedras (SDP)

import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Filter, 
  Clock, 
  CheckCircle2, 
  Layers,
  Sparkles
} from 'lucide-react';
import { InspecaoPreLimpeza, ServicoPreLimpeza } from '../types';
import { calcularDuracaoMinutos, formatarMinutosParaHorasStr } from '../services/registroOperacionalService';

interface PreLimpezaFormProps {
  numeroGuia: string;
  currentUser: string;
  inspecoes: InspecaoPreLimpeza[];
  peneirasAlvo: string[];
  onAddInspecao: (inspecao: InspecaoPreLimpeza) => void;
  onDeleteInspecao: (id: string) => void;
}

export const PreLimpezaForm: React.FC<PreLimpezaFormProps> = ({
  numeroGuia,
  currentUser,
  inspecoes,
  peneirasAlvo,
  onAddInspecao,
  onDeleteInspecao
}) => {
  const [data, setData] = useState(() => new Date().toISOString().split('T')[0]);
  const [peneira, setPeneira] = useState(peneirasAlvo[0] || '16/18');
  const [horaInicio, setHoraInicio] = useState('07:00');
  const [horaTermino, setHoraTermino] = useState('08:30');
  const [servico, setServico] = useState<ServicoPreLimpeza>('PL');
  const [numeroRepasse, setNumeroRepasse] = useState(1);
  const [colaborador, setColaborador] = useState(currentUser);
  const [observacoes, setObservacoes] = useState('');

  // Duração calculada em tempo real
  const duracaoMin = calcularDuracaoMinutos(horaInicio, horaTermino);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nova: InspecaoPreLimpeza = {
      id: `pl-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      data,
      peneira,
      horaInicio,
      horaTermino,
      duracaoMinutos: duracaoMin,
      servico,
      numeroRepasse,
      colaborador,
      observacoes: observacoes || undefined,
      criadoEm: new Date().toISOString()
    };
    onAddInspecao(nova);
    setObservacoes('');
  };

  return (
    <div className="space-y-6">
      {/* Formulário de Apontamento */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
              <Filter size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-mono">
                  CHÃO DE FÁBRICA
                </span>
                <span className="text-[10px] font-bold text-slate-400">Limpeza Primária</span>
              </div>
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Pré-Limpeza e Separador de Pedras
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-cyan-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Serviço Executado *
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setServico('PL')}
                  className={`py-2 px-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer border ${
                    servico === 'PL'
                      ? 'bg-cyan-600 text-white border-cyan-500 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Sparkles size={12} />
                  <span>PL (Pré-Limpeza)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setServico('SDP')}
                  className={`py-2 px-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer border ${
                    servico === 'SDP'
                      ? 'bg-cyan-600 text-white border-cyan-500 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Filter size={12} />
                  <span>SDP (Pedras)</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Peneira *
              </label>
              <select
                value={peneira}
                onChange={(e) => setPeneira(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-cyan-500 cursor-pointer"
              >
                {peneirasAlvo.map(p => (
                  <option key={p} value={p} className="bg-slate-900 text-white">
                    Peneira {p}
                  </option>
                ))}
                <option value="Bica Corrida" className="bg-slate-900 text-white">Bica Corrida</option>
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Hora de Início *
              </label>
              <input
                type="time"
                value={horaInicio}
                onChange={(e) => setHoraInicio(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-cyan-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Hora de Término *
              </label>
              <input
                type="time"
                value={horaTermino}
                onChange={(e) => setHoraTermino(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-cyan-500"
                required
              />
            </div>

            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-center">
              <span className="text-[10px] font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider block">
                Duração Calculada
              </span>
              <span className="text-sm font-black text-slate-900 dark:text-white font-mono">
                {formatarMinutosParaHorasStr(duracaoMin)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Colaborador *
              </label>
              <input
                type="text"
                value={colaborador}
                onChange={(e) => setColaborador(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-cyan-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Observações e Ações Realizadas
            </label>
            <input
              type="text"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Regulagem de ar, limpeza de tela, vazão do fluxo..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-cyan-500"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
            >
              <Plus size={16} />
              <span>Lançar Inspeção PL / SDP</span>
            </button>
          </div>
        </form>
      </div>

      {/* Histórico */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-cyan-500" />
            <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Histórico PL e Separador de Pedras ({inspecoes.length})
            </h4>
          </div>
        </div>

        {inspecoes.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            Nenhum apontamento de Pré-Limpeza ou Separador de Pedras cadastrado para esta guia.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-950/50">
                  <th className="py-2.5 px-3">Data</th>
                  <th className="py-2.5 px-3">Serviço</th>
                  <th className="py-2.5 px-3">Peneira</th>
                  <th className="py-2.5 px-3">Horário</th>
                  <th className="py-2.5 px-3">Duração</th>
                  <th className="py-2.5 px-3">Repasse</th>
                  <th className="py-2.5 px-3">Colaborador</th>
                  <th className="py-2.5 px-3">Observações</th>
                  <th className="py-2.5 px-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {inspecoes.map((insp) => (
                  <tr key={insp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">
                      {insp.data}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        insp.servico === 'PL'
                          ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20'
                          : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
                      }`}>
                        {insp.servico === 'PL' ? 'Pré-Limpeza (PL)' : 'Sep. Pedras (SDP)'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                      {insp.peneira}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {insp.horaInicio} - {insp.horaTermino}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-cyan-600 dark:text-cyan-400">
                      {formatarMinutosParaHorasStr(insp.duracaoMinutos)}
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
