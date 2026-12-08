import React, { useState, useMemo, useEffect } from 'react';
import { GuiaRebeneficio, ProducaoApontamento } from '../types';
import { 
  calcularMediaProducao30DiasOficial,
  calcularMediaProducaoDiaria, 
  calcularMetricasApontamentos,
  calcularFilaAtualSacas, 
  calcularSimuladorNovoCliente, 
  calcularSimuladorConsultaGuia,
  formatarDataBr,
  formatarTempoDias,
  getHojeStr,
  somarDias,
  avancarDiasProdutivos,
  obterGuiasOrdenadasNaFila,
  calcularCronogramaFilaCompleta,
  calcularResumoSemanalCliente,
  normalizarNomeCliente,
  obterIntervalosSemanais,
  GuiaCronogramaItem,
  ResumoClienteSemanalResultado
} from '../calculations';
import { CalendarioFeriadosModal } from '../components/CalendarioFeriadosModal';
import { 
  Calculator, 
  TrendingUp, 
  Layers, 
  Calendar, 
  Search, 
  Clock, 
  ArrowRight, 
  UserCheck, 
  CheckCircle2, 
  PlayCircle, 
  HelpCircle,
  Sparkles,
  Zap,
  BarChart3,
  Copy,
  Check,
  Building2,
  CalendarDays,
  Filter
} from 'lucide-react';

interface PcpDashboardTabProps {
  guias: GuiaRebeneficio[];
  apontamentos?: ProducaoApontamento[];
  onNavigateToFila?: () => void;
  operacaoNome?: string;
  operacaoTipo?: 'RECEBIMENTO' | 'EXPEDICAO' | 'REBENEFICIO';
  subTipo?: 'MERCADO_INTERNO' | 'EXPORTACAO';
}

