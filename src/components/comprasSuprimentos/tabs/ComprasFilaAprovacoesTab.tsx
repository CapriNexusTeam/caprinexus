import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import type { ComprasLocalMvpState } from '../../../types/comprasWorkflow';
import type { SuprimentoParametro } from '../../../services/comprasBaseService';
import {
  getParamValueBoolean,
  getParamValueNumber,
  getUltimoPrecoPago
} from '../../../services/comprasWorkflowService';

interface ComprasFilaAprovacoesTabProps {
  mvpState: ComprasLocalMvpState;
  parametros: SuprimentoParametro[];
  onDecidir: (params: {
    tipoFila: 'PRE_APROVACAO' | 'COMPRA_COTADA';
    rqId: string;
    cotId?: string;
    decisao: 'APROVADA' | 'DEVOLVIDA' | 'REPROVADA';
    comentario: string;
  }) => void;
}

export const ComprasFilaAprovacoesTab: React.FC<ComprasFilaAprovacoesTabProps> = ({
  mvpState,
  parametros,
  onDecidir
}) => {
  const [subAba, setSubAba] = useState<'PRE_APROVACAO' | 'COMPRA_COTADA'>('PRE_APROVACAO');
  const [comentarios, setComentarios] = useState<Record<string, string>>({});
  const [erroId, setErroId] = useState<{ id: string; msg: string } | null>(null);

  const alcadaPreAprovacao = getParamValueNumber(parametros, 'PAR-01', 10000);
  const comentarioObrigatorio = true;

  const filaPreAprovacao = mvpState.requisicoes.filter(
    r => r.status === 'AGUARDANDO_PRE_APROVACAO'
  );
  const filaCotadas = mvpState.cotacoes.filter(
    c => c.status === 'AGUARDANDO_APROVACAO_COMPRA'
  );

  const handleAction = (
    keyId: string,
    tipoFila: 'PRE_APROVACAO' | 'COMPRA_COTADA',
    rqId: string,
    decisao: 'APROVADA' | 'DEVOLVIDA' | 'REPROVADA',
    cotId?: string
  ) => {
    const comentario = (comentarios[keyId] || '').trim();
    if ((decisao === 'DEVOLVIDA' || decisao === 'REPROVADA') && comentarioObrigatorio && !comentario) {
      setErroId({
        id: keyId,
        msg: 'Comentário obrigatório ao devolver ou reprovar uma solicitação (PAR-12).'
      });
      return;
    }
    setErroId(null);
    onDecidir({ tipoFila, rqId, cotId, decisao, comentario });
    setComentarios(prev => {
      const copy = { ...prev };
      delete copy[keyId];
      return copy;
    });
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <span>C3 • Fila de Aprovações</span>
          </h2>
          <p className="text-xs text-slate-400">
            Alçada de Pré-Aprovação acima de R$ {alcadaPreAprovacao.toLocaleString('pt-BR')} e aprovação final de compras cotadas.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubAba('PRE_APROVACAO')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              subAba === 'PRE_APROVACAO'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Pré-Aprovação ({filaPreAprovacao.length})
          </button>
          <button
            type="button"
            onClick={() => setSubAba('COMPRA_COTADA')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              subAba === 'COMPRA_COTADA'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Compras Cotadas ({filaCotadas.length})
          </button>
        </div>
      </div>

      {subAba === 'PRE_APROVACAO' && (
        <div className="space-y-4">
          {filaPreAprovacao.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-xs text-slate-400">
              Nenhuma solicitação aguardando pré-aprovação acima de R$ {alcadaPreAprovacao.toLocaleString('pt-BR')}.
            </div>
          ) : (
            filaPreAprovacao.map(rq => (
              <div key={rq.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-sm text-white">{rq.numero}</span>
                    <span className="text-xs text-slate-400">• {rq.departamento} ({rq.centroCusto})</span>
                    {rq.urgencia === 'URGENTE' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                        URGENTE
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-sm font-bold text-amber-300">
                    R$ {rq.valorTotalEstimado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <p className="text-xs text-slate-300">{rq.justificativa}</p>
                {rq.itens.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {rq.itens.map(it => {
                      const ult = getUltimoPrecoPago(mvpState.historicoPrecos, it.codigo);
                      if (!ult) return null;
                      return (
                        <span
                          key={it.id}
                          className="text-[11px] px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        >
                          {it.codigo}: Último preço pago R$ {ult.valorUnitario.toFixed(2)} ({ult.fornecedorNome})
                        </span>
                      );
                    })}
                  </div>
                )}
                {rq.motivoUrgencia && (
                  <p className="text-xs text-rose-300">Motivo da urgência: {rq.motivoUrgencia}</p>
                )}

                {erroId?.id === rq.id && (
                  <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>{erroId.msg}</span>
                  </div>
                )}

                <input
                  type="text"
                  value={comentarios[rq.id] || ''}
                  onChange={e => setComentarios(prev => ({ ...prev, [rq.id]: e.target.value }))}
                  placeholder="Comentário da decisão (obrigatório para Devolver ou Reprovar)..."
                  className="w-full h-9 px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                />

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleAction(rq.id, 'PRE_APROVACAO', rq.id, 'DEVOLVIDA')}
                    className="px-3.5 py-2 rounded-xl border border-orange-500/40 bg-orange-500/15 hover:bg-orange-500/25 text-orange-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Devolver</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(rq.id, 'PRE_APROVACAO', rq.id, 'REPROVADA')}
                    className="px-3.5 py-2 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reprovar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(rq.id, 'PRE_APROVACAO', rq.id, 'APROVADA')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Pré-Aprovar e Liberar Cotação</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subAba === 'COMPRA_COTADA' && (
        <div className="space-y-4">
          {filaCotadas.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-xs text-slate-400">
              Nenhuma compra cotada aguardando aprovação.
            </div>
          ) : (
            filaCotadas.map(cot => (
              <div key={cot.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-sm text-white">{cot.numero}</span>
                    <span className="text-xs text-slate-400 ml-2">
                      ({cot.rqNumero} • {cot.departamento} • {cot.centroCusto})
                    </span>
                  </div>
                  <span className="font-mono text-sm font-bold text-emerald-300">
                    Vencedor: {cot.fornecedorVencedorNome} — R$ {cot.valorTotalCotado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {cot.propostas.map((p, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-lg border text-xs ${
                        p.selecionado
                          ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
                          : 'border-slate-800 bg-slate-900/60 text-slate-300'
                      }`}
                    >
                      <div className="font-bold">{p.fornecedorNome}</div>
                      <div className="font-mono mt-0.5">
                        R$ {p.valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {p.prazoEntregaDias}d • {p.condicaoPagamento}
                      </div>
                    </div>
                  ))}
                </div>

                {erroId?.id === cot.id && (
                  <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>{erroId.msg}</span>
                  </div>
                )}

                <input
                  type="text"
                  value={comentarios[cot.id] || ''}
                  onChange={e => setComentarios(prev => ({ ...prev, [cot.id]: e.target.value }))}
                  placeholder="Comentário da decisão (obrigatório para Devolver ou Reprovar)..."
                  className="w-full h-9 px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                />

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleAction(cot.id, 'COMPRA_COTADA', cot.rqId, 'DEVOLVIDA', cot.id)}
                    className="px-3.5 py-2 rounded-xl border border-orange-500/40 bg-orange-500/15 hover:bg-orange-500/25 text-orange-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Devolver</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(cot.id, 'COMPRA_COTADA', cot.rqId, 'REPROVADA', cot.id)}
                    className="px-3.5 py-2 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reprovar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(cot.id, 'COMPRA_COTADA', cot.rqId, 'APROVADA', cot.id)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Aprovar Compra</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
