// src/components/produtividadeOperacional/components/ProducaoForm.tsx
// Formulário e Histórico Operacional de Produção • Bags, Acumulados e Resultados

import React, { useState } from 'react';
import { 
  Package, 
  Plus, 
  Trash2, 
  Scale, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Layers, 
  TrendingUp, 
  RefreshCw, 
  Tag, 
  AlertCircle 
} from 'lucide-react';
import { 
  ProducaoBag, 
  ProducaoResultadoItem, 
  CorGuia, 
  TipoProducaoResultado 
} from '../types';
import { calcularTotaisProducao, formatarMinutosParaHorasStr, calcularDuracaoMinutos } from '../services/registroOperacionalService';

interface ProducaoFormProps {
  numeroGuia: string;
  currentUser: string;
  pesoReferenciaSacaKg: number;
  peneirasAlvo: string[];
  bags: ProducaoBag[];
  resultados: ProducaoResultadoItem[];
  onAddBag: (bag: ProducaoBag) => void;
  onDeleteBag: (id: string) => void;
  onAddResultado: (res: ProducaoResultadoItem) => void;
  onDeleteResultado: (id: string) => void;
}

const TURNOS = ['1º Turno (06h às 14h)', '2º Turno (14h às 22h)', '3º Turno / Noturno', 'Geral'];