export const PcpDashboardTab: React.FC<PcpDashboardTabProps> = ({ 
  guias, 
  apontamentos = [], 
  onNavigateToFila,
  operacaoNome = 'Rebenefício',
  operacaoTipo,
  subTipo
}) => {
  const isExpedicao = operacaoNome === 'Expedição' || operacaoNome === 'Mercado Interno' || operacaoNome === 'Exportação' || operacaoTipo === 'EXPEDICAO';
  const isRecebimento = operacaoNome === 'Recebimento' || operacaoTipo === 'RECEBIMENTO';
  
  const nomeFila = isExpedicao 
    ? (operacaoNome === 'Mercado Interno' ? 'Fila de Expedição — Mercado Interno' : operacaoNome === 'Exportação' ? 'Fila de Expedição — Exportação' : 'Fila de Expedição')
    : isRecebimento 
      ? 'Fila de Recebimento' 
      : 'Fila de Maquinação';

  const labelTempoProcessamento = isExpedicao 
    ? 'Tempo de Expedição' 
    : isRecebimento 
      ? 'Tempo de Recebimento' 
      : 'Tempo de Maquinação';

  const labelTotalSemanaAnterior = isExpedicao 
    ? 'Total Expedido na Semana Anterior' 
    : isRecebimento 
      ? 'Total Recebido na Semana Anterior' 
      : 'Total Maquinado na Semana Anterior';

  const labelPrevisaoSemanaSeguinte = isExpedicao 
    ? 'Previsão de Expedição da Próxima Semana' 
    : isRecebimento 
      ? 'Previsão de Recebimento da Próxima Semana' 
      : 'Previsão de Maquinação da Próxima Semana';

  const labelGuiasProgramadas = isExpedicao 
    ? 'Guias com Embarque Programado na Próxima Semana' 
    : isRecebimento 
      ? 'Guias com Descarga Programada na Próxima Semana' 
      : 'Guias com Maquinação Programada na Próxima Semana';

  const labelSemApontamentoCliente = isExpedicao 
    ? 'Nenhum apontamento de expedição registrado no período para este cliente.' 
    : isRecebimento 
      ? 'Nenhum apontamento de recebimento registrado no período para este cliente.' 
      : 'Nenhum apontamento de maquinação registrado no período para este cliente.';

  const labelSemGuiaCliente = isExpedicao 
    ? 'Nenhuma guia deste cliente prevista para expedição no intervalo da próxima semana.' 
    : isRecebimento 
      ? 'Nenhuma guia deste cliente prevista para recebimento no intervalo da próxima semana.' 
      : 'Nenhuma guia deste cliente prevista para maquinação no intervalo da próxima semana.';

  // Controle de abertura do modal de visualização do calendário de feriados
  const [modalFeriadosAberto, setModalFeriadosAberto] = useState(false);

  // Média Oficial Calculada dos últimos 30 dias consolidando apontamentos e guias concluídas
  const dadosMediaOficial = useMemo(() => {
    return calcularMediaProducao30DiasOficial(apontamentos, 800, guias);
  }, [apontamentos, guias]);

  const producaoMediaOficial = dadosMediaOficial.mediaDiaria;

  // Fila Atual em Sacas
  const filaAtualSacas = useMemo(() => calcularFilaAtualSacas(guias), [guias]);
  const guiasAtivas = useMemo(() => obterGuiasOrdenadasNaFila(guias), [guias]);
  const guiasPendentes = useMemo(() => guias.filter(g => g.status === 'Pendente'), [guias]);
  const guiasEmExecucao = useMemo(() => guias.filter(g => g.status === 'Em execução'), [guias]);
  const sacasPendentes = useMemo(() => guiasPendentes.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0), [guiasPendentes]);
  const sacasEmExecucao = useMemo(() => guiasEmExecucao.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0), [guiasEmExecucao]);

  // Dias úteis para zerar fila atual
  const diasParaZerarFila = useMemo(() => {
    if (producaoMediaOficial <= 0) return 0;
    return Math.round((filaAtualSacas / producaoMediaOficial) * 10) / 10;
  }, [filaAtualSacas, producaoMediaOficial]);

  // Data em que a fila estará livre considerando estritamente dias úteis e feriados
  const dataFilaLivre = useMemo(() => {
    return avancarDiasProdutivos(getHojeStr(), diasParaZerarFila);
  }, [diasParaZerarFila]);

  // ----------------------------------------------------
  // SIMULADOR 1: NOVO CLIENTE / NOVO VOLUME
  // Inicia vazio / em branco conforme solicitação do usuário
  // ----------------------------------------------------
  const [sim1Sacas, setSim1Sacas] = useState<number | ''>('');

  const sim1Resultado = useMemo(() => {
    const sacasNum = typeof sim1Sacas === 'number' ? sim1Sacas : 0;
    return calcularSimuladorNovoCliente(sacasNum, guias, producaoMediaOficial);
  }, [sim1Sacas, guias, producaoMediaOficial]);

  // ----------------------------------------------------
  // SIMULADOR 2: CONSULTA DE GUIA NA FILA
  // Inicia estritamente vazio (nenhuma guia pré-selecionada).
  // Limpa a busca ao trocar de tela ou de sub-aba.
  // ----------------------------------------------------
  const [sim2GuiaTerm, setSim2GuiaTerm] = useState<string>('');

  useEffect(() => {
    const handleNavReset = () => {
      setSim2GuiaTerm('');
    };
    window.addEventListener('talos_navigation_change', handleNavReset);
    return () => {
      window.removeEventListener('talos_navigation_change', handleNavReset);
    };
  }, []);

  const sim2Resultado = useMemo(() => {
    if (!sim2GuiaTerm || !sim2GuiaTerm.trim()) {
      return null;
    }
    return calcularSimuladorConsultaGuia(sim2GuiaTerm.trim(), guias, producaoMediaOficial);
  }, [sim2GuiaTerm, guias, producaoMediaOficial]);

  // Estados de feedback de cópia rápida para e-mail
  const [copiadoSim1, setCopiadoSim1] = useState(false);
  const [copiadoSim2, setCopiadoSim2] = useState(false);

  const handleCopiarEmailSim1 = () => {
    if (typeof sim1Sacas !== 'number' || sim1Sacas <= 0) return;
    const textoMedia = dadosMediaOficial.temHistorico
      ? `Produção média diária real considerada: ${producaoMediaOficial.toLocaleString('pt-BR')} sc/dia em dias úteis de operação.`
      : `Capacidade nominal configurada para simulação: ${producaoMediaOficial.toLocaleString('pt-BR')} sc/dia em dias úteis (sem histórico de apontamentos nos últimos 30 dias).`;

    const texto = `Olá,

Com base na nossa programação atual da ${nomeFila}:

• Volume Simulado: ${sim1Sacas.toLocaleString('pt-BR')} sacas
• Fila Atual em Espera: ${sim1Resultado.filaAtualSacas.toLocaleString('pt-BR')} sacas (${String(sim1Resultado.diasAguardandoInicio).replace('.', ',')} dias úteis)
• Estimativa de Início: ${formatarDataBr(sim1Resultado.dataDisponivelInicio)}
• ${labelTempoProcessamento}: ${String(sim1Resultado.diasProcessamento).replace('.', ',')} dias úteis
• Previsão de Término: ${formatarDataBr(sim1Resultado.dataEstimadaTermino)} (prazo total de ${(sim1Resultado.diasAguardandoInicio + sim1Resultado.diasProcessamento).toFixed(1).replace('.', ',')} dias úteis)

${textoMedia}

Qualquer dúvida, estamos à disposição.
Atenciosamente,
Equipe PCP / Armazém CAPRI NEXUS`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(() => {
        setCopiadoSim1(true);
        setTimeout(() => setCopiadoSim1(false), 2500);
      }).catch(err => {
        console.error('Falha ao copiar:', err);
      });
    }
  };

  const handleCopiarEmailSim2 = () => {
    if (!sim2Resultado) return;
    const textoMedia = dadosMediaOficial.temHistorico
      ? `Produção média diária real considerada: ${producaoMediaOficial.toLocaleString('pt-BR')} sc/dia em dias úteis de operação.`
      : `Capacidade nominal configurada para simulação: ${producaoMediaOficial.toLocaleString('pt-BR')} sc/dia em dias úteis (sem histórico de apontamentos nos últimos 30 dias).`;

    const texto = `Olá,

Com base na nossa programação atual da ${nomeFila}:

• Guia: ${sim2Resultado.guia.numeroGuia}
• Depositante: ${sim2Resultado.guia.depositante}
• Volume: ${sim2Resultado.sacasDaGuia.toLocaleString('pt-BR')} sacas (${sim2Resultado.guia.status === 'Pausado' ? 'Pausada' : sim2Resultado.guia.status})
• Posição na Fila: ${sim2Resultado.posicaoFila}ª de ${sim2Resultado.totalGuiasNaFila} guias ativas (${sim2Resultado.sacasNaFrente.toLocaleString('pt-BR')} sacas à frente)
• Estimativa de Início: ${formatarDataBr(sim2Resultado.dataEstimadaInicio)} (${sim2Resultado.diasAteInicio.toFixed(1).replace('.', ',')} dias úteis de espera)
• Previsão de Término: ${formatarDataBr(sim2Resultado.dataEstimadaTermino)} (tempo total estimado de ${sim2Resultado.diasTotais.toFixed(1).replace('.', ',')} dias úteis)

${textoMedia}

Qualquer dúvida, estamos à disposição.
Atenciosamente,
Equipe PCP / Armazém CAPRI NEXUS`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(() => {
        setCopiadoSim2(true);
        setTimeout(() => setCopiadoSim2(false), 2500);
      }).catch(err => {
        console.error('Falha ao copiar:', err);
      });
    }
  };

  // ============================================================
  // ESTADOS E CÁLCULOS DO RESUMO OPERACIONAL POR CLIENTE (REQUISITO DE ÁUDIO)
  // ============================================================
  const [clienteSelecionado, setClienteSelecionado] = useState<string>('TODOS');
  const [abaResumoCliente, setAbaResumoCliente] = useState<'GERAL' | 'ANTERIOR' | 'SEGUINTE'>('GERAL');
  const [subAbaSemanaAnterior, setSubAbaSemanaAnterior] = useState<'GUIAS' | 'APONTAMENTOS'>('GUIAS');
  const [copiadoResumoCliente, setCopiadoResumoCliente] = useState(false);

  // Intervalos padrão automáticos da semana
  const intervalosPadrao = useMemo(() => obterIntervalosSemanais(), []);
  const [customInicioAnterior, setCustomInicioAnterior] = useState<string>('');
  const [customFimAnterior, setCustomFimAnterior] = useState<string>('');
  const [customInicioSeguinte, setCustomInicioSeguinte] = useState<string>('');
  const [customFimSeguinte, setCustomFimSeguinte] = useState<string>('');

  const efetivoInicioAnterior = customInicioAnterior || intervalosPadrao.semanaAnterior.inicio;
  const efetivoFimAnterior = customFimAnterior || intervalosPadrao.semanaAnterior.fim;
  const efetivoInicioSeguinte = customInicioSeguinte || intervalosPadrao.semanaSeguinte.inicio;
  const efetivoFimSeguinte = customFimSeguinte || intervalosPadrao.semanaSeguinte.fim;

  const temFiltroDatasCustomizado = Boolean(
    (customInicioAnterior && customInicioAnterior !== intervalosPadrao.semanaAnterior.inicio) ||
    (customFimAnterior && customFimAnterior !== intervalosPadrao.semanaAnterior.fim) ||
    (customInicioSeguinte && customInicioSeguinte !== intervalosPadrao.semanaSeguinte.inicio) ||
    (customFimSeguinte && customFimSeguinte !== intervalosPadrao.semanaSeguinte.fim)
  );

  const handleResetDatasSemanais = () => {
    setCustomInicioAnterior('');
    setCustomFimAnterior('');
    setCustomInicioSeguinte('');
    setCustomFimSeguinte('');
  };

  // Lista de Clientes distintos presentes nas guias e apontamentos (sempre padronizados)
  const clientesDisponiveis = useMemo(() => {
    const setClientes = new Set<string>();
    guias.forEach(g => {
      if (g.depositante && g.depositante.trim()) {
        const norm = normalizarNomeCliente(g.depositante);
        if (norm) setClientes.add(norm);
      }
    });
    apontamentos.forEach(a => {
      if (a.cliente && a.cliente.trim()) {
        const norm = normalizarNomeCliente(a.cliente);
        if (norm) setClientes.add(norm);
      }
      if (a.depositante && a.depositante.trim()) {
        const norm = normalizarNomeCliente(a.depositante);
        if (norm) setClientes.add(norm);
      }
    });
    return Array.from(setClientes).sort((a, b) => a.localeCompare(b));
  }, [guias, apontamentos]);

  // Cronograma Completo de TODAS as guias ativas na esteira (sem limitação às primeiras 5)
  const cronogramaFilaCompleta = useMemo(() => {
    return calcularCronogramaFilaCompleta(guias, producaoMediaOficial);
  }, [guias, producaoMediaOficial]);

  // Resumo Operacional Semanal do Cliente (com datas customizáveis pelo operador)
  const resumoCliente = useMemo(() => {
    return calcularResumoSemanalCliente(
      clienteSelecionado,
      guias,
      apontamentos,
      producaoMediaOficial,
      undefined,
      {
        semanaAnterior: { inicio: efetivoInicioAnterior, fim: efetivoFimAnterior },
        semanaSeguinte: { inicio: efetivoInicioSeguinte, fim: efetivoFimSeguinte }
      }
    );
  }, [
    clienteSelecionado,
    guias,
    apontamentos,
    producaoMediaOficial,
    efetivoInicioAnterior,
    efetivoFimAnterior,
    efetivoInicioSeguinte,
    efetivoFimSeguinte
  ]);

  const handleCopiarEmailCliente = () => {
    const nomeCliente = clienteSelecionado === 'TODOS' ? 'Prezado Cliente' : normalizarNomeCliente(clienteSelecionado);
    const { 
      intervaloSemanaAnterior, 
      intervaloSemanaSeguinte, 
      sacasSemanaAnterior, 
      guiasSemanaAnteriorCount, 
      guiasSemanaAnterior,
      sacasPrevistasSemanaSeguinte, 
      guiasProgramadasSemanaSeguinte, 
      dataEstimadaInicioCliente, 
      dataEstimadaTerminoCliente,
      totalSacasAtivasCliente,
      todasGuiasAtivasCliente
    } = resumoCliente;

    const txtGuiasAtendidas = guiasSemanaAnteriorCount === 1 ? '1 guia' : `${guiasSemanaAnteriorCount} guias`;
    const txtGuiasProgramadas = guiasProgramadasSemanaSeguinte.length === 1 ? '1 guia' : `${guiasProgramadasSemanaSeguinte.length} guias`;
    const txtGuiasAtivas = todasGuiasAtivasCliente.length === 1 ? '1 guia' : `${todasGuiasAtivasCliente.length} guias`;

    const formatarGuiaItemEmail = (item: typeof guiasSemanaAnterior[0]): string => {
      const stLower = (item.status || '').toLowerCase();
      const isConcluido = stLower.includes('conclu') || stLower.includes('finaliz');
      const isExecucao = stLower.includes('exec');
      const statusLabel = isConcluido ? 'Concluída' : isExecucao ? 'Em execução' : (item.status || 'Pendente');

      const volumeLabel = item.sacasNoPeriodo > 0 
        ? `${item.sacasNoPeriodo.toLocaleString('pt-BR')} sc no período`
        : 'Sem apontamentos no período';

      const dataTerminoTexto = item.dataTerminoReal 
        ? `Término: ${formatarDataBr(item.dataTerminoReal)}`
        : isConcluido 
        ? 'Concluída' 
        : 'Em andamento';

      const dataLabel = `Início: ${formatarDataBr(item.dataInicioRealOuCalculada)} • ${dataTerminoTexto}`;

      return `    • #${item.guia.ordem || 1} [${item.guia.numeroGuia}] — ${statusLabel} | ${volumeLabel} (${dataLabel})`;
    };

    let texto = '';

    if (abaResumoCliente === 'ANTERIOR') {
      texto = `Olá, equipe ${nomeCliente},

Segue o resumo operacional do período realizado no armazém:

• REALIZADO NO PERÍODO (${intervaloSemanaAnterior.label}):
  - ${isExpedicao ? 'Volume Expedido' : isRecebimento ? 'Volume Recebido' : 'Volume Maquinado'}: ${sacasSemanaAnterior.toLocaleString('pt-BR')} sacas
  - Apontamentos Registrados no Período: ${resumoCliente.apontamentosSemanaAnterior.length === 0 ? 'Nenhum apontamento registrado no período' : `${resumoCliente.apontamentosSemanaAnterior.length} registro(s)`}
  - Guias no Período (${guiasSemanaAnteriorCount}):
${guiasSemanaAnterior.length > 0 ? guiasSemanaAnterior.map(formatarGuiaItemEmail).join('\n') : '    • Nenhuma guia no período'}`;

      if (todasGuiasAtivasCliente.length > 0) {
        texto += `\n\n• POSIÇÃO GERAL DA CONTA NA FILA ATIVA:
  - Total em Fila: ${totalSacasAtivasCliente.toLocaleString('pt-BR')} sacas (${txtGuiasAtivas})
  - Estimativa de Início: ${dataEstimadaInicioCliente ? formatarDataBr(dataEstimadaInicioCliente) : '-'}
  - Previsão de Conclusão: ${dataEstimadaTerminoCliente ? formatarDataBr(dataEstimadaTerminoCliente) : '-'}`;
      }

      texto += `\n\nProdução média diária considerada: ${producaoMediaOficial.toLocaleString('pt-BR')} sc/dia útil (dias úteis de operação, considerando feriados).

Qualquer dúvida, estamos à inteira disposição.
Atenciosamente,
Equipe PCP / Armazém Caprinexus`;
    } else if (abaResumoCliente === 'SEGUINTE') {
      texto = `Olá, equipe ${nomeCliente},

Segue a previsão operacional da sua programação no armazém:

• PREVISÃO PARA A PRÓXIMA SEMANA (${intervaloSemanaSeguinte.label}):
  - ${isExpedicao ? 'Volume Previsto para Embarque' : isRecebimento ? 'Volume Previsto para Descarga' : 'Volume Previsto para Maquinação'}: ${sacasPrevistasSemanaSeguinte.toLocaleString('pt-BR')} sacas
  - Guias Programadas no Período (${guiasProgramadasSemanaSeguinte.length}):
${guiasProgramadasSemanaSeguinte.length > 0 ? guiasProgramadasSemanaSeguinte.map(g => `    • #${g.posicao} [${g.guia.numeroGuia}] — ${g.sacas.toLocaleString('pt-BR')} sc (${formatarDataBr(g.dataInicio)} → ${formatarDataBr(g.dataTermino)})`).join('\n') : '    • Nenhuma guia na esteira imediata da semana'}

• POSIÇÃO GERAL DA CONTA NA FILA ATIVA:
  - Total em Fila: ${totalSacasAtivasCliente.toLocaleString('pt-BR')} sacas (${txtGuiasAtivas})
  - Estimativa de Início: ${dataEstimadaInicioCliente ? formatarDataBr(dataEstimadaInicioCliente) : '-'}
  - Previsão de Conclusão: ${dataEstimadaTerminoCliente ? formatarDataBr(dataEstimadaTerminoCliente) : '-'}

Produção média diária considerada: ${producaoMediaOficial.toLocaleString('pt-BR')} sc/dia útil (dias úteis de operação, considerando feriados).

Qualquer dúvida, estamos à inteira disposição.
Atenciosamente,
Equipe PCP / Armazém Caprinexus`;
    } else {
      texto = `Olá, equipe ${nomeCliente},

Segue o resumo operacional da sua programação no armazém:

• REALIZADO NA SEMANA ANTERIOR (${intervaloSemanaAnterior.label}):
  - ${isExpedicao ? 'Volume Expedido' : isRecebimento ? 'Volume Recebido' : 'Volume Maquinado'}: ${sacasSemanaAnterior.toLocaleString('pt-BR')} sacas
  - Apontamentos Registrados no Período: ${resumoCliente.apontamentosSemanaAnterior.length === 0 ? 'Nenhum apontamento registrado no período' : `${resumoCliente.apontamentosSemanaAnterior.length} registro(s)`}
  - Guias no Período (${guiasSemanaAnteriorCount}):
${guiasSemanaAnterior.length > 0 ? guiasSemanaAnterior.map(formatarGuiaItemEmail).join('\n') : '    • Nenhuma guia no período'}

• PREVISÃO PARA A PRÓXIMA SEMANA (${intervaloSemanaSeguinte.label}):
  - ${isExpedicao ? 'Volume Previsto para Embarque' : isRecebimento ? 'Volume Previsto para Descarga' : 'Volume Previsto para Maquinação'}: ${sacasPrevistasSemanaSeguinte.toLocaleString('pt-BR')} sacas
  - Guias Programadas no Período (${guiasProgramadasSemanaSeguinte.length}):
${guiasProgramadasSemanaSeguinte.length > 0 ? guiasProgramadasSemanaSeguinte.map(g => `    • #${g.posicao} [${g.guia.numeroGuia}] — ${g.sacas.toLocaleString('pt-BR')} sc (${formatarDataBr(g.dataInicio)} → ${formatarDataBr(g.dataTermino)})`).join('\n') : '    • Nenhuma guia na esteira imediata da semana'}`;

      if (todasGuiasAtivasCliente.length > 0) {
        texto += `\n\n• POSIÇÃO GERAL DA CONTA NA FILA ATIVA:
  - Total em Fila: ${totalSacasAtivasCliente.toLocaleString('pt-BR')} sacas (${txtGuiasAtivas})
  - Estimativa de Início: ${dataEstimadaInicioCliente ? formatarDataBr(dataEstimadaInicioCliente) : '-'}
  - Previsão de Conclusão: ${dataEstimadaTerminoCliente ? formatarDataBr(dataEstimadaTerminoCliente) : '-'}`;
      }

      texto += `\n\nProdução média diária considerada: ${producaoMediaOficial.toLocaleString('pt-BR')} sc/dia útil (dias úteis de operação, considerando feriados).

Qualquer dúvida, estamos à inteira disposição.
Atenciosamente,
Equipe PCP / Armazém Caprinexus`;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(() => {
        setCopiadoResumoCliente(true);
        setTimeout(() => setCopiadoResumoCliente(false), 2500);
      }).catch(err => {
        console.error('Falha ao copiar:', err);
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. INDICADORES GERAIS — 4 CARDS PRINCIPAIS COM MAIOR ÊNFASE VISUAL E ACABAMENTOS DIFERENCIADOS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Produção Média Diária */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-amber-500/30 dark:border-amber-500/25 shadow-md shadow-amber-500/5 relative overflow-hidden flex flex-col justify-between min-h-[200px] transition-all duration-300 hover:border-amber-500/50 bg-gradient-to-br from-amber-500/[0.04] via-transparent to-transparent">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs sm:text-sm font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                PRODUÇÃO MÉDIA DIÁRIA
              </span>
              <span className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                <TrendingUp size={18} />
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <div className="text-3xl sm:text-4xl lg:text-4xl xl:text-5xl font-black text-slate-900 dark:text-slate-50 font-mono tracking-tight leading-none">
                {producaoMediaOficial.toLocaleString('pt-BR')}
              </div>
              <span className="text-xs sm:text-sm font-bold text-amber-600 dark:text-amber-400 font-sans">
                sc / dia produtivo
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Sacas produzidas:</span>
              <strong className="font-mono text-slate-900 dark:text-slate-200 font-bold">
                {dadosMediaOficial.totalSacas30Dias.toLocaleString('pt-BR')} sc ({dadosMediaOficial.diasComProducao} {dadosMediaOficial.diasComProducao === 1 ? 'dia produtivo' : 'dias produtivos'})
              </strong>
            </div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Base 30 dias corridos:</span>
              <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                {dadosMediaOficial.media30DiasCorridos.toLocaleString('pt-BR')} sc/dia
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
              <span>Período:</span>
              <span className="font-mono font-semibold">
                {formatarDataBr(dadosMediaOficial.intervaloDatas.inicio)} a {formatarDataBr(dadosMediaOficial.intervaloDatas.fim)}
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Fila de Espera */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-orange-500/30 dark:border-orange-500/25 shadow-md shadow-orange-500/5 relative overflow-hidden flex flex-col justify-between min-h-[200px] transition-all duration-300 hover:border-orange-500/50 bg-gradient-to-br from-orange-500/[0.04] via-transparent to-transparent">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs sm:text-sm font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                FILA DE ESPERA
              </span>
              <span className="p-2 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 shrink-0">
                <Layers size={18} />
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <div className="text-3xl sm:text-4xl lg:text-4xl xl:text-5xl font-black text-orange-600 dark:text-orange-400 font-mono tracking-tight leading-none">
                {filaAtualSacas.toLocaleString('pt-BR')}
              </div>
              <span className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 font-sans">
                sacas aguardando
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs space-y-1.5">
            <div className="text-slate-500 dark:text-slate-400 text-[11px]">
              Soma de Status: <strong className="text-slate-700 dark:text-slate-300">Pendente</strong> + <strong className="text-slate-700 dark:text-slate-300">Em execução</strong>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Pendentes:</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {sacasPendentes.toLocaleString('pt-BR')} sc ({guiasPendentes.length} {guiasPendentes.length === 1 ? 'guia' : 'guias'})
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Em execução:</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {sacasEmExecucao.toLocaleString('pt-BR')} sc ({guiasEmExecucao.length} {guiasEmExecucao.length === 1 ? 'guia' : 'guias'})
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Capacidade Comprometida */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-500/30 dark:border-indigo-500/25 shadow-md shadow-indigo-500/5 relative overflow-hidden flex flex-col justify-between min-h-[200px] transition-all duration-300 hover:border-indigo-500/50 bg-gradient-to-br from-indigo-500/[0.04] via-transparent to-transparent">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs sm:text-sm font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                CAPACIDADE COMPROMETIDA
              </span>
              <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 shrink-0">
                <Clock size={18} />
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <div className="text-3xl sm:text-4xl lg:text-4xl xl:text-5xl font-black text-indigo-600 dark:text-indigo-400 font-mono tracking-tight leading-none">
                {diasParaZerarFila}
              </div>
              <span className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 font-sans">
                dias de operação
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs space-y-1.5">
            <div className="text-indigo-600 dark:text-indigo-400 font-semibold flex items-center justify-between">
              <span>Liberação prevista:</span>
              <strong className="font-mono text-indigo-700 dark:text-indigo-300">{formatarDataBr(dataFilaLivre)}</strong>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Previsão de término:</span>
              <span className="text-slate-700 dark:text-slate-300 font-medium">Livre a partir de {formatarDataBr(dataFilaLivre)}</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
              <span>Ritmo médio diário:</span>
              <span className="font-mono font-semibold">{producaoMediaOficial.toLocaleString('pt-BR')} sc/dia</span>
            </div>
          </div>
        </div>

        {/* Card 4: Data de Hoje */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-500/30 dark:border-emerald-500/25 shadow-md shadow-emerald-500/5 relative overflow-hidden flex flex-col justify-between min-h-[200px] transition-all duration-300 hover:border-emerald-500/50 bg-gradient-to-br from-emerald-500/[0.04] via-transparent to-transparent">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs sm:text-sm font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                DATA DE HOJE
              </span>
              <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                <Calendar size={18} />
              </span>
            </div>
            <div className="mt-1">
              <div className="text-2xl sm:text-3xl lg:text-3xl xl:text-4xl font-black text-slate-900 dark:text-slate-100 font-mono tracking-tight leading-none">
                {formatarDataBr(getHojeStr())}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Fila aguardando:</span>
              <strong className="font-mono text-slate-900 dark:text-slate-200">
                {guiasPendentes.length} {guiasPendentes.length === 1 ? 'guia' : 'guias'}
              </strong>
            </div>
            <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
              <span className="flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span>Em execução agora:</span>
              </span>
              <strong className="font-mono">
                {guiasEmExecucao.length} {guiasEmExecucao.length === 1 ? 'ativa' : 'ativas'}
              </strong>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
              <span>Total de guias na esteira:</span>
              <span className="font-mono font-semibold">{guiasAtivas.length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. OS DOIS SIMULADORES EM DESTAQUE COM CÁLCULO EM DIAS ÚTEIS */}
      <div className="space-y-3">
        {/* Barra de Status do Calendário Produtivo com Botão para Visualização Oficial de Feriados */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300/50 font-bold text-[11px]">
              <CheckCircle2 size={12} />
              Cálculo em Dias Úteis Ativo
            </span>
            <span className="text-slate-600 dark:text-slate-400 font-medium">
              Simulações consideram produção de segunda a sexta, desconsiderando fins de semana e feriados oficiais.
            </span>
          </div>

          <button
            type="button"
            onClick={() => setModalFeriadosAberto(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200/80 dark:border-amber-800/60 transition-colors cursor-pointer shrink-0"
          >
            <Calendar size={13} />
            Consultar Calendário de Feriados
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 w-full min-w-0 items-start">
        {/* ============================================================ */}
        {/* SIMULADOR 1 — NOVO CLIENTE / ENTRADA DE LOTE */}
        {/* ============================================================ */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col justify-between w-full min-w-0 max-w-full overflow-hidden h-[595px] min-h-[595px] max-h-[595px]">
          {/* Cabeçalho Padronizado e Centralizado */}
          <div className="h-[76px] min-h-[76px] max-h-[76px] flex flex-col items-center justify-center text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                <Calculator size={18} />
              </span>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-wide text-amber-600 dark:text-amber-400 text-center">
                SIMULADOR 1 • NOVO CLIENTE / ENTRADA DE LOTE
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1">
              Calcule a data de início e término estimado com base na fila atual e dias úteis.
            </p>
          </div>

          {/* Input Volume com Formatação Numérica Brasileira Automática */}
          <div className="space-y-2 h-[96px] min-h-[96px] max-h-[96px] flex flex-col justify-between my-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider">
                Quantidade de Sacas a Enviar
              </label>
              {typeof sim1Sacas === 'number' && sim1Sacas > 0 && (
                <button
                  type="button"
                  onClick={handleCopiarEmailSim1}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 transition-all cursor-pointer shadow-xs active:scale-95"
                  title="Copiar texto formal da previsão para resposta de e-mail"
                >
                  {copiadoSim1 ? <Check size={12} className="text-emerald-500 stroke-[3]" /> : <Copy size={12} />}
                  <span>{copiadoSim1 ? 'Copiado para E-mail!' : 'Copiar p/ E-mail'}</span>
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={sim1Sacas === '' ? '' : Number(sim1Sacas).toLocaleString('pt-BR')}
                onChange={e => {
                  const val = e.target.value;
                  const digits = val.replace(/\D/g, '');
                  if (!digits) {
                    setSim1Sacas('');
                  } else {
                    setSim1Sacas(Math.min(10000000, parseInt(digits, 10)));
                  }
                }}
                placeholder="0"
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 dark:focus:border-amber-500 rounded-xl text-lg font-mono font-black text-slate-900 dark:text-slate-100 outline-none transition-all"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400 tracking-wider">
                SACAS
              </span>
            </div>

            {/* Botões de Atalho Rápido */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Atalhos:</span>
              {[500, 1000, 1500, 2000, 3000].map(val => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setSim1Sacas(val)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono transition-colors cursor-pointer ${
                    sim1Sacas === val
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  +{val.toLocaleString('pt-BR')}
                </button>
              ))}
              {sim1Sacas !== '' && sim1Sacas > 0 && (
                <button
                  type="button"
                  onClick={() => setSim1Sacas('')}
                  className="px-2 py-1 rounded-lg text-[10px] font-bold text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          {/* Resultados do Simulador 1 com Altura Fixa Reservada */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 space-y-3 flex flex-col justify-between h-[340px] min-h-[340px] max-h-[340px] overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs">
              {/* Data Início */}
              <div className="p-3 sm:p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-amber-200/60 dark:border-amber-900/40 shadow-xs flex flex-col justify-between">
                <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  Data Disponível para Iniciar
                </span>
                <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 font-mono leading-none my-1">
                  {formatarDataBr(sim1Resultado.dataDisponivelInicio)}
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  (após {String(sim1Resultado.diasAguardandoInicio).replace('.', ',')} {sim1Resultado.diasAguardandoInicio <= 1 ? 'dia útil' : 'dias úteis'} de fila)
                </span>
              </div>

              {/* Tempo de Processamento */}
              <div className="p-3 sm:p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-amber-200/60 dark:border-amber-900/40 shadow-xs flex flex-col justify-between">
                <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  {labelTempoProcessamento}
                </span>
                <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 font-mono leading-none my-1">
                  {typeof sim1Sacas === 'number' && sim1Sacas > 0 ? `${String(sim1Resultado.diasProcessamento).replace('.', ',')} ${sim1Resultado.diasProcessamento <= 1 ? 'dia útil' : 'dias úteis'}` : '-'}
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {typeof sim1Sacas === 'number' && sim1Sacas > 0
                    ? `(${sim1Sacas.toLocaleString('pt-BR')} sc ÷ ${producaoMediaOficial} sc/dia útil)`
                    : 'Aguardando volume'}
                </span>
              </div>
            </div>

            {/* Metadados Homologados de Dias Úteis e Feriados */}
            <div className="flex items-center justify-between text-[11px] text-amber-900/80 dark:text-amber-200/90 font-medium px-2.5 py-1.5 bg-white/80 dark:bg-slate-900/80 rounded-lg border border-amber-300/60 dark:border-amber-900/50">
              <span className="flex items-center gap-1">
                <span>{dadosMediaOficial.temHistorico ? 'Média histórica:' : 'Capacidade nominal:'}</span>
                <strong className="font-mono font-bold text-amber-700 dark:text-amber-400">{producaoMediaOficial.toLocaleString('pt-BR')} sc/dia</strong>
                {!dadosMediaOficial.temHistorico && (
                  <span className="text-[10px] text-amber-600/80 dark:text-amber-400/80 font-normal">(padrão simulação)</span>
                )}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <span>Calendário:</span>
                <strong className="font-bold text-slate-700 dark:text-slate-300">Dias úteis</strong>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <span>Feriados:</span>
                <strong className="font-bold text-emerald-600 dark:text-emerald-400">Considerados</strong>
              </span>
            </div>

            {/* Data Estimada de Término & Prazo Total */}
            <div className="p-4 bg-gradient-to-r from-amber-600 to-amber-700 rounded-xl text-white shadow-md shadow-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs uppercase font-black tracking-wider text-amber-100 block mb-1">
                  Data Estimada de Término
                </span>
                <div className="text-2xl sm:text-3xl font-black font-mono leading-none">
                  {typeof sim1Sacas === 'number' && sim1Sacas > 0 
                    ? formatarDataBr(sim1Resultado.dataEstimadaTermino)
                    : '-'}
                </div>
              </div>
              <div className="text-left sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-white/20">
                <div className="text-xs uppercase font-black tracking-wider text-amber-100">Prazo Total:</div>
                <div className="font-mono text-xl sm:text-2xl font-black text-white leading-tight">
                  {typeof sim1Sacas === 'number' && sim1Sacas > 0
                    ? `${(sim1Resultado.diasAguardandoInicio + sim1Resultado.diasProcessamento).toFixed(1).replace('.', ',')} dias úteis`
                    : '-'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* SIMULADOR 2 — CONSULTA DE GUIA NA FILA */}
        {/* ============================================================ */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col justify-between w-full min-w-0 max-w-full overflow-hidden h-[595px] min-h-[595px] max-h-[595px]">
          {/* Cabeçalho Padronizado e Centralizado */}
          <div className="h-[76px] min-h-[76px] max-h-[76px] flex flex-col items-center justify-center text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <span className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
                <Search size={18} />
              </span>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-wide text-indigo-600 dark:text-indigo-400 text-center">
                SIMULADOR 2 • CONSULTA DE GUIA NA FILA
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1">
              Localize uma guia e acompanhe o volume à frente e a previsão em dias úteis.
            </p>
          </div>

          {/* Input Número da Guia com Seleção Rápida */}
          <div className="space-y-2 min-w-0 h-[96px] min-h-[96px] max-h-[96px] flex flex-col justify-between my-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider">
                Número da Guia a Consultar
              </label>
              {sim2Resultado && (
                <button
                  type="button"
                  onClick={handleCopiarEmailSim2}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 transition-all cursor-pointer shadow-xs active:scale-95"
                  title="Copiar texto formal da previsão para resposta de e-mail"
                >
                  {copiadoSim2 ? <Check size={12} className="text-emerald-500 stroke-[3]" /> : <Copy size={12} />}
                  <span>{copiadoSim2 ? 'Copiado para o E-mail!' : 'Copiar p/ E-mail'}</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full min-w-0">
              <div className="relative min-w-0">
                <input
                  type="text"
                  value={sim2GuiaTerm}
                  onChange={e => setSim2GuiaTerm(e.target.value)}
                  placeholder="Digite o número da guia..."
                  className="w-full px-3 sm:px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-indigo-500/40 focus:border-indigo-500 rounded-xl text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-slate-100 outline-none truncate pr-8"
                />
                {sim2GuiaTerm && (
                  <button
                    type="button"
                    onClick={() => setSim2GuiaTerm('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-lg text-xs font-bold text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    title="Limpar consulta"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="relative min-w-0">
                <select
                  value={sim2GuiaTerm}
                  onChange={e => setSim2GuiaTerm(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 outline-none cursor-pointer truncate"
                >
                  <option value="">Selecione Guia Ativa...</option>
                  {guiasAtivas.map((g, idx) => {
                    const statusLabel = g.status === 'Pausado' ? 'Pausada' : g.status;
                    return (
                      <option key={g.id} value={g.numeroGuia}>
                        #{idx + 1} [{g.numeroGuia}] • {statusLabel} • {g.depositante}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Linha de status auxiliar para estabilizar alinhamento com atalhos de sacas */}
            <div className="flex items-center gap-1.5 pt-0.5 text-[10px] text-slate-400 font-medium">
              <span>Fila ativa no momento:</span>
              <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{guiasAtivas.length} guias disponíveis para consulta</span>
            </div>
          </div>

          {/* Resultado da Consulta da Guia com Espaço Fixo Reservado de 340px */}
          {sim2Resultado ? (
            <div className="p-3.5 sm:p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-900/50 flex flex-col justify-between h-[340px] min-h-[340px] max-h-[340px] overflow-hidden">
              {/* Dados da Guia */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2 sm:p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 col-span-2 min-w-0">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Depositante</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 truncate block text-sm">
                    {sim2Resultado.guia.depositante}
                  </span>
                </div>

                <div className="p-2 sm:p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Qtd Sacas</span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-sm">
                    {sim2Resultado.sacasDaGuia.toLocaleString('pt-BR')} sc
                  </span>
                </div>

                <div className="p-2 sm:p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Status</span>
                  <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    sim2Resultado.guia.status === 'Em execução'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                      : sim2Resultado.guia.status === 'Pausado'
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400 border border-amber-300 dark:border-amber-700'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}>
                    {sim2Resultado.guia.status === 'Pausado' ? '● Pausada' : sim2Resultado.guia.status}
                  </span>
                </div>
              </div>

              {/* Sacas na Frente & Posição */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 text-xs">
                <div className="p-2.5 sm:p-3 bg-white dark:bg-slate-900 rounded-lg border border-indigo-200/60 dark:border-indigo-900/40 flex flex-col justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">
                    Posição na Fila
                  </span>
                  <div className="text-base sm:text-lg font-black text-indigo-700 dark:text-indigo-300 font-mono">
                    {`${sim2Resultado.posicaoFila}ª de ${sim2Resultado.totalGuiasNaFila} guias ativas`}
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Data de Envio: {formatarDataBr(sim2Resultado.guia.dataEnvio)}
                  </span>
                </div>

                <div className="p-2.5 sm:p-3 bg-white dark:bg-slate-900 rounded-lg border border-indigo-200/60 dark:border-indigo-900/40 flex flex-col justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">
                    Sacas na Frente na Fila
                  </span>
                  <div className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 font-mono">
                    {sim2Resultado.sacasNaFrente.toLocaleString('pt-BR')} sacas
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">
                    ({sim2Resultado.diasAteInicio.toFixed(1).replace('.', ',')} dias úteis de espera na fila)
                  </span>
                </div>
              </div>

              {/* Metadados Homologados de Dias Úteis e Feriados (Requisito 11) */}
              <div className="flex items-center justify-between text-[11px] text-indigo-900/80 dark:text-indigo-200/90 font-medium px-2.5 py-1.5 bg-white/80 dark:bg-slate-900/80 rounded-lg border border-indigo-300/60 dark:border-indigo-900/50">
                <span className="flex items-center gap-1">
                  <span>Produção média:</span>
                  <strong className="font-mono font-bold text-indigo-700 dark:text-indigo-400">{producaoMediaOficial.toLocaleString('pt-BR')} sc/dia</strong>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <span>Calendário:</span>
                  <strong className="font-bold text-slate-700 dark:text-slate-300">Dias úteis</strong>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <span>Feriados:</span>
                  <strong className="font-bold text-emerald-600 dark:text-emerald-400">Considerados</strong>
                </span>
              </div>

              {/* Previsão de Início, Término e Prazo da Guia */}
              <div className="p-3 sm:p-3.5 bg-gradient-to-r from-indigo-600 via-indigo-700 to-indigo-800 rounded-xl text-white shadow-md shadow-indigo-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="grid grid-cols-2 gap-3 sm:gap-4 flex-1 min-w-0">
                  {/* Estimativa de Início */}
                  <div className="min-w-0">
                    <span className="text-[10px] sm:text-xs uppercase font-black tracking-wider text-indigo-200 block mb-0.5 truncate">
                      Estimativa de Início
                    </span>
                    <div className="text-lg sm:text-2xl font-black font-mono leading-none text-white">
                      {formatarDataBr(sim2Resultado.dataEstimadaInicio)}
                    </div>
                    <span className="text-[10px] text-indigo-200/90 block mt-1 truncate">
                      (espera útil: {sim2Resultado.diasAteInicio.toFixed(1).replace('.', ',')} d)
                    </span>
                  </div>

                  {/* Previsão de Término */}
                  <div className="min-w-0 border-l border-white/20 pl-3 sm:pl-4">
                    <span className="text-[10px] sm:text-xs uppercase font-black tracking-wider text-emerald-200 block mb-0.5 truncate">
                      Previsão de Término
                    </span>
                    <div className="text-lg sm:text-2xl font-black font-mono leading-none text-emerald-300">
                      {formatarDataBr(sim2Resultado.dataEstimadaTermino)}
                    </div>
                    <span className="text-[10px] text-emerald-100/90 block mt-1 truncate">
                      (processamento: {sim2Resultado.diasProcessamento.toFixed(1).replace('.', ',')} d)
                    </span>
                  </div>
                </div>

                {/* Prazo Total */}
                <div className="text-left sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 sm:border-l sm:border-white/20 sm:pl-3 shrink-0">
                  <div className="text-[11px] sm:text-xs uppercase font-black tracking-wider text-indigo-100">Prazo Total:</div>
                  <div className="font-mono text-lg sm:text-2xl font-black text-white leading-tight">
                    {sim2Resultado.diasTotais.toFixed(1).replace('.', ',')} dias úteis
                  </div>
                  <div className="text-[10px] opacity-80 mt-0.5">
                    (espera útil + processo)
                  </div>
                </div>
              </div>
            </div>
          ) : !sim2GuiaTerm || !sim2GuiaTerm.trim() ? (
            <div className="p-5 text-center bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 flex flex-col items-center justify-between h-[340px] min-h-[340px] max-h-[340px] overflow-hidden">
              <div className="flex flex-col items-center justify-center my-auto">
                <div className="p-3 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 mb-2.5 shadow-xs">
                  <Search size={24} />
                </div>
                <h4 className="text-sm font-black text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                  Nenhuma guia selecionada para consulta
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm leading-relaxed">
                  Digite o número ou selecione uma guia ativa na lista acima para visualizar o depositante, quantidade de sacas, posição na fila e previsão em dias úteis.
                </p>
              </div>

              <div className="w-full flex items-center justify-between text-[11px] text-indigo-900/80 dark:text-indigo-200/90 font-medium px-2.5 py-1.5 bg-white/80 dark:bg-slate-900/80 rounded-lg border border-indigo-300/60 dark:border-indigo-900/50">
                <span className="flex items-center gap-1">
                  <span>Produção média:</span>
                  <strong className="font-mono font-bold text-indigo-700 dark:text-indigo-400">{producaoMediaOficial.toLocaleString('pt-BR')} sc/dia</strong>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <span>Calendário:</span>
                  <strong className="font-bold text-slate-700 dark:text-slate-300">Dias úteis</strong>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <span>Feriados:</span>
                  <strong className="font-bold text-emerald-600 dark:text-emerald-400">Considerados</strong>
                </span>
              </div>
            </div>
          ) : (
            <div className="p-5 text-center bg-rose-50/40 dark:bg-rose-950/20 rounded-xl border border-dashed border-rose-300 dark:border-rose-900/50 text-slate-500 dark:text-slate-400 flex flex-col items-center justify-between h-[340px] min-h-[340px] max-h-[340px] overflow-hidden">
              <div className="flex flex-col items-center justify-center my-auto">
                <div className="p-3 rounded-full bg-rose-500/10 text-rose-500 mb-2 shadow-xs">
                  <Search size={24} />
                </div>
                <h4 className="text-sm font-black text-rose-600 dark:text-rose-400 uppercase tracking-wide">
                  Guia "{sim2GuiaTerm}" não encontrada na fila ativa
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm leading-relaxed">
                  A consulta exibe apenas guias ativas (Em execução, Pendente e Pausada). Verifique o número digitado ou selecione na lista suspensa.
                </p>
                <button
                  type="button"
                  onClick={() => setSim2GuiaTerm('')}
                  className="mt-3 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  Limpar busca
                </button>
              </div>

              <div className="w-full flex items-center justify-between text-[11px] text-rose-900/80 dark:text-rose-200/90 font-medium px-2.5 py-1.5 bg-white/80 dark:bg-slate-900/80 rounded-lg border border-rose-300/60 dark:border-rose-900/50">
                <span>Calendário: <strong>Dias úteis</strong></span>
                <span>•</span>
                <span>Feriados: <strong>Considerados</strong></span>
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* 3. PROGRAMAÇÃO DA FILA E RESUMO OPERACIONAL POR CLIENTE (GRID 2 COLUNAS DE MESMA ALTURA) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-stretch">
        {/* ============================================================ */}
        {/* CARD 1 (ESQUERDA): SEQUÊNCIA PROGRAMADA DA FILA COM SCROLL TOTAL */}
        {/* ============================================================ */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col justify-between w-full min-w-0 max-w-full overflow-hidden h-[595px] min-h-[595px] max-h-[595px]">
          {/* Cabeçalho Padronizado e Alinhado aos Simuladores */}
          <div className="h-[76px] min-h-[76px] max-h-[76px] flex flex-col justify-center">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                  <BarChart3 size={18} />
                </span>
                <h3 className="text-base sm:text-lg font-black uppercase tracking-wide text-amber-600 dark:text-amber-400 truncate">
                  SEQUÊNCIA PROGRAMADA DA FILA
                </h3>
              </div>
              {onNavigateToFila && (
                <button
                  type="button"
                  onClick={onNavigateToFila}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 shadow-xs active:scale-95"
                  title="Abrir aba de Fila Completa"
                >
                  <span>Ver Fila</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
              Esteira ativa completa com scroll • {cronogramaFilaCompleta.length} guias ({filaAtualSacas.toLocaleString('pt-BR')} sacas)
            </p>
          </div>

          {/* Sub-cabeçalho de Status e Ordenação com Altura Fixa (96px) */}
          <div className="h-[96px] min-h-[96px] max-h-[96px] flex flex-col justify-between my-2">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 sm:p-2.5 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 rounded-xl flex items-center justify-between">
                <div className="min-w-0">
                  <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">
                    Em Execução
                  </span>
                  <span className="text-xs sm:text-sm font-bold font-mono text-emerald-800 dark:text-emerald-300">
                    {guiasEmExecucao.length} {guiasEmExecucao.length === 1 ? 'guia' : 'guias'}
                  </span>
                </div>
                <span className="font-mono text-xs font-black text-emerald-700 dark:text-emerald-400">
                  {sacasEmExecucao.toLocaleString('pt-BR')} sc
                </span>
              </div>

              <div className="p-2 sm:p-2.5 bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 rounded-xl flex items-center justify-between">
                <div className="min-w-0">
                  <span className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-wider block">
                    Aguardando Fila
                  </span>
                  <span className="text-xs sm:text-sm font-bold font-mono text-amber-800 dark:text-amber-300">
                    {guiasPendentes.length} {guiasPendentes.length === 1 ? 'guia' : 'guias'}
                  </span>
                </div>
                <span className="font-mono text-xs font-black text-amber-700 dark:text-amber-400">
                  {sacasPendentes.toLocaleString('pt-BR')} sc
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium px-1 pt-1">
              <span>Sequência por prioridade (#1 a #{cronogramaFilaCompleta.length})</span>
              <span className="font-mono font-bold text-amber-600 dark:text-amber-400">Role para navegar</span>
            </div>
          </div>

          {/* Lista com SCROLL VERTICAL TOTAL de TODAS as Guias (Altura Reservada: 340px) */}
          <div className="p-2 sm:p-2.5 rounded-xl bg-slate-50/60 dark:bg-slate-800/30 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between h-[340px] min-h-[340px] max-h-[340px] overflow-hidden">
            {cronogramaFilaCompleta.length === 0 ? (
              <div className="flex flex-col items-center justify-center my-auto text-center p-4">
                <div className="p-2.5 rounded-full bg-slate-200/60 dark:bg-slate-800 text-slate-400 mb-2">
                  <Layers size={20} />
                </div>
                <span className="text-xs font-bold text-slate-500">Nenhuma guia na esteira ativa</span>
                <p className="text-[11px] text-slate-400 mt-0.5">Todas as guias da fila foram concluídas ou arquivadas.</p>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1.5 custom-scrollbar">
                {cronogramaFilaCompleta.map((item) => (
                  <div
                    key={item.guia.id}
                    className="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between gap-2.5 hover:border-amber-400 dark:hover:border-amber-500/50 transition-all text-xs"
                  >
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <span className={`w-6 h-6 rounded-lg font-mono font-black flex items-center justify-center text-[10px] shrink-0 ${
                        item.guia.status === 'Em execução'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : item.guia.status === 'Pausado'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}>
                        #{item.posicao}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-[130px] sm:max-w-[170px]" title={item.guia.depositante}>
                            {item.guia.depositante}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                            [{item.guia.numeroGuia}]
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                          <span>Início: <strong className="text-slate-600 dark:text-slate-300">{formatarDataBr(item.dataInicio)}</strong></span>
                          <span>•</span>
                          <span>Prev. Término: <strong className="text-amber-600 dark:text-amber-400">{formatarDataBr(item.dataTermino)}</strong></span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono font-black text-xs text-slate-900 dark:text-slate-100">
                        {item.sacas.toLocaleString('pt-BR')} sc
                      </div>
                      <span className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded mt-0.5 ${
                        item.guia.status === 'Em execução'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : item.guia.status === 'Pausado'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}>
                        {item.guia.status === 'Pausado' ? 'Pausada' : item.guia.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Metadados Fixos de Calendário */}
            <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 font-medium px-1">
              <span>Produção Média: <strong className="font-mono text-amber-600 dark:text-amber-400">{producaoMediaOficial.toLocaleString('pt-BR')} sc/dia</strong></span>
              <span>•</span>
              <span>Calendário: <strong>Dias úteis</strong></span>
              <span>•</span>
              <span>Feriados: <strong className="text-emerald-600 dark:text-emerald-400">Considerados</strong></span>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* CARD 2 (DIREITA): RESUMO OPERACIONAL POR CLIENTE (SEMANA ANTERIOR & SEGUINTE) */}
        {/* ============================================================ */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col justify-between w-full min-w-0 max-w-full overflow-hidden h-[595px] min-h-[595px] max-h-[595px]">
          {/* Cabeçalho Padronizado e Alinhado aos Simuladores */}
          <div className="h-[76px] min-h-[76px] max-h-[76px] flex flex-col justify-center">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
                  <Building2 size={18} />
                </span>
                <h3 className="text-base sm:text-lg font-black uppercase tracking-wide text-indigo-600 dark:text-indigo-400 truncate">
                  RESUMO SEMANAL POR CLIENTE
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCopiarEmailCliente}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
                title={
                  abaResumoCliente === 'ANTERIOR'
                    ? `Copiar resumo do período realizado (${resumoCliente.intervaloSemanaAnterior.label})`
                    : abaResumoCliente === 'SEGUINTE'
                    ? `Copiar previsão da próxima semana (${resumoCliente.intervaloSemanaSeguinte.label})`
                    : 'Copiar resumo semanal consolidado (Realizado e Previsão)'
                }
              >
                {copiadoResumoCliente ? <Check size={12} className="text-emerald-500 stroke-[3]" /> : <Copy size={12} />}
                <span>{copiadoResumoCliente ? 'Copiado p/ E-mail!' : 'Copiar p/ E-mail'}</span>
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
              Segunda: {isExpedicao ? 'Expedido' : isRecebimento ? 'Recebido' : 'Maquinado'} na semana anterior • Sexta: Previsão da próxima semana
            </p>
          </div>

          {/* Seletor de Cliente e Tabs de Visualização com Altura Fixa (96px) */}
          <div className="h-[96px] min-h-[96px] max-h-[96px] flex flex-col justify-between my-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <select
                  value={clienteSelecionado}
                  onChange={e => setClienteSelecionado(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none cursor-pointer truncate"
                >
                  <option value="TODOS">Todos os Clientes (Visão Consolidada)</option>
                  {clientesDisponiveis.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {clienteSelecionado !== 'TODOS' && (
                <button
                  type="button"
                  onClick={() => setClienteSelecionado('TODOS')}
                  className="px-2.5 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors shrink-0 cursor-pointer"
                  title="Ver todos os clientes"
                >
                  Todos
                </button>
              )}

              {temFiltroDatasCustomizado && (
                <button
                  type="button"
                  onClick={handleResetDatasSemanais}
                  className="px-2 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 transition-all shrink-0 cursor-pointer shadow-xs active:scale-95"
                  title="Restaurar períodos semanais pré-definidos (Segunda / Sexta)"
                >
                  Padrão Semanal
                </button>
              )}
            </div>

            {/* Abas Rápidas de Navegação */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setAbaResumoCliente('GERAL')}
                className={`flex-1 py-1 px-2 rounded-lg transition-all text-center cursor-pointer ${
                  abaResumoCliente === 'GERAL'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Visão Geral
              </button>
              <button
                type="button"
                onClick={() => setAbaResumoCliente('ANTERIOR')}
                className={`flex-1 py-1 px-2 rounded-lg transition-all text-center cursor-pointer ${
                  abaResumoCliente === 'ANTERIOR'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Semana Anterior (Seg)
              </button>
              <button
                type="button"
                onClick={() => setAbaResumoCliente('SEGUINTE')}
                className={`flex-1 py-1 px-2 rounded-lg transition-all text-center cursor-pointer ${
                  abaResumoCliente === 'SEGUINTE'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Próxima Semana (Sex)
              </button>
            </div>
          </div>

          {/* Área Central com Altura Fixa Reservada (340px) */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/40 flex flex-col justify-between h-[340px] min-h-[340px] max-h-[340px] overflow-hidden">
            {/* Modo 1: VISÃO GERAL (Cards das duas semanas lado a lado + guias da conta) */}
            {abaResumoCliente === 'GERAL' && (
              <div className="flex-1 flex flex-col justify-between min-h-0 space-y-2.5">
                {/* 2 Blocos Principais: Semana Anterior vs Semana Seguinte */}
                <div className="grid grid-cols-2 gap-2 sm:gap-2.5 text-xs">
                  {/* Bloco Semana Anterior */}
                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-indigo-200/60 dark:border-indigo-900/40 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">
                          Semana Anterior
                        </span>
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          Segunda-feira
                        </span>
                      </div>
                      <div className="text-lg sm:text-xl font-black text-indigo-700 dark:text-indigo-300 font-mono leading-none my-1">
                        {resumoCliente.sacasSemanaAnterior.toLocaleString('pt-BR')} sc
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-400">Período:</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="date"
                            value={efetivoInicioAnterior}
                            onChange={e => setCustomInicioAnterior(e.target.value)}
                            className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-mono text-[9px] outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500"
                            title="Data Inicial da Semana Anterior (clique para alterar)"
                          />
                          <span className="text-slate-400">a</span>
                          <input
                            type="date"
                            value={efetivoFimAnterior}
                            onChange={e => setCustomFimAnterior(e.target.value)}
                            className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-mono text-[9px] outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500"
                            title="Data Final da Semana Anterior (clique para alterar)"
                          />
                        </div>
                      </div>
                      <span className="block font-medium text-slate-700 dark:text-slate-300">
                        {resumoCliente.guiasSemanaAnteriorCount} {resumoCliente.guiasSemanaAnteriorCount === 1 ? 'guia no período' : 'guias no período'}
                      </span>
                    </div>
                  </div>

                  {/* Bloco Próxima Semana */}
                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-emerald-200/60 dark:border-emerald-900/40 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">
                          Próxima Semana
                        </span>
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                          Sexta-feira
                        </span>
                      </div>
                      <div className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono leading-none my-1">
                        {resumoCliente.sacasPrevistasSemanaSeguinte.toLocaleString('pt-BR')} sc
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">Período:</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="date"
                            value={efetivoInicioSeguinte}
                            onChange={e => setCustomInicioSeguinte(e.target.value)}
                            className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-mono text-[9px] outline-none cursor-pointer focus:ring-1 focus:ring-emerald-500"
                            title="Data Inicial da Próxima Semana (clique para alterar)"
                          />
                          <span className="text-slate-400">a</span>
                          <input
                            type="date"
                            value={efetivoFimSeguinte}
                            onChange={e => setCustomFimSeguinte(e.target.value)}
                            className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-mono text-[9px] outline-none cursor-pointer focus:ring-1 focus:ring-emerald-500"
                            title="Data Final da Próxima Semana (clique para alterar)"
                          />
                        </div>
                      </div>
                      <span className="block font-medium text-emerald-700 dark:text-emerald-300">
                        {resumoCliente.guiasProgramadasSemanaSeguinte.length} {resumoCliente.guiasProgramadasSemanaSeguinte.length === 1 ? 'guia prevista' : 'guias previstas'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status da Programação da Conta Selecionada */}
                <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex-1 min-h-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                      {clienteSelecionado === 'TODOS' ? 'Posição Consolidada da Fila' : `Guias Ativas de ${clienteSelecionado}`}
                    </span>
                    <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                      {resumoCliente.totalSacasAtivasCliente.toLocaleString('pt-BR')} sc ({resumoCliente.todasGuiasAtivasCliente.length} {resumoCliente.todasGuiasAtivasCliente.length === 1 ? 'guia' : 'guias'})
                    </span>
                  </div>

                  {resumoCliente.todasGuiasAtivasCliente.length === 0 ? (
                    <div className="my-auto py-2 text-center text-[11px] text-slate-400">
                      Nenhuma guia ativa deste cliente na esteira no momento.
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar my-1">
                      {resumoCliente.todasGuiasAtivasCliente.map(item => (
                        <div
                          key={item.guia.id}
                          className="flex items-center justify-between text-xs p-1.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/60 dark:border-slate-700/50"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-5 h-5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono font-bold flex items-center justify-center text-[10px] shrink-0">
                              #{item.posicao}
                            </span>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200 truncate">
                              {item.guia.numeroGuia}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500">
                            <span>{formatarDataBr(item.dataInicio)} → <strong className="text-indigo-600 dark:text-indigo-400">{formatarDataBr(item.dataTermino)}</strong></span>
                            <span className="font-bold text-slate-700 dark:text-slate-300">{item.sacas.toLocaleString('pt-BR')} sc</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Previsão de Atendimento do Cliente */}
                  <div className="flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <span>Estimativa de Início: <strong className="text-slate-800 dark:text-slate-200">{formatarDataBr(resumoCliente.dataEstimadaInicioCliente)}</strong></span>
                    <span>•</span>
                    <span>Conclusão: <strong className="text-indigo-600 dark:text-indigo-400">{formatarDataBr(resumoCliente.dataEstimadaTerminoCliente)}</strong></span>
                  </div>
                </div>
              </div>
            )}

            {/* Modo 2: ABA SEMANA ANTERIOR (Foco no Realizado / Segunda-feira) */}
            {abaResumoCliente === 'ANTERIOR' && (
              <div className="flex-1 flex flex-col justify-between min-h-0 space-y-2">
                <div className="p-2.5 bg-gradient-to-r from-indigo-700 to-indigo-800 rounded-xl text-white shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-black text-indigo-200 block">{labelTotalSemanaAnterior}</span>
                    <div className="text-2xl font-black font-mono leading-tight">
                      {resumoCliente.sacasSemanaAnterior.toLocaleString('pt-BR')} sacas
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-indigo-200 block mb-0.5">Período (Clique para Alterar)</span>
                    <div className="flex items-center justify-end gap-1">
                      <input
                        type="date"
                        value={efetivoInicioAnterior}
                        onChange={e => setCustomInicioAnterior(e.target.value)}
                        className="px-1.5 py-0.5 rounded bg-indigo-950/90 text-white border border-indigo-400 font-mono text-[10px] outline-none cursor-pointer focus:ring-1 focus:ring-white"
                        title="Alterar Data Inicial da Semana Anterior"
                      />
                      <span className="text-indigo-200 text-xs">a</span>
                      <input
                        type="date"
                        value={efetivoFimAnterior}
                        onChange={e => setCustomFimAnterior(e.target.value)}
                        className="px-1.5 py-0.5 rounded bg-indigo-950/90 text-white border border-indigo-400 font-mono text-[10px] outline-none cursor-pointer focus:ring-1 focus:ring-white"
                        title="Alterar Data Final da Semana Anterior"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex-1 min-h-0 flex flex-col justify-between">
                  {/* Alternador / Cabeçalho da listagem */}
                  <div className="flex items-center justify-between mb-1 pb-1 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSubAbaSemanaAnterior('GUIAS')}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                          subAbaSemanaAnterior === 'GUIAS'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        Guias no Período ({resumoCliente.guiasSemanaAnterior.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubAbaSemanaAnterior('APONTAMENTOS')}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                          subAbaSemanaAnterior === 'APONTAMENTOS'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        Apontamentos ({resumoCliente.apontamentosSemanaAnterior.length})
                      </button>
                    </div>
                  </div>

                  {subAbaSemanaAnterior === 'GUIAS' ? (
                    resumoCliente.guiasSemanaAnterior.length === 0 ? (
                      <div className="my-auto py-4 text-center text-xs text-slate-400">
                        Nenhuma guia em execução ou finalizada intersectando o período selecionado.
                      </div>
                    ) : (
                      <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                        {resumoCliente.guiasSemanaAnterior.map(item => {
                          const stLower = (item.status || '').toLowerCase();
                          const isItemConcluido = stLower.includes('conclu') || stLower.includes('finaliz');
                          const isItemExecucao = stLower.includes('exec');

                          return (
                            <div
                              key={item.guia.id}
                              className="flex items-center justify-between p-1.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg text-xs border border-slate-200/60 dark:border-slate-700/50"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-5 h-5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono font-bold flex items-center justify-center text-[10px] shrink-0">
                                  #{item.guia.ordem || 1}
                                </span>
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-[11px] truncate">
                                  {item.guia.numeroGuia}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                                  isItemConcluido
                                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                    : isItemExecucao
                                    ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 animate-pulse'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                }`}>
                                  {isItemConcluido ? 'Concluída' : isItemExecucao ? 'Em execução' : item.status}
                                </span>
                                <span className="truncate text-slate-500 text-[10px] hidden sm:inline">
                                  {item.guia.depositante}
                                </span>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-mono font-black text-slate-900 dark:text-slate-100 text-[11px]">
                                  {item.sacasNoPeriodo > 0 ? `${item.sacasNoPeriodo.toLocaleString('pt-BR')} sc no período` : 'Sem apontamentos no período'}
                                </div>
                                <div className="font-mono text-[9px] text-slate-400">
                                  Início: {formatarDataBr(item.dataInicioRealOuCalculada)} • {
                                    item.dataTerminoReal
                                      ? `Término: ${formatarDataBr(item.dataTerminoReal)}`
                                      : isItemConcluido
                                      ? 'Concluída'
                                      : 'Em andamento'
                                  }
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : (
                    resumoCliente.apontamentosSemanaAnterior.length === 0 ? (
                      <div className="my-auto py-4 text-center text-xs text-slate-400">
                        {labelSemApontamentoCliente}
                      </div>
                    ) : (
                      <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                        {resumoCliente.apontamentosSemanaAnterior.map(ap => (
                          <div
                            key={ap.id}
                            className="flex items-center justify-between p-1.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg text-xs border border-slate-200/60 dark:border-slate-700/50"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-slate-600 dark:text-slate-400 text-[11px]">
                                {formatarDataBr(ap.data)}
                              </span>
                              {ap.guiaRef && (
                                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-[11px]">
                                  [{ap.guiaRef}]
                                </span>
                              )}
                              <span className="truncate text-slate-800 dark:text-slate-200 text-[11px]">
                                {ap.cliente || ap.depositante || 'Produção Geral'}
                              </span>
                            </div>
                            <span className="font-mono font-black text-slate-900 dark:text-slate-100">
                              {Number(ap.sacasProduzidas).toLocaleString('pt-BR')} sc
                            </span>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            {/* Modo 3: ABA PRÓXIMA SEMANA (Foco na Previsão / Sexta-feira) */}
            {abaResumoCliente === 'SEGUINTE' && (
              <div className="flex-1 flex flex-col justify-between min-h-0 space-y-2">
                <div className="p-2.5 bg-gradient-to-r from-emerald-600 to-emerald-700 rounded-xl text-white shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-black text-emerald-100 block">{labelPrevisaoSemanaSeguinte}</span>
                    <div className="text-2xl font-black font-mono leading-tight">
                      {resumoCliente.sacasPrevistasSemanaSeguinte.toLocaleString('pt-BR')} sacas
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-emerald-100 block mb-0.5">Período (Clique para Alterar)</span>
                    <div className="flex items-center justify-end gap-1">
                      <input
                        type="date"
                        value={efetivoInicioSeguinte}
                        onChange={e => setCustomInicioSeguinte(e.target.value)}
                        className="px-1.5 py-0.5 rounded bg-emerald-800/90 text-white border border-emerald-400 font-mono text-[10px] outline-none cursor-pointer focus:ring-1 focus:ring-white"
                        title="Alterar Data Inicial da Próxima Semana"
                      />
                      <span className="text-emerald-100 text-xs">a</span>
                      <input
                        type="date"
                        value={efetivoFimSeguinte}
                        onChange={e => setCustomFimSeguinte(e.target.value)}
                        className="px-1.5 py-0.5 rounded bg-emerald-800/90 text-white border border-emerald-400 font-mono text-[10px] outline-none cursor-pointer focus:ring-1 focus:ring-white"
                        title="Alterar Data Final da Próxima Semana"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex-1 min-h-0 flex flex-col justify-between">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1">
                    {labelGuiasProgramadas}
                  </span>
                  {resumoCliente.guiasProgramadasSemanaSeguinte.length === 0 ? (
                    <div className="my-auto py-4 text-center text-xs text-slate-400">
                      {labelSemGuiaCliente}
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                      {resumoCliente.guiasProgramadasSemanaSeguinte.map(item => (
                        <div
                          key={item.guia.id}
                          className="flex items-center justify-between p-1.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg text-xs border border-slate-200/60 dark:border-slate-700/50"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-5 h-5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-mono font-bold flex items-center justify-center text-[10px] shrink-0">
                              #{item.posicao}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              {item.guia.numeroGuia}
                            </span>
                            <span className="truncate text-slate-500 text-[11px] max-w-[120px]">
                              {item.guia.depositante}
                            </span>
                          </div>
                          <div className="text-right">
                            <div className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                              {item.sacas.toLocaleString('pt-BR')} sc
                            </div>
                            <span className="text-[10px] text-slate-400">
                              {formatarDataBr(item.dataInicio)} → {formatarDataBr(item.dataTermino)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Metadados Fixos de Calendário */}
            <div className="flex items-center justify-between text-[11px] text-indigo-900/80 dark:text-indigo-200/90 font-medium px-2.5 py-1.5 bg-white/80 dark:bg-slate-900/80 rounded-lg border border-indigo-300/60 dark:border-indigo-900/50 mt-2">
              <span className="flex items-center gap-1">
                <span>Produção Média:</span>
                <strong className="font-mono font-bold text-indigo-700 dark:text-indigo-400">{producaoMediaOficial.toLocaleString('pt-BR')} sc/dia</strong>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <span>Calendário:</span>
                <strong className="font-bold text-slate-700 dark:text-slate-300">Dias úteis</strong>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <span>Feriados:</span>
                <strong className="font-bold text-emerald-600 dark:text-emerald-400">Considerados</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Informativo e Homologado de Feriados & Calendário Produtivo */}
      <CalendarioFeriadosModal
        isOpen={modalFeriadosAberto}
        onClose={() => setModalFeriadosAberto(false)}
      />
    </div>
  );
};
