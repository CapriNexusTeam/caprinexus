import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageCheck, Plus, Send, Trash2 } from 'lucide-react';
import {
  findSimilarMaterials,
  type SuprimentoDepartamentoCC,
  type SuprimentoMaterial,
  type SuprimentoMotivo,
  type SuprimentoParametro
} from '../../../services/comprasBaseService';
import type { ComprasLocalMvpState, RequisicaoCompraItem } from '../../../types/comprasWorkflow';
import {
  LOCAIS_ALMOXARIFADO_HOMOLOGADOS,
  getParamValueBoolean,
  getParamValueNumber,
  getSaldoDisponivelLocal,
  getUltimoPrecoPago
} from '../../../services/comprasWorkflowService';

interface ComprasNovaSolicitacaoTabProps {
  materiais: SuprimentoMaterial[];
  departamentos: SuprimentoDepartamentoCC[];
  motivos: SuprimentoMotivo[];
  parametros: SuprimentoParametro[];
  mvpState: ComprasLocalMvpState;
  onSubmitRq: (payload: {
    departamentoId?: string;
    departamento: string;
    centroCusto: string;
    codigoCC?: string;
    aprovadorNome?: string;
    aprovadorUsername?: string;
    codigoExterno?: string;
    urgencia: 'NORMAL' | 'URGENTE';
    motivoUrgencia?: string;
    justificativa: string;
    itens: RequisicaoCompraItem[];
  }) => void;
}

