import React, { useState, useMemo } from 'react';
import { ProductionEntry, WarehouseActivity, ProductionStopItem } from '../../types';
import { ProductionStopsManager } from './ProductionStopsManager';
import {
  ACTIVITY_SECTOR_MAP,
  ALL_ACTIVITIES,
  timeToHours,
  RebeneficioTargetConfig
} from '../../services/warehouseData';
import { GlpExchangeRecord } from '../glp/types';
import {
  EmpilhadeiraItem,
  calcularTaxasMediasGlp,
  calcularCustoGlpAtividade
} from './utils/glpIntegrationUtils';
import { parseFormattedSacas } from './warehouseEntryFormatters';
import {
  Edit3,
  X,
  Check,
  Flame,
  Truck,
  Clock,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';

export interface EditEntryModalProps {
  entry: ProductionEntry;
  onClose: () => void;
  onSave: (entry: ProductionEntry) => void;
  rebeneficioTarget: RebeneficioTargetConfig;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
  listaTerceiros?: string[];
  empilhadeiras?: EmpilhadeiraItem[];
  glpRecords?: GlpExchangeRecord[];
}

export const EditEntryModal: React.FC<EditEntryModalProps> = ({
  entry,
  onClose,
  onSave,
  rebeneficioTarget,
  addNotification,
  listaTerceiros = [],
  empilhadeiras = [],
  glpRecords = [],
}) => {
  const [data, setData] = useState(entry.data);
  const [turno, setTurno] = useState<string>(entry.turno || '1º');
  const [tipoOperacao, setTipoOperacao] = useState<'PROPRIA' | 'TERCEIRO'>(entry.tipoOperacao || 'PROPRIA');
  const [clienteTerceiro, setClienteTerceiro] = useState(entry.clienteTerceiro || '');
  const [atividade, setAtividade] = useState<WarehouseActivity>(entry.atividade);
  const [qtddSacas, setQtddSacas] = useState(
    entry.qtddSacas > 0 ? entry.qtddSacas.toLocaleString('pt-BR') : String(entry.qtddSacas ?? 0)
  );
  const [numGuia, setNumGuia] = useState(entry.numGuia || '');
  const [horasProducao, setHorasProducao] = useState(entry.horasProducao || '00:00');
  const [horasSemProducao, setHorasSemProducao] = useState(entry.horasSemProducao || '00:00');
  const [numColab, setNumColab] = useState(String(entry.numColab || '1'));
  const [detalhes, setDetalhes] = useState(entry.detalhes || '');
  const [motivoParada, setMotivoParada] = useState<string>(entry.motivoParada || '');
  const [paradas, setParadas] = useState<ProductionStopItem[]>(() => entry.paradas || []);

  const [empilhadeiraTag, setEmpilhadeiraTag] = useState<string>(entry.empilhadeiraTag || '');
  const [empilhadeiraNome, setEmpilhadeiraNome] = useState<string>(entry.empilhadeiraNome || '');
  const [empilhadeiraHoras, setEmpilhadeiraHoras] = useState<string>(entry.empilhadeiraHoras || '');
  const [showEmpilhadeiraSection, setShowEmpilhadeiraSection] = useState<boolean>(
    Boolean(entry.empilhadeiraTag || (entry.empilhadeiraHoras && entry.empilhadeiraHoras !== '00:00'))
  );

  const handleSelectEmpilhadeira = (tag: string) => {
    setEmpilhadeiraTag(tag);
    const found = empilhadeiras.find(e => e.tag === tag);
    if (found) {
      setEmpilhadeiraNome(`${found.tag} - ${found.nome}`);
    } else {
      setEmpilhadeiraNome('');
    }
    if (!empilhadeiraHoras && horasProducao && horasProducao !== '00:00') {
      setEmpilhadeiraHoras(horasProducao);
    }
  };

  const currentSacasNum = useMemo(() => {
    return parseFormattedSacas(qtddSacas);
  }, [qtddSacas]);

  const liveGlpPreview = useMemo(() => {
    if (!empilhadeiraTag || !empilhadeiraHoras || empilhadeiraHoras === '00:00') return null;
    const taxas = calcularTaxasMediasGlp(glpRecords || []);
    return calcularCustoGlpAtividade({
      empilhadeiraTag,
      empilhadeiraHoras,
      horasProducao,
      qtddSacas: currentSacasNum
    }, taxas);
  }, [empilhadeiraTag, empilhadeiraHoras, horasProducao, currentSacasNum, glpRecords]);

  const liveSacasPorHora = useMemo(() => {
    const sacas = currentSacasNum;
    const hProd = timeToHours(horasProducao);
    return hProd > 0 ? Math.round(sacas / hProd) : 0;
  }, [currentSacasNum, horasProducao]);

  const liveTaxaUtilizacao = useMemo(() => {
    const hProd = timeToHours(horasProducao);
    const hSemProd = timeToHours(horasSemProducao);
    const total = hProd + hSemProd;
    return total > 0 ? Math.min(100, Math.round((hProd / total) * 100)) : 0;
  }, [horasProducao, horasSemProducao]);

  const isRebeneficio = useMemo(() => {
    return (
      atividade === 'REBENEFÍCIO (PRODUÇÃO)' ||
      atividade === 'REBENEFÍCIO (REPASSE)'
    );
  }, [atividade]);

  const isMetaNotReached = useMemo(() => {
    if (!isRebeneficio) return false;
    const sacas = currentSacasNum;
    return (
      sacas < rebeneficioTarget.metaDiaria ||
      (liveSacasPorHora > 0 && liveSacasPorHora < rebeneficioTarget.metaPorHora)
    );
  }, [isRebeneficio, currentSacasNum, liveSacasPorHora, rebeneficioTarget]);

  const hasJustification = useMemo(() => {
    const trimmed = detalhes.trim();
    return (
      trimmed.length >= 3 &&
      trimmed !== '-' &&
      trimmed !== 'N/A' &&
      trimmed !== 'SEM MOVIMENTAÇÕES NO DIA'
    );
  }, [detalhes]);

  const showJustificationWarning = isRebeneficio && isMetaNotReached && !hasJustification;

  const handleEditQtddSacasChange = (newVal: string) => {
    const trimmed = newVal.trim();
    if (!trimmed) {
      setQtddSacas('');
      return;
    }
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (!digitsOnly) {
      setQtddSacas('');
      return;
    }
    const num = parseInt(digitsOnly, 10);
    setQtddSacas(num.toLocaleString('pt-BR'));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    if (!qtddSacas.trim()) {
      addNotification?.('Preencha a Quantidade de Sacas (digite 0 se não houver).', 'error');
      return;
    }
    if (!numGuia.trim()) {
      addNotification?.('Preencha o Nº da Guia / Lote (digite N/A se não houver).', 'error');
      return;
    }
    if (!horasProducao.trim() || horasProducao === '--:--') {
      addNotification?.('Informe as Horas com Produção (HH:MM).', 'error');
      return;
    }
    if (!numColab.trim()) {
      addNotification?.('Informe o Nº de Colaboradores.', 'error');
      return;
    }
    if (isRebeneficio && isMetaNotReached && !hasJustification) {
      addNotification?.('Preencha a justificativa no campo Detalhes/Observações antes de salvar as alterações.', 'error');
      return;
    }

    const sacas = parseFormattedSacas(qtddSacas);
    const colab = Number(numColab) || 0;
    const setor = ACTIVITY_SECTOR_MAP[atividade];

    onSave({
      ...entry,
      data,
      turno: turno.trim() || '1º',
      tipoOperacao,
      clienteTerceiro: tipoOperacao === 'TERCEIRO' ? (clienteTerceiro.trim().toUpperCase() || 'TERCEIRO') : undefined,
      atividade,
      setor,
      qtddSacas: sacas,
      numGuia: numGuia.trim().toUpperCase(),
      horasProducao,
      horasSemProducao: horasSemProducao || '00:00',
      motivoParada: horasSemProducao !== '00:00' ? (motivoParada || undefined) : undefined,
      paradas: paradas.length > 0 ? paradas : undefined,
      numColab: colab,
      empilhadeiraTag: empilhadeiraTag || undefined,
      empilhadeiraNome: empilhadeiraNome || undefined,
      empilhadeiraHoras: empilhadeiraHoras && empilhadeiraHoras !== '00:00' ? empilhadeiraHoras : undefined,
      custoGlpEstimado: liveGlpPreview && liveGlpPreview.custoGlpTotal > 0 ? liveGlpPreview.custoGlpTotal : (entry.custoGlpEstimado || undefined),
      detalhes:
        detalhes.trim().toUpperCase() ||
        (sacas === 0 ? 'SEM MOVIMENTAÇÕES NO DIA' : '-'),
      sacasPorHora: liveSacasPorHora,
      taxaUtilizacao: liveTaxaUtilizacao,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Supervisor / Operador',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Edit3 size={18} />
            </div>
            <div>
              <h3 className="text-base font-black uppercase tracking-wide">
                Editar Apontamento de Produção
              </h3>
              <p className="text-xs text-slate-400">
                Altere os campos e clique em Salvar para atualizar imediatamente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="p-3.5 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <span>Tipo de Operação</span>
                <span className="text-red-500">*</span>
              </label>
              <span className="text-[10px] uppercase font-bold text-slate-500 font-mono">
                {tipoOperacao === 'PROPRIA' ? '🏢 Operação Própria Capricornio' : '🤝 Prestação de Serviço a Terceiros'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTipoOperacao('PROPRIA')}
                className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  tipoOperacao === 'PROPRIA'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200 shadow-xs ring-2 ring-emerald-500/20'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="text-base">🏢</span>
                <span className="truncate">Capricornio (Própria)</span>
                {tipoOperacao === 'PROPRIA' && <Check size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 ml-auto" />}
              </button>

              <button
                type="button"
                onClick={() => setTipoOperacao('TERCEIRO')}
                className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  tipoOperacao === 'TERCEIRO'
                    ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 text-purple-800 dark:text-purple-200 shadow-xs ring-2 ring-purple-500/20'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="text-base">🤝</span>
                <span className="truncate">Terceiro (Prestação)</span>
                {tipoOperacao === 'TERCEIRO' && <Check size={16} className="text-purple-600 dark:text-purple-400 shrink-0 ml-auto" />}
              </button>
            </div>

            {tipoOperacao === 'TERCEIRO' && (
              <div className="pt-1 animate-in fade-in slide-in-from-top-1 duration-150">
                <label className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 block mb-1">
                  Identificação do Terceiro / Cliente / Parceiro <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  list="terceiros-autocomplete-edit"
                  value={clienteTerceiro}
                  onChange={(e) => setClienteTerceiro(e.target.value.toUpperCase())}
                  placeholder="Ex: FAZENDA PRIMAVERA, EXPORTADORA ALIANÇA, COOXUPÉ..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 border border-indigo-300 dark:border-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase"
                />
                <datalist id="terceiros-autocomplete-edit">
                  {listaTerceiros?.map((terc) => (
                    <option key={terc} value={terc} />
                  ))}
                </datalist>
                {listaTerceiros && listaTerceiros.length > 0 && (
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                    💡 Sugestões cadastradas: {listaTerceiros.slice(0, 5).join(', ')}{listaTerceiros.length > 5 ? '...' : ''}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Data do Registro <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Turno <span className="text-red-500">*</span>
              </label>
              <select
                value={turno}
                onChange={(e) => setTurno(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="1º">1º Turno</option>
                <option value="2º">2º Turno</option>
                <option value="3º">3º Turno</option>
                <option value="Geral">Turno Geral / Único</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Atividade <span className="text-red-500">*</span>
              </label>
              <select
                value={atividade}
                onChange={(e) => setAtividade(e.target.value as WarehouseActivity)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold uppercase text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                {ALL_ACTIVITIES.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Qtdd. Sacas / Volumes <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="0"
                value={qtddSacas}
                onChange={(e) => handleEditQtddSacasChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Nº Guia/Lote <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={numGuia}
                onChange={(e) => setNumGuia(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm uppercase font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Horas C/Prod. <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                required
                value={horasProducao}
                onChange={(e) => setHorasProducao(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Horas S/Prod. (Auto)
              </label>
              <input
                type="time"
                value={horasSemProducao}
                onChange={(e) => setHorasSemProducao(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <ProductionStopsManager
                stops={paradas}
                onChange={setParadas}
                legacyReason={motivoParada}
                onLegacyReasonChange={setMotivoParada}
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Nº Colaboradores <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min={0}
                value={numColab}
                onChange={(e) => setNumColab(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          </div>

          <div className="p-3 bg-slate-100 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showEmpilhadeiraSection}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setShowEmpilhadeiraSection(checked);
                    if (!checked) {
                      setEmpilhadeiraTag('');
                      setEmpilhadeiraNome('');
                      setEmpilhadeiraHoras('');
                    } else if (!empilhadeiraTag && empilhadeiras.length > 0) {
                      handleSelectEmpilhadeira(empilhadeiras[0].tag);
                    }
                  }}
                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer border-slate-300 dark:border-slate-600"
                />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Flame size={14} className="text-amber-500" />
                  <span>Utilizou Empilhadeira nesta Atividade?</span>
                </span>
              </label>

              {empilhadeiraTag && (
                <button
                  type="button"
                  onClick={() => {
                    setEmpilhadeiraTag('');
                    setEmpilhadeiraNome('');
                    setEmpilhadeiraHoras('');
                    setShowEmpilhadeiraSection(false);
                  }}
                  className="text-[10px] text-red-500 hover:underline font-bold cursor-pointer"
                >
                  Remover Máquina
                </button>
              )}
            </div>

            {showEmpilhadeiraSection && (
              <div className="p-3 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/60 rounded-xl space-y-3 animate-in fade-in duration-150">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-black text-amber-900 dark:text-amber-200 uppercase block mb-1 flex items-center gap-1">
                      <Truck size={12} className="text-amber-600" />
                      <span>Equipamento (Patrimônio / GLP)</span>
                    </label>
                    <select
                      value={empilhadeiraTag}
                      onChange={(e) => handleSelectEmpilhadeira(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    >
                      <option value="">Selecione o equipamento...</option>
                      {empilhadeiras.map(eq => (
                        <option key={eq.tag} value={eq.tag}>
                          [{eq.tag}] {eq.nome} ({eq.fonte === 'patrimonio' ? 'Patrimônio' : 'GLP'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-black text-amber-900 dark:text-amber-200 uppercase block mb-1 flex items-center gap-1">
                      <Clock size={12} className="text-amber-600" />
                      <span>Horas de Utilização na Atividade</span>
                    </label>
                    <input
                      type="time"
                      value={empilhadeiraHoras}
                      onChange={(e) => setEmpilhadeiraHoras(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                {liveGlpPreview && liveGlpPreview.custoGlpTotal > 0 && (
                  <div className="p-2.5 rounded-lg bg-amber-100/80 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-amber-950 dark:text-amber-100">
                        Custo Estimado de GLP:
                      </span>
                      <span className="font-mono font-black text-amber-700 dark:text-amber-300 text-sm">
                        R$ {liveGlpPreview.custoGlpTotal.toFixed(2)}
                      </span>
                      {liveGlpPreview.custoGlpPorSaca > 0 && (
                        <span className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                          (R$ {liveGlpPreview.custoGlpPorSaca.toFixed(4)} / saca)
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100">
                      {liveGlpPreview.isEstimado ? 'Estimativa Operacional' : 'Base Horímetro'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Observações
            </label>
            <textarea
              rows={3}
              value={detalhes}
              onChange={(e) => setDetalhes(e.target.value.toUpperCase())}
              placeholder="DESCREVA INFORMAÇÕES OU JUSTIFICATIVA..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs uppercase font-mono font-medium text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            {showJustificationWarning && (
              <div className="mt-1.5 p-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-semibold flex items-center gap-1.5">
                <AlertTriangle size={14} className="shrink-0 text-amber-500" />
                <span>
                  Rebenefício abaixo da meta: informe a justificativa nas observações.
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 size={16} />
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
