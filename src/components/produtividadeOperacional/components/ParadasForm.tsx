// src/components/produtividadeOperacional/components/ParadasForm.tsx
// Formulário e Histórico de Registros de Paradas • Paradas Gerais e Paradas de Rebenefício

import React, { useState } from 'react';
import { 
  Clock, 
  Plus, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2, 
  Flame, 
  ZapOff, 
  Sliders 
} from 'lucide-react';
import { ParadaItem, CategoriaParada } from '../types';
import { calcularDuracaoMinutos, formatarMinutosParaHorasStr } from '../services/registroOperacionalService';

interface ParadasFormProps {
  numeroGuia: string;
  currentUser: string;
  paradas: ParadaItem[];
  onAddParada: (parada: ParadaItem) => void;
  onDeleteParada: (id: string) => void;
}

const TURNOS = ['1º Turno (06h às 14h)', '2º Turno (14h às 22h)', '3º Turno / Noturno', 'Geral'];

const MOTIVOS_PARADAS_GERAIS = [
  'Falta de energia elétrica',
  'Manutenção corretiva mecânica',
  'Manutenção corretiva elétrica',
  'Limpeza geral de fábrica',
  'Refeição e descanso',
  'Reunião e treinamento',
  'Falta de operador ou equipe reduzida',
  'Outras paradas gerais'
];

const MOTIVOS_PARADAS_REBENEFICIO = [
  'Ajustes de fluxo de alimentação',
  'Troca de peneiras no classificador',
  'Regulagem de ar e vibração (Mesa)',
  'Limpeza de câmeras e sensores (Óptica)',
  'Entupimentos em tubulações e canecas',
  'Pressão de ar comprimido insuficiente',
  'Troca de lote e higienização de linha',
  'Caixa cheia / Bica travada',
  'Outras paradas de rebenefício'
];

