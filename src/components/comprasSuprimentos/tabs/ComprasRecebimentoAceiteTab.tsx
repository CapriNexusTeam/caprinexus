import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  History,
  PackageCheck,
  Search,
  Star,
  Truck,
  Upload,
  Wrench,
  X
} from 'lucide-react';
import type {
  ComprasLocalMvpState,
  PedidoCompra,
  RecebimentoItemConferido,
  RecebimentoPedido
} from '../../../types/comprasWorkflow';
import type { SuprimentoMaterial, SuprimentoParametro } from '../../../services/comprasBaseService';
import { avaliarToleranciaNfPar16 } from '../../../services/comprasWorkflowService';

interface ComprasRecebimentoAceiteTabProps {
  mvpState: ComprasLocalMvpState;
  materiais: SuprimentoMaterial[];
  parametros: SuprimentoParametro[];
  preSelectedPcId?: string | null;
  onClearPreSelectedPc?: () => void;
  onNavigatePedidos: () => void;
  onRegistrarChegada: (input: {
    pc: PedidoCompra;
    nfNumero: string;
    nfValor: number;
    volumes: number;
    fotoEvidenciaDataUrl?: string;
    fotoNome?: string;
    observacaoPortaria?: string;
  }) => Promise<void> | void;
  onConfirmarConferencia: (input: {
    recebimentoId: string;
    itensConferidos: RecebimentoItemConferido[];
    motivoDivergencia?: string;
  }) => Promise<void> | void;
  onEntregarFiscal: (recebimentoId: string) => Promise<void> | void;
  onRegistrarAceiteServico: (input: {
    pc: PedidoCompra;
    tipoExecucao: 'TOTAL' | 'PARCIAL' | 'RECUSA';
    nota: number;
    comentario: string;
    evidenciaDataUrl?: string;
    evidenciaNome?: string;
  }) => Promise<void> | void;
}

const STATUS_BADGE: Record<string, string> = {
  AGUARDANDO_CONFERENCIA: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  PED: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  EPA: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  PRG: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  REC: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  CON: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
};

