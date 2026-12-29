import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import type { RequisicaoCompra, StatusRequisicaoCompra } from '../../../types/comprasWorkflow';

interface ComprasMinhasSolicitacoesTabProps {
  requisicoes: RequisicaoCompra[];
}

const STATUS_BADGE: Record<StatusRequisicaoCompra, string> = {
  RAS: 'bg-slate-800 text-slate-300 border-slate-700',
  DEV: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  AOR: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  ACI: 'bg-amber-500/15 text-amber-200 border-amber-500/30',
  EMC: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  ADF: 'bg-sky-500/15 text-sky-200 border-sky-500/30',
  APC: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  PED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  AEN: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  EPA: 'bg-cyan-500/15 text-cyan-200 border-cyan-500/30',
  RCF: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  PRG: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  REC: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30',
  CON: 'bg-teal-500/15 text-teal-200 border-teal-500/30',
  'REP/CAN': 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  RASCUNHO: 'bg-slate-800 text-slate-300 border-slate-700',
  AGUARDANDO_PRE_APROVACAO: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  EM_COTACAO: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  AGUARDANDO_APROVACAO_COMPRA: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  APROVADA: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  DEVOLVIDA: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  REPROVADA: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  ATENDIDA_ALMOX: 'bg-teal-500/15 text-teal-300 border-teal-500/30'
};

export const ComprasMinhasSolicitacoesTab: React.FC<ComprasMinhasSolicitacoesTabProps> = ({
  requisicoes
}) => {
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<string>('TODOS');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return requisicoes.filter(r => {
      if (filtroStatus !== 'TODOS' && r.status !== filtroStatus) return false;
      if (!q) return true;
      return (
        r.numero.toLowerCase().includes(q) ||
        r.departamento.toLowerCase().includes(q) ||
        r.centroCusto.toLowerCase().includes(q) ||
        (r.codigoExterno || '').toLowerCase().includes(q) ||
        r.justificativa.toLowerCase().includes(q)
      );
    });
  }, [requisicoes, busca, filtroStatus]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">C2 • Minhas Solicitações</h2>
          <p className="text-xs text-slate-400">Acompanhamento de status, reservas em estoque, código externo e histórico de decisões.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={e => setBusca(e.target.value)}
              placeholder="Buscar RQ, CC ou código ERP..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>
          <select
            value={filtroStatus}
            onChange={e => setFiltroStatus(e.target.value)}
            className="h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="AGUARDANDO_PRE_APROVACAO">Aguardando Pré-Aprovação</option>
            <option value="EM_COTACAO">Em Cotação</option>
            <option value="AGUARDANDO_APROVACAO_COMPRA">Aguardando Aprovação Compra</option>
            <option value="APROVADA">Aprovada</option>
            <option value="ATENDIDA_ALMOX">Atendida Almoxarifado</option>
            <option value="DEVOLVIDA">Devolvida</option>
            <option value="REPROVADA">Reprovada</option>
          </select>
        </div>
      </div>

      {filtradas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-xs text-slate-400">
          Nenhuma solicitação encontrada para os filtros aplicados.
        </div>
      ) : (
        <div className="space-y-3">
          {filtradas.map(rq => {
            const expanded = expandedId === rq.id;
            return (
              <div key={rq.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-sm text-white">{rq.numero}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_BADGE[rq.status]}`}>
                      {rq.status.replace(/_/g, ' ')}
                    </span>
                    {rq.urgencia === 'URGENTE' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                        URGENTE
                      </span>
                    )}
                    {rq.codigoExterno && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                        ERP: {rq.codigoExterno}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-amber-300">
                      R$ {rq.valorTotalEstimado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : rq.id)}
                      className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300 flex items-center gap-1 cursor-pointer"
                    >
                      <span>{expanded ? 'Ocultar' : 'Detalhes'}</span>
                      {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="text-xs text-slate-300">
                  <span className="text-slate-400">Setor e CC:</span> {rq.departamento} ({rq.centroCusto}) •{' '}
                  <span className="text-slate-400">Itens:</span> {rq.itens.length}
                </div>
                <p className="text-xs text-slate-400">{rq.justificativa}</p>

                {expanded && (
                  <div className="pt-3 border-t border-slate-800 space-y-3">
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase text-slate-400">Itens da Solicitação</p>
                      {rq.itens.map(it => (
                        <div key={it.id} className="text-xs text-slate-200 flex items-center justify-between bg-slate-900/70 px-3 py-1.5 rounded-lg">
                          <span>{it.codigo} — {it.descricao} ({it.quantidade} {it.unidade})</span>
                          <span className="text-[11px] text-slate-400">
                            {it.atenderPorEstoque ? `Reserva: ${it.reservaAplicada}` : `Est.: R$ ${(it.quantidade * it.valorEstimadoUnitario).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase text-slate-400">Histórico de Decisões</p>
                      {rq.historicoAprovacoes.map(h => (
                        <div key={h.id} className="text-[11px] text-slate-300 bg-slate-900/50 px-3 py-1.5 rounded-lg">
                          <strong>{h.decisao}</strong> por {h.autorNome} em {new Date(h.dataHora).toLocaleString('pt-BR')}
                          {h.comentario ? ` — "${h.comentario}"` : ''}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
