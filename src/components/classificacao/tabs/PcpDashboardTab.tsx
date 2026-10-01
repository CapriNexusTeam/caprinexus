import React, { useState, useMemo } from 'react';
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
  obterGuiasOrdenadasNaFila
} from '../calculations';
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
  BarChart3
} from 'lucide-react';

interface PcpDashboardTabProps {
  guias: GuiaRebeneficio[];
  apontamentos?: ProducaoApontamento[];
  onNavigateToFila?: () => void;
}

export const PcpDashboardTab: React.FC<PcpDashboardTabProps> = ({ guias, apontamentos = [], onNavigateToFila }) => {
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

  // Dias para zerar fila atual
  const diasParaZerarFila = useMemo(() => {
    if (producaoMediaOficial <= 0) return 0;
    return Math.round((filaAtualSacas / producaoMediaOficial) * 10) / 10;
  }, [filaAtualSacas, producaoMediaOficial]);

  const dataFilaLivre = useMemo(() => {
    return somarDias(getHojeStr(), diasParaZerarFila);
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
  // ----------------------------------------------------
  const [sim2GuiaTerm, setSim2GuiaTerm] = useState<string>('');

  // Sugestão padrão: primeira guia da fila se nada digitado
  const guiaSelecionadaPadrao = useMemo(() => {
    if (guiasAtivas.length > 0) return guiasAtivas[0].numeroGuia;
    return guias.length > 0 ? guias[0].numeroGuia : '';
  }, [guiasAtivas, guias]);

  const guiaAtivaBusca = sim2GuiaTerm || guiaSelecionadaPadrao;

  const sim2Resultado = useMemo(() => {
    return calcularSimuladorConsultaGuia(guiaAtivaBusca, guias, producaoMediaOficial);
  }, [guiaAtivaBusca, guias, producaoMediaOficial]);

  return (
    <div className="space-y-6">
      {/* 1. INDICADORES GERAIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Média de Produção Diária (Últimos 30 dias) com Fonte Exclusiva da Aba Produtividade do Dia */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Produção Média Diária
              </span>
              <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                Aba Produtividade do Dia • 30 dias corridos
              </span>
            </div>
            <span className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <TrendingUp size={16} />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 font-mono">
              {producaoMediaOficial.toLocaleString('pt-BR')}
            </div>
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">sc / dia produtivo</span>
          </div>

          <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] space-y-1">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Sacas produzidas:</span>
              <strong className="font-mono text-slate-900 dark:text-slate-200">
                {dadosMediaOficial.totalSacas30Dias.toLocaleString('pt-BR')} sc ({dadosMediaOficial.diasComProducao} {dadosMediaOficial.diasComProducao === 1 ? 'dia' : 'dias'})
              </strong>
            </div>
            <div className="flex items-center justify-between text-slate-500">
              <span>Base 30 dias corridos:</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                {dadosMediaOficial.media30DiasCorridos.toLocaleString('pt-BR')} sc/dia
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
              <span>Período:</span>
              <span className="font-mono">
                {formatarDataBr(dadosMediaOficial.intervaloDatas.inicio)} a {formatarDataBr(dadosMediaOficial.intervaloDatas.fim)}
              </span>
            </div>
          </div>
        </div>

        {/* Fila Atual em Sacas */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Fila Atual de Espera
            </span>
            <span className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Layers size={16} />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 font-mono">
              {filaAtualSacas.toLocaleString('pt-BR')}
            </div>
            <span className="text-xs font-semibold text-slate-500">sacas</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Soma de Status <strong>Pendente</strong> + <strong>Em execução</strong>
          </div>
        </div>

        {/* Tempo para Zerar Fila */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Capacidade Comprometida
            </span>
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Clock size={16} />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
              {diasParaZerarFila}
            </div>
            <span className="text-xs font-semibold text-slate-500">dias de operação</span>
          </div>
          <div className="mt-2 text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
            Livre a partir de <strong>{formatarDataBr(dataFilaLivre)}</strong>
          </div>
        </div>

        {/* Data de Hoje & Guias Ativas */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Data de Hoje
            </span>
            <span className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Calendar size={16} />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 font-mono">
            {formatarDataBr(getHojeStr())}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            <strong>{guiasPendentes.length}</strong> {guiasPendentes.length === 1 ? 'guia aguardando' : 'guias aguardando'} maquinação
            {guiasEmExecucao.length > 0 && (
              <span className="text-amber-600 dark:text-amber-400 font-semibold ml-1">
                ({guiasEmExecucao.length} em execução)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. OS DOIS SIMULADORES EM DESTAQUE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 w-full min-w-0">
        {/* ============================================================ */}
        {/* SIMULADOR 1 — NOVO CLIENTE / NOVO VOLUME */}
        {/* ============================================================ */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col justify-between space-y-5 sm:space-y-6 w-full min-w-0 max-w-full overflow-hidden">
          <div className="space-y-4 min-w-0">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="p-1 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Calculator size={15} />
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Simulador 1 • Novo Cliente / Entrada
                </span>
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
                Previsão de Entrada de Lote
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calcule a data de início e término estimada com base na fila atual e na produção média.
              </p>
            </div>

            {/* Input Volume */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Quantidade de Sacas a Enviar
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={sim1Sacas === '' ? '' : sim1Sacas}
                  onChange={e => {
                    const val = e.target.value;
                    setSim1Sacas(val === '' ? '' : Math.max(0, Number(val)));
                  }}
                  placeholder="0"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 dark:focus:border-amber-500 rounded-xl text-lg font-mono font-black text-slate-900 dark:text-slate-100 outline-none transition-all"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  SACAS
                </span>
              </div>

              {/* Botões de Atalho Rápido */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Atalhos:</span>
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

            {/* Resultados do Simulador 1 */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 space-y-3.5 sm:space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs">
                {/* Data Início */}
                <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-amber-200/60 dark:border-amber-900/40">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                    Data Disponível para Iniciar
                  </span>
                  <div className="text-base font-black text-amber-700 dark:text-amber-300 font-mono">
                    {formatarDataBr(sim1Resultado.dataDisponivelInicio)}
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">
                    (após {sim1Resultado.diasAguardandoInicio} dias de fila)
                  </span>
                </div>

                {/* Dias de Processamento */}
                <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-amber-200/60 dark:border-amber-900/40">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                    Tempo de Maquinação
                  </span>
                  <div className="text-base font-black text-slate-900 dark:text-slate-100 font-mono">
                    {typeof sim1Sacas === 'number' && sim1Sacas > 0 ? `${sim1Resultado.diasProcessamento} dias` : '-'}
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {typeof sim1Sacas === 'number' && sim1Sacas > 0
                      ? `(${sim1Sacas.toLocaleString('pt-BR')} sc ÷ ${producaoMediaOficial} sc/dia)`
                      : 'Aguardando volume'}
                  </span>
                </div>
              </div>

              {/* Data Estimada de Término */}
              <div className="p-3.5 sm:p-4 bg-gradient-to-r from-amber-600 to-amber-700 rounded-xl text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider opacity-90 block">
                    Data Estimada de Término
                  </span>
                  <div className="text-xl sm:text-2xl font-black font-mono mt-0.5">
                    {typeof sim1Sacas === 'number' && sim1Sacas > 0 
                      ? formatarDataBr(sim1Resultado.dataEstimadaTermino)
                      : '-'}
                  </div>
                </div>
                <div className="text-left sm:text-right text-xs opacity-90 pt-1 sm:pt-0 border-t sm:border-t-0 border-white/20">
                  <div className="font-bold">Prazo Total:</div>
                  <div className="font-mono text-sm font-black">
                    {typeof sim1Sacas === 'number' && sim1Sacas > 0
                      ? `${(sim1Resultado.diasAguardandoInicio + sim1Resultado.diasProcessamento).toFixed(1)} dias`
                      : '-'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* SIMULADOR 2 — CONSULTA DE GUIA NA FILA */}
        {/* ============================================================ */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col justify-between space-y-5 sm:space-y-6 w-full min-w-0 max-w-full overflow-hidden">
          <div className="space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="p-1 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <Search size={15} />
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Simulador 2 • Consulta na Fila
                </span>
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
                Consulta de Guia na Fila
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Localize uma guia e acompanhe o volume à frente e a previsão de entrega.
              </p>
            </div>

            {/* Input Número da Guia com Seleção Rápida */}
            <div className="space-y-2 min-w-0">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Número da Guia a Consultar
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full min-w-0">
                <input
                  type="text"
                  value={sim2GuiaTerm}
                  onChange={e => setSim2GuiaTerm(e.target.value)}
                  placeholder={guiaSelecionadaPadrao ? `Ex: ${guiaSelecionadaPadrao}` : 'Digite o número da guia...'}
                  className="w-full sm:flex-1 min-w-0 px-3.5 sm:px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-indigo-500/40 focus:border-indigo-500 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-slate-100 outline-none truncate"
                />

                {guiasAtivas.length > 0 && (
                  <select
                    value={guiaAtivaBusca}
                    onChange={e => setSim2GuiaTerm(e.target.value)}
                    className="w-full sm:w-auto px-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 outline-none cursor-pointer sm:max-w-[210px] shrink-0"
                  >
                    <option value="" disabled>Selecione Guia Ativa</option>
                    {guiasAtivas.map((g, idx) => (
                      <option key={g.id} value={g.numeroGuia}>
                        #{g.ordem || idx + 1} {g.numeroGuia} ({g.status === 'Pausado' ? 'Pausada' : g.status})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Resultado da Consulta da Guia */}
            {sim2Resultado ? (
              <div className="p-3.5 sm:p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-900/50 space-y-3.5 sm:space-y-4">
                {/* Dados da Guia */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 col-span-2 min-w-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Depositante</span>
                    <span className="font-bold text-slate-900 dark:text-slate-100 truncate block">
                      {sim2Resultado.guia.depositante}
                    </span>
                  </div>

                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Qtd Sacas</span>
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {sim2Resultado.sacasDaGuia.toLocaleString('pt-BR')} sc
                    </span>
                  </div>

                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Status</span>
                    <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      sim2Resultado.guia.status === 'Em execução'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : sim2Resultado.guia.status === 'Pausado'
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400 border border-amber-300 dark:border-amber-700'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}>
                      {sim2Resultado.guia.status === 'Pausado' ? '● Pausada' : sim2Resultado.guia.status}
                    </span>
                  </div>
                </div>

                {/* Sacas na Frente & Posição */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs">
                  <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-indigo-200/60 dark:border-indigo-900/40">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                      Posição na Fila
                    </span>
                    <div className="text-base font-black text-indigo-700 dark:text-indigo-300 font-mono">
                      {`${sim2Resultado.posicaoFila}ª de ${sim2Resultado.totalGuiasNaFila} guias ativas`}
                    </div>
                    <span className="text-[11px] text-slate-500 font-medium">
                      Data de Envio: {formatarDataBr(sim2Resultado.guia.dataEnvio)}
                    </span>
                  </div>

                  <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-indigo-200/60 dark:border-indigo-900/40">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                      Sacas na Frente na Fila
                    </span>
                    <div className="text-base font-black text-slate-900 dark:text-slate-100 font-mono">
                      {sim2Resultado.sacasNaFrente.toLocaleString('pt-BR')} sacas
                    </div>
                    <span className="text-[11px] text-slate-500 font-medium">
                      (~{formatarTempoDias(sim2Resultado.diasAteInicio)} de espera na fila)
                    </span>
                  </div>
                </div>

                {/* Previsão Término da Guia */}
                <div className="p-3.5 sm:p-4 bg-gradient-to-r from-indigo-600 to-indigo-700 rounded-xl text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider opacity-90 block">
                      Data Estimada de Término dessa Guia
                    </span>
                    <div className="text-xl sm:text-2xl font-black font-mono mt-0.5">
                      {formatarDataBr(sim2Resultado.dataEstimadaTermino)}
                    </div>
                  </div>
                  <div className="text-left sm:text-right text-xs opacity-90 pt-1 sm:pt-0 border-t sm:border-t-0 border-white/20">
                    <div className="font-bold">Tempo Total Restante:</div>
                    <div className="font-mono text-base font-black">
                      {sim2Resultado.tempoTotalFormatado || formatarTempoDias(sim2Resultado.diasTotais)}
                    </div>
                    <div className="text-[10px] opacity-80">
                      (espera na fila + processamento da própria guia)
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 sm:p-8 text-center bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-400">
                <Search size={28} className="mx-auto mb-2 opacity-50" />
                <p className="text-xs font-semibold">Nenhuma guia ativa encontrada na fila.</p>
                <p className="text-[11px] text-slate-400 mt-1">A consulta exibe apenas guias ativas (Em execução, Pendente e Pausada). Guias concluídas ou canceladas não constam na fila operacional.</p>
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
              const dataTermino = somarDias(getHojeStr(), diasTermino);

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
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Prev. Término</span>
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
    </div>
  );
};
