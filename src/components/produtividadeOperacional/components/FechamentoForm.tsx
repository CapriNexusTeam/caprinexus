// src/components/produtividadeOperacional/components/FechamentoForm.tsx
// Fechamento Diário de Chão de Fábrica e Fechamento Final da Guia com Balanço de Massa

import React, { useState, useMemo } from 'react';
import { 
  CalendarCheck, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  User, 
  Scale, 
  TrendingUp, 
  Layers, 
  Lock, 
  Unlock, 
  FileSpreadsheet, 
  Save, 
  RotateCcw,
  ShieldAlert,
  FileDown
} from 'lucide-react';
import { GuiaRebeneficio } from '../../classificacao/types';
import { 
  RegistroOperacionalGuia, 
  FechamentoDiarioItem, 
  FechamentoFinalGuia, 
  BalancoMassaResultado 
} from '../types';
import { 
  calcularTotaisProducao, 
  calcularProdutividadeGuia, 
  calcularBalancoMassa, 
  formatarMinutosParaHorasStr 
} from '../services/registroOperacionalService';
import { exportarBoletimOperacionalPdf } from '../services/boletimOperacionalPdfService';

interface FechamentoFormProps {
  registro: RegistroOperacionalGuia;
  guia?: GuiaRebeneficio;
  currentUser: string;
  onSalvarFechamentoDiario: (fechamento: FechamentoDiarioItem) => void;
  onConcluirFechamentoFinal: (fechamentoFinal: FechamentoFinalGuia) => void;
  onReabrirGuia?: () => void;
}

