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
  obterGuiasOrdenadasNaFila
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
  Check
} from 'lucide-react';

interface PcpDashboardTabProps {
  guias: GuiaRebeneficio[];
  apontamentos?: ProducaoApontamento[];
  onNavigateToFila?: () => void;
}

export const PcpDashboardTab: React.FC<PcpDashboardTabProps> = ({ guias, apontamentos = [], onNavigateToFila }) => {
  // Controle de abertura do modal de visualização do calendário de feriados
  const [modalFeriadosAberto, setModalFeriadosAberto] = useState(false);

  // Média Oficial Calculada dos últimos 30 dias com base EXCLUSIVAMENTE nos apontamentos da aba "Produtividade do Dia"
  const dadosMediaOficial = useMemo(() => {
    return calcularMediaProducao30DiasOficial(apontamentos);
  }, [apontamentos]);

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
    const texto = `Olá,

Com base na nossa programação atual da Fila de Maquinação:

• Volume Simulado: ${sim1Sacas.toLocaleString('pt-BR')} sacas
• Fila Atual em Espera: ${sim1Resultado.filaAtualSacas.toLocaleString('pt-BR')} sacas (~${String(sim1Resultado.diasAguardandoInicio).replace('.', ',')} dias úteis)
• Estimativa de Início: ${formatarDataBr(sim1Resultado.dataDisponivelInicio)}
• Tempo de Maquinação: ~${String(sim1Resultado.diasProcessamento).replace('.', ',')} dias úteis
• Previsão de Término: ${formatarDataBr(sim1Resultado.dataEstimadaTermino)} (prazo total de ${(sim1Resultado.diasAguardandoInicio + sim1Resultado.diasProcessamento).toFixed(1).replace('.', ',')} dias úteis)

Produção média diária considerada: ${producaoMediaOficial.toLocaleString('pt-BR')} sc/dia (dias úteis de operação, considerando feriados).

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
    const texto = `Olá,

Com base na nossa programação atual da Fila de Maquinação:

• Guia: ${sim2Resultado.guia.numeroGuia}
• Depositante: ${sim2Resultado.guia.depositante}
• Volume: ${sim2Resultado.sacasDaGuia.toLocaleString('pt-BR')} sacas (${sim2Resultado.guia.status === 'Pausado' ? 'Pausada' : sim2Resultado.guia.status})
• Posição na Fila: ${sim2Resultado.posicaoFila}ª de ${sim2Resultado.totalGuiasNaFila} guias ativas (${sim2Resultado.sacasNaFrente.toLocaleString('pt-BR')} sacas à frente)
• Estimativa de Início: ${formatarDataBr(sim2Resultado.dataEstimadaInicio)} (~${sim2Resultado.diasAteInicio.toFixed(1).replace('.', ',')} dias úteis de espera)
• Previsão de Término: ${formatarDataBr(sim2Resultado.dataEstimadaTermino)} (tempo total estimado de ${sim2Resultado.diasTotais.toFixed(1).replace('.', ',')} dias úteis)

Produção média diária considerada: ${producaoMediaOficial.toLocaleString('pt-BR')} sc/dia (dias úteis de operação, considerando feriados).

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
                {dadosMediaOficial.totalSacas30Dias.toLocaleString('pt-BR')} sc ({dadosMediaOficial.diasComProducao} {dadosMediaOficial.diasComProducao === 1 ? 'dia' : 'dias'})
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

              {/* Tempo de Maquinação */}
              <div className="p-3 sm:p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-amber-200/60 dark:border-amber-900/40 shadow-xs flex flex-col justify-between">
                <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  Tempo de Maquinação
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

            {/* Metadados Homologados de Dias Úteis e Feriados (Requisito 11) */}
            <div className="flex items-center justify-between text-[11px] text-amber-900/80 dark:text-amber-200/90 font-medium px-2.5 py-1.5 bg-white/80 dark:bg-slate-900/80 rounded-lg border border-amber-300/60 dark:border-amber-900/50">
              <span className="flex items-center gap-1">
                <span>Produção média:</span>
                <strong className="font-mono font-bold text-amber-700 dark:text-amber-400">{producaoMediaOficial.toLocaleString('pt-BR')} sc/dia</strong>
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
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full min-w-0">
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={sim2GuiaTerm}
                  onChange={e => setSim2GuiaTerm(e.target.value)}
                  placeholder="Digite o número da guia (ex: CE056026)..."
                  className="w-full px-3.5 sm:px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-indigo-500/40 focus:border-indigo-500 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-slate-100 outline-none truncate pr-9"
                />
                {sim2GuiaTerm && (
                  <button
                    type="button"
                    onClick={() => setSim2GuiaTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-lg text-xs font-bold text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    title="Limpar consulta"
                  >
                    ✕
                  </button>
                )}
              </div>

              {guiasAtivas.length > 0 && (
                <select
                  value={sim2GuiaTerm}
                  onChange={e => setSim2GuiaTerm(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 outline-none cursor-pointer sm:min-w-[240px] sm:max-w-[320px] shrink-0"
                >
                  <option value="">Selecione Guia Ativa...</option>
                  {guiasAtivas.map((g, idx) => (
                    <option key={g.id} value={g.numeroGuia}>
                      #{g.ordem || idx + 1} {g.numeroGuia} ({g.status === 'Pausado' ? 'Pausada' : g.status})
                    </option>
                  ))}
                </select>
              )}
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
                    (~{sim2Resultado.diasAteInicio.toFixed(1).replace('.', ',')} dias úteis de espera na fila)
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
                      (espera útil: ~{sim2Resultado.diasAteInicio.toFixed(1).replace('.', ',')} d)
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
                      (processamento: ~{sim2Resultado.diasProcessamento.toFixed(1).replace('.', ',')} d)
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

      {/* 3. VISÃO RÁPIDA DA SEQUÊNCIA DE MAQUINAÇÃO (ESTEIRA ATIVA) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4 w-full min-w-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 size={18} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
              Sequência Programada da Fila de Maquinação
            </h3>
          </div>
          {onNavigateToFila && (
            <button
              type="button"
              onClick={onNavigateToFila}
              className="px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer w-fit self-end sm:self-auto shrink-0"
            >
              <span>Ver Fila</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>

        {guiasAtivas.length === 0 ? (
          <div className="py-6 text-center text-slate-400 text-xs">
            Nenhuma guia pendente ou em execução na esteira.
          </div>
        ) : (
          <div className="space-y-2">
            {guiasAtivas.slice(0, 5).map((guia, i) => {
              // Calcular sacas acumuladas até esta guia
              let sacasAteAqui = 0;
              for (let k = 0; k <= i; k++) {
                sacasAteAqui += Number(guiasAtivas[k].quantidadeSacas) || 0;
              }
              const diasTermino = producaoMediaOficial > 0 ? (sacasAteAqui / producaoMediaOficial) : 0;
              const dataTermino = avancarDiasProdutivos(getHojeStr(), diasTermino);

              return (
                <div
                  key={guia.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 font-mono font-bold flex items-center justify-center text-[11px] shrink-0">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 flex-wrap">
                        <span className="truncate">{guia.depositante}</span>
                        <span className="font-mono text-amber-600 dark:text-amber-400 text-[11px] shrink-0">
                          [{guia.numeroGuia}]
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 block truncate">
                        Envio: {formatarDataBr(guia.dataEnvio)} • Status: {guia.status}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 dark:border-slate-700/40 shrink-0">
                    <div className="text-left sm:text-right">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Volume</span>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {Number(guia.quantidadeSacas).toLocaleString('pt-BR')} sc
                      </span>
                    </div>

                    <div className="text-right min-w-[85px]">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Prev. Término (Útil)</span>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                        {formatarDataBr(dataTermino)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Informativo e Homologado de Feriados & Calendário Produtivo */}
      <CalendarioFeriadosModal
        isOpen={modalFeriadosAberto}
        onClose={() => setModalFeriadosAberto(false)}
      />
    </div>
  );
};
