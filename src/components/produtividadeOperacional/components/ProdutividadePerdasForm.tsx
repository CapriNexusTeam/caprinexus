// src/components/produtividadeOperacional/components/ProdutividadePerdasForm.tsx
// Acompanhamento Automático da Produtividade • Ritmo e Controle de Quebra e Perdas (0,23%)

import React, { useState } from 'react';
import { 
  TrendingUp, 
  Clock, 
  Scale, 
  AlertCircle, 
  CheckCircle2, 
  Plus, 
  Trash2, 
  Layers, 
  Activity, 
  Sliders, 
  HelpCircle 
} from 'lucide-react';
import { 
  RegistroOperacionalGuia, 
  QuebraPerdaItem, 
  CategoriaQuebraPerda 
} from '../types';
import { 
  calcularProdutividadeGuia, 
  formatarMinutosParaHorasStr 
} from '../services/registroOperacionalService';

interface ProdutividadePerdasFormProps {
  registro: RegistroOperacionalGuia;
  currentUser: string;
  onAddPerdaItem: (item: QuebraPerdaItem) => void;
  onDeletePerdaItem: (id: string) => void;
  onUpdateLimiteReferencia: (novoLimite: number) => void;
}

const CATEGORIAS_PERDAS: CategoriaQuebraPerda[] = [
  'Pedra',
  'Pó',
  'Quirela',
  'Amostras',
  'Outros Resíduos'
];