export const ComprasNovaSolicitacaoTab: React.FC<ComprasNovaSolicitacaoTabProps> = ({
  materiais,
  departamentos,
  motivos,
  parametros,
  mvpState,
  onSubmitRq
}) => {
  const alcadaPreAprovacao = getParamValueNumber(parametros, 'PAR-01', 10000);
  const motivoObrigatorioUrgencia = true;

  const [deptId, setDeptId] = useState(departamentos[0]?.id || '');
  const [deptManual, setDeptManual] = useState(departamentos[0]?.departamento || 'Armazém');
  const [ccManual, setCcManual] = useState(departamentos[0]?.centro_custo || 'CC-ARM-01');
  const [codigoExterno, setCodigoExterno] = useState('');
  const [urgencia, setUrgencia] = useState<'NORMAL' | 'URGENTE'>('NORMAL');
  const [motivoUrgencia, setMotivoUrgencia] = useState('');
  const [justificativa, setJustificativa] = useState('');

  // Campos de item a adicionar
  const [materialSelecionadoId, setMaterialSelecionadoId] = useState('');
  const [descricaoLivre, setDescricaoLivre] = useState('');
  const [unidadeItem, setUnidadeItem] = useState('UN');
  const [localEstoque, setLocalEstoque] = useState<string>('Sacarias');
  const [quantidadeItem, setQuantidadeItem] = useState('10');
  const [valorEstUnitario, setValorEstUnitario] = useState('25');
  const [atenderPorEstoque, setAtenderPorEstoque] = useState(false);

  const [itens, setItens] = useState<RequisicaoCompraItem[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  const deptSelecionado = useMemo(
    () => departamentos.find(d => d.id === deptId) || null,
    [departamentos, deptId]
  );

  const motivosUrgencia = useMemo(
    () => motivos.filter(m => m.tipo === 'URGENCIA' && m.ativo !== 0 && m.ativo !== false),
    [motivos]
  );

  const materialSelecionado = useMemo(
    () => materiais.find(m => m.id === materialSelecionadoId) || null,
    [materiais, materialSelecionadoId]
  );

  const similaresA1 = useMemo(() => {
    if (materialSelecionadoId || descricaoLivre.trim().length < 3) return [];
    return findSimilarMaterials(materiais, descricaoLivre, '', '');
  }, [materiais, materialSelecionadoId, descricaoLivre]);

  const saldoCheck = useMemo(() => {
    return getSaldoDisponivelLocal(
      mvpState.saldos,
      materialSelecionado?.id,
      materialSelecionado?.codigo || undefined,
      localEstoque
    );
  }, [mvpState.saldos, materialSelecionado, localEstoque]);

  const ultimoPrecoCheck = useMemo(
    () => getUltimoPrecoPago(mvpState.historicoPrecos, materialSelecionado?.codigo),
    [mvpState.historicoPrecos, materialSelecionado?.codigo]
  );

  const valorTotalEstimado = useMemo(
    () =>
      itens.reduce(
        (acc, it) => acc + (it.atenderPorEstoque ? 0 : it.quantidade * it.valorEstimadoUnitario),
        0
      ),
    [itens]
  );

  const handleSelectDepartamento = (id: string) => {
    setDeptId(id);
    const found = departamentos.find(d => d.id === id);
    if (found) {
      setDeptManual(found.departamento);
      setCcManual(found.centro_custo);
    }
  };

  const handleSelectMaterial = (id: string) => {
    setMaterialSelecionadoId(id);
    const mat = materiais.find(m => m.id === id);
    if (mat) {
      setDescricaoLivre(mat.descricao_padronizada);
      setUnidadeItem(mat.unidade_base || 'UN');
      if (mat.local_padrao) setLocalEstoque(mat.local_padrao);
    }
  };

  const handleAddItem = () => {
    setErro(null);
    const qty = Number(quantidadeItem);
    const vUnit = Number(valorEstUnitario);
    const desc = (materialSelecionado?.descricao_padronizada || descricaoLivre).trim();

    if (!desc) {
      setErro('Informe ou selecione um material ou serviço para adicionar.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setErro('Informe uma quantidade válida maior que zero.');
      return;
    }
    if (!atenderPorEstoque && (!Number.isFinite(vUnit) || vUnit < 0)) {
      setErro('Informe um valor unitário estimado válido.');
      return;
    }

    const reserva = atenderPorEstoque ? Math.min(qty, saldoCheck.saldoDisponivel) : 0;
    if (atenderPorEstoque && reserva <= 0) {
      setErro(`Sem saldo disponível em "${localEstoque}" para atendimento por estoque.`);
      return;
    }

    const novoItem: RequisicaoCompraItem = {
      id: `rqi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      materialId: materialSelecionado?.id,
      codigo: materialSelecionado?.codigo || 'AVULSO',
      descricao: desc,
      unidade: materialSelecionado?.unidade_base || unidadeItem || 'UN',
      quantidade: qty,
      valorEstimadoUnitario: atenderPorEstoque ? 0 : vUnit,
      localEstoque,
      saldoFisico: saldoCheck.saldoFisico,
      saldoReservado: saldoCheck.saldoReservado,
      saldoDisponivel: saldoCheck.saldoDisponivel,
      reservaAplicada: reserva,
      atenderPorEstoque
    };

    setItens(prev => [...prev, novoItem]);
    setMaterialSelecionadoId('');
    setDescricaoLivre('');
    setAtenderPorEstoque(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!deptManual.trim() || !ccManual.trim()) {
      setErro('Departamento e Centro de Custo são obrigatórios.');
      return;
    }
    if (itens.length === 0) {
      setErro('Adicione pelo menos um item à solicitação.');
      return;
    }
    if (urgencia === 'URGENTE' && motivoObrigatorioUrgencia && !motivoUrgencia.trim()) {
      setErro('Informe o motivo obrigatório para solicitações marcadas como Urgente (PAR-11).');
      return;
    }
    if (!justificativa.trim()) {
      setErro('Informe a justificativa operacional da solicitação.');
      return;
    }

    onSubmitRq({
      departamentoId: deptSelecionado?.id,
      departamento: deptManual.trim(),
      centroCusto: ccManual.trim(),
      codigoCC: deptSelecionado?.codigo_cc,
      aprovadorNome: deptSelecionado?.aprovador_nome,
      aprovadorUsername: deptSelecionado?.aprovador_username,
      codigoExterno: codigoExterno.trim() || undefined,
      urgencia,
      motivoUrgencia: urgencia === 'URGENTE' ? motivoUrgencia.trim() : undefined,
      justificativa: justificativa.trim(),
      itens
    });

    setItens([]);
    setJustificativa('');
    setMotivoUrgencia('');
    setCodigoExterno('');
    setUrgencia('NORMAL');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">C1 • Nova Solicitação de Compra ou Suprimento</h2>
            <p className="text-xs text-slate-400">
              Checagem de saldo/reserva em estoque e roteamento automático de alçada (PAR-01: R$ {alcadaPreAprovacao.toLocaleString('pt-BR')}).
            </p>
          </div>
          {valorTotalEstimado > alcadaPreAprovacao && (
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
              Exige Pré-Aprovação (&gt; R$ {alcadaPreAprovacao.toLocaleString('pt-BR')})
            </span>
          )}
        </div>

        {erro && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-950/40 text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{erro}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Departamento e Centro de Custo *</label>
            {departamentos.length > 0 ? (
              <select
                value={deptId}
                onChange={e => handleSelectDepartamento(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                {departamentos.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.departamento} ({d.centro_custo})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={deptManual}
                onChange={e => setDeptManual(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Centro de Custo *</label>
            <input
              type="text"
              value={ccManual}
              onChange={e => setCcManual(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Código Externo (ERP)</label>
            <input
              type="text"
              value={codigoExterno}
              onChange={e => setCodigoExterno(e.target.value)}
              placeholder="Opcional (ex.: ERP-1024)"
              className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Urgência</label>
            <select
              value={urgencia}
              onChange={e => setUrgencia(e.target.value as 'NORMAL' | 'URGENTE')}
              className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="NORMAL">Normal</option>
              <option value="URGENTE">Urgente (exige motivo)</option>
            </select>
          </div>
        </div>

        {urgencia === 'URGENTE' && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3.5 space-y-2">
            <label className="block text-xs font-bold text-rose-200">
              Motivo da Urgência *
            </label>
            {motivosUrgencia.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {motivosUrgencia.map(m => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMotivoUrgencia(m.descricao)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:border-rose-400 text-[11px] text-slate-200 cursor-pointer"
                  >
                    {m.descricao}
                  </button>
                ))}
              </div>
            )}
            <input
              type="text"
              value={motivoUrgencia}
              onChange={e => setMotivoUrgencia(e.target.value)}
              placeholder="Descreva o impacto operacional ou selecione um motivo cadastrado..."
              className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-rose-500/40 text-xs text-white"
            />
          </div>
        )}

        {/* Adicionar Item + Checagem de Saldo */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-xs font-bold text-slate-200">Adicionar Item e Checar Saldo em Estoque</h3>
            <span className="text-[11px] text-slate-400">
              Saldo em <strong>{localEstoque}</strong>: Físico {saldoCheck.saldoFisico} | Reservado {saldoCheck.saldoReservado} |{' '}
              <strong className={saldoCheck.saldoDisponivel > 0 ? 'text-emerald-400' : 'text-slate-400'}>
                Disponível {saldoCheck.saldoDisponivel}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end">
            <div className="md:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Item do Catálogo (E1)</label>
              <select
                value={materialSelecionadoId}
                onChange={e => handleSelectMaterial(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
              >
                <option value="">-- Descrição livre ou selecione --</option>
                {materiais.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.codigo} — {m.descricao_padronizada}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Descrição do Item</label>
              <input
                type="text"
                value={descricaoLivre}
                onChange={e => setDescricaoLivre(e.target.value)}
                placeholder="Ex.: Sacaria de Juta 60kg"
                className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
              />
              {similaresA1.length > 0 && (
                <div className="mt-1.5 rounded-lg border border-amber-500/40 bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-200 space-y-1">
                  <div className="font-semibold">A1 • Itens parecidos já cadastrados:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {similaresA1.slice(0, 3).map(sim => (
                      <button
                        key={sim.id}
                        type="button"
                        onClick={() => handleSelectMaterial(sim.id)}
                        className="px-2 py-0.5 rounded bg-slate-900 border border-amber-500/40 hover:bg-amber-500/20 text-[11px] text-amber-100 cursor-pointer"
                      >
                        Usar {sim.codigo} • {sim.descricao_padronizada}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Local Estoque</label>
              <select
                value={localEstoque}
                onChange={e => setLocalEstoque(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
              >
                {LOCAIS_ALMOXARIFADO_HOMOLOGADOS.map(loc => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Qtd / Unid.</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="1"
                  value={quantidadeItem}
                  onChange={e => setQuantidadeItem(e.target.value)}
                  className="w-full h-9 px-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                />
                <input
                  type="text"
                  value={unidadeItem}
                  onChange={e => setUnidadeItem(e.target.value)}
                  className="w-16 h-9 px-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white text-center"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={atenderPorEstoque}
                  onChange={e => setAtenderPorEstoque(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-emerald-500"
                />
                <PackageCheck className="w-4 h-4 text-emerald-400" />
                <span>Atender e reservar do estoque ({localEstoque})</span>
              </label>

              {!atenderPorEstoque && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-slate-400">Valor Est. Unitário (R$):</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={valorEstUnitario}
                    onChange={e => setValorEstUnitario(e.target.value)}
                    className="w-28 h-8 px-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                  {ultimoPrecoCheck && (
                    <span className="text-[11px] px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Último preço pago: R$ {ultimoPrecoCheck.valorUnitario.toFixed(2)} ({ultimoPrecoCheck.fornecedorNome})
                    </span>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleAddItem}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer self-end sm:self-auto"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              <span>Adicionar Item</span>
            </button>
          </div>
        </div>

        {/* Lista de Itens Adicionados */}
        {itens.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 px-3">Item</th>
                  <th className="py-2 px-3">Origem</th>
                  <th className="py-2 px-3 text-right">Qtd</th>
                  <th className="py-2 px-3 text-right">Subtotal Est.</th>
                  <th className="py-2 px-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {itens.map(it => (
                  <tr key={it.id} className="text-slate-200">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-white">{it.descricao}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{it.codigo}</div>
                    </td>
                    <td className="py-2 px-3">
                      {it.atenderPorEstoque ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                          Reserva Estoque ({it.localEstoque}: {it.reservaAplicada})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-semibold">
                          Compra Externa
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">{it.quantidade} {it.unidade}</td>
                    <td className="py-2 px-3 text-right font-mono">
                      R$ {(it.atenderPorEstoque ? 0 : it.quantidade * it.valorEstimadoUnitario).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setItens(prev => prev.filter(x => x.id !== it.id))}
                        className="p-1.5 rounded-lg hover:bg-rose-950/50 text-rose-400 cursor-pointer"
                        aria-label="Remover item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Justificativa Operacional *</label>
          <textarea
            rows={2}
            value={justificativa}
            onChange={e => setJustificativa(e.target.value)}
            placeholder="Descreva a necessidade da compra ou suprimento..."
            className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <div className="text-xs text-slate-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>
              Total Estimado: <strong className="text-white font-mono">R$ {valorTotalEstimado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
            </span>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Enviar Solicitação</span>
          </button>
        </div>
      </div>
    </form>
  );
};
