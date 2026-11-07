// src/components/fog/FogAgendamentoMassaModal.tsx
// Modal de Agendamento Anual em Massa para o Calendário de Termonebulização e Dedetização
// Suporta frequências (Mensal, Bimestral, Trimestral, Semestral, Anual), preview interativo,
// detecção e prevenção de duplicidades, e persistência em lote.

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  CalendarPlus,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Layers,
  Bug,
  Building2,
  Flame,
  Check,
  RotateCcw,
  Sparkles,
  Info
} from 'lucide-react';
import { FogApplication, FogServiceType, FogMethod } from './types';
import { MESES_NOMES, normalizarTipoServico, getFeriadosNacionais, AVAILABLE_SERVICES } from './fogHelpers';

export type FrequenciaRecorrencia =
  | 'MENSAL'
  | 'BIMESTRAL'
  | 'TRIMESTRAL'
  | 'SEMESTRAL'
  | 'ANUAL'
  | 'PERSONALIZADA';

export type RegraFimDeSemana =
  | 'MANTER'
  | 'SEXTA_ANTERIOR'
  | 'SEGUNDA_SEGUINTE';

export interface AgendamentoMassaItem {
  idTemp: string;
  mesNum: number;
  nomeMes: string;
  data: string; // YYYY-MM-DD
  diaSemana: string;
  isFimDeSemana: boolean;
  isFeriado: boolean;
  feriadoNome?: string;
  tipoServico: FogServiceType;
  galpaoSetor: string;
  metodo: FogMethod;
  horaInicio: string;
  horaTermino: string;
  observacoes: string;
  selecionado: boolean;
  temConflito: boolean;
  conflitoStatus?: string;
  conflitoAppId?: string;
}

interface FogAgendamentoMassaModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialYear: number;
  availableYears?: number[];
  applications: FogApplication[];
  onBatchAddApplications: (apps: Omit<FogApplication, 'id'>[]) => void;
  onUpdateApplication?: (app: FogApplication) => void;
  onSelectYear?: (year: number) => void;
}