export const ProdutividadePerdasForm: React.FC<ProdutividadePerdasFormProps> = ({
  registro,
  currentUser,
  onAddPerdaItem,
  onDeletePerdaItem,
  onUpdateLimiteReferencia
}) => {
  // Cálculos de produtividade consolidados em tempo real
  const metricas = calcularProdutividadeGuia(registro);
  const pesoRef = registro.abertura.pesoReferenciaSacaKg > 0 ? registro.abertura.pesoReferenciaSacaKg : 60;
  const limiteRef = registro.quebrasPerdas?.limitePercentualReferencia ?? 0.23;

  // Estado para Lançamento de Quebra/Perda Individual
  const [dataPerda, setDataPerda] = useState(() => new Date().toISOString().split('T')[0]);
  const [categoriaPerda, setCategoriaPerda] = useState<CategoriaQuebraPerda>(CATEGORIAS_PERDAS[0]);
  const [pesoKgPerda, setPesoKgPerda] = useState<number>(15);
  const [colaboradorPerda, setColaboradorPerda] = useState(currentUser);
  const [observacoesPerda, setObservacoesPerda] = useState('');

  // Estado para Ferramenta de Rateio Rápido de Quebra (Fechamento 100% de Pó, Quirela, Pedra, Amostra)
  const [totalQuebraLoteKg, setTotalQuebraLoteKg] = useState<number>(60);
  const [quebraAmostraKg, setQuebraAmostraKg] = useState<number>(12);
  const [quebraPoKg, setQuebraPoKg] = useState<number>(18);
  const [quebraPedraKg, setQuebraPedraKg] = useState<number>(10);
  const [quebraQuirelaKg, setQuebraQuirelaKg] = useState<number>(15);
  const [quebraOutrosKg, setQuebraOutrosKg] = useState<number>(5);

  const somaDistribuicao = Number((quebraAmostraKg + quebraPoKg + quebraPedraKg + quebraQuirelaKg + quebraOutrosKg).toFixed(2));
  const diferencaDistribuicao = Number((totalQuebraLoteKg - somaDistribuicao).toFixed(2));
  const is100PorcentoFechado = totalQuebraLoteKg > 0 && Math.abs(diferencaDistribuicao) < 0.05;

  const handleLancarQuebraConsolidada = () => {
    if (!is100PorcentoFechado) {
      alert(`A soma dos resíduos (${somaDistribuicao} kg) deve fechar exatamente 100% da quebra total (${totalQuebraLoteKg} kg). Diferença atual: ${diferencaDistribuicao} kg.`);
      return;
    }

    const agora = new Date().toISOString();
    const dataAtual = dataPerda;

    const itensParaAdicionar: { cat: CategoriaQuebraPerda; peso: number; obs: string }[] = [
      { cat: 'Amostras', peso: quebraAmostraKg, obs: 'Amostras oficiais coletadas para classificação' },
      { cat: 'Pó', peso: quebraPoKg, obs: 'Pó de café retirado pelos ciclones/exaustores' },
      { cat: 'Pedra', peso: quebraPedraKg, obs: 'Pedras e impurezas pesadas retidas no catador' },
      { cat: 'Quirela', peso: quebraQuirelaKg, obs: 'Quirelas e grãos miúdos/quebrados' },
      { cat: 'Outros Resíduos', peso: quebraOutrosKg, obs: 'Casca e impurezas leves' }
    ];

    for (const item of itensParaAdicionar) {
      if (item.peso > 0) {
        const scs = Number((item.peso / pesoRef).toFixed(2));
        onAddPerdaItem({
          id: `quebra-${item.cat.toLowerCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          data: dataAtual,
          categoria: item.cat,
          pesoKg: item.peso,
          sacasEquivalentes: scs,
          colaborador: colaboradorPerda,
          observacoes: item.obs,
          criadoEm: agora
        });
      }
    }

    alert(`Quebra total de ${totalQuebraLoteKg} kg lançada com sucesso com rateio 100% equilibrado!`);
  };

  // Edição do limite de referência
  const [isEditingLimite, setIsEditingLimite] = useState(false);
  const [tempLimite, setTempLimite] = useState(limiteRef);

  // Sacas calculadas da perda atual
  const sacasPerdaCalculadas = pesoKgPerda > 0 ? Number((pesoKgPerda / pesoRef).toFixed(2)) : 0;

  // Perda permitida em kg e sacas com base no limite de referência
  const pesoPrevistoTotalKg = metricas.volumePrevistoSacas * pesoRef;
  const perdaPermitidaKg = pesoPrevistoTotalKg > 0 ? Number(((pesoPrevistoTotalKg * limiteRef) / 100).toFixed(2)) : 0;
  const perdaPermitidaSacas = pesoRef > 0 ? Number((perdaPermitidaKg / pesoRef).toFixed(2)) : 0;
  const diferencaKg = Number((metricas.perdasRegistradasKg - perdaPermitidaKg).toFixed(2));

  const handleAddPerdaSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const novo: QuebraPerdaItem = {
      id: `perda-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      data: dataPerda,
      categoria: categoriaPerda,
      pesoKg: pesoKgPerda,
      sacasEquivalentes: sacasPerdaCalculadas,
      colaborador: colaboradorPerda,
      observacoes: observacoesPerda || undefined,
      criadoEm: new Date().toISOString()
    };

    onAddPerdaItem(novo);
    setObservacoesPerda('');
  };

  const handleSaveLimite = () => {
    if (tempLimite >= 0) {
      onUpdateLimiteReferencia(tempLimite);
      setIsEditingLimite(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. PAINEL DE INDICADORES DE PRODUTIVIDADE OPERACIONAL EM TEMPO REAL
         ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Volume Previsto vs Produzido */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Avanço da Guia</span>
            <Activity size={16} className="text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {metricas.percentualAvanco}%
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden mt-1">
            <div 
              className="bg-cyan-500 h-2 rounded-full transition-all duration-500" 
              style={{ width: `${Math.min(100, metricas.percentualAvanco)}%` }}
            />
          </div>
          <p className="text-[10px] text-slate-400 font-mono mt-1">
            {metricas.volumeProduzidoSacas} scs de {metricas.volumePrevistoSacas} scs previstos
          </p>
        </div>

        {/* Card 2: Saldo Restante */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Saldo Restante</span>
            <Layers size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {metricas.volumeRestanteSacas} <span className="text-xs font-normal text-slate-400">scs</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Volume a processar na linha
          </p>
        </div>

        {/* Card 3: Ritmo Médio de Produção */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Ritmo de Produção</span>
            <TrendingUp size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            {metricas.ritmoMedioSacasHora !== null ? (
              <>
                {metricas.ritmoMedioSacasHora} <span className="text-xs font-normal text-slate-400">scs/h</span>
              </>
            ) : (
              <span className="text-sm font-bold text-slate-400">Dados insuficientes</span>
            )}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {metricas.horasProdutivasTotal}h produtivas apontadas
          </p>
        </div>

        {/* Card 4: Projeção de Conclusão */}
        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Estimativa de Conclusão</span>
            <Clock size={16} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
            {metricas.horasRestantesEstimadas !== null ? (
              <>
                {metricas.horasRestantesEstimadas}h <span className="text-xs font-normal text-slate-400">restantes</span>
              </>
            ) : (
              <span className="text-sm font-bold text-slate-400">Dados insuficientes</span>
            )}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Paradas acumuladas: {metricas.horasParadasTotal}h
          </p>
        </div>
      </div>

      {/* =========================================================================
          2. CONTROLE DE QUEBRA E PERDAS (0,23% DE REFERÊNCIA OPERACIONAL)
         ========================================================================= */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-600 dark:text-rose-400">
              <Scale size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-mono">
                  CONTROLE DE QUEBRA E PERDAS
                </span>
                <span className="text-[10px] font-bold text-slate-400">Meta Técnica: {limiteRef}%</span>
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                Monitoramento de Resíduos e Perdas da Linha
              </h3>
            </div>
          </div>

          {/* Configuração do limite de referência */}
          <div className="flex items-center gap-2">
            {isEditingLimite ? (
              <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-xl border border-slate-300 dark:border-slate-700">
                <span className="text-xs font-bold text-slate-500">Limite:</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  value={tempLimite}
                  onChange={(e) => setTempLimite(Number(e.target.value))}
                  className="w-16 px-2 py-1 text-xs font-mono font-bold bg-white dark:bg-slate-900 rounded border border-slate-300 dark:border-slate-700"
                />
                <span className="text-xs font-bold text-slate-500">%</span>
                <button
                  type="button"
                  onClick={handleSaveLimite}
                  className="px-2 py-1 bg-cyan-600 text-white rounded text-xs font-bold"
                >
                  Salvar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTempLimite(limiteRef);
                  setIsEditingLimite(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Sliders size={14} />
                Ajustar Limite ({limiteRef}%)
              </button>
            )}
          </div>
        </div>

        {/* Resumo Comparativo de Perdas */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Perdas Realizadas Apontadas
            </span>
            <div className="text-xl font-black text-rose-600 dark:text-rose-400 font-mono">
              {metricas.perdasRegistradasKg} kg
            </div>
            <span className="text-[11px] text-slate-500 font-mono">
              Equivalente a {metricas.perdasRegistradasSacas} sacas ({metricas.perdasPercentualEfetivo}% da entrada)
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Limite Máximo Teórico ({limiteRef}%)
            </span>
            <div className="text-xl font-black text-slate-800 dark:text-slate-200 font-mono">
              {perdaPermitidaKg} kg
            </div>
            <span className="text-[11px] text-slate-500 font-mono">
              Equivalente a {perdaPermitidaSacas} sacas
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Diferença (Real vs Previsto)
            </span>
            <div className={`text-xl font-black font-mono ${
              diferencaKg > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
            }`}>
              {diferencaKg > 0 ? `+${diferencaKg}` : diferencaKg} kg
            </div>
            <span className="text-[11px] text-slate-400">
              Pendente de validação operacional final
            </span>
          </div>
        </div>

        {/* Nota Técnica de Governança */}
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
          <HelpCircle size={16} className="text-amber-500 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Parâmetro Operacional:</strong> A tolerância técnica de 0,23% atua como limite homologado de engenharia de processos. 
            A quebra total do lote deve ser distribuída (amostras, pó, pedra, quirela e resíduos) até fechar 100% do saldo.
          </p>
        </div>

        {/* =========================================================================
            FERRAMENTA DE RATEIO RÁPIDO DE QUEBRA (100% FECHADO: PÓ, QUIRELA, PEDRA, AMOSTRA)
            (Atende ao padrão operacional do rebenefício com validação de tolerância 0,23%)
           ========================================================================= */}
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-cyan-500/30 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25 font-mono">
                  RATEIO RÁPIDO DA GUIA
                </span>
                <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded ${
                  totalQuebraLoteKg <= perdaPermitidaKg
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                }`}>
                  Tolerância 0,23%: até {perdaPermitidaKg} kg
                </span>
              </div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                Distribuição e Fechamento 100% de Quebra (Pó, Quirela, Pedra e Amostras)
              </h4>
            </div>

            {/* Total da Quebra do Lote */}
            <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase">Quebra Total Aferida:</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={totalQuebraLoteKg}
                onChange={(e) => setTotalQuebraLoteKg(Number(e.target.value))}
                className="w-20 px-2 py-1 text-sm font-black font-mono text-rose-600 dark:text-rose-400 bg-slate-50 dark:bg-slate-950 rounded border border-slate-300 dark:border-slate-700 text-right outline-none"
              />
              <span className="text-xs font-bold text-slate-500">kg</span>
            </div>
          </div>

          {/* Grid dos 5 Resíduos */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block font-mono">1. Amostras</label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={quebraAmostraKg}
                  onChange={(e) => setQuebraAmostraKg(Number(e.target.value))}
                  className="w-full p-1.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
                <span className="text-[11px] font-bold text-slate-400">kg</span>
              </div>
              <span className="text-[10px] text-slate-400 block font-mono">
                {totalQuebraLoteKg > 0 ? `${((quebraAmostraKg / totalQuebraLoteKg) * 100).toFixed(1)}%` : '0%'}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block font-mono">2. Pó de Café</label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={quebraPoKg}
                  onChange={(e) => setQuebraPoKg(Number(e.target.value))}
                  className="w-full p-1.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
                <span className="text-[11px] font-bold text-slate-400">kg</span>
              </div>
              <span className="text-[10px] text-slate-400 block font-mono">
                {totalQuebraLoteKg > 0 ? `${((quebraPoKg / totalQuebraLoteKg) * 100).toFixed(1)}%` : '0%'}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block font-mono">3. Pedra / Catador</label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={quebraPedraKg}
                  onChange={(e) => setQuebraPedraKg(Number(e.target.value))}
                  className="w-full p-1.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
                <span className="text-[11px] font-bold text-slate-400">kg</span>
              </div>
              <span className="text-[10px] text-slate-400 block font-mono">
                {totalQuebraLoteKg > 0 ? `${((quebraPedraKg / totalQuebraLoteKg) * 100).toFixed(1)}%` : '0%'}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block font-mono">4. Quirela</label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={quebraQuirelaKg}
                  onChange={(e) => setQuebraQuirelaKg(Number(e.target.value))}
                  className="w-full p-1.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
                <span className="text-[11px] font-bold text-slate-400">kg</span>
              </div>
              <span className="text-[10px] text-slate-400 block font-mono">
                {totalQuebraLoteKg > 0 ? `${((quebraQuirelaKg / totalQuebraLoteKg) * 100).toFixed(1)}%` : '0%'}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1 col-span-2 sm:col-span-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block font-mono">5. Outros / Casca</label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={quebraOutrosKg}
                  onChange={(e) => setQuebraOutrosKg(Number(e.target.value))}
                  className="w-full p-1.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
                <span className="text-[11px] font-bold text-slate-400">kg</span>
              </div>
              <span className="text-[10px] text-slate-400 block font-mono">
                {totalQuebraLoteKg > 0 ? `${((quebraOutrosKg / totalQuebraLoteKg) * 100).toFixed(1)}%` : '0%'}
              </span>
            </div>
          </div>

          {/* Barra de Fechamento 100% e Botão de Ação */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-mono">
                Soma dos Resíduos: <strong className="text-slate-900 dark:text-white">{somaDistribuicao} kg</strong> / {totalQuebraLoteKg} kg
              </span>

              {is100PorcentoFechado ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold font-mono">
                  <CheckCircle2 size={13} />
                  Fechamento 100% Equilibrado!
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold font-mono">
                  <AlertCircle size={13} />
                  Diferença: {diferencaDistribuicao > 0 ? `+${diferencaDistribuicao}` : diferencaDistribuicao} kg para 100%
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleLancarQuebraConsolidada}
              disabled={!is100PorcentoFechado}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all active:scale-95 cursor-pointer ${
                is100PorcentoFechado
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 size={14} />
              <span>Gravar e Lançar Quebra Consolidada</span>
            </button>
          </div>
        </div>

        {/* Formulário de Apontamento Individual de Perda / Resíduo */}
        <form onSubmit={handleAddPerdaSubmit} className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-3">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Registrar Resíduo ou Saída de Linha
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Data */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Data
              </label>
              <input
                type="date"
                required
                value={dataPerda}
                onChange={(e) => setDataPerda(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              />
            </div>

            {/* Categoria */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Tipo de Resíduo
              </label>
              <select
                value={categoriaPerda}
                onChange={(e) => setCategoriaPerda(e.target.value as CategoriaQuebraPerda)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                {CATEGORIAS_PERDAS.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Peso (kg) */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Peso Medido (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={pesoKgPerda}
                onChange={(e) => setPesoKgPerda(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-rose-600 dark:text-rose-400"
              />
            </div>

            {/* Colaborador */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Colaborador
              </label>
              <input
                type="text"
                required
                value={colaboradorPerda}
                onChange={(e) => setColaboradorPerda(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            {/* Botão */}
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-xs transition-all active:scale-95"
              >
                <Plus size={14} />
                Adicionar
              </button>
            </div>
          </div>
        </form>

        {/* Tabela de Itens de Perda Apontados */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                <th className="py-2 px-3">Data</th>
                <th className="py-2 px-3">Tipo de Resíduo</th>
                <th className="py-2 px-3 text-right">Peso (kg)</th>
                <th className="py-2 px-3 text-right">Sacas Equivalentes</th>
                <th className="py-2 px-3">Colaborador</th>
                <th className="py-2 px-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
              {(registro.quebrasPerdas?.itens || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400 font-sans">
                    Nenhum resíduo ou perda apontado para esta guia até o momento.
                  </td>
                </tr>
              ) : (
                registro.quebrasPerdas.itens.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{item.data}</td>
                    <td className="py-2 px-3 font-sans font-bold text-slate-800 dark:text-slate-200">
                      {item.categoria}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-rose-600 dark:text-rose-400">
                      {item.pesoKg} kg
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-700 dark:text-slate-300">
                      {item.sacasEquivalentes} scs
                    </td>
                    <td className="py-2 px-3 font-sans text-slate-500">{item.colaborador}</td>
                    <td className="py-2 px-3 text-right font-sans">
                      <button
                        type="button"
                        onClick={() => onDeletePerdaItem(item.id)}
                        className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                        title="Excluir"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
