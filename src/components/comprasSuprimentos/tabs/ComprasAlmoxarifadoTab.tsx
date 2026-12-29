import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  CheckCircle2,
  ClipboardList,
  History,
  PackageMinus,
  Search,
  ShoppingCart
} from 'lucide-react';
import type {
  ComprasLocalMvpState,
  LocalAlmoxarifadoHomologado
} from '../../../types/comprasWorkflow';
import type {
  SuprimentoDepartamentoCC,
  SuprimentoMaterial,
  SuprimentoParametro
} from '../../../services/comprasBaseService';
import {
  LOCAIS_ALMOXARIFADO_HOMOLOGADOS,
  listarSugestoesReposicaoA7,
  type SugestaoReposicaoItem
} from '../../../services/comprasWorkflowService';

interface ComprasAlmoxarifadoTabProps {
  mvpState: ComprasLocalMvpState;
  materiais: SuprimentoMaterial[];
  departamentos: SuprimentoDepartamentoCC[];
  parametros: SuprimentoParametro[];
  onCriarRm: (input: {
    localEstoque: LocalAlmoxarifadoHomologado;
    departamento: string;
    centroCusto: string;
    codigoMaterial: string;
    quantidade: number;
    critico?: boolean;
  }) => Promise<void> | void;
  onAprovarRm: (rmId: string) => Promise<void> | void;
  onEntregarRm: (rmId: string) => Promise<void> | void;
  onTransferir: (input: {
    codigoMaterial: string;
    localOrigem: LocalAlmoxarifadoHomologado;
    localDestino: LocalAlmoxarifadoHomologado;
    quantidade: number;
    observacao?: string;
  }) => Promise<void> | void;
  onGerarRqReposicao: (item: SugestaoReposicaoItem) => Promise<void> | void;
}