export const ProducaoForm: React.FC<ProducaoFormProps> = ({
  numeroGuia,
  currentUser,
  pesoReferenciaSacaKg,
  peneirasAlvo,
  bags,
  resultados,
  onAddBag,
  onDeleteBag,
  onAddResultado,
  onDeleteResultado
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'bags' | 'resultados'>('bags');

  // Estado para Lançamento de Bag
  const [dataBag, setDataBag] = useState(() => new Date().toISOString().split('T')[0]);
  const [turnoBag, setTurnoBag] = useState(TURNOS[0]);
  const [horaInicioBag, setHoraInicioBag] = useState('07:00');
  const [horaTerminoBag, setHoraTerminoBag] = useState('08:00');
  const [peneiraBag, setPeneiraBag] = useState(peneirasAlvo[0] || '16/18');
  const [numeroBag, setNumeroBag] = useState(() => `BAG-${String(bags.length + 1).padStart(3, '0')}`);
  const [pesoKgBag, setPesoKgBag] = useState<number>(1000); // 1000 kg padrão big bag
  const [conferidoBag, setConferidoBag] = useState<boolean>(true);
  const [colaboradorBag, setColaboradorBag] = useState(currentUser);
  const [observacoesBag, setObservacoesBag] = useState('');

  // Estado para Lançamento de Resultado
  const [dataRes, setDataRes] = useState(() => new Date().toISOString().split('T')[0]);
  const [corGuiaRes, setCorGuiaRes] = useState<CorGuia>('Verde');
  const [tipoProducaoRes, setTipoProducaoRes] = useState<TipoProducaoResultado>('Produção');
  const [horaInicioRes, setHoraInicioRes] = useState('07:00');
  const [horaTerminoRes, setHoraTerminoRes] = useState('17:00');
  const [quantidadeSacasRes, setQuantidadeSacasRes] = useState<number>(100);
  const [colaboradorRes, setColaboradorRes] = useState(currentUser);
  const [observacoesRes, setObservacoesRes] = useState('');

  // Cálculo de sacas do bag atual
  const pesoRef = pesoReferenciaSacaKg > 0 ? pesoReferenciaSacaKg : 60;
  const sacasBagCalculadas = pesoKgBag > 0 ? Number((pesoKgBag / pesoRef).toFixed(2)) : 0;

  // Totais acumulados
  const totaisAcumulados = React.useMemo(() => {
    let pesoTotal = 0;
    let sacasTotal = 0;
    const porPeneira: Record<string, { bags: number; pesoKg: number; sacas: number }> = {};

    for (const b of bags) {
      const p = Number(b.pesoKg) || 0;
      const s = Number(b.sacasEquivalentes) || (pesoRef > 0 ? p / pesoRef : 0);
      pesoTotal += p;
      sacasTotal += s;

      const pen = b.peneira || 'Não informada';
      if (!porPeneira[pen]) {
        porPeneira[pen] = { bags: 0, pesoKg: 0, sacas: 0 };
      }
      porPeneira[pen].bags += 1;
      porPeneira[pen].pesoKg += p;
      porPeneira[pen].sacas += s;
    }

    let prodLiq = 0;
    let reaprov = 0;
    let repasse = 0;

    for (const r of resultados) {
      const q = Number(r.quantidadeSacas) || 0;
      if (r.tipoProducao === 'Produção') prodLiq += q;
      else if (r.tipoProducao === 'Reaproveitamento') reaprov += q;
      else if (r.tipoProducao === 'Repasse') repasse += q;
    }

    if (prodLiq === 0 && sacasTotal > 0) {
      prodLiq = sacasTotal;
    }

    return {
      totalBags: bags.length,
      pesoTotal: Number(pesoTotal.toFixed(2)),
      sacasTotal: Number(sacasTotal.toFixed(2)),
      producaoLiquidaSacas: Number(prodLiq.toFixed(2)),
      reaproveitamentoSacas: Number(reaprov.toFixed(2)),
      repasseSacas: Number(repasse.toFixed(2)),
      porPeneira
    };
  }, [bags, resultados, pesoRef]);

  const handleAddBagSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Verificação de duplicidade de número do bag
    const duplicado = bags.some(b => b.numeroBag.trim().toLowerCase() === numeroBag.trim().toLowerCase());
    if (duplicado) {
      const confirma = window.confirm(`O bag "${numeroBag}" já possui apontamento anterior nesta guia. Deseja registrar mesmo assim?`);
      if (!confirma) return;
    }

    const novo: ProducaoBag = {
      id: `bag-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      data: dataBag,
      turno: turnoBag,
      horaInicio: horaInicioBag,
      horaTermino: horaTerminoBag,
      peneira: peneiraBag,
      numeroBag: numeroBag.trim().toUpperCase(),
      pesoKg: pesoKgBag,
      sacasEquivalentes: sacasBagCalculadas,
      conferido: conferidoBag,
      colaborador: colaboradorBag,
      observacoes: observacoesBag || undefined,
      criadoEm: new Date().toISOString()
    };

    onAddBag(novo);

    // Sugere próximo número de bag
    setNumeroBag(`BAG-${String(bags.length + 2).padStart(3, '0')}`);
    setObservacoesBag('');
  };

  const handleAddResultadoSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const novo: ProducaoResultadoItem = {
      id: `res-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      data: dataRes,
      corGuia: corGuiaRes,
      tipoProducao: tipoProducaoRes,
      numeroGuia,
      horaInicio: horaInicioRes,
      horaTermino: horaTerminoRes,
      quantidadeSacas: quantidadeSacasRes,
      observacoes: observacoesRes || undefined,
      colaborador: colaboradorRes,
      criadoEm: new Date().toISOString()
    };

    onAddResultado(novo);
    setObservacoesRes('');
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. CARDS DE PRODUÇÃO ACUMULADA (CÁLCULO AUTOMÁTICO EM TEMPO REAL)
         ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total de Bags e Peso */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total de Bags</span>
            <Package size={16} className="text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {totaisAcumulados.totalBags} <span className="text-xs font-normal text-slate-400">unidades</span>
          </div>
          <p className="text-[11px] text-slate-500 font-mono mt-1">
            Peso Total: <strong>{totaisAcumulados.pesoTotal.toLocaleString('pt-BR')} kg</strong>
          </p>
        </div>

        {/* Card 2: Produção Líquida em Sacas */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Produção Líquida</span>
            <TrendingUp size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            {totaisAcumulados.producaoLiquidaSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Base: {pesoRef} kg por saca
          </p>
        </div>

        {/* Card 3: Reaproveitamento */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Reaproveitamento</span>
            <RefreshCw size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {totaisAcumulados.reaproveitamentoSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Identificado separadamente
          </p>
        </div>

        {/* Card 4: Repasse Operacional */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Repasse de Linha</span>
            <Layers size={16} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
            {totaisAcumulados.repasseSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Não duplicado na produção líquida
          </p>
        </div>
      </div>

      {/* Distribuição de Bags por Peneira */}
      {Object.keys(totaisAcumulados.porPeneira).length > 0 && (
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs">
          <span className="font-bold uppercase tracking-wider text-slate-500 block mb-2">
            Distribuição de Bags por Peneira:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Object.entries(totaisAcumulados.porPeneira).map(([pen, dados]) => (
              <div key={pen} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="font-bold text-slate-800 dark:text-slate-200 text-[11px] block">Peneira {pen}</span>
                <span className="font-mono text-cyan-600 dark:text-cyan-400 font-bold block">{dados.bags} bags</span>
                <span className="text-[10px] text-slate-400 font-mono">{dados.sacas.toFixed(1)} scs ({dados.pesoKg} kg)</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          2. NAVEGAÇÃO ENTRE APONTAMENTO DE BAGS E RESULTADOS DE PRODUÇÃO
         ========================================================================= */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('bags')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeSubTab === 'bags'
              ? 'bg-cyan-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Package size={14} />
          Apontamento de Bags ({bags.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('resultados')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeSubTab === 'resultados'
              ? 'bg-cyan-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <TrendingUp size={14} />
          Registro de Resultados ({resultados.length})
        </button>
      </div>

      {/* =========================================================================
          3. SEÇÃO 1: APONTAMENTO DE BAGS (PRODUÇÃO OPERACIONAL)
         ========================================================================= */}
      {activeSubTab === 'bags' && (
        <div className="space-y-6">
          <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                  <Package size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-mono">
                      CHÃO DE FÁBRICA
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Pesagem e Ensaque</span>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                    Novo Bag de Produção • Guia {numeroGuia}
                  </h3>
                </div>
              </div>
            </div>

            <form onSubmit={handleAddBagSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Data */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Data do Apontamento
                  </label>
                  <input
                    type="date"
                    required
                    value={dataBag}
                    onChange={(e) => setDataBag(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* Turno */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Turno Operacional
                  </label>
                  <select
                    value={turnoBag}
                    onChange={(e) => setTurnoBag(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                  >
                    {TURNOS.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                {/* Hora Início */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Hora Início
                  </label>
                  <input
                    type="time"
                    required
                    value={horaInicioBag}
                    onChange={(e) => setHoraInicioBag(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* Hora Término */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Hora Término
                  </label>
                  <input
                    type="time"
                    required
                    value={horaTerminoBag}
                    onChange={(e) => setHoraTerminoBag(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* Peneira */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Peneira
                  </label>
                  <select
                    value={peneiraBag}
                    onChange={(e) => setPeneiraBag(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                  >
                    {peneirasAlvo.map(p => (
                      <option key={p} value={p}>Peneira {p}</option>
                    ))}
                  </select>
                </div>

                {/* Número do Bag */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Identificação / Número do Bag
                  </label>
                  <input
                    type="text"
                    required
                    value={numeroBag}
                    onChange={(e) => setNumeroBag(e.target.value)}
                    placeholder="Ex: BAG-001"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200 uppercase"
                  />
                </div>

                {/* Peso do Bag (kg) */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Peso Líquido (kg)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={pesoKgBag}
                    onChange={(e) => setPesoKgBag(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-cyan-600 dark:text-cyan-400"
                  />
                </div>

                {/* Sacas Equivalentes (Automático) */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Sacas Equivalentes ({pesoRef}kg)
                  </label>
                  <div className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 font-mono font-black text-emerald-600 dark:text-emerald-400">
                    {sacasBagCalculadas.toLocaleString('pt-BR')} scs
                  </div>
                </div>

                {/* Conferência */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Conferência Operacional
                  </label>
                  <select
                    value={conferidoBag ? 'sim' : 'nao'}
                    onChange={(e) => setConferidoBag(e.target.value === 'sim')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                  >
                    <option value="sim">Conferido: Sim</option>
                    <option value="nao">Conferido: Não</option>
                  </select>
                </div>

                {/* Colaborador */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Colaborador Responsável
                  </label>
                  <input
                    type="text"
                    required
                    value={colaboradorBag}
                    onChange={(e) => setColaboradorBag(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* Observações */}
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Observações Operacionais
                  </label>
                  <input
                    type="text"
                    value={observacoesBag}
                    onChange={(e) => setObservacoesBag(e.target.value)}
                    placeholder="Opcional: lacre, lote de bica, detalhes da pesagem..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md transition-all active:scale-95"
                >
                  <Plus size={16} />
                  Salvar Apontamento de Bag
                </button>
              </div>
            </form>
          </div>

          {/* Tabela do Histórico de Bags */}
          <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Histórico de Bags Produzidos ({bags.length})
            </h4>

            {bags.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                Nenhum bag registrado nesta guia ainda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3">Bag</th>
                      <th className="py-2.5 px-3">Data e Horário</th>
                      <th className="py-2.5 px-3">Turno</th>
                      <th className="py-2.5 px-3">Peneira</th>
                      <th className="py-2.5 px-3 text-right">Peso (kg)</th>
                      <th className="py-2.5 px-3 text-right">Sacas Eq.</th>
                      <th className="py-2.5 px-3 text-center">Conferido</th>
                      <th className="py-2.5 px-3">Colaborador</th>
                      <th className="py-2.5 px-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
                    {bags.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-bold text-cyan-600 dark:text-cyan-400">{b.numeroBag}</td>
                        <td className="py-2.5 px-3 text-slate-500">{b.data} ({b.horaInicio} às {b.horaTermino})</td>
                        <td className="py-2.5 px-3 text-slate-500 font-sans">{b.turno}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-700 dark:text-slate-300">{b.peneira}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-800 dark:text-slate-200">{b.pesoKg} kg</td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">{b.sacasEquivalentes} scs</td>
                        <td className="py-2.5 px-3 text-center font-sans">
                          {b.conferido ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 font-bold px-1.5 py-0.5 rounded bg-emerald-500/10">
                              <CheckCircle2 size={12} /> Sim
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 font-bold px-1.5 py-0.5 rounded bg-amber-500/10">
                              <XCircle size={12} /> Não
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 font-sans">{b.colaborador}</td>
                        <td className="py-2.5 px-3 text-right font-sans">
                          <button
                            type="button"
                            onClick={() => onDeleteBag(b.id)}
                            className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="Excluir apontamento"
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
      )}

      {/* =========================================================================
          4. SEÇÃO 2: RESULTADOS DE PRODUÇÃO (PRODUÇÃO, REAPROVEITAMENTO E REPASSE)
         ========================================================================= */}
      {activeSubTab === 'resultados' && (
        <div className="space-y-6">
          <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <TrendingUp size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono">
                      RESULTADO OPERACIONAL
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Lançamento de Sacas</span>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                    Registro de Resultado de Produção • Guia {numeroGuia}
                  </h3>
                </div>
              </div>
            </div>

            <form onSubmit={handleAddResultadoSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Data */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={dataRes}
                    onChange={(e) => setDataRes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* Cor da Guia */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Cor da Guia
                  </label>
                  <select
                    value={corGuiaRes}
                    onChange={(e) => setCorGuiaRes(e.target.value as CorGuia)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                  >
                    <option value="Verde">Verde (Normal)</option>
                    <option value="Amarela">Amarela (Atenção)</option>
                    <option value="Vermelha">Vermelha (Urgente / Risco)</option>
                  </select>
                </div>

                {/* Tipo de Produção (Produção, Reaproveitamento, Repasse) */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Tipo de Produção
                  </label>
                  <select
                    value={tipoProducaoRes}
                    onChange={(e) => setTipoProducaoRes(e.target.value as TipoProducaoResultado)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                  >
                    <option value="Produção">Produção Líquida</option>
                    <option value="Reaproveitamento">Reaproveitamento</option>
                    <option value="Repasse">Repasse</option>
                  </select>
                </div>

                {/* Quantidade em Sacas */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Quantidade de Sacas
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    required
                    value={quantidadeSacasRes}
                    onChange={(e) => setQuantidadeSacasRes(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-emerald-600 dark:text-emerald-400"
                  />
                </div>

                {/* Hora Início */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Hora Início
                  </label>
                  <input
                    type="time"
                    required
                    value={horaInicioRes}
                    onChange={(e) => setHoraInicioRes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* Hora Término */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Hora Término
                  </label>
                  <input
                    type="time"
                    required
                    value={horaTerminoRes}
                    onChange={(e) => setHoraTerminoRes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* Colaborador */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Colaborador
                  </label>
                  <input
                    type="text"
                    required
                    value={colaboradorRes}
                    onChange={(e) => setColaboradorRes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* Observações */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Observações
                  </label>
                  <input
                    type="text"
                    value={observacoesRes}
                    onChange={(e) => setObservacoesRes(e.target.value)}
                    placeholder="Opcional: lote, linha, notas do operador..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all active:scale-95"
                >
                  <Plus size={16} />
                  Salvar Resultado
                </button>
              </div>
            </form>
          </div>

          {/* Tabela de Resultados */}
          <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Resultados Registrados ({resultados.length})
            </h4>

            {resultados.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                Nenhum resultado registrado ainda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3">Data e Horário</th>
                      <th className="py-2.5 px-3">Cor da Guia</th>
                      <th className="py-2.5 px-3">Tipo de Produção</th>
                      <th className="py-2.5 px-3 text-right">Volume (Sacas)</th>
                      <th className="py-2.5 px-3">Colaborador</th>
                      <th className="py-2.5 px-3">Observações</th>
                      <th className="py-2.5 px-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
                    {resultados.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {r.data} ({r.horaInicio} às {r.horaTermino})
                        </td>
                        <td className="py-2.5 px-3 font-sans">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            r.corGuia === 'Verde' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' :
                            r.corGuia === 'Amarela' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' :
                            'bg-red-500/15 text-red-600 dark:text-red-400'
                          }`}>
                            {r.corGuia}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-sans font-bold">
                          <span className={`px-2 py-0.5 rounded text-[10px] ${
                            r.tipoProducao === 'Produção' ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400' :
                            r.tipoProducao === 'Reaproveitamento' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' :
                            'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                          }`}>
                            {r.tipoProducao}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                          {r.quantidadeSacas} scs
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 font-sans">{r.colaborador}</td>
                        <td className="py-2.5 px-3 text-slate-400 font-sans">{r.observacoes || '—'}</td>
                        <td className="py-2.5 px-3 text-right font-sans">
                          <button
                            type="button"
                            onClick={() => onDeleteResultado(r.id)}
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
      )}
    </div>
  );
};