export const FechamentoForm: React.FC<FechamentoFormProps> = ({
  registro,
  guia,
  currentUser,
  onSalvarFechamentoDiario,
  onConcluirFechamentoFinal,
  onReabrirGuia
}) => {
  const [activeTab, setActiveTab] = useState<'diario' | 'final'>('diario');

  // Estado do Fechamento Diário
  const [dataFechamento, setDataFechamento] = useState(() => new Date().toISOString().split('T')[0]);
  const [turnosSelecionados, setTurnosSelecionados] = useState<string[]>(['1º Turno (06h às 14h)']);
  const [observacoesDiario, setObservacoesDiario] = useState('');
  const [confirmacaoRevisao, setConfirmacaoRevisao] = useState(false);

  // Confirmação do Fechamento Final
  const [confirmacaoFinal, setConfirmacaoFinal] = useState(false);
  const [observacoesFinal, setObservacoesFinal] = useState('');

  const pesoRef = registro.abertura.pesoReferenciaSacaKg > 0 ? registro.abertura.pesoReferenciaSacaKg : 60;
  const metricasGerais = calcularProdutividadeGuia(registro);
  const balanco = calcularBalancoMassa(registro);
  const totaisGerais = calcularTotaisProducao(registro);

  // Cálculos específicos para o dia selecionado no fechamento diário
  const dadosDoDia = useMemo(() => {
    const bagsDoDia = (registro.producao?.bags || []).filter(b => b.data === dataFechamento);
    const resultadosDoDia = (registro.producao?.resultados || []).filter(r => r.data === dataFechamento);
    const paradasDoDia = (registro.paradas || []).filter(p => p.data === dataFechamento);
    const perdasDoDia = (registro.quebrasPerdas?.itens || []).filter(p => p.data === dataFechamento);

    let sacasBags = 0;
    const porPeneira: Record<string, number> = {};

    for (const b of bagsDoDia) {
      const s = Number(b.sacasEquivalentes) || (b.pesoKg / pesoRef);
      sacasBags += s;
      porPeneira[b.peneira] = (porPeneira[b.peneira] || 0) + s;
    }

    let prodLiquida = 0;
    let reaproveitamento = 0;
    let repasse = 0;

    for (const r of resultadosDoDia) {
      const q = Number(r.quantidadeSacas) || 0;
      if (r.tipoProducao === 'Produção') prodLiquida += q;
      else if (r.tipoProducao === 'Reaproveitamento') reaproveitamento += q;
      else if (r.tipoProducao === 'Repasse') repasse += q;
    }

    if (prodLiquida === 0 && sacasBags > 0) {
      prodLiquida = sacasBags;
    }

    let minutosParados = 0;
    for (const p of paradasDoDia) {
      minutosParados += Number(p.duracaoMinutos) || 0;
    }

    let perdasKg = 0;
    for (const p of perdasDoDia) {
      perdasKg += Number(p.pesoKg) || 0;
    }

    return {
      quantidadeBags: bagsDoDia.length,
      producaoLiquidaSacas: Number(prodLiquida.toFixed(2)),
      reaproveitamentoSacas: Number(reaproveitamento.toFixed(2)),
      repasseSacas: Number(repasse.toFixed(2)),
      totalSacasDoDia: Number((prodLiquida + reaproveitamento + repasse).toFixed(2)),
      volumePorPeneira: porPeneira,
      horasParadas: Number((minutosParados / 60).toFixed(2)),
      horasProdutivas: Number(Math.max(0, 8.8 - (minutosParados / 60)).toFixed(2)),
      perdasKg: Number(perdasKg.toFixed(2))
    };
  }, [registro, dataFechamento, pesoRef]);

  // Handler de submissão do Fechamento Diário
  const handleConfirmarFechamentoDiario = () => {
    if (!confirmacaoRevisao) {
      alert('Por favor, marque a caixa confirmando a revisão dos dados do dia.');
      return;
    }

    const novoFechamento: FechamentoDiarioItem = {
      id: `fech-dia-${dataFechamento}-${Date.now()}`,
      data: dataFechamento,
      dataHoraConfirmacao: new Date().toISOString(),
      usuario: currentUser,
      turnos: turnosSelecionados,
      producaoDiaSacas: dadosDoDia.producaoLiquidaSacas,
      quantidadeBags: dadosDoDia.quantidadeBags,
      volumePorPeneira: dadosDoDia.volumePorPeneira,
      producaoLiquidaSacas: dadosDoDia.producaoLiquidaSacas,
      reaproveitamentoSacas: dadosDoDia.reaproveitamentoSacas,
      repasseSacas: dadosDoDia.repasseSacas,
      horasProdutivas: dadosDoDia.horasProdutivas,
      horasParadas: dadosDoDia.horasParadas,
      perdasKg: dadosDoDia.perdasKg,
      producaoAcumuladaSacas: metricasGerais.volumeProduzidoSacas,
      saldoRestanteSacas: metricasGerais.volumeRestanteSacas,
      observacoes: observacoesDiario || undefined,
      criadoEm: new Date().toISOString()
    };

    onSalvarFechamentoDiario(novoFechamento);
    setConfirmacaoRevisao(false);
    setObservacoesDiario('');
    alert(`Fechamento diário de ${dataFechamento} registrado com sucesso! A guia permanece ativa para os próximos turnos.`);
  };

  // Handler de submissão do Fechamento Final
  const handleConfirmarFechamentoFinal = () => {
    if (!confirmacaoFinal) {
      alert('É necessário marcar a confirmação formal de encerramento da guia.');
      return;
    }

    const peneirasMap: Record<string, number> = {};
    for (const [pen, d] of Object.entries(totaisGerais.totalPorPeneira)) {
      peneirasMap[pen] = d.sacas;
    }

    const final: FechamentoFinalGuia = {
      concluido: true,
      dataHoraConclusao: new Date().toISOString(),
      usuario: currentUser,
      volumeInicialSacas: balanco.volumeInicialSacas,
      volumeTotalProcessadoSacas: balanco.totalSaidasSacas,
      resultadoPorPeneira: peneirasMap,
      producaoLiquidaSacas: balanco.producaoLiquidaSacas,
      repasseSacas: balanco.repasseSacas,
      reaproveitamentoSacas: balanco.reaproveitamentoSacas,
      bagsProduzidos: totaisGerais.totalBags,
      sacasEquivalentes: totaisGerais.totalSacasEquivalentes,
      perdasTotalKg: metricasGerais.perdasRegistradasKg,
      perdasPercentual: metricasGerais.perdasPercentualEfetivo,
      balancoMassa: balanco,
      tempoTotalProcessamentoHoras: metricasGerais.horasProdutivasTotal + metricasGerais.horasParadasTotal,
      horasParadasTotal: metricasGerais.horasParadasTotal,
      produtividadeMediaSacasHora: metricasGerais.ritmoMedioSacasHora || 0,
      observacoes: observacoesFinal || undefined
    };

    onConcluirFechamentoFinal(final);
  };

  const isGuiaConcluida = registro.statusGeral === 'CONCLUIDO' || !!registro.fechamentoFinal?.concluido;

  return (
    <div className="space-y-6">
      {/* Abas de Navegação entre Fechamento Diário e Fechamento Final */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('diario')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'diario'
                ? 'bg-cyan-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <CalendarCheck size={14} />
            Fechamento Diário ({registro.fechamentosDiarios?.length || 0})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('final')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'final'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Lock size={14} />
            Fechamento Final e Balanço de Massa {isGuiaConcluida && '• Concluído'}
          </button>
        </div>

        {guia && (
          <button
            type="button"
            onClick={() => exportarBoletimOperacionalPdf(guia, registro)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 shadow-sm transition-all active:scale-95 cursor-pointer ml-auto"
            title="Exportar Boletim Operacional de Rebenefício Oficial em PDF"
          >
            <FileDown size={14} className="text-cyan-400 dark:text-cyan-600" />
            <span>Boletim Operacional (PDF)</span>
          </button>
        )}
      </div>

      {/* =========================================================================
          SEÇÃO 1: FECHAMENTO DIÁRIO
         ========================================================================= */}
      {activeTab === 'diario' && (
        <div className="space-y-6">
          <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                  <CalendarCheck size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-mono">
                      CHÃO DE FÁBRICA
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Rotina de Encerramento Diário</span>
                  </div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                    Fechamento Diário da Produção • Guia {registro.numeroGuia}
                  </h3>
                </div>
              </div>

              {/* Seletor de Data do Fechamento */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400 uppercase">Data:</span>
                <input
                  type="date"
                  value={dataFechamento}
                  onChange={(e) => setDataFechamento(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            {/* Painel com os Lançamentos do Dia Selecionado */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Bags do Dia
                </span>
                <div className="text-xl font-black text-cyan-600 dark:text-cyan-400 font-mono">
                  {dadosDoDia.quantidadeBags} bags
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Produção Líquida do Dia
                </span>
                <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                  {dadosDoDia.producaoLiquidaSacas} scs
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Repasse e Reaproveitamento
                </span>
                <div className="text-xl font-black text-amber-600 dark:text-amber-400 font-mono">
                  {(dadosDoDia.repasseSacas + dadosDoDia.reaproveitamentoSacas).toFixed(1)} scs
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Horas Produtivas / Paradas
                </span>
                <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
                  {dadosDoDia.horasProdutivas}h / {dadosDoDia.horasParadas}h
                </div>
              </div>
            </div>

            {/* Turnos envolvidos */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Turnos Envolvidos no Fechamento
              </label>
              <div className="flex flex-wrap gap-2">
                {['1º Turno (06h às 14h)', '2º Turno (14h às 22h)', '3º Turno / Noturno', 'Geral'].map((t) => {
                  const sel = turnosSelecionados.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        if (sel) {
                          setTurnosSelecionados(prev => prev.filter(x => x !== t));
                        } else {
                          setTurnosSelecionados(prev => [...prev, t]);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                        sel
                          ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Observações do Fechamento Diário */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Observações do Fechamento Diário
              </label>
              <textarea
                rows={2}
                value={observacoesDiario}
                onChange={(e) => setObservacoesDiario(e.target.value)}
                placeholder="Ex: fechamento do 1º dia concluído com bica corrida conforme; linha limpa para o turno seguinte..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Confirmação e Botão */}
            <div className="p-4 rounded-xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={confirmacaoRevisao}
                  onChange={(e) => setConfirmacaoRevisao(e.target.checked)}
                  className="rounded text-cyan-600 focus:ring-cyan-500 w-4 h-4 cursor-pointer"
                />
                Confirmo que revisei os lançamentos do dia e autorizo o Fechamento Diário.
              </label>

              <button
                type="button"
                onClick={handleConfirmarFechamentoDiario}
                disabled={!confirmacaoRevisao}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold shadow-md transition-all active:scale-95 shrink-0 ${
                  confirmacaoRevisao
                    ? 'bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Save size={16} />
                Registrar Fechamento Diário
              </button>
            </div>
          </div>

          {/* Histórico dos Fechamentos Diários já realizados */}
          <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Histórico de Fechamentos Diários ({registro.fechamentosDiarios?.length || 0})
            </h4>

            {(!registro.fechamentosDiarios || registro.fechamentosDiarios.length === 0) ? (
              <div className="p-8 text-center text-xs text-slate-400 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                Nenhum fechamento diário realizado ainda para esta guia.
              </div>
            ) : (
              <div className="space-y-3">
                {registro.fechamentosDiarios.map((fech, idx) => (
                  <div key={fech.id || idx} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white font-mono">
                          Dia {fech.data}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-mono">
                          {fech.quantidadeBags} bags ({fech.producaoDiaSacas} scs)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Turnos: {fech.turnos?.join(', ') || 'Geral'} • Confirmado por <strong>{fech.usuario}</strong> em {new Date(fech.dataHoraConfirmacao).toLocaleTimeString('pt-BR')}
                      </p>
                      {fech.observacoes && (
                        <p className="text-[11px] text-slate-400 italic">"{fech.observacoes}"</p>
                      )}
                    </div>

                    <div className="text-right font-mono text-[11px] shrink-0 text-slate-500">
                      <div>Acumulado Guia: <strong>{fech.producaoAcumuladaSacas} scs</strong></div>
                      <div>Saldo Restante: <strong>{fech.saldoRestanteSacas} scs</strong></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          SEÇÃO 2: FECHAMENTO FINAL E BALANÇO DE MASSA
         ========================================================================= */}
      {activeTab === 'final' && (
        <div className="space-y-6">
          <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                  isGuiaConcluida
                    ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400'
                }`}>
                  <Lock size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono">
                      ENCERRAMENTO OPERACIONAL
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      isGuiaConcluida
                        ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-mono font-black'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 font-mono'
                    }`}>
                      {isGuiaConcluida ? 'GUIA CONCLUÍDA' : 'EM ANDAMENTO'}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                    Fechamento Final e Balanço de Massa • Guia {registro.numeroGuia}
                  </h3>
                </div>
              </div>

              {isGuiaConcluida && onReabrirGuia && (
                <button
                  type="button"
                  onClick={onReabrirGuia}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 text-xs font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                >
                  <RotateCcw size={14} />
                  Reabrir Registros da Guia
                </button>
              )}
            </div>

            {/* Demonstrativo do Balanço de Massa */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Demonstrativo do Balanço de Massa
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                  balanco.status === 'Equilibrado'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : balanco.status === 'Alerta'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                    : 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30'
                }`}>
                  Status: {balanco.status} (Divergência: {balanco.diferencaPercentual}%)
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Volume de Entrada</span>
                  <span className="text-lg font-black text-slate-900 dark:text-white font-mono">{balanco.volumeInicialSacas} scs</span>
                  <span className="text-[10px] text-slate-400 block font-mono">{(balanco.volumeInicialSacas * pesoRef).toLocaleString('pt-BR')} kg</span>
                </div>

                <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Produção Líquida</span>
                  <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">{balanco.producaoLiquidaSacas} scs</span>
                  <span className="text-[10px] text-slate-400 block font-mono">{(balanco.producaoLiquidaSacas * pesoRef).toLocaleString('pt-BR')} kg</span>
                </div>

                <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Repasse e Reaproveitamento</span>
                  <span className="text-lg font-black text-indigo-600 dark:text-indigo-400 font-mono">{(balanco.repasseSacas + balanco.reaproveitamentoSacas).toFixed(2)} scs</span>
                  <span className="text-[10px] text-slate-400 block font-mono">Linhas auxiliares</span>
                </div>

                <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Diferença de Massa</span>
                  <span className={`text-lg font-black font-mono ${
                    balanco.diferencaMassaSacas === 0 ? 'text-emerald-600' : 'text-amber-600 dark:text-amber-400'
                  }`}>
                    {balanco.diferencaMassaSacas > 0 ? `+${balanco.diferencaMassaSacas}` : balanco.diferencaMassaSacas} scs
                  </span>
                  <span className="text-[10px] text-slate-400 block font-mono">Saldo aberto</span>
                </div>
              </div>
            </div>

            {/* Resumo Consolidado de Chão de Fábrica */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Total de Bags Produzidos</span>
                <div className="text-xl font-black text-slate-900 dark:text-white font-mono">
                  {totaisGerais.totalBags} bags
                </div>
                <p className="text-[11px] text-slate-500 font-mono">{totaisGerais.totalPesoKg.toLocaleString('pt-BR')} kg aferidos</p>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Horas Totais e Paradas</span>
                <div className="text-xl font-black text-slate-900 dark:text-white font-mono">
                  {metricasGerais.horasProdutivasTotal}h prod / {metricasGerais.horasParadasTotal}h paradas
                </div>
                <p className="text-[11px] text-slate-500 font-mono">{registro.paradas?.length || 0} paradas apontadas</p>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Produtividade Média Efetiva</span>
                <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                  {metricasGerais.ritmoMedioSacasHora ? `${metricasGerais.ritmoMedioSacasHora} scs/h` : 'Dados insuficientes'}
                </div>
                <p className="text-[11px] text-slate-500">Ritmo global observado</p>
              </div>
            </div>

            {/* Alerta de Divergência se houver */}
            {balanco.status !== 'Equilibrado' && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Atenção para o Balanço de Massa:</span>
                  Há uma diferença de <strong>{balanco.diferencaMassaSacas} sacas ({balanco.diferencaPercentual}%)</strong> entre a quantidade prevista de entrada e a soma das saídas registradas (produção, repasse, reaproveitamento e resíduos). Verifique se todos os bags e resíduos foram lançados antes de fechar.
                </div>
              </div>
            )}

            {!isGuiaConcluida ? (
              <div className="space-y-4 pt-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Parecer Operacional de Encerramento
                  </label>
                  <textarea
                    rows={3}
                    value={observacoesFinal}
                    onChange={(e) => setObservacoesFinal(e.target.value)}
                    placeholder="Registros finais, destinação de lotes, conformidade de linha e parecer do encarregado de rebenefício..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>

                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={confirmacaoFinal}
                      onChange={(e) => setConfirmacaoFinal(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                    />
                    Declaro que todas as etapas operacionais foram concluídas e confirmo o Fechamento Final da Guia.
                  </label>

                  <button
                    type="button"
                    onClick={handleConfirmarFechamentoFinal}
                    disabled={!confirmacaoFinal}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 shrink-0 ${
                      confirmacaoFinal
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Lock size={16} />
                    Concluir Fechamento Final
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 size={24} className="text-emerald-500 shrink-0" />
                  <div>
                    <span className="font-bold block text-sm">Fechamento Final Concluído com Sucesso!</span>
                    Esta guia foi encerrada por <strong>{registro.fechamentoFinal?.usuario}</strong> em {registro.fechamentoFinal?.dataHoraConclusao ? new Date(registro.fechamentoFinal.dataHoraConclusao).toLocaleString('pt-BR') : '—'}. 
                    Todos os registros e balanço de massa foram consolidados e arquivados no histórico auditável.
                  </div>
                </div>

                {guia && (
                  <button
                    type="button"
                    onClick={() => exportarBoletimOperacionalPdf(guia, registro)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all active:scale-95 cursor-pointer shrink-0"
                    title="Baixar Boletim Operacional de Rebenefício Oficial em PDF"
                  >
                    <FileDown size={15} />
                    <span>Baixar Boletim Oficial (PDF)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