export const ComprasAlmoxarifadoTab: React.FC<ComprasAlmoxarifadoTabProps> = ({
  mvpState,
  materiais,
  departamentos,
  onCriarRm,
  onAprovarRm,
  onEntregarRm,
  onTransferir,
  onGerarRqReposicao
}) => {
  const [subTab, setSubTab] = useState<'saldos' | 'rm' | 'transferencia' | 'reposicao' | 'movs'>('saldos');
  const [filtroLocal, setFiltroLocal] = useState<'TODOS' | LocalAlmoxarifadoHomologado>('TODOS');
  const [busca, setBusca] = useState('');

  // A4 — Nova RM
  const [rmLocal, setRmLocal] = useState<LocalAlmoxarifadoHomologado>('Sacarias');
  const [rmCodigo, setRmCodigo] = useState('');
  const [rmQtd, setRmQtd] = useState('1');
  const [rmDeptId, setRmDeptId] = useState(departamentos[0]?.id || '');
  const [rmCritico, setRmCritico] = useState(false);

  // A5 — Transferência
  const [trfCodigo, setTrfCodigo] = useState('');
  const [trfOrigem, setTrfOrigem] = useState<LocalAlmoxarifadoHomologado>('Sacarias');
  const [trfDestino, setTrfDestino] = useState<LocalAlmoxarifadoHomologado>('Papelaria');
  const [trfQtd, setTrfQtd] = useState('1');
  const [trfObs, setTrfObs] = useState('');

  const saldos = mvpState.saldos || [];
  const movimentacoes = mvpState.movimentacoes || [];
  const rms = mvpState.requisicoesMaterial || [];

  const saldosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return saldos.filter(s => {
      const okLocal = filtroLocal === 'TODOS' || s.local === filtroLocal;
      const okQ =
        !q ||
        s.codigoMaterial.toLowerCase().includes(q) ||
        s.descricaoMaterial.toLowerCase().includes(q);
      return okLocal && okQ;
    });
  }, [saldos, filtroLocal, busca]);

  const sugestoesA7 = useMemo(
    () => listarSugestoesReposicaoA7(saldos, materiais),
    [saldos, materiais]
  );

  const saldosNoLocalRm = useMemo(
    () => saldos.filter(s => s.local === rmLocal && s.saldoFisico - s.saldoReservado > 0),
    [saldos, rmLocal]
  );

  const saldosNaOrigemTrf = useMemo(
    () => saldos.filter(s => s.local === trfOrigem && s.saldoFisico - s.saldoReservado > 0),
    [saldos, trfOrigem]
  );

  const handleRmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const codigo = rmCodigo || saldosNoLocalRm[0]?.codigoMaterial || '';
    if (!codigo) return;
    const dept = departamentos.find(d => d.id === rmDeptId) || departamentos[0];
    await onCriarRm({
      localEstoque: rmLocal,
      departamento: dept?.departamento || 'Armazém',
      centroCusto: dept?.codigo_cc || dept?.centro_custo || 'CC-ARM',
      codigoMaterial: codigo,
      quantidade: Math.max(0.01, Number(rmQtd || 1)),
      critico: rmCritico
    });
    setRmQtd('1');
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const codigo = trfCodigo || saldosNaOrigemTrf[0]?.codigoMaterial || '';
    if (!codigo) return;
    await onTransferir({
      codigoMaterial: codigo,
      localOrigem: trfOrigem,
      localDestino: trfDestino,
      quantidade: Math.max(0.01, Number(trfQtd || 1)),
      observacao: trfObs.trim() || undefined
    });
    setTrfObs('');
    setTrfQtd('1');
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho A2–A7 */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Boxes className="w-4 h-4 text-amber-400" />
            <span>A2–A7 • Almoxarifado Novo (Sacarias, Papelaria e EPIs)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Saldos por local, entrada automática pós-conferência (A3), retiradas com reserva e PAR-14 (A4), transferências (A5) e reposição (A7).
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          {[
            { id: 'saldos' as const, label: `A2 • Saldos (${saldos.length})`, icon: <Boxes className="w-3.5 h-3.5" /> },
            { id: 'rm' as const, label: `A4 • Retiradas RM (${rms.length})`, icon: <PackageMinus className="w-3.5 h-3.5" /> },
            { id: 'transferencia' as const, label: 'A5 • Transferências', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
            { id: 'reposicao' as const, label: `A7 • Reposição (${sugestoesA7.length})`, icon: <ShoppingCart className="w-3.5 h-3.5" /> },
            { id: 'movs' as const, label: `A3 • Histórico (${movimentacoes.length})`, icon: <History className="w-3.5 h-3.5" /> }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                subTab === tab.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* A2 — Saldos */}
      {subTab === 'saldos' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <label htmlFor="a2-busca-saldos" className="sr-only">Buscar saldo por código ou descrição</label>
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="a2-busca-saldos"
                name="buscaSaldos"
                type="text"
                value={busca}
                onChange={e => setBusca(e.target.value)}
                placeholder="Buscar por código ou descrição..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              {(['TODOS', ...LOCAIS_ALMOXARIFADO_HOMOLOGADOS] as const).map(loc => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setFiltroLocal(loc)}
                  className={`h-7 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    filtroLocal === loc ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {loc === 'TODOS' ? 'Todos os Locais' : loc}
                </button>
              ))}
            </div>
          </div>

          {saldosFiltrados.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
              Nenhum saldo encontrado nos 3 locais homologados. Conclua uma conferência em C10 ou carregue o seed DEV no Início.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                    <th className="py-2.5 pr-3">Código</th>
                    <th className="py-2.5 px-3">Material</th>
                    <th className="py-2.5 px-3">Local</th>
                    <th className="py-2.5 px-3">Físico</th>
                    <th className="py-2.5 px-3">Reservado</th>
                    <th className="py-2.5 px-3">Disponível</th>
                    <th className="py-2.5 px-3">Custo Médio</th>
                    <th className="py-2.5 pl-3">Mínimo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {saldosFiltrados.map((s, idx) => {
                    const disp = Number((s.saldoFisico - s.saldoReservado).toFixed(2));
                    const abaixoMin = s.estoqueMinimo > 0 && disp <= s.estoqueMinimo;
                    return (
                      <tr key={`${s.local}-${s.codigoMaterial}-${idx}`}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-amber-300">{s.codigoMaterial}</td>
                        <td className="py-2.5 px-3 text-white">{s.descricaoMaterial}</td>
                        <td className="py-2.5 px-3 text-slate-300">{s.local}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-200 tabular-nums">{s.saldoFisico} {s.unidade}</td>
                        <td className="py-2.5 px-3 text-amber-300 tabular-nums">{s.saldoReservado}</td>
                        <td className={`py-2.5 px-3 font-bold tabular-nums ${abaixoMin ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {disp} {s.unidade}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 tabular-nums">
                          {Number(s.custoMedio || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </td>
                        <td className="py-2.5 pl-3 text-slate-400 tabular-nums">{s.estoqueMinimo}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* A4 — Retiradas (RM) */}
      {subTab === 'rm' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <form
            onSubmit={handleRmSubmit}
            className="xl:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3.5"
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-amber-400" />
              <span>Nova Requisição de Material (RM)</span>
            </h3>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Local de Estoque *</label>
              <select
                value={rmLocal}
                onChange={e => {
                  setRmLocal(e.target.value as LocalAlmoxarifadoHomologado);
                  setRmCodigo('');
                }}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              >
                {LOCAIS_ALMOXARIFADO_HOMOLOGADOS.map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Material com Saldo Disponível *</label>
              <select
                value={rmCodigo || saldosNoLocalRm[0]?.codigoMaterial || ''}
                onChange={e => setRmCodigo(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              >
                {saldosNoLocalRm.length === 0 ? (
                  <option value="">Sem saldo disponível neste local</option>
                ) : (
                  saldosNoLocalRm.map(s => (
                    <option key={s.codigoMaterial} value={s.codigoMaterial}>
                      {s.codigoMaterial} • {s.descricaoMaterial} (Disp: {s.saldoFisico - s.saldoReservado} {s.unidade})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Quantidade *</label>
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={rmQtd}
                  onChange={e => setRmQtd(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Centro de Custo *</label>
                <select
                  value={rmDeptId}
                  onChange={e => setRmDeptId(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
                >
                  {departamentos.map(d => (
                    <option key={d.id} value={d.id}>{d.departamento} ({d.codigo_cc})</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rmCritico}
                onChange={e => setRmCritico(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950"
              />
              <span>Item crítico (exige aprovação PAR-14 antes da entrega)</span>
            </label>

            <button
              type="submit"
              disabled={saldosNoLocalRm.length === 0}
              className="w-full h-10 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Reservar Saldo e Abrir RM
            </button>
          </form>

          <div className="xl:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Requisições de Material (A4)</h3>
            {rms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                Nenhuma RM registrada até o momento.
              </div>
            ) : (
              <div className="space-y-2.5">
                {rms.map(rm => (
                  <div key={rm.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-amber-300 font-mono">{rm.numero}</span>
                        <span className="text-xs font-semibold text-white">{rm.localEstoque}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700">
                          {rm.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {rm.departamento} ({rm.centroCusto || '-'}) •{' '}
                        {rm.itens.map(i => `${i.codigo} (${i.quantidade} ${i.unidade})`).join(', ')}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {rm.status === 'AGUARDANDO_APROVACAO' && (
                        <button
                          type="button"
                          onClick={() => onAprovarRm(rm.id)}
                          className="h-8 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                        >
                          Aprovar PAR-14
                        </button>
                      )}
                      {(rm.status === 'ABERTA' || rm.status === 'APROVADA' || rm.status === 'SEPARADA') && (
                        <button
                          type="button"
                          onClick={() => onEntregarRm(rm.id)}
                          className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                        >
                          Baixar e Entregar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* A5 — Transferência */}
      {subTab === 'transferencia' && (
        <form
          onSubmit={handleTransferSubmit}
          className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4 max-w-2xl"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-amber-400" />
            <span>A5 • Transferência entre Locais (Sacarias, Papelaria e EPIs)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Local de Origem *</label>
              <select
                value={trfOrigem}
                onChange={e => {
                  setTrfOrigem(e.target.value as LocalAlmoxarifadoHomologado);
                  setTrfCodigo('');
                }}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              >
                {LOCAIS_ALMOXARIFADO_HOMOLOGADOS.map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Local de Destino *</label>
              <select
                value={trfDestino}
                onChange={e => setTrfDestino(e.target.value as LocalAlmoxarifadoHomologado)}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              >
                {LOCAIS_ALMOXARIFADO_HOMOLOGADOS.map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Item com Saldo na Origem *</label>
              <select
                value={trfCodigo || saldosNaOrigemTrf[0]?.codigoMaterial || ''}
                onChange={e => setTrfCodigo(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              >
                {saldosNaOrigemTrf.length === 0 ? (
                  <option value="">Sem saldo disponível na origem</option>
                ) : (
                  saldosNaOrigemTrf.map(s => (
                    <option key={s.codigoMaterial} value={s.codigoMaterial}>
                      {s.codigoMaterial} • {s.descricaoMaterial} (Disp: {s.saldoFisico - s.saldoReservado})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Quantidade *</label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={trfQtd}
                onChange={e => setTrfQtd(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Observação</label>
            <input
              type="text"
              value={trfObs}
              onChange={e => setTrfObs(e.target.value)}
              placeholder="Motivo da transferência interna..."
              className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
            />
          </div>

          <button
            type="submit"
            disabled={saldosNaOrigemTrf.length === 0 || trfOrigem === trfDestino}
            className="h-10 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
          >
            Confirmar Transferência Vinculada
          </button>
        </form>
      )}

      {/* A7 — Sugestões de Reposição */}
      {subTab === 'reposicao' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>A7 • Itens Abaixo do Mínimo e Ponto de Reposição</span>
          </h3>

          {sugestoesA7.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Todos os itens com mínimo definido estão com saldo saudável.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sugestoesA7.map(item => (
                <div
                  key={`${item.local}-${item.codigoMaterial}`}
                  className="rounded-xl border border-amber-500/30 bg-slate-950/70 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-amber-300 font-mono">{item.codigoMaterial}</span>
                      <span className="text-xs font-semibold text-white">{item.descricaoMaterial}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                        {item.local} • Disp: {item.saldoDisponivel} / Mín: {item.estoqueMinimo}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Sugestão de compra: <strong>{item.quantidadeSugerida} {item.unidade}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onGerarRqReposicao(item)}
                    className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Gerar Solicitação (RQ)
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* A3 — Histórico de Movimentações */}
      {subTab === 'movs' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-amber-400" />
            <span>Histórico Auditável de Movimentações</span>
          </h3>
          {movimentacoes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
              Nenhuma movimentação registrada ainda.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                    <th className="py-2 pr-3">Tipo</th>
                    <th className="py-2 px-3">Material</th>
                    <th className="py-2 px-3">Local</th>
                    <th className="py-2 px-3">Qtd</th>
                    <th className="py-2 px-3">Doc / CC</th>
                    <th className="py-2 px-3">Usuário</th>
                    <th className="py-2 pl-3">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {movimentacoes.map(m => (
                    <tr key={m.id}>
                      <td className="py-2 pr-3 font-bold text-amber-300">{m.tipo}</td>
                      <td className="py-2 px-3 font-mono text-white">{m.codigoMaterial}</td>
                      <td className="py-2 px-3 text-slate-300">{m.localEstoque}</td>
                      <td className="py-2 px-3 font-semibold text-slate-200">{m.quantidade}</td>
                      <td className="py-2 px-3 text-slate-400">
                        {m.documentoRef}{m.centroCusto ? ` • ${m.centroCusto}` : ''}
                      </td>
                      <td className="py-2 px-3 text-slate-300">{m.usuarioNome}</td>
                      <td className="py-2 pl-3 text-slate-500">{new Date(m.criadoEm).toLocaleString('pt-BR')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