export const ParadasForm: React.FC<ParadasFormProps> = ({
  numeroGuia,
  currentUser,
  paradas,
  onAddParada,
  onDeleteParada
}) => {
  const [data, setData] = useState(() => new Date().toISOString().split('T')[0]);
  const [turno, setTurno] = useState(TURNOS[0]);
  const [colaborador, setColaborador] = useState(currentUser);
  const [horaInicio, setHoraInicio] = useState('09:00');
  const [horaTermino, setHoraTermino] = useState('09:30');
  const [categoria, setCategoria] = useState<CategoriaParada>('REBENEFICIO');
  const [motivo, setMotivo] = useState(MOTIVOS_PARADAS_REBENEFICIO[0]);
  const [observacoes, setObservacoes] = useState('');

  // Duração calculada em tempo real
  const duracaoMin = calcularDuracaoMinutos(horaInicio, horaTermino);

  // Totais consolidados
  const totais = React.useMemo(() => {
    let minGerais = 0;
    let minRebeneficio = 0;

    for (const p of paradas) {
      const d = Number(p.duracaoMinutos) || 0;
      if (p.categoria === 'GERAL') {
        minGerais += d;
      } else {
        minRebeneficio += d;
      }
    }

    const minTotal = minGerais + minRebeneficio;
    return {
      quantidade: paradas.length,
      minTotal,
      horasTotal: (minTotal / 60).toFixed(1),
      minGerais,
      horasGerais: (minGerais / 60).toFixed(1),
      minRebeneficio,
      horasRebeneficio: (minRebeneficio / 60).toFixed(1)
    };
  }, [paradas]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const nova: ParadaItem = {
      id: `par-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      data,
      turno,
      colaborador,
      horaInicio,
      horaTermino,
      duracaoMinutos: duracaoMin,
      categoria,
      motivo,
      observacoes: observacoes || undefined,
      criadoEm: new Date().toISOString()
    };

    onAddParada(nova);
    setObservacoes('');
  };

  const handleCategoriaChange = (cat: CategoriaParada) => {
    setCategoria(cat);
    if (cat === 'GERAL') {
      setMotivo(MOTIVOS_PARADAS_GERAIS[0]);
    } else {
      setMotivo(MOTIVOS_PARADAS_REBENEFICIO[0]);
    }
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. CARDS DE RESUMO DO TEMPO DE PARADAS
         ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Geral de Paradas */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Tempo Total Parado</span>
            <Clock size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {formatarMinutosParaHorasStr(totais.minTotal)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {totais.quantidade} ocorrência(s) registrada(s)
          </p>
        </div>

        {/* Paradas de Rebenefício */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Paradas de Rebenefício</span>
            <Sliders size={16} className="text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-cyan-600 dark:text-cyan-400 font-mono">
            {formatarMinutosParaHorasStr(totais.minRebeneficio)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Ajustes, trocas de tela e limpezas de bica
          </p>
        </div>

        {/* Paradas Gerais */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Paradas Gerais</span>
            <ZapOff size={16} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
            {formatarMinutosParaHorasStr(totais.minGerais)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Refeição, energia e manutenção externa
          </p>
        </div>
      </div>

      {/* =========================================================================
          2. FORMULÁRIO DE APONTAMENTO DE PARADA
         ========================================================================= */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Clock size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono">
                  CHÃO DE FÁBRICA
                </span>
                <span className="text-[10px] font-bold text-slate-400">Controle de Linha</span>
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                Registrar Parada Operacional • Guia {numeroGuia}
              </h3>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Data */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Data
              </label>
              <input
                type="date"
                required
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Turno */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Turno
              </label>
              <select
                value={turno}
                onChange={(e) => setTurno(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
              >
                {TURNOS.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            {/* Categoria */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Categoria de Parada
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleCategoriaChange('REBENEFICIO')}
                  className={`flex-1 py-2 px-2 text-xs font-bold rounded-xl border transition-all ${
                    categoria === 'REBENEFICIO'
                      ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Rebenefício
                </button>
                <button
                  type="button"
                  onClick={() => handleCategoriaChange('GERAL')}
                  className={`flex-1 py-2 px-2 text-xs font-bold rounded-xl border transition-all ${
                    categoria === 'GERAL'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Geral
                </button>
              </div>
            </div>

            {/* Motivo */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Motivo da Parada
              </label>
              <select
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
              >
                {(categoria === 'REBENEFICIO' ? MOTIVOS_PARADAS_REBENEFICIO : MOTIVOS_PARADAS_GERAIS).map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            {/* Hora Início */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Hora de Início
              </label>
              <input
                type="time"
                required
                value={horaInicio}
                onChange={(e) => setHoraInicio(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Hora Término */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Hora de Término
              </label>
              <input
                type="time"
                required
                value={horaTermino}
                onChange={(e) => setHoraTermino(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Duração Calculada */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Duração Calculada
              </label>
              <div className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 font-mono font-black text-amber-600 dark:text-amber-400">
                {duracaoMin} minutos ({formatarMinutosParaHorasStr(duracaoMin)})
              </div>
            </div>

            {/* Colaborador */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Colaborador
              </label>
              <input
                type="text"
                required
                value={colaborador}
                onChange={(e) => setColaborador(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Observações */}
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Observações e Ações Tomadas
              </label>
              <input
                type="text"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Opcional: descrição da intervenção, peças trocadas, liberação..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-md transition-all active:scale-95"
            >
              <Plus size={16} />
              Salvar Registro de Parada
            </button>
          </div>
        </form>
      </div>

      {/* =========================================================================
          3. HISTÓRICO DE PARADAS DA GUIA
         ========================================================================= */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-3">
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
          Histórico de Paradas Operacionais ({paradas.length})
        </h4>

        {paradas.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            Nenhuma parada registrada nesta guia.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                  <th className="py-2.5 px-3">Data e Horário</th>
                  <th className="py-2.5 px-3">Turno</th>
                  <th className="py-2.5 px-3">Categoria</th>
                  <th className="py-2.5 px-3">Motivo da Parada</th>
                  <th className="py-2.5 px-3 text-right">Duração</th>
                  <th className="py-2.5 px-3">Colaborador</th>
                  <th className="py-2.5 px-3">Observações</th>
                  <th className="py-2.5 px-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
                {paradas.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                      {p.data} ({p.horaInicio} às {p.horaTermino})
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 font-sans">{p.turno}</td>
                    <td className="py-2.5 px-3 font-sans">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        p.categoria === 'REBENEFICIO'
                          ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                          : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                      }`}>
                        {p.categoria === 'REBENEFICIO' ? 'Rebenefício' : 'Geral'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-sans font-bold text-slate-800 dark:text-slate-200">
                      {p.motivo}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-amber-600 dark:text-amber-400">
                      {formatarMinutosParaHorasStr(p.duracaoMinutos)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 font-sans">{p.colaborador}</td>
                    <td className="py-2.5 px-3 text-slate-400 font-sans">{p.observacoes || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-sans">
                      <button
                        type="button"
                        onClick={() => onDeleteParada(p.id)}
                        className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                        title="Excluir"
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