export const ComprasRecebimentoAceiteTab: React.FC<ComprasRecebimentoAceiteTabProps> = ({
  mvpState,
  materiais,
  parametros,
  preSelectedPcId,
  onClearPreSelectedPc,
  onNavigatePedidos,
  onRegistrarChegada,
  onConfirmarConferencia,
  onEntregarFiscal,
  onRegistrarAceiteServico
}) => {
  const [subTab, setSubTab] = useState<'c10' | 'c11'>('c10');
  const [buscaPc, setBuscaPc] = useState('');
  const [selectedPcId, setSelectedPcId] = useState<string>('');

  // Etapa 1 — Chegada Portaria
  const [nfNumero, setNfNumero] = useState('');
  const [nfValor, setNfValor] = useState('');
  const [volumes, setVolumes] = useState('1');
  const [obsPortaria, setObsPortaria] = useState('');
  const [fotoDataUrl, setFotoDataUrl] = useState<string | undefined>(undefined);
  const [fotoNome, setFotoNome] = useState<string | undefined>(undefined);
  const [erroPortaria, setErroPortaria] = useState<string | null>(null);

  // Etapa 2 — Conferência
  const [conferindoRecId, setConferindoRecId] = useState<string | null>(null);
  const [itensConferencia, setItensConferencia] = useState<RecebimentoItemConferido[]>([]);
  const [motivoDivergencia, setMotivoDivergencia] = useState('');
  const [expandedHistId, setExpandedHistId] = useState<string | null>(null);

  // C11 — Aceite de Serviço
  const [servicoPcId, setServicoPcId] = useState<string>('');
  const [tipoExecucao, setTipoExecucao] = useState<'TOTAL' | 'PARCIAL' | 'RECUSA'>('TOTAL');
  const [notaServico, setNotaServico] = useState<number>(5);
  const [comentarioServico, setComentarioServico] = useState('');
  const [evidenciaServData, setEvidenciaServData] = useState<string | undefined>(undefined);
  const [evidenciaServNome, setEvidenciaServNome] = useState<string | undefined>(undefined);
  const [erroServico, setErroServico] = useState<string | null>(null);

  const servicoCodigos = useMemo(() => {
    return new Set(
      materiais.filter(m => m.tipo_controle === 'SERVICO').map(m => m.codigo.toUpperCase())
    );
  }, [materiais]);

  const isPcServico = (pc: PedidoCompra): boolean => {
    if (pc.itens && pc.itens.some(i => servicoCodigos.has(String(i.codigo || '').toUpperCase()))) {
      return true;
    }
    return /servi[cç]o/i.test(pc.observacoes || '');
  };

  const pedidosRecebiveis = useMemo(() => {
    const q = buscaPc.trim().toLowerCase();
    return mvpState.pedidos.filter(p => {
      const matchBusca =
        !q ||
        p.numero.toLowerCase().includes(q) ||
        p.fornecedorNome.toLowerCase().includes(q) ||
        (p.cotNumero || '').toLowerCase().includes(q);
      return matchBusca && !['CAN', 'CANCELADO', 'REP'].includes(String(p.status));
    });
  }, [mvpState.pedidos, buscaPc]);

  useEffect(() => {
    if (preSelectedPcId) {
      const pc = mvpState.pedidos.find(p => p.id === preSelectedPcId);
      if (pc) {
        setSelectedPcId(pc.id);
        setServicoPcId(pc.id);
        setNfValor(String(pc.valorTotal || ''));
        if (isPcServico(pc)) {
          setSubTab('c11');
        } else {
          setSubTab('c10');
        }
      }
      onClearPreSelectedPc?.();
    }
  }, [preSelectedPcId]);

  const selectedPc = useMemo(
    () => mvpState.pedidos.find(p => p.id === selectedPcId) || pedidosRecebiveis[0] || null,
    [mvpState.pedidos, selectedPcId, pedidosRecebiveis]
  );

  const selectedServicoPc = useMemo(() => {
    if (servicoPcId) return mvpState.pedidos.find(p => p.id === servicoPcId) || null;
    const preferido = pedidosRecebiveis.find(isPcServico);
    return preferido || pedidosRecebiveis[0] || null;
  }, [mvpState.pedidos, servicoPcId, pedidosRecebiveis]);

  const recebimentos = mvpState.recebimentos || [];
  const aceitesServico = mvpState.aceitesServico || [];

  const handleFileRead = (
    file: File | undefined,
    onDone: (dataUrl: string, name: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onDone(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePortariaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPc) {
      setErroPortaria('Selecione um Pedido de Compra (PC) válido.');
      return;
    }
    if (!nfNumero.trim()) {
      setErroPortaria('Informe o número da Nota Fiscal.');
      return;
    }
    const valorNum = Number(nfValor);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErroPortaria('Informe o valor da Nota Fiscal maior que zero.');
      return;
    }
    setErroPortaria(null);
    await onRegistrarChegada({
      pc: selectedPc,
      nfNumero: nfNumero.trim(),
      nfValor: valorNum,
      volumes: Math.max(1, Number(volumes || 1)),
      fotoEvidenciaDataUrl: fotoDataUrl,
      fotoNome: fotoNome,
      observacaoPortaria: obsPortaria.trim() || undefined
    });
    setNfNumero('');
    setObsPortaria('');
    setFotoDataUrl(undefined);
    setFotoNome(undefined);
  };

  const abrirConferencia = (rec: RecebimentoPedido) => {
    setConferindoRecId(rec.id);
    setItensConferencia(
      (rec.itensConferidos || []).map(i => ({ ...i }))
    );
    setMotivoDivergencia(rec.motivoDivergencia || '');
  };

  const recEmConferencia = useMemo(
    () => recebimentos.find(r => r.id === conferindoRecId) || null,
    [recebimentos, conferindoRecId]
  );

  const toleranciaPreview = useMemo(() => {
    if (!recEmConferencia) return null;
    const pc = mvpState.pedidos.find(p => p.id === recEmConferencia.pcId);
    return avaliarToleranciaNfPar16(pc?.valorTotal ?? recEmConferencia.nfValor, recEmConferencia.nfValor, parametros);
  }, [recEmConferencia, mvpState.pedidos, parametros]);

  const handleConfirmarConferenciaClick = async () => {
    if (!recEmConferencia) return;
    await onConfirmarConferencia({
      recebimentoId: recEmConferencia.id,
      itensConferidos: itensConferencia,
      motivoDivergencia: motivoDivergencia.trim() || undefined
    });
    setConferindoRecId(null);
  };

  const handleAceiteServicoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedServicoPc) {
      setErroServico('Selecione o Pedido de Compra de serviço.');
      return;
    }
    if ((tipoExecucao === 'RECUSA' || tipoExecucao === 'PARCIAL') && !comentarioServico.trim()) {
      setErroServico('Informe o comentário detalhando a execução parcial ou recusa (PRG).');
      return;
    }
    setErroServico(null);
    await onRegistrarAceiteServico({
      pc: selectedServicoPc,
      tipoExecucao,
      nota: notaServico,
      comentario: comentarioServico.trim() || 'Serviço executado conforme pedido.',
      evidenciaDataUrl: evidenciaServData,
      evidenciaNome: evidenciaServNome
    });
    setComentarioServico('');
    setEvidenciaServData(undefined);
    setEvidenciaServNome(undefined);
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho e Seletor C10 / C11 */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Truck className="w-4 h-4 text-amber-400" />
            <span>C10–C11 • Recebimento em 2 Etapas e Aceite de Serviço</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Chegada na portaria com evidência, conferência física com tolerância PAR-16 (EPA/PRG/REC/CON) e aceite de serviços.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setSubTab('c10')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                subTab === 'c10' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>C10 • Recebimento ({recebimentos.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('c11')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                subTab === 'c11' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>C11 • Aceite de Serviço ({aceitesServico.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onNavigatePedidos}
            className="h-9 px-3 rounded-xl border border-slate-700 hover:border-amber-500/50 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            Voltar para C8–C9 Pedidos
          </button>
        </div>
      </div>

      {subTab === 'c10' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Etapa 1 — Chegada (Portaria) */}
          <form
            onSubmit={handlePortariaSubmit}
            className="xl:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-amber-400" />
                <span>Etapa 1 • Chegada (Portaria)</span>
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                NF + Foto + Volumes
              </span>
            </div>

            <div>
              <label htmlFor="c10-busca-pc" className="block text-[11px] font-semibold text-slate-300 mb-1">
                Buscar Pedido (PC) ou Fornecedor
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="c10-busca-pc"
                  name="buscaPc"
                  type="text"
                  value={buscaPc}
                  onChange={e => setBuscaPc(e.target.value)}
                  placeholder="Ex.: PC-2026-0001 ou fornecedor..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100 placeholder-slate-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="c10-pc-select" className="block text-[11px] font-semibold text-slate-300 mb-1">
                Pedido de Compra (PC) *
              </label>
              <select
                id="c10-pc-select"
                name="pcId"
                value={selectedPc?.id || ''}
                onChange={e => {
                  const id = e.target.value;
                  setSelectedPcId(id);
                  const pc = mvpState.pedidos.find(p => p.id === id);
                  if (pc) setNfValor(String(pc.valorTotal || ''));
                }}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100"
              >
                {pedidosRecebiveis.length === 0 ? (
                  <option value="">Nenhum PC disponível para recebimento</option>
                ) : (
                  pedidosRecebiveis.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.numero} • {p.fornecedorNome} ({p.status}) — R$ {Number(p.valorTotal || 0).toFixed(2)}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="c10-nf-numero" className="block text-[11px] font-semibold text-slate-300 mb-1">Número NF *</label>
                <input
                  id="c10-nf-numero"
                  name="nfNumero"
                  type="text"
                  value={nfNumero}
                  onChange={e => setNfNumero(e.target.value)}
                  placeholder="Ex.: 123456"
                  className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="c10-nf-valor" className="block text-[11px] font-semibold text-slate-300 mb-1">Valor NF (R$) *</label>
                <input
                  id="c10-nf-valor"
                  name="nfValor"
                  type="number"
                  step="0.01"
                  value={nfValor}
                  onChange={e => setNfValor(e.target.value)}
                  placeholder="0,00"
                  className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="c10-volumes" className="block text-[11px] font-semibold text-slate-300 mb-1">Volumes *</label>
                <input
                  id="c10-volumes"
                  name="volumes"
                  type="number"
                  min={1}
                  value={volumes}
                  onChange={e => setVolumes(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Evidência / Foto da Chegada (NF ou Carga)
              </label>
              <label className="flex items-center justify-center gap-2 h-10 px-3 rounded-xl border border-dashed border-slate-700 hover:border-amber-500/60 bg-slate-950/60 text-xs text-slate-300 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                <span>{fotoNome ? `Selecionada: ${fotoNome}` : 'Anexar foto da portaria'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e =>
                    handleFileRead(e.target.files?.[0], (data, name) => {
                      setFotoDataUrl(data);
                      setFotoNome(name);
                    })
                  }
                />
              </label>
              {fotoDataUrl && (
                <div className="mt-2 relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 p-2 flex items-center gap-3">
                  <img
                    src={fotoDataUrl}
                    alt="Pré-visualização da evidência"
                    className="w-16 h-16 object-cover rounded-lg border border-slate-800"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-slate-200 truncate">{fotoNome}</div>
                    <div className="text-[11px] text-slate-400">Pronta para registro na portaria</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFotoDataUrl(undefined);
                      setFotoNome(undefined);
                    }}
                    aria-label="Remover foto"
                    className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="c10-obs-portaria" className="block text-[11px] font-semibold text-slate-300 mb-1">Observações Portaria</label>
              <textarea
                id="c10-obs-portaria"
                name="obsPortaria"
                rows={2}
                value={obsPortaria}
                onChange={e => setObsPortaria(e.target.value)}
                placeholder="Placa, motorista, integridade externa da embalagem..."
                className="w-full p-2.5 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100"
              />
            </div>

            {erroPortaria && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{erroPortaria}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedPc}
              className="w-full h-10 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Registrar Chegada na Portaria (Etapa 1)
            </button>
          </form>

          {/* Etapa 2 — Conferência e Fila de Recebimentos */}
          <div className="xl:col-span-7 space-y-4">
            {recEmConferencia && (
              <div className="rounded-2xl border border-amber-500/40 bg-slate-900/80 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <ClipboardCheck className="w-4 h-4 text-amber-400" />
                      <span>Etapa 2 • Conferência Física — {recEmConferencia.pcNumero}</span>
                    </h3>
                    <p className="text-xs text-slate-400 tabular-nums">
                      NF {recEmConferencia.nfNumero} • Valor NF: R$ {recEmConferencia.nfValor.toFixed(2)} • {recEmConferencia.volumes} vol.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConferindoRecId(null)}
                    className="p-1.5 rounded-lg bg-slate-950 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Fechar conferência"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {toleranciaPreview && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs flex items-center justify-between gap-2 ${
                      toleranciaPreview.dentroTolerancia
                        ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
                        : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                    }`}
                  >
                    <span>
                      Regra <strong>PAR-16</strong> ({toleranciaPreview.regraTexto}): diferença de{' '}
                      <strong>{toleranciaPreview.diffPct}%</strong> (R$ {toleranciaPreview.diffValor.toFixed(2)})
                    </span>
                    <span className="font-bold">
                      {toleranciaPreview.dentroTolerancia ? 'Dentro da tolerância' : 'Fora da tolerância → PRG'}
                    </span>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-800/90">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/70 text-[11px] uppercase text-slate-400">
                        <th className="py-2.5 px-3">Item</th>
                        <th className="py-2.5 px-3">Pedido</th>
                        <th className="py-2.5 px-3">Recebido</th>
                        <th className="py-2.5 px-3">Avaria</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {itensConferencia.map((item, idx) => (
                        <tr key={`${item.codigo}-${idx}`}>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-white">{item.descricao}</div>
                            <div className="text-[11px] text-slate-400">{item.codigo} • {item.unidade}</div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-300 tabular-nums">{item.qtdPedida}</td>
                          <td className="py-2.5 px-3">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Diminuir quantidade de ${item.descricao}`}
                                onClick={() =>
                                  setItensConferencia(prev =>
                                    prev.map((it, i) =>
                                      i === idx ? { ...it, qtdRecebida: Math.max(0, Number(it.qtdRecebida || 0) - 1) } : it
                                    )
                                  )
                                }
                                className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
                              >
                                -
                              </button>
                              <input
                                id={`c10-qtd-${idx}`}
                                name={`qtdRecebida-${idx}`}
                                aria-label={`Quantidade recebida de ${item.descricao}`}
                                type="number"
                                min={0}
                                step="0.01"
                                value={item.qtdRecebida}
                                onChange={e => {
                                  const val = Math.max(0, Number(e.target.value || 0));
                                  setItensConferencia(prev =>
                                    prev.map((it, i) => (i === idx ? { ...it, qtdRecebida: val } : it))
                                  );
                                }}
                                className="w-20 h-8 px-2 text-center rounded-lg border border-slate-700 bg-slate-950 text-xs text-white tabular-nums"
                              />
                              <button
                                type="button"
                                aria-label={`Aumentar quantidade de ${item.descricao}`}
                                onClick={() =>
                                  setItensConferencia(prev =>
                                    prev.map((it, i) =>
                                      i === idx ? { ...it, qtdRecebida: Number(it.qtdRecebida || 0) + 1 } : it
                                    )
                                  )
                                }
                                className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <label htmlFor={`c10-avaria-${idx}`} className="inline-flex items-center gap-1.5 cursor-pointer text-slate-300">
                              <input
                                id={`c10-avaria-${idx}`}
                                name={`avaria-${idx}`}
                                type="checkbox"
                                checked={Boolean(item.avaria)}
                                onChange={e => {
                                  const checked = e.target.checked;
                                  setItensConferencia(prev =>
                                    prev.map((it, i) => (i === idx ? { ...it, avaria: checked } : it))
                                  );
                                }}
                                className="rounded border-slate-700 bg-slate-950"
                              />
                              <span>Avaria</span>
                            </label>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <label htmlFor="c10-motivo-divergencia" className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Observação ou Motivo de Divergência
                  </label>
                  <input
                    id="c10-motivo-divergencia"
                    name="motivoDivergencia"
                    type="text"
                    value={motivoDivergencia}
                    onChange={e => setMotivoDivergencia(e.target.value)}
                    placeholder="Obrigatório se houver avaria, falta ou divergência de NF"
                    className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConferindoRecId(null)}
                    className="h-9 px-4 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmarConferenciaClick}
                    className="h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Finalizar Conferência (Etapa 2)
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-amber-400" />
                <span>Fila de Chegadas e Conferências (C10)</span>
              </h3>

              {recebimentos.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                  Nenhuma chegada registrada ainda. Use o formulário da Etapa 1 (Portaria) ao lado para iniciar o recebimento.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {recebimentos.map(rec => (
                    <div key={rec.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          {rec.fotoEvidenciaDataUrl && (
                            <img
                              src={rec.fotoEvidenciaDataUrl}
                              alt={`Evidência ${rec.pcNumero}`}
                              className="w-12 h-12 rounded-lg object-cover border border-slate-800 shrink-0"
                            />
                          )}
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-amber-300 font-mono">{rec.pcNumero}</span>
                              <span className="text-xs font-semibold text-white">{rec.fornecedorNome}</span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  STATUS_BADGE[rec.status] || 'bg-slate-800 text-slate-300 border-slate-700'
                                }`}
                              >
                                {rec.status}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                              NF {rec.nfNumero} • R$ {Number(rec.nfValor || 0).toFixed(2)} • {rec.volumes} vol. • Portaria: {rec.registradoPor}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {(rec.status === 'AGUARDANDO_CONFERENCIA' || rec.status === 'EPA' || rec.status === 'PRG') && (
                            <button
                              type="button"
                              onClick={() => abrirConferencia(rec)}
                              className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                            >
                              Conferir (Etapa 2)
                            </button>
                          )}
                          {rec.status === 'REC' && (
                            <button
                              type="button"
                              onClick={() => onEntregarFiscal(rec.id)}
                              className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                            >
                              Marcar Entrega ao Fiscal (CON)
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setExpandedHistId(expandedHistId === rec.id ? null : rec.id)}
                            className="h-8 px-2.5 rounded-lg border border-slate-700 text-[11px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            <span>Linha do Tempo</span>
                          </button>
                        </div>
                      </div>

                      {expandedHistId === rec.id && (rec.historico || []).length > 0 && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                          {(rec.historico || []).map((ev, idx) => (
                            <div key={idx} className="text-[11px] text-slate-300 flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5">
                                <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                                <strong>{ev.status}</strong> — {ev.acao}
                                {ev.detalhe ? ` (${ev.detalhe})` : ''}
                              </span>
                              <span className="text-slate-500 shrink-0">
                                {ev.usuario} • {new Date(ev.dataHora).toLocaleString('pt-BR')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'c11' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <form
            onSubmit={handleAceiteServicoSubmit}
            className="xl:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-400" />
              <span>C11 • Aceite de Serviço</span>
            </h3>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Pedido de Compra de Serviço (PC) *
              </label>
              <select
                value={selectedServicoPc?.id || ''}
                onChange={e => setServicoPcId(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100"
              >
                {pedidosRecebiveis.length === 0 ? (
                  <option value="">Nenhum PC disponível</option>
                ) : (
                  pedidosRecebiveis.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.numero} • {p.fornecedorNome} {isPcServico(p) ? '[Serviço]' : ''} ({p.status})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">Resultado da Execução *</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'TOTAL' as const, label: 'Total (CON)' },
                  { id: 'PARCIAL' as const, label: 'Parcial (EPA)' },
                  { id: 'RECUSA' as const, label: 'Recusar (PRG)' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTipoExecucao(opt.id)}
                    className={`h-9 rounded-xl border text-xs font-semibold cursor-pointer ${
                      tipoExecucao === opt.id
                        ? opt.id === 'RECUSA'
                          ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                          : 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">Avaliação (1 a 5) *</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setNotaServico(n)}
                    aria-label={`Nota ${n}`}
                    className={`h-9 w-10 rounded-xl border flex items-center justify-center gap-1 text-xs font-bold cursor-pointer ${
                      notaServico >= n
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>{n}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Comentário / Laudo do Serviço {tipoExecucao !== 'TOTAL' ? '*' : ''}
              </label>
              <textarea
                rows={3}
                value={comentarioServico}
                onChange={e => setComentarioServico(e.target.value)}
                placeholder="Descreva a conformidade da execução, pendências ou motivo de recusa..."
                className="w-full p-2.5 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Evidência / Anexo</label>
              <label className="flex items-center justify-center gap-2 h-10 px-3 rounded-xl border border-dashed border-slate-700 hover:border-amber-500/60 bg-slate-950/60 text-xs text-slate-300 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                <span>{evidenciaServNome ? `Anexo: ${evidenciaServNome}` : 'Anexar foto ou comprovante'}</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={e =>
                    handleFileRead(e.target.files?.[0], (data, name) => {
                      setEvidenciaServData(data);
                      setEvidenciaServNome(name);
                    })
                  }
                />
              </label>
            </div>

            {erroServico && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{erroServico}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedServicoPc}
              className="w-full h-10 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Registrar Aceite de Serviço
            </button>
          </form>

          <div className="xl:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Histórico de Aceites de Serviço (C11)</span>
            </h3>

            {aceitesServico.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                Nenhum aceite de serviço registrado até o momento.
              </div>
            ) : (
              <div className="space-y-2.5">
                {aceitesServico.map(a => (
                  <div key={a.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-amber-300 font-mono">{a.pcNumero}</span>
                        <span className="text-xs font-semibold text-white">{a.fornecedorNome}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            STATUS_BADGE[a.status] || 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {a.status} • {a.tipoExecucao}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-amber-300 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>{a.nota}/5</span>
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{a.comentario}</p>
                    <div className="text-[11px] text-slate-500">
                      Registrado por {a.registradoPor} em {new Date(a.registradoEm).toLocaleString('pt-BR')}
                      {a.evidenciaNome ? ` • Anexo: ${a.evidenciaNome}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
