import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Scale, Send } from 'lucide-react';
import type {
  SuprimentoFornecedor,
  SuprimentoMotivo,
  SuprimentoParametro
} from '../../../services/comprasBaseService';
import type {
  ComprasLocalMvpState,
  CotacaoFornecedorProposta
} from '../../../types/comprasWorkflow';
import {
  calcularEconomiaContraMedia,
  calcularPropostaCotacao,
  getParamValueNumber,
  getUltimoPrecoPago,
  validarJustificativaVencedorR15,
  validarMinimoCotacoes
} from '../../../services/comprasWorkflowService';

interface ComprasCotacoesTabProps {
  mvpState: ComprasLocalMvpState;
  fornecedores: SuprimentoFornecedor[];
  motivos: SuprimentoMotivo[];
  parametros: SuprimentoParametro[];
  onAdicionarProposta: (cotId: string, proposta: CotacaoFornecedorProposta) => void;
  onEnviarParaAprovacao: (cotId: string, justificativaExcecao?: string) => void;
  onNavigateTab?: (tab: 'c1_nova' | 'c3_aprovacoes' | 'c4_ciclo') => void;
}

export const ComprasCotacoesTab: React.FC<ComprasCotacoesTabProps> = ({
  mvpState,
  fornecedores,
  motivos,
  parametros,
  onAdicionarProposta,
  onEnviarParaAprovacao,
  onNavigateTab
}) => {
  const minCotacoes = getParamValueNumber(parametros, 'PAR-04', 2);
  const validadePadrao = 15;
  const motivosExcecao = motivos.filter(m => m.tipo === 'EXCECAO_COTACAO' && Boolean(m.ativo));

  const [cotSelecionadaId, setCotSelecionadaId] = useState<string>(mvpState.cotacoes[0]?.id || '');
  const [fornNome, setFornNome] = useState('');
  const [fornEmail, setFornEmail] = useState('');
  const [valorItens, setValorItens] = useState('');
  const [frete, setFrete] = useState('0');
  const [impostos, setImpostos] = useState('0');
  const [qtdCompra, setQtdCompra] = useState('1');
  const [fatorConv, setFatorConv] = useState('1');
  const [unidadeBase, setUnidadeBase] = useState('UN');
  const [prazoDias, setPrazoDias] = useState('5');
  const [condicaoPag, setCondicaoPag] = useState('28 DDL');
  const [excecaoJustificativa, setExcecaoJustificativa] = useState('');
  const [modoSelecao, setModoSelecao] = useState<'UM_FORNECEDOR' | 'DIVIDIDA_POR_ITEM'>('UM_FORNECEDOR');
  const [vencedorSelecionadoId, setVencedorSelecionadoId] = useState<string>('');
  const [justificativaR15, setJustificativaR15] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const cotAtiva = useMemo(
    () => mvpState.cotacoes.find(c => c.id === cotSelecionadaId) || mvpState.cotacoes[0] || null,
    [mvpState.cotacoes, cotSelecionadaId]
  );

  const economia = useMemo(
    () => calcularEconomiaContraMedia(cotAtiva?.propostas || []),
    [cotAtiva?.propostas]
  );

  const handleAddProposta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cotAtiva) return;
    if (!fornNome.trim() || Number(valorItens) <= 0) {
      setErro('Informe o fornecedor e o valor dos itens maior que zero.');
      return;
    }
    setErro(null);
    const matched = fornecedores.find(
      f => f.razao_social.toLowerCase() === fornNome.trim().toLowerCase() || f.nome_fantasia.toLowerCase() === fornNome.trim().toLowerCase()
    );
    const proposta = calcularPropostaCotacao({
      fornecedorId: matched?.id || `forn-${Date.now()}`,
      fornecedorNome: fornNome.trim(),
      fornecedorEmail: fornEmail.trim() || matched?.email,
      valorItens: Number(valorItens),
      frete: Number(frete || 0),
      impostos: Number(impostos || 0),
      quantidadeCompra: Number(qtdCompra || 1),
      fatorConversao: Number(fatorConv || 1),
      unidadeBase,
      prazoEntregaDias: Number(prazoDias || 0),
      validadeDias: validadePadrao,
      condicaoPagamento: condicaoPag
    });
    onAdicionarProposta(cotAtiva.id, proposta);
    setFornNome('');
    setFornEmail('');
    setValorItens('');
    setFrete('0');
    setImpostos('0');
  };

  const r15Check = useMemo(
    () =>
      validarJustificativaVencedorR15(
        cotAtiva?.propostas || [],
        vencedorSelecionadoId || undefined,
        justificativaR15
      ),
    [cotAtiva?.propostas, vencedorSelecionadoId, justificativaR15]
  );

  const handleEnviarAprovacao = () => {
    if (!cotAtiva) return;
    const check = validarMinimoCotacoes(cotAtiva.propostas.length, minCotacoes, excecaoJustificativa);
    if (!check.valido) {
      setErro(check.motivoBloqueio || 'Validação de cotações não atendida.');
      return;
    }
    if (modoSelecao === 'UM_FORNECEDOR' && !r15Check.valido) {
      setErro(r15Check.motivoBloqueio || 'Justificativa R15 obrigatória.');
      return;
    }
    setErro(null);
    const extraJust = [excecaoJustificativa.trim(), justificativaR15.trim()].filter(Boolean).join(' | ');
    onEnviarParaAprovacao(cotAtiva.id, extraJust || undefined);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Scale className="w-4 h-4 text-amber-400" />
            <span>C5–C7 • Cotações, Comparativo e Exceção</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Conversão para unidade base, custo total de aquisição (itens, frete e impostos), economia contra a média e trava PAR-04 ({minCotacoes} cotações).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="c6-cotacao-select" className="sr-only">Selecionar cotação</label>
          <select
            id="c6-cotacao-select"
            name="cotacaoSelecionada"
            value={cotAtiva?.id || ''}
            onChange={e => {
              setCotSelecionadaId(e.target.value);
              setVencedorSelecionadoId('');
            }}
            className="h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          >
          {mvpState.cotacoes.length === 0 ? (
            <option value="">Nenhuma cotação disponível</option>
          ) : (
            mvpState.cotacoes.map(c => (
              <option key={c.id} value={c.id}>
                {c.numero} • {c.rqNumero} ({c.status})
              </option>
            ))
          )}
          </select>
        </div>
      </div>

      {!cotAtiva ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-white">Comparativo de Fornecedores (C6) e Regra R15</h3>
              <p className="text-xs text-slate-400 mt-1">
                Nenhuma cotação ativa encontrada no momento. Assim que houver uma cotação em andamento, este painel liberará a alternância entre <strong>Um fornecedor para tudo</strong> e <strong>Menor preço por item (Dividida)</strong> com trava de justificativa R15.
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700 shrink-0 self-start">
              Estado vazio • 0 cotações ativas
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onNavigateTab && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateTab('c4_ciclo')}
                  className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Ir para C4 • Gerar Cotação no Ciclo
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('c3_aprovacoes')}
                  className="h-9 px-4 rounded-xl border border-slate-700 hover:border-amber-500/50 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Ver Fila de Aprovações (C3)
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('c1_nova')}
                  className="h-9 px-4 rounded-xl border border-slate-700 hover:border-amber-500/50 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Abrir Nova Solicitação (C1)
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleAddProposta} className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Nova Proposta de Fornecedor</h3>
            {(() => {
              const rqLinked = mvpState.requisicoes.find(r => r.id === cotAtiva.rqId);
              const precosRefs = (rqLinked?.itens || [])
                .map(it => ({ it, ult: getUltimoPrecoPago(mvpState.historicoPrecos, it.codigo) }))
                .filter(x => Boolean(x.ult));
              if (!precosRefs.length) return null;
              return (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 space-y-1">
                  <div className="text-[11px] font-bold text-amber-300">Referência E8 • Último Preço Pago</div>
                  {precosRefs.map(({ it, ult }) => (
                    <div key={it.id} className="text-[11px] text-amber-100">
                      {it.codigo} ({it.descricao}): <strong>R$ {ult!.valorUnitario.toFixed(2)}</strong> em{' '}
                      {ult!.fornecedorNome} ({ult!.pcNumero || ult!.documentoRef})
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="sm:col-span-2">
                <label htmlFor="c6-fornecedor-nome" className="block text-[11px] font-medium text-slate-300 mb-1">Fornecedor *</label>
                <input
                  id="c6-fornecedor-nome"
                  name="fornecedorNome"
                  type="text"
                  list="fornecedores-compras-list"
                  value={fornNome}
                  onChange={e => setFornNome(e.target.value)}
                  placeholder="Razão social ou nome fantasia"
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
                <datalist id="fornecedores-compras-list">
                  {fornecedores.map(f => (
                    <option key={f.id} value={f.nome_fantasia || f.razao_social} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="c6-valor-itens" className="block text-[11px] font-medium text-slate-300 mb-1">Valor dos Itens (R$) *</label>
                <input
                  id="c6-valor-itens"
                  name="valorItens"
                  type="number"
                  step="0.01"
                  value={valorItens}
                  onChange={e => setValorItens(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="c6-frete" className="block text-[11px] font-medium text-slate-300 mb-1">Frete (R$)</label>
                <input
                  id="c6-frete"
                  name="frete"
                  type="number"
                  step="0.01"
                  value={frete}
                  onChange={e => setFrete(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="c6-impostos" className="block text-[11px] font-medium text-slate-300 mb-1">Impostos (R$)</label>
                <input
                  id="c6-impostos"
                  name="impostos"
                  type="number"
                  step="0.01"
                  value={impostos}
                  onChange={e => setImpostos(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="c6-qtd-compra" className="block text-[11px] font-medium text-slate-300 mb-1">Qtd Compra / Fator Conv.</label>
                <div className="flex gap-1.5">
                  <input
                    id="c6-qtd-compra"
                    name="qtdCompra"
                    aria-label="Quantidade comprada"
                    type="number"
                    step="0.01"
                    value={qtdCompra}
                    onChange={e => setQtdCompra(e.target.value)}
                    title="Quantidade comprada"
                    className="w-1/2 h-9 px-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white tabular-nums"
                  />
                  <input
                    id="c6-fator-conv"
                    name="fatorConversao"
                    aria-label="Fator de conversão para unidade base"
                    type="number"
                    step="0.01"
                    value={fatorConv}
                    onChange={e => setFatorConv(e.target.value)}
                    title="Fator de conversão para unidade base"
                    className="w-1/2 h-9 px-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="c6-unidade-base" className="block text-[11px] font-medium text-slate-300 mb-1">Unidade Base / Prazo (dias)</label>
                <div className="flex gap-1.5">
                  <input
                    id="c6-unidade-base"
                    name="unidadeBase"
                    aria-label="Unidade base"
                    type="text"
                    value={unidadeBase}
                    onChange={e => setUnidadeBase(e.target.value)}
                    className="w-1/2 h-9 px-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  <input
                    id="c6-prazo-dias"
                    name="prazoDias"
                    aria-label="Prazo de entrega em dias"
                    type="number"
                    value={prazoDias}
                    onChange={e => setPrazoDias(e.target.value)}
                    className="w-1/2 h-9 px-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="c6-condicao-pag" className="block text-[11px] font-medium text-slate-300 mb-1">Condição Pagamento</label>
                <input
                  id="c6-condicao-pag"
                  name="condicaoPagamento"
                  type="text"
                  value={condicaoPag}
                  onChange={e => setCondicaoPag(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-9 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Proposta (Validade {validadePadrao}d)</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-300">Modo de Seleção (C6)</span>
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setModoSelecao('UM_FORNECEDOR')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    modoSelecao === 'UM_FORNECEDOR' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Um fornecedor para tudo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModoSelecao('DIVIDIDA_POR_ITEM');
                    setVencedorSelecionadoId('');
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    modoSelecao === 'DIVIDIDA_POR_ITEM' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Menor preço por item (Dividida)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/90">
                <p className="text-[11px] text-slate-400">Média das Propostas</p>
                <p className="text-sm font-bold text-white mt-0.5 tabular-nums">
                  {economia.mediaValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/90">
                <p className="text-[11px] text-slate-400">Menor Custo Total</p>
                <p className="text-sm font-bold text-emerald-300 mt-0.5 tabular-nums">
                  {economia.menorValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-emerald-500/30">
                <p className="text-[11px] text-slate-400">Economia vs. Média</p>
                <p className="text-sm font-bold text-emerald-300 mt-0.5 tabular-nums">
                  {economia.economiaValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} ({economia.economiaPct}%)
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800/90">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[11px] uppercase text-slate-400 bg-slate-950/70 border-b border-slate-800">
                    <th className="py-2.5 px-3">Fornecedor</th>
                    <th className="py-2.5 px-3">Custo Unit. Base</th>
                    <th className="py-2.5 px-3">Custo Total Aquisição</th>
                    <th className="py-2.5 px-3">Prazo / Pagto</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {cotAtiva.propostas.map((p, idx) => {
                    const isEscolhido = vencedorSelecionadoId
                      ? p.fornecedorId === vencedorSelecionadoId
                      : Boolean(p.selecionado);
                    return (
                      <tr
                        key={`${p.fornecedorId}-${idx}`}
                        onClick={() => {
                          if (modoSelecao === 'UM_FORNECEDOR') setVencedorSelecionadoId(p.fornecedorId);
                        }}
                        className={`${
                          modoSelecao === 'UM_FORNECEDOR' ? 'cursor-pointer hover:bg-slate-800/40' : ''
                        } ${isEscolhido ? 'bg-amber-500/10' : ''}`}
                      >
                        <td className="py-2.5 px-3 font-semibold text-white">{p.fornecedorNome}</td>
                        <td className="py-2.5 px-3 text-slate-300 tabular-nums">
                          {p.custoUnitarioBase !== undefined
                            ? `${p.custoUnitarioBase.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/${p.unidadeBase || 'UN'}`
                            : '-'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-amber-300 tabular-nums">
                          {Number(p.custoTotalAquisicao ?? p.valorTotal).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </td>
                        <td className="py-2.5 px-3 text-slate-400 tabular-nums">
                          {p.prazoEntregaDias}d • {p.condicaoPagamento}
                        </td>
                        <td className="py-2.5 px-3">
                          {isEscolhido ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> {p.selecionado ? 'Menor custo' : 'Selecionado'}
                            </span>
                          ) : (
                            <span className="text-slate-500">Comparativa</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {modoSelecao === 'UM_FORNECEDOR' && r15Check.diferencaValor > 0.01 && (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1.5">
                <label htmlFor="c6-justificativa-r15" className="block text-xs font-semibold text-amber-300">
                  Regra R15 • A escolha custa R$ {r15Check.diferencaValor.toFixed(2)} acima do menor preço. Justificativa obrigatória *
                </label>
                <input
                  id="c6-justificativa-r15"
                  name="justificativaR15"
                  type="text"
                  value={justificativaR15}
                  onChange={e => setJustificativaR15(e.target.value)}
                  placeholder="Explique por que não foi selecionado o menor custo total..."
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
            )}

            {cotAtiva.propostas.length < minCotacoes && (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-2">
                <label htmlFor="c6-excecao-select" className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Abaixo do mínimo de {minCotacoes} cotações (PAR-04). Exceção exige justificativa:</span>
                </label>
                <select
                  id="c6-excecao-select"
                  name="excecaoMotivo"
                  value={excecaoJustificativa}
                  onChange={e => setExcecaoJustificativa(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                >
                  <option value="">Selecione um motivo de exceção...</option>
                  {motivosExcecao.map(m => (
                    <option key={m.id} value={m.descricao}>
                      {m.descricao}
                    </option>
                  ))}
                </select>
                <input
                  id="c6-excecao-input"
                  name="excecaoJustificativa"
                  type="text"
                  value={excecaoJustificativa}
                  onChange={e => setExcecaoJustificativa(e.target.value)}
                  placeholder="Ou descreva a justificativa de exceção..."
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
            )}

            {erro && (
              <div className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
                {erro}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleEnviarAprovacao}
                className="h-9 px-4 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Enviar para Aprovação (APC)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