export const FogAgendamentoMassaModal: React.FC<FogAgendamentoMassaModalProps> = ({
  isOpen,
  onClose,
  initialYear,
  availableYears = [2024, 2025, 2026, 2027, 2028, 2029, 2030],
  applications,
  onBatchAddApplications,
  onUpdateApplication,
  onSelectYear
}) => {
  // Configuração Geral
  const [selectedYear, setSelectedYear] = useState<number>(initialYear || new Date().getFullYear());
  const [selectedServiceType, setSelectedServiceType] = useState<FogServiceType>(AVAILABLE_SERVICES[0].tipo);
  const [frequencia, setFrequencia] = useState<FrequenciaRecorrencia>('MENSAL');
  const [diaDoMesPadrao, setDiaDoMesPadrao] = useState<number>(10);
  const [regraFimDeSemana, setRegraFimDeSemana] = useState<RegraFimDeSemana>('SEXTA_ANTERIOR');
  const [horaInicioPadrao, setHoraInicioPadrao] = useState<string>('18:00');
  const [observacoesPadrao, setObservacoesPadrao] = useState<string>('Aplicação preventiva anual conforme cronograma oficial POP-AG-008.');
  const [politicaDuplicidade, setPoliticaDuplicidade] = useState<'IGNORAR' | 'SUBSTITUIR'>('IGNORAR');

  // Meses selecionados manualmente quando frequencia === 'PERSONALIZADA'
  const [mesesManual, setMesesManual] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

  // Edições manuais de datas por mês no preview (chave: mesNum, valor: YYYY-MM-DD)
  const [datasCustomizadasPorMes, setDatasCustomizadasPorMes] = useState<Record<number, string>>({});
  // Inclusão/exclusão manual por mês no preview (chave: mesNum, valor: boolean)
  const [selecaoManualPorMes, setSelecaoManualPorMes] = useState<Record<number, boolean>>({});

  // Diálogo de Confirmação Final
  const [isConfirming, setIsConfirming] = useState<boolean>(false);

  // Sincroniza ano inicial
  useEffect(() => {
    if (initialYear) {
      setSelectedYear(initialYear);
    }
  }, [initialYear]);

  // Reseta ajustes manuais de preview ao mudar configurações principais
  useEffect(() => {
    setDatasCustomizadasPorMes({});
    setSelecaoManualPorMes({});
    setIsConfirming(false);
  }, [selectedYear, selectedServiceType, frequencia, diaDoMesPadrao, regraFimDeSemana]);

  // Feriados do ano selecionado
  const feriadosDoAno = useMemo(() => {
    return getFeriadosNacionais(selectedYear);
  }, [selectedYear]);

  // Normalização segura de aplicações e serviços
  const safeApplications = useMemo(() => Array.isArray(applications) ? applications : [], [applications]);
  const safeServices = useMemo(() => Array.isArray(AVAILABLE_SERVICES) ? AVAILABLE_SERVICES : [], []);

  // Serviço Selecionado com seus metadados de Setor e Método
  const servicoConfig = useMemo(() => {
    const s = safeServices.find(item => item.tipo === selectedServiceType) || safeServices[0] || {
      tipo: 'FOG — Armazém (Termonebulização)' as FogServiceType,
      label: 'FOG — Armazém (Termonebulização)',
      setor: 'Armazém Geral (Termonebulização)',
      activeBorder: '',
      activeBg: '',
      dotColor: ''
    };
    let metodo: FogMethod = 'PULVERIZAÇÃO RESIDUAL';
    if (s.tipo === 'FOG — Armazém (Termonebulização)' || s.tipo === 'FOG / Termonebulização — Armazém') {
      metodo = 'TERMONEBULIZAÇÃO (FOG A QUENTE)';
    }
    return {
      ...s,
      metodo
    };
  }, [safeServices, selectedServiceType]);

  // Meses ativos conforme a frequência selecionada
  const mesesAtivos = useMemo<number[]>(() => {
    switch (frequencia) {
      case 'MENSAL':
        return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
      case 'BIMESTRAL':
        return [2, 4, 6, 8, 10, 12];
      case 'TRIMESTRAL':
        return [3, 6, 9, 12];
      case 'SEMESTRAL':
        return [6, 12];
      case 'ANUAL':
        return [11]; // Novembro (início do período de maior calor/umidade)
      case 'PERSONALIZADA':
        return mesesManual;
      default:
        return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    }
  }, [frequencia, mesesManual]);

  // Função auxiliar para calcular a data de um mês respeitando regras de fim de semana
  const calcularDataParaMes = (ano: number, mesNum: number, diaBase: number, regraFds: RegraFimDeSemana): string => {
    // Último dia do mês
    const ultimoDia = new Date(ano, mesNum, 0).getDate();
    let diaAjustado = Math.min(diaBase, ultimoDia);
    let dt = new Date(ano, mesNum - 1, diaAjustado);

    const diaSemana = dt.getDay(); // 0: Dom, 6: Sáb
    if (diaSemana === 0) { // Domingo
      if (regraFds === 'SEXTA_ANTERIOR') {
        diaAjustado = Math.max(1, diaAjustado - 2);
      } else if (regraFds === 'SEGUNDA_SEGUINTE') {
        diaAjustado = Math.min(ultimoDia, diaAjustado + 1);
      }
    } else if (diaSemana === 6) { // Sábado
      if (regraFds === 'SEXTA_ANTERIOR') {
        diaAjustado = Math.max(1, diaAjustado - 1);
      } else if (regraFds === 'SEGUNDA_SEGUINTE') {
        diaAjustado = Math.min(ultimoDia, diaAjustado + 2);
      }
    }

    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${ano}-${pad(mesNum)}-${pad(diaAjustado)}`;
  };

  // Itens de Pré-visualização com Detecção de Duplicidade
  const previewItems = useMemo<AgendamentoMassaItem[]>(() => {
    const diasAbrev = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

    return mesesAtivos.map(mesNum => {
      const nomeMes = MESES_NOMES[mesNum - 1];
      const dataCalculada = datasCustomizadasPorMes[mesNum] || calcularDataParaMes(selectedYear, mesNum, diaDoMesPadrao, regraFimDeSemana);
      const isSelecionado = selecaoManualPorMes[mesNum] !== undefined ? selecaoManualPorMes[mesNum] : true;

      // Metadados do dia da semana
      const parts = dataCalculada.split('-');
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      const dateObj = new Date(y, m, d);
      const diaSemanaNum = dateObj.getDay();
      const diaSemana = diasAbrev[diaSemanaNum] || '';
      const isFimDeSemana = diaSemanaNum === 0 || diaSemanaNum === 6;

      // Feriado?
      const feriadoNome = feriadosDoAno.get(dataCalculada);
      const isFeriado = Boolean(feriadoNome);

      // Cálculo de Horário Término (+2h)
      let horaTermino = '';
      if (horaInicioPadrao && horaInicioPadrao.includes(':')) {
        const [hh, mm] = horaInicioPadrao.split(':').map(Number);
        if (!isNaN(hh) && !isNaN(mm)) {
          const hhFim = (hh + 2) % 24;
          horaTermino = `${hhFim.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;
        }
      }

      // Detecção de Conflito com aplicações existentes
      const appExistente = safeApplications.find(app => {
        if (!app.data || app.data !== dataCalculada) return false;
        const normExistente = normalizarTipoServico(app);
        const normNovo = normalizarTipoServico({ tipoServico: selectedServiceType } as any);
        return normExistente === normNovo;
      });

      const temConflito = Boolean(appExistente);
      const conflitoStatus = appExistente?.status;
      const conflitoAppId = appExistente?.id;

      return {
        idTemp: `temp-${selectedYear}-${mesNum}`,
        mesNum,
        nomeMes,
        data: dataCalculada,
        diaSemana,
        isFimDeSemana,
        isFeriado,
        feriadoNome,
        tipoServico: selectedServiceType,
        galpaoSetor: servicoConfig.setor,
        metodo: servicoConfig.metodo,
        horaInicio: horaInicioPadrao,
        horaTermino,
        observacoes: observacoesPadrao.trim(),
        selecionado: isSelecionado,
        temConflito,
        conflitoStatus,
        conflitoAppId
      };
    });
  }, [
    mesesAtivos,
    selectedYear,
    diaDoMesPadrao,
    regraFimDeSemana,
    horaInicioPadrao,
    observacoesPadrao,
    selectedServiceType,
    servicoConfig,
    datasCustomizadasPorMes,
    selecaoManualPorMes,
    feriadosDoAno,
    applications
  ]);

  // Totalizadores de Agendamento
  const metricasPreview = useMemo(() => {
    const totalItens = previewItems.length;
    const selecionados = previewItems.filter(item => item.selecionado);
    const conflitos = selecionados.filter(item => item.temConflito);
    const novosEfetivos = selecionados.filter(item => !item.temConflito);
    const totalACriar = politicaDuplicidade === 'IGNORAR' ? novosEfetivos.length : selecionados.length;

    return {
      totalItens,
      totalSelecionados: selecionados.length,
      totalConflitos: conflitos.length,
      novosEfetivos: novosEfetivos.length,
      totalACriar
    };
  }, [previewItems, politicaDuplicidade]);

  // Submissão do Agendamento Anual em Massa
  const handleConfirmarCriacao = () => {
    const itensParaSalvar = previewItems.filter(item => {
      if (!item.selecionado) return false;
      if (item.temConflito && politicaDuplicidade === 'IGNORAR') return false;
      return true;
    });

    if (itensParaSalvar.length === 0) {
      return;
    }

    // Se a política for 'SUBSTITUIR', atualiza os conflitantes existentes
    if (politicaDuplicidade === 'SUBSTITUIR' && onUpdateApplication) {
      itensParaSalvar.forEach(item => {
        if (item.temConflito && item.conflitoAppId) {
          const appExistente = safeApplications.find(a => a.id === item.conflitoAppId);
          if (appExistente) {
            onUpdateApplication({
              ...appExistente,
              data: item.data,
              tipoServico: item.tipoServico,
              galpaoSetor: item.galpaoSetor,
              metodo: item.metodo,
              horaInicio: item.horaInicio,
              horaTermino: item.horaTermino,
              observacoes: item.observacoes,
              status: 'AGENDADO'
            });
          }
        }
      });
    }

    // Cria os registros novos (não-conflitantes, ou todos se política for criar)
    const novosRegistros: Omit<FogApplication, 'id'>[] = itensParaSalvar
      .filter(item => !item.temConflito || politicaDuplicidade !== 'SUBSTITUIR')
      .map(item => {
        const parts = item.data.split('-');
        const mes = parseInt(parts[1], 10);
        const ano = parseInt(parts[0], 10);

        return {
          data: item.data,
          mes,
          ano,
          tipoServico: item.tipoServico,
          galpaoSetor: item.galpaoSetor,
          metodo: item.metodo,
          horaInicio: item.horaInicio || undefined,
          horaTermino: item.horaTermino || undefined,
          status: 'AGENDADO',
          empresaExecutora: 'Empresa Especializada',
          responsavelTecnico: 'Coordenação de Manutenção e SGQ',
          observacoes: item.observacoes
        };
      });

    if (novosRegistros.length > 0) {
      onBatchAddApplications(novosRegistros);
    }

    if (onSelectYear) {
      onSelectYear(selectedYear);
    }

    setIsConfirming(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget && !isConfirming) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-reveal-down select-none">
        
        {/* CABEÇALHO DA MODAL */}
        <div className="p-4 sm:p-5 bg-slate-100/90 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
              <CalendarPlus size={20} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <span>AGENDAMENTO ANUAL EM MASSA</span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-500/30">
                  {selectedYear}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure os serviços e datas que serão programados ao longo do ano.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        {/* CORPO DO FORMULÁRIO COM PREVIEW ROLÁVEL */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">

          {/* 1. SELEÇÃO DE ANO E TIPO DE SERVIÇO */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Ano */}
            <div className="md:col-span-3 space-y-1.5">
              <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Calendar size={13} className="text-amber-500" />
                <span>Ano de Exercício *</span>
              </label>
              <select
                value={selectedYear}
                onChange={e => setSelectedYear(parseInt(e.target.value, 10))}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none cursor-pointer"
              >
                {availableYears.map(yr => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Serviço Oficial */}
            <div className="md:col-span-9 space-y-1.5">
              <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Bug size={13} className="text-rose-500" />
                <span>Tipo de Serviço e Local *</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {safeServices.map(srv => {
                  const isSelected = selectedServiceType === srv.tipo;
                  return (
                    <button
                      key={srv.tipo}
                      type="button"
                      onClick={() => setSelectedServiceType(srv.tipo)}
                      className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                        isSelected
                          ? `${srv.activeBorder} ${srv.activeBg} shadow-xs ring-1 ring-emerald-500/50`
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-bold text-xs text-slate-900 dark:text-white leading-tight">
                          {srv.label}
                        </span>
                        {isSelected && <Check size={14} className="text-emerald-500 shrink-0" />}
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                        {srv.setor}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. FREQUÊNCIA, REGRA DE DATAS E HORÁRIO */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Layers size={14} className="text-emerald-500" />
                <span>Configuração de Recorrência e Frequência</span>
              </span>
              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                {previewItems.length} meses programados
              </span>
            </div>

            {/* Botões de Frequência */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Frequência de Aplicação:
              </label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'MENSAL', label: 'Mensal (12x)' },
                    { id: 'BIMESTRAL', label: 'Bimestral (6x)' },
                    { id: 'TRIMESTRAL', label: 'Trimestral (4x)' },
                    { id: 'SEMESTRAL', label: 'Semestral (2x)' },
                    { id: 'ANUAL', label: 'Anual (1x)' },
                    { id: 'PERSONALIZADA', label: 'Personalizada' }
                  ] as const
                ).map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFrequencia(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      frequencia === f.id
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Seletor Manual de Meses (se PERSONALIZADA) */}
            {frequencia === 'PERSONALIZADA' && (
              <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase">
                  Selecione os meses desejados:
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {MESES_NOMES.map((nome, idx) => {
                    const mesNum = idx + 1;
                    const ativo = mesesManual.includes(mesNum);
                    return (
                      <button
                        key={mesNum}
                        type="button"
                        onClick={() => {
                          setMesesManual(prev =>
                            prev.includes(mesNum) ? prev.filter(m => m !== mesNum) : [...prev, mesNum].sort((a, b) => a - b)
                          );
                        }}
                        className={`px-2 py-1.5 rounded text-xs font-semibold text-center transition cursor-pointer ${
                          ativo
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 font-bold'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-transparent'
                        }`}
                      >
                        {nome.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Parâmetros de Data e Horário */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
              {/* Dia Base do Mês */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase">
                  Dia do Mês de Referência:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={diaDoMesPadrao}
                    onChange={e => setDiaDoMesPadrao(Math.max(1, Math.min(31, parseInt(e.target.value, 10) || 1)))}
                    className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-center"
                  />
                  <span className="text-slate-400 text-[11px]">de cada mês</span>
                </div>
              </div>

              {/* Regra de Fim de Semana */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase">
                  Se cair em fim de semana:
                </label>
                <select
                  value={regraFimDeSemana}
                  onChange={e => setRegraFimDeSemana(e.target.value as RegraFimDeSemana)}
                  className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                >
                  <option value="SEXTA_ANTERIOR">Mover para Sexta-feira anterior</option>
                  <option value="SEGUNDA_SEGUINTE">Mover para Segunda seguinte</option>
                  <option value="MANTER">Manter no dia exato</option>
                </select>
              </div>

              {/* Horário Padrão */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase flex items-center gap-1">
                  <Clock size={11} className="text-blue-500" />
                  <span>Horário Inicial (Opcional):</span>
                </label>
                <input
                  type="time"
                  value={horaInicioPadrao}
                  onChange={e => setHoraInicioPadrao(e.target.value)}
                  className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-center"
                />
              </div>
            </div>

            {/* Observações Gerais */}
            <div className="space-y-1 pt-1">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase">
                Observações padrão (copiadas para cada agendamento):
              </label>
              <input
                type="text"
                value={observacoesPadrao}
                onChange={e => setObservacoesPadrao(e.target.value)}
                placeholder="Ex: Aplicação preventiva anual conforme cronograma oficial..."
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
              />
            </div>
          </div>

          {/* 3. POLÍTICA DE DUPLICIDADES / CONFLITOS */}
          {metricasPreview.totalConflitos > 0 && (
            <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-reveal-down">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">
                    {metricasPreview.totalConflitos} conflito(s) de agendamento detectado(s):
                  </span>
                  <span className="text-[11px] text-amber-800 dark:text-amber-300">
                    Já existem aplicações do mesmo serviço cadastradas nas datas sinalizadas abaixo.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPoliticaDuplicidade('IGNORAR')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    politicaDuplicidade === 'IGNORAR'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-white/80 dark:bg-slate-900 border border-amber-500/40 text-amber-800 dark:text-amber-300'
                  }`}
                  title="Pular as datas que já possuem agendamento cadastrado"
                >
                  Ignorar Duplicados
                </button>
                <button
                  type="button"
                  onClick={() => setPoliticaDuplicidade('SUBSTITUIR')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    politicaDuplicidade === 'SUBSTITUIR'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-white/80 dark:bg-slate-900 border border-amber-500/40 text-amber-800 dark:text-amber-300'
                  }`}
                  title="Atualizar o agendamento já existente com as novas configurações"
                >
                  Substituir Existentes
                </button>
              </div>
            </div>
          )}

          {/* 4. PREVIEW DETALHADO MÊS A MÊS */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Sparkles size={14} className="text-amber-500" />
                <span>Prévia dos Agendamentos ({previewItems.length} meses avaliados)</span>
              </h4>

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const allTrue: Record<number, boolean> = {};
                    mesesAtivos.forEach(m => { allTrue[m] = true; });
                    setSelecaoManualPorMes(allTrue);
                  }}
                  className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                >
                  Marcar Todos
                </button>
                <span className="text-slate-400">•</span>
                <button
                  type="button"
                  onClick={() => {
                    const allFalse: Record<number, boolean> = {};
                    mesesAtivos.forEach(m => { allFalse[m] = false; });
                    setSelecaoManualPorMes(allFalse);
                  }}
                  className="text-slate-500 dark:text-slate-400 font-medium hover:underline cursor-pointer"
                >
                  Desmarcar Todos
                </button>
              </div>
            </div>

            {/* Grid de Cards dos Meses */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[38vh] overflow-y-auto pr-1">
              {previewItems.map(item => {
                const parts = item.data.split('-');
                const dataFmtBr = `${parts[2]}/${parts[1]}/${parts[0]}`;

                return (
                  <div
                    key={item.mesNum}
                    className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 text-xs ${
                      !item.selecionado
                        ? 'opacity-50 border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40'
                        : item.temConflito
                        ? 'border-amber-400/60 dark:border-amber-500/40 bg-amber-500/5'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.selecionado}
                        onChange={e => {
                          setSelecaoManualPorMes(prev => ({
                            ...prev,
                            [item.mesNum]: e.target.checked
                          }));
                        }}
                        className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />

                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black uppercase text-slate-900 dark:text-white">
                            {item.nomeMes}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            ({item.diaSemana})
                          </span>

                          {item.isFeriado && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30" title={item.feriadoNome}>
                              Feriado: {item.feriadoNome}
                            </span>
                          )}

                          {item.temConflito && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40">
                              Já agendado ({item.conflitoStatus})
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                          {item.tipoServico} • {item.galpaoSetor}
                        </div>

                        {item.horaInicio && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            Horário: {item.horaInicio}{item.horaTermino ? ` às ${item.horaTermino}` : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Editor de Data Individual */}
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <input
                        type="date"
                        value={item.data}
                        onChange={e => {
                          const val = e.target.value;
                          if (val) {
                            setDatasCustomizadasPorMes(prev => ({
                              ...prev,
                              [item.mesNum]: val
                            }));
                          }
                        }}
                        className="p-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-[11px] font-mono font-bold cursor-pointer"
                      />
                      <span className="text-[9px] text-slate-400 font-mono">{dataFmtBr}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RODAPÉ COM CONTADORES E BOTÕES DE AÇÃO */}
        <div className="p-4 bg-slate-100/90 dark:bg-slate-950/90 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600 dark:text-slate-400 text-center sm:text-left">
            <span>Total a ser criado: </span>
            <strong className="text-emerald-700 dark:text-emerald-300 font-mono text-sm">
              {metricasPreview.totalACriar} agendamentos
            </strong>
            {metricasPreview.totalConflitos > 0 && politicaDuplicidade === 'IGNORAR' && (
              <span className="text-[11px] text-amber-600 dark:text-amber-400 ml-1">
                ({metricasPreview.totalConflitos} duplicados ignorados)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancelar
            </button>

            {!isConfirming ? (
              <button
                type="button"
                disabled={metricasPreview.totalACriar === 0}
                onClick={() => setIsConfirming(true)}
                className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <CalendarPlus size={15} />
                <span>Criar {metricasPreview.totalACriar} Agendamento(s)</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 animate-reveal-down">
                <button
                  type="button"
                  onClick={() => setIsConfirming(false)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmarCriacao}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center gap-1.5 cursor-pointer animate-pulse"
                >
                  <Check size={15} />
                  <span>Confirmar e Criar {metricasPreview.totalACriar} para {selectedYear}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

