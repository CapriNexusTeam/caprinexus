import React from 'react';
import { GuiaRebeneficio, FilaLog } from '../types';
import { formatarDataBr, formatarDataHoraBR, normalizarDataParaIso, obterAspectoBadgeStyle } from '../calculations';
import { 
  X, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  PlayCircle, 
  Hourglass, 
  FileText, 
  AlertTriangle, 
  Layers, 
  User, 
  Activity,
  History,
  Edit3,
  Trash2,
  CalendarCheck2,
  Send
} from 'lucide-react';

interface GuiaDetalhesTempoModalProps {
  isOpen: boolean;
  onClose: () => void;
  guia: GuiaRebeneficio | null;
  logs?: FilaLog[];
  posicaoFila?: number;
  previsaoTerminoCalculada?: string;
  themeColor?: 'amber' | 'cyan' | 'emerald';
  onEdit?: (guia: GuiaRebeneficio) => void;
  onDelete?: (guia: GuiaRebeneficio) => void;
}

export const GuiaDetalhesTempoModal: React.FC<GuiaDetalhesTempoModalProps> = ({
  isOpen,
  onClose,
  guia,
  logs = [],
  posicaoFila,
  previsaoTerminoCalculada,
  themeColor = 'amber',
  onEdit,
  onDelete
}) => {
  if (!isOpen || !guia) return null;

  const isConcluido = guia.status === 'Concluído';
  const isEmExecucao = guia.status === 'Em execução';
  const isPendente = guia.status === 'Pendente';
  const isPausado = guia.status === 'Pausado';
  const isCancelado = guia.status === 'Cancelado';

  // 1. Filtrar logs específicos desta guia para auditoria e histórico
  const guiaLogs = logs.filter(l => {
    const num = guia.numeroGuia.trim().toLowerCase();
    const titulo = (l.titulo || '').toLowerCase();
    const detalhes = (l.detalhes || '').toLowerCase();
    return titulo.includes(num) || detalhes.includes(num);
  });

  // 2. Extrair informações exatas de Início
  // Procurar se há log de quando a guia entrou em execução
  const logInicio = guiaLogs.find(l => 
    (l.titulo || '').toLowerCase().includes('em execução') || 
    (l.detalhes || '').toLowerCase().includes('em execução')
  );

  let dataInicioTexto = '-';
  let horaInicioTexto = '';
  let dataInicioObjeto: Date | null = null;

  if (logInicio && logInicio.dataHora) {
    // Formato comum no log: DD/MM/AAAA HH:mm ou ISO
    if (logInicio.dataHora.includes('T')) {
      const d = new Date(logInicio.dataHora);
      if (!isNaN(d.getTime())) {
        dataInicioObjeto = d;
        dataInicioTexto = formatarDataBr(d.toISOString().split('T')[0]);
        horaInicioTexto = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      }
    } else if (logInicio.dataHora.includes(' ')) {
      const [dPart, hPart] = logInicio.dataHora.split(' ');
      dataInicioTexto = formatarDataBr(dPart);
      horaInicioTexto = hPart.slice(0, 5);
      const [dia, mes, ano] = dPart.split('/');
      if (dia && mes && ano) {
        dataInicioObjeto = new Date(`${ano}-${mes}-${dia}T${horaInicioTexto || '08:00'}:00`);
      }
    }
  }

  // Fallback para dataInicioProcessamento
  if (!dataInicioObjeto && guia.dataInicioProcessamento) {
    const isoIni = normalizarDataParaIso(guia.dataInicioProcessamento, guia.numeroGuia) || guia.dataInicioProcessamento;
    dataInicioTexto = formatarDataBr(isoIni);
    dataInicioObjeto = new Date(`${isoIni}T08:00:00`);
    if (!horaInicioTexto) {
      horaInicioTexto = '08:00 (Início do Turno)';
    }
  }

  // 3. Extrair informações exatas de Término
  let dataTerminoTexto = '-';
  let horaTerminoTexto = '';
  let dataTerminoObjeto: Date | null = null;

  if (guia.concluidaEm) {
    const d = new Date(guia.concluidaEm);
    if (!isNaN(d.getTime())) {
      dataTerminoObjeto = d;
      dataTerminoTexto = formatarDataBr(d.toISOString().split('T')[0]);
      horaTerminoTexto = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }

  if (!dataTerminoObjeto) {
    // Procurar nos logs
    const logFim = guiaLogs.find(l => 
      (l.titulo || '').toLowerCase().includes('concluíd') || 
      (l.detalhes || '').toLowerCase().includes('concluíd')
    );
    if (logFim && logFim.dataHora) {
      if (logFim.dataHora.includes('T')) {
        const d = new Date(logFim.dataHora);
        if (!isNaN(d.getTime())) {
          dataTerminoObjeto = d;
          dataTerminoTexto = formatarDataBr(d.toISOString().split('T')[0]);
          horaTerminoTexto = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }
      } else if (logFim.dataHora.includes(' ')) {
        const [dPart, hPart] = logFim.dataHora.split(' ');
        dataTerminoTexto = formatarDataBr(dPart);
        horaTerminoTexto = hPart.slice(0, 5);
        const [dia, mes, ano] = dPart.split('/');
        if (dia && mes && ano) {
          dataTerminoObjeto = new Date(`${ano}-${mes}-${dia}T${horaTerminoTexto || '17:00'}:00`);
        }
      }
    }
  }

  // Fallback para dataTermino
  if (!dataTerminoObjeto && guia.dataTermino) {
    const isoTerm = normalizarDataParaIso(guia.dataTermino, guia.numeroGuia) || guia.dataTermino;
    dataTerminoTexto = formatarDataBr(isoTerm);
    dataTerminoObjeto = new Date(`${isoTerm}T17:00:00`);
    if (!horaTerminoTexto) {
      horaTerminoTexto = '17:00 (Fim de Turno)';
    }
  }

  // 4. Calcular o tempo exato decorrido (em dias e horas)
  let tempoExecucaoTexto = '-';
  let tempoBadgeCor = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

  if (isConcluido && dataInicioObjeto && dataTerminoObjeto) {
    const diffMs = dataTerminoObjeto.getTime() - dataInicioObjeto.getTime();
    if (diffMs > 0) {
      const totalHoras = Math.floor(diffMs / (1000 * 60 * 60));
      const dias = Math.floor(totalHoras / 24);
      const horasRestantes = totalHoras % 24;

      if (dias > 0) {
        tempoExecucaoTexto = `${dias} dia${dias > 1 ? 's' : ''}${horasRestantes > 0 ? ` e ${horasRestantes} hora${horasRestantes > 1 ? 's' : ''}` : ''}`;
      } else {
        tempoExecucaoTexto = `${horasRestantes} hora${horasRestantes !== 1 ? 's' : ''}`;
      }
      tempoBadgeCor = 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
    } else {
      tempoExecucaoTexto = 'Concluída no mesmo dia';
      tempoBadgeCor = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
  } else if (isEmExecucao && dataInicioObjeto) {
    const agora = new Date();
    const diffMs = agora.getTime() - dataInicioObjeto.getTime();
    if (diffMs > 0) {
      const totalHoras = Math.floor(diffMs / (1000 * 60 * 60));
      const dias = Math.floor(totalHoras / 24);
      const horasRestantes = totalHoras % 24;
      if (dias > 0) {
        tempoExecucaoTexto = `Em andamento há ${dias} dia${dias > 1 ? 's' : ''} e ${horasRestantes}h`;
      } else {
        tempoExecucaoTexto = `Em andamento há ${horasRestantes}h`;
      }
    } else {
      tempoExecucaoTexto = 'Iniciada recentemente';
    }
    tempoBadgeCor = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
  } else if (isPendente) {
    tempoExecucaoTexto = 'Aguardando início na fila';
    tempoBadgeCor = 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  } else if (isPausado) {
    tempoExecucaoTexto = 'Processamento pausado';
    tempoBadgeCor = 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  } else if (isCancelado) {
    tempoExecucaoTexto = 'Guia cancelada';
    tempoBadgeCor = 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
  }

  const borderThemeClass = themeColor === 'cyan' 
    ? 'border-cyan-500/40 text-cyan-600 dark:text-cyan-400' 
    : themeColor === 'emerald'
    ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
    : 'border-amber-500/40 text-amber-600 dark:text-amber-400';

  return (
    <div className="fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3 min-w-0">
            <span className={`p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border ${borderThemeClass} shrink-0`}>
              <Clock size={20} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                  Guia [{guia.numeroGuia}]
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                  isEmExecucao
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/80 font-black'
                    : isConcluido
                    ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-400/80 font-black'
                    : isPausado
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/80 font-black'
                    : isCancelado
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-400/80 font-black'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                }`}>
                  {isPausado ? 'Pausada' : guia.status}
                </span>
                {typeof posicaoFila === 'number' && !isConcluido && !isCancelado && (
                  <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                    Posição #{posicaoFila}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {guia.depositante} • <strong className="font-mono text-slate-700 dark:text-slate-300">{Number(guia.quantidadeSacas).toLocaleString('pt-BR')} sacas</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Fechar (ESC)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Corpo com Scroll */}
        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto custom-scrollbar">
          
          {/* 1. SEÇÃO DE DATAS E CRONOGRAMA OPERACIONAL */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Calendar size={14} className="text-amber-500" />
              Informações de Data do Processo
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Data de Envio */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1 flex items-center gap-1">
                    <Send size={11} className="text-slate-400" />
                    Data de Envio
                  </span>
                  <div className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                    {guia.dataEnvio ? formatarDataBr(guia.dataEnvio, guia.numeroGuia) : (
                      <span className="text-slate-400 font-normal italic">Não informado</span>
                    )}
                  </div>
                </div>
                <span className="text-[10px] text-slate-400 mt-1 font-mono">Registro oficial do lote</span>
              </div>

              {/* Data de Início */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1 flex items-center gap-1">
                    <PlayCircle size={11} className="text-emerald-500" />
                    Data de Início
                  </span>
                  <div className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                    {dataInicioTexto && dataInicioTexto !== '-' ? dataInicioTexto : (
                      <span className="text-slate-400 font-normal italic">Não informado</span>
                    )}
                  </div>
                </div>
                <div className="text-[10px] text-slate-400 mt-1 font-mono">
                  {horaInicioTexto ? (
                    <span>Horário: <strong className="text-slate-700 dark:text-slate-300">{horaInicioTexto}</strong></span>
                  ) : (
                    <span>Horário não registrado</span>
                  )}
                </div>
              </div>

              {/* Data de Término */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1 flex items-center gap-1">
                    <CheckCircle2 size={11} className="text-blue-500" />
                    Data de Término
                  </span>
                  <div className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                    {isConcluido ? (
                      dataTerminoTexto && dataTerminoTexto !== '-' ? dataTerminoTexto : (
                        <span className="text-slate-400 font-normal italic">Não informado</span>
                      )
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 font-bold">Em aberto (na fila)</span>
                    )}
                  </div>
                </div>
                <div className="text-[10px] text-slate-400 mt-1 font-mono">
                  {isConcluido && horaTerminoTexto ? (
                    <span>Horário: <strong className="text-slate-700 dark:text-slate-300">{horaTerminoTexto}</strong></span>
                  ) : (
                    <span>Previsão: {formatarDataBr(previsaoTerminoCalculada || guia.previsaoTermino || '') || 'Não informado'}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Três Cards de Tempo e Processo (Início, Término e Duração) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            
            {/* Card Início */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1.5">
                  <PlayCircle size={13} className="text-emerald-500" />
                  Início de Processo
                </span>
                <div className="font-mono font-black text-sm sm:text-base text-slate-900 dark:text-slate-100">
                  {dataInicioTexto}
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {horaInicioTexto ? (
                  <span>Horário: <strong className="text-slate-700 dark:text-slate-300">{horaInicioTexto}</strong></span>
                ) : (
                  <span>Horário não registrado</span>
                )}
              </div>
            </div>

            {/* Card Término */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1.5">
                  <CheckCircle2 size={13} className="text-blue-500" />
                  {isConcluido ? 'Término Efetivo' : 'Previsão de Término'}
                </span>
                <div className="font-mono font-black text-sm sm:text-base text-slate-900 dark:text-slate-100">
                  {isConcluido ? dataTerminoTexto : formatarDataBr(previsaoTerminoCalculada || guia.previsaoTermino)}
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {isConcluido && horaTerminoTexto ? (
                  <span>Horário: <strong className="text-slate-700 dark:text-slate-300">{horaTerminoTexto}</strong></span>
                ) : !isConcluido ? (
                  <span>PCP dias úteis</span>
                ) : (
                  <span>Horário não registrado</span>
                )}
              </div>
            </div>

            {/* Card Tempo / Duração */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1.5">
                  <Hourglass size={13} className="text-indigo-500" />
                  Tempo de Operação
                </span>
                <div className="font-black text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-snug">
                  {tempoExecucaoTexto}
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${tempoBadgeCor}`}>
                  {isConcluido ? 'Tempo Total Final' : isEmExecucao ? 'Contagem Ativa' : 'Estimativa PCP'}
                </span>
              </div>
            </div>

          </div>

          {/* 3. Observações Operacionais e Limpeza de Linha */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <FileText size={14} className="text-amber-500" />
                Observações da Guia
              </span>
              {guia.necessarioLimparLinha && (
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider ${
                  guia.tipoLimpezaQualidade === 'completa'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/50 animate-pulse'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/50'
                }`}>
                  <AlertTriangle size={12} />
                  {guia.tipoLimpezaQualidade === 'completa' ? 'Limpeza Completa' : 'Limpeza Padrão'}
                </span>
              )}
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans whitespace-pre-wrap">
              {guia.observacoes?.trim() ? (
                guia.observacoes.trim()
              ) : (
                <span className="text-slate-400 italic">Nenhuma observação informada para esta guia.</span>
              )}
            </div>
          </div>

          {/* 4. Metadados Gerais da Guia */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/50">
              <span className="text-[10px] text-slate-400 block font-medium">Data Envio</span>
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {guia.dataEnvio ? formatarDataBr(guia.dataEnvio, guia.numeroGuia) : 'Não informado'}
              </strong>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/50">
              <span className="text-[10px] text-slate-400 block font-medium">Certificado</span>
              <strong className="text-slate-800 dark:text-slate-200">
                {guia.certificado || 'Padrão'}
              </strong>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/50">
              <span className="text-[10px] text-slate-400 block font-medium">Aspecto (Qualidade)</span>
              {(() => {
                const estilo = obterAspectoBadgeStyle(guia.aspecto);
                if (estilo) {
                  return (
                    <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-black border mt-0.5 ${estilo.bg} ${estilo.text} ${estilo.border}`}>
                      {guia.aspecto}
                    </span>
                  );
                }
                return <span className="text-slate-400 italic font-medium">Não informado</span>;
              })()}
            </div>

            <div className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/50">
              <span className="text-[10px] text-slate-400 block font-medium">Cadastrada em</span>
              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 block truncate" title={guia.criadoEm}>
                {guia.criadoEm ? formatarDataBr(guia.criadoEm.slice(0, 10)) : '-'}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/50">
              <span className="text-[10px] text-slate-400 block font-medium">Última Atualização</span>
              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 block truncate" title={guia.atualizadoEm}>
                {guia.atualizadoEm ? formatarDataBr(guia.atualizadoEm.slice(0, 10)) : '-'}
              </span>
            </div>
          </div>

          {/* 5. Histórico de Eventos / Logs da Guia */}
          {guiaLogs.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <History size={14} className="text-indigo-500" />
                Histórico Operacional da Guia ({guiaLogs.length})
              </span>

              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1 custom-scrollbar">
                {guiaLogs.map(l => (
                  <div 
                    key={l.id} 
                    className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/70 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                        {l.titulo}
                      </span>
                      {l.detalhes && (
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                          {l.detalhes}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-[10px] text-slate-500 block">
                        {l.dataHora}
                      </span>
                      <span className="text-[9px] font-bold text-slate-400 block">
                        {l.usuario}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Rodapé com Ações (Editar, Excluir e Fechar) */}
        <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/70">
          <div className="flex items-center gap-2 flex-wrap">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(guia);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 border border-amber-300 dark:border-amber-700/80 transition-all cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-95"
                title="Editar dados da guia"
              >
                <Edit3 size={14} className="text-amber-600 dark:text-amber-400" />
                <span>Editar Guia</span>
              </button>
            )}

            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete(guia);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 border border-rose-300 dark:border-rose-800 transition-all cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-95"
                title="Excluir guia da fila"
              >
                <Trash2 size={14} className="text-rose-600 dark:text-rose-400" />
                <span>Excluir Guia</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-all cursor-pointer shadow-xs active:scale-95 ml-auto"
          >
            Fechar Detalhes
          </button>
        </div>
      </div>
    </div>
  );
};
