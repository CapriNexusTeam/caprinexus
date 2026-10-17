// src/components/produtividadeOperacional/components/ParadasForm.tsx
// Formulário e Histórico de Registros de Paradas • Paradas Gerais e Paradas de Rebenefício
// Inclui Cronômetro em Tempo Real e Botões de Presets Rápidos para Chão de Fábrica (Touch-First)

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Clock, 
  Plus, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2, 
  Sliders, 
  ZapOff,
  Play,
  Square,
  RotateCcw,
  Sparkles,
  Timer,
  ChevronRight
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

// Presets de motivos mais frequentes para clique rápido no tablet
const MOTIVOS_RAPIDOS = [
  { motivo: 'Troca de peneiras no classificador', cat: 'REBENEFICIO' as CategoriaParada },
  { motivo: 'Limpeza de câmeras e sensores (Óptica)', cat: 'REBENEFICIO' as CategoriaParada },
  { motivo: 'Regulagem de ar e vibração (Mesa)', cat: 'REBENEFICIO' as CategoriaParada },
  { motivo: 'Refeição e descanso', cat: 'GERAL' as CategoriaParada },
  { motivo: 'Troca de lote e higienização de linha', cat: 'REBENEFICIO' as CategoriaParada },
  { motivo: 'Entupimentos em tubulações e canecas', cat: 'REBENEFICIO' as CategoriaParada }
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

  // =========================================================================
  // CRONÔMETRO INTERATIVO DE PARADA EM TEMPO REAL
  // =========================================================================
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [timerStartTime, setTimerStartTime] = useState<Date | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isTimerRunning && timerStartTime) {
      interval = setInterval(() => {
        const agora = new Date();
        const diffSegundos = Math.floor((agora.getTime() - timerStartTime.getTime()) / 1000);
        setElapsedSeconds(diffSegundos > 0 ? diffSegundos : 0);
      }, 1000);
    } else {
      if (interval) clearInterval(interval);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerRunning, timerStartTime]);

  const handleStartTimer = () => {
    const agora = new Date();
    setTimerStartTime(agora);
    setElapsedSeconds(0);
    setIsTimerRunning(true);
  };

  const handleFinishTimer = () => {
    if (!timerStartTime) return;
    const agora = new Date();
    const strInicio = timerStartTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const strTermino = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const minutos = Math.max(1, Math.round(elapsedSeconds / 60));

    const nova: ParadaItem = {
      id: `par-timer-${Date.now()}`,
      data: agora.toISOString().split('T')[0],
      turno,
      colaborador,
      horaInicio: strInicio,
      horaTermino: strTermino,
      duracaoMinutos: minutos,
      categoria,
      motivo,
      observacoes: observacoes ? `(Cronômetro) ${observacoes}` : '(Apontamento via Cronômetro)',
      criadoEm: agora.toISOString()
    };

    onAddParada(nova);
    setIsTimerRunning(false);
    setTimerStartTime(null);
    setElapsedSeconds(0);
  };

  const handleCancelTimer = () => {
    const confirma = window.confirm('Deseja descartar o cronômetro de parada atual?');
    if (confirma) {
      setIsTimerRunning(false);
      setTimerStartTime(null);
      setElapsedSeconds(0);
    }
  };

  // Formatar segundos em HH:MM:SS
  const formatTimerDisplay = (totalSeg: number) => {
    const horas = Math.floor(totalSeg / 3600);
    const minutos = Math.floor((totalSeg % 3600) / 60);
    const segundos = totalSeg % 60;
    return `${horas.toString().padStart(2, '0')}:${minutos.toString().padStart(2, '0')}:${segundos.toString().padStart(2, '0')}`;
  };

  // Adicionar minutos rápidos ao horário término (Touch-First)
  const handleAddMinutesPreset = (minutosAdicionar: number) => {
    if (!horaInicio) return;
    const [h, m] = horaInicio.split(':').map(Number);
    const dateObj = new Date();
    dateObj.setHours(h, m, 0, 0);
    dateObj.setMinutes(dateObj.getMinutes() + minutosAdicionar);
    const novoFim = dateObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setHoraTermino(novoFim);
  };

  // Duração calculada em tempo real para formulário manual
  const duracaoMin = calcularDuracaoMinutos(horaInicio, horaTermino);

  // Totais consolidados
  const totais = useMemo(() => {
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
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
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
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Paradas de Rebenefício</span>
            <Sliders size={16} className="text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-cyan-600 dark:text-cyan-400 font-mono">
            {formatarMinutosParaHorasStr(totais.minRebeneficio)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Ajustes de ar, vibração e trocas de peneira
          </p>
        </div>

        {/* Paradas Gerais */}
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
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
          2. CRONÔMETRO INTERATIVO DE PARADA EM TEMPO REAL (NOVA MELHORIA)
         ========================================================================= */}
      <div className={`p-5 rounded-3xl border transition-all ${
        isTimerRunning
          ? 'bg-amber-500/10 border-amber-500/40 shadow-xl ring-4 ring-amber-500/15'
          : 'bg-white/90 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 shadow-sm'
      }`}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
              isTimerRunning 
                ? 'bg-amber-500 text-white animate-pulse shadow-md' 
                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25'
            }`}>
              <Timer size={24} />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono">
                  CHÃO DE FÁBRICA • CRONÔMETRO DINÂMICO
                </span>
                {isTimerRunning && (
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 animate-pulse font-mono">
                    Linha em Parada
                  </span>
                )}
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                {isTimerRunning ? 'Parada em Andamento' : 'Cronômetro Rápido de Parada'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isTimerRunning
                  ? `Iniciada às ${timerStartTime?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} • Registrando motivo: ${motivo}`
                  : 'Inicie a contagem automática ao interromper a linha e conclua ao retomar.'}
              </p>
            </div>
          </div>

          {/* Display e Ações do Cronômetro */}
          <div className="flex items-center gap-3 w-full md:w-auto justify-end flex-wrap">
            {isTimerRunning ? (
              <>
                <div className="px-4 py-2 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-2xl font-black font-mono text-amber-600 dark:text-amber-300">
                  {formatTimerDisplay(elapsedSeconds)}
                </div>

                <button
                  type="button"
                  onClick={handleFinishTimer}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
                >
                  <Square size={14} className="fill-white" />
                  <span>Concluir e Gravar Parada</span>
                </button>

                <button
                  type="button"
                  onClick={handleCancelTimer}
                  className="p-2.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Descartar cronômetro"
                >
                  <RotateCcw size={16} />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleStartTimer}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
              >
                <Play size={14} className="fill-white" />
                <span>Iniciar Parada Agora</span>
              </button>
            )}
          </div>
        </div>

        {/* Motivos Rápidos (Touch-First) */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-2 font-mono">
            Motivos Mais Frequentes de Parada (Toque Rápido):
          </span>
          <div className="flex flex-wrap gap-2">
            {MOTIVOS_RAPIDOS.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setCategoria(item.cat);
                  setMotivo(item.motivo);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 border ${
                  motivo === item.motivo
                    ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {item.motivo}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. FORMULÁRIO MANUAL DE APONTAMENTO COM PRESETS DE DURAÇÃO
         ========================================================================= */}
      <div className="p-4 sm:p-6 rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300">
              <Clock size={18} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Apontamento Manual Retrospectivo • Guia {numeroGuia}
              </h3>
              <span className="text-[10px] font-bold text-slate-400">
                Preencha caso a parada tenha ocorrido anteriormente sem acionamento do cronômetro
              </span>
            </div>
          </div>

          {/* Presets rápidos de duração */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold text-slate-400 uppercase font-mono mr-1">Duração Rápida:</span>
            {[5, 15, 30, 45, 60].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => handleAddMinutesPreset(mins)}
                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-bold font-mono transition-colors cursor-pointer"
                title={`Definir término para +${mins} minutos a partir do início`}
              >
                +{mins}m
              </button>
            ))}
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
                  className={`flex-1 py-2 px-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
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
                  className={`flex-1 py-2 px-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                    categoria === 'GERAL'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Geral
                </button>
              </div>
            </div>

            {/* Colaborador */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Operador Responsável
              </label>
              <input
                type="text"
                required
                value={colaborador}
                onChange={(e) => setColaborador(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            {/* Horário Início */}
            <div className="sm:col-span-3">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Início
              </label>
              <input
                type="time"
                required
                value={horaInicio}
                onChange={(e) => setHoraInicio(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold font-mono text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Horário Término */}
            <div className="sm:col-span-3">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Término
              </label>
              <input
                type="time"
                required
                value={horaTermino}
                onChange={(e) => setHoraTermino(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold font-mono text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Duração Calculada */}
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Duração
              </label>
              <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black font-mono text-center text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                {duracaoMin} min
              </div>
            </div>

            {/* Motivo */}
            <div className="sm:col-span-4">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Motivo da Parada
              </label>
              <select
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
              >
                {(categoria === 'GERAL' ? MOTIVOS_PARADAS_GERAIS : MOTIVOS_PARADAS_REBENEFICIO).map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Observações e Botão de Salvar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-9">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Observações Operacionais (Opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: Regulagem na mesa 2 após detecção de excesso de conchas..."
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95"
              >
                <Plus size={16} />
                <span>Salvar Apontamento</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* =========================================================================
          4. TABELA DE HISTÓRICO DE PARADAS DA GUIA
         ========================================================================= */}
      <div className="rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Histórico de Paradas da Guia
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
              {paradas.length} registro(s)
            </span>
          </div>

          <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">
            Total Parado: {formatarMinutosParaHorasStr(totais.minTotal)}
          </span>
        </div>

        {paradas.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            Nenhuma parada registrada para esta guia até o momento. A linha está operando de forma contínua.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono">
                <tr>
                  <th className="p-3">Data</th>
                  <th className="p-3">Horário</th>
                  <th className="p-3">Duração</th>
                  <th className="p-3">Categoria</th>
                  <th className="p-3">Motivo da Parada</th>
                  <th className="p-3">Operador</th>
                  <th className="p-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {paradas.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="p-3 text-slate-800 dark:text-slate-200 font-bold">{p.data}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-400">{p.horaInicio} às {p.horaTermino}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black border border-amber-500/20">
                        {p.duracaoMinutos} min
                      </span>
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        p.categoria === 'REBENEFICIO'
                          ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20'
                          : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
                      }`}>
                        {p.categoria === 'REBENEFICIO' ? 'Rebenefício' : 'Geral'}
                      </span>
                    </td>
                    <td className="p-3 text-slate-900 dark:text-slate-100 font-bold font-sans">
                      {p.motivo}
                      {p.observacoes && (
                        <span className="block text-[11px] font-normal text-slate-400 font-sans mt-0.5">
                          {p.observacoes}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-slate-500 font-sans">{p.colaborador}</td>
                    <td className="p-3 text-right font-sans">
                      <button
                        type="button"
                        onClick={() => onDeleteParada(p.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                        title="Excluir parada"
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

export default ParadasForm;
