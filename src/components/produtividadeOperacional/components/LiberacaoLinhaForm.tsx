// src/components/produtividadeOperacional/components/LiberacaoLinhaForm.tsx
// Formulário e Histórico da Liberação de Linha e Ronda • Modelo F_049

import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Plus, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Clock, 
  User, 
  Wrench, 
  Layers, 
  Trash2,
  Calendar
} from 'lucide-react';
import { 
  InspecaoLiberacaoLinha, 
  ResultadoLiberacaoLinha 
} from '../types';

interface LiberacaoLinhaFormProps {
  numeroGuia: string;
  currentUser: string;
  inspecoes: InspecaoLiberacaoLinha[];
  peneirasAlvo: string[];
  onAddInspecao: (inspecao: InspecaoLiberacaoLinha) => void;
  onDeleteInspecao: (id: string) => void;
}

const EQUIPAMENTOS_PADRAO = [
  'Pré-Limpeza',
  'Separador de Pedras',
  'Classificador de Peneiras',
  'Mesa Densimétrica 1',
  'Mesa Densimétrica 2',
  'Mesa Densimétrica 3',
  'Selecionadora Óptica 1',
  'Selecionadora Óptica 2',
  'Elevador de Canecas 1',
  'Elevador de Canecas 2',
  'Bica de Ensaque / Bags',
  'Silo de Armazenagem'
];

export const LiberacaoLinhaForm: React.FC<LiberacaoLinhaFormProps> = ({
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
  const [conferente, setConferente] = useState(currentUser);
  const [equipamento, setEquipamento] = useState(EQUIPAMENTOS_PADRAO[0]);
  const [peneira, setPeneira] = useState(peneirasAlvo[0] || '16/18');
  const [resultado, setResultado] = useState<ResultadoLiberacaoLinha>('Conforme');
  const [acaoCorretiva, setAcaoCorretiva] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nova: InspecaoLiberacaoLinha = {
      id: `lib-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      data,
      hora,
      conferente,
      numeroGuia,
      equipamento,
      peneira,
      resultado,
      acaoCorretiva: resultado !== 'Conforme' ? acaoCorretiva : undefined,
      criadoEm: new Date().toISOString()
    };
    onAddInspecao(nova);

    // Resetar campos dinâmicos
    const d = new Date();
    setHora(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    setAcaoCorretiva('');
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. FORMULÁRIO DE APONTAMENTO DA RONDA DE INSPEÇÃO (F_049)
         ========================================================================= */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono">
                  FORMULÁRIO F_049
                </span>
                <span className="text-[10px] font-bold text-slate-400">Chão de Fábrica</span>
              </div>
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Liberação de Linha e Ronda Operacional
              </h4>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            Guia Ativa: <strong className="text-slate-900 dark:text-white">{numeroGuia}</strong>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Data *
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-cyan-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Hora *
              </label>
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono outline-none focus:border-cyan-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Conferente / Inspetor *
              </label>
              <input
                type="text"
                value={conferente}
                onChange={(e) => setConferente(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-cyan-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Peneira Referência *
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
                <option value="Geral" className="bg-slate-900 text-white">Linha Geral</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Equipamento Inspecionado *
              </label>
              <select
                value={equipamento}
                onChange={(e) => setEquipamento(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs outline-none focus:border-cyan-500 cursor-pointer"
              >
                {EQUIPAMENTOS_PADRAO.map(eq => (
                  <option key={eq} value={eq} className="bg-slate-900 text-white">
                    {eq}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Resultado da Inspeção *
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setResultado('Conforme')}
                  className={`py-2 px-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                    resultado === 'Conforme'
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <CheckCircle2 size={14} />
                  <span>Conforme</span>
                </button>

                <button
                  type="button"
                  onClick={() => setResultado('Alerta')}
                  className={`py-2 px-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                    resultado === 'Alerta'
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <AlertTriangle size={14} />
                  <span>Alerta</span>
                </button>

                <button
                  type="button"
                  onClick={() => setResultado('Não Conforme')}
                  className={`py-2 px-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                    resultado === 'Não Conforme'
                      ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <XCircle size={14} />
                  <span>Não Conf.</span>
                </button>
              </div>
            </div>
          </div>

          {resultado !== 'Conforme' && (
            <div>
              <label className="block text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">
                Ação Corretiva Exigida / Observações *
              </label>
              <input
                type="text"
                required
                value={acaoCorretiva}
                onChange={(e) => setAcaoCorretiva(e.target.value)}
                placeholder="Descreva o desvio observado e a ação corretiva aplicada na máquina..."
                className="w-full px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/80 text-slate-800 dark:text-slate-100 text-xs outline-none focus:border-amber-500"
              />
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
            >
              <Plus size={16} />
              <span>Registrar Ronda F_049</span>
            </button>
          </div>
        </form>
      </div>

      {/* =========================================================================
          2. HISTÓRICO DE INSPEÇÕES DA GUIA
         ========================================================================= */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-emerald-500" />
            <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Histórico de Rondas Realizadas ({inspecoes.length})
            </h4>
          </div>
        </div>

        {inspecoes.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            Nenhuma ronda ou liberação de linha registrada para esta guia até o momento.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-950/50">
                  <th className="py-2.5 px-3">Data e Hora</th>
                  <th className="py-2.5 px-3">Equipamento</th>
                  <th className="py-2.5 px-3">Peneira</th>
                  <th className="py-2.5 px-3">Resultado</th>
                  <th className="py-2.5 px-3">Ação Corretiva</th>
                  <th className="py-2.5 px-3">Conferente</th>
                  <th className="py-2.5 px-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {inspecoes.map((insp) => (
                  <tr key={insp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {insp.data} às {insp.hora}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                      {insp.equipamento}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-cyan-600 dark:text-cyan-400">
                      {insp.peneira}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        insp.resultado === 'Conforme'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                          : insp.resultado === 'Alerta'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                      }`}>
                        {insp.resultado === 'Conforme' && <CheckCircle2 size={11} />}
                        {insp.resultado === 'Alerta' && <AlertTriangle size={11} />}
                        {insp.resultado === 'Não Conforme' && <XCircle size={11} />}
                        <span>{insp.resultado}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {insp.acaoCorretiva || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-600 dark:text-slate-300">
                      {insp.conferente}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteInspecao(insp.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                        title="Remover inspeção"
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
