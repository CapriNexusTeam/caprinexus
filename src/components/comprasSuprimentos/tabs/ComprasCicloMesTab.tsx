import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Layers, Plus } from 'lucide-react';
import type {
  SuprimentoCategoria,
  SuprimentoMaterial,
  SuprimentoParametro
} from '../../../services/comprasBaseService';
import type { ComprasLocalMvpState, RequisicaoCompra } from '../../../types/comprasWorkflow';
import { normalizeComprasStatus } from '../../../types/comprasWorkflow';

interface ComprasCicloMesTabProps {
  mvpState: ComprasLocalMvpState;
  categorias: SuprimentoCategoria[];
  materiais: SuprimentoMaterial[];
  parametros: SuprimentoParametro[];
  onGerarCotacaoUnificada: (rqs: RequisicaoCompra[]) => void;
}

export const ComprasCicloMesTab: React.FC<ComprasCicloMesTabProps> = ({
  mvpState,
  categorias,
  materiais,
  parametros,
  onGerarCotacaoUnificada
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const janelaCiclo =
    parametros.find(p => p.codigo === 'PAR-07')?.valor || 'Dia 10 ao dia 5 (Fechamento dias 6 a 15)';
  const categoriasUnificadasStr =
    parametros.find(p => p.codigo === 'PAR-08')?.valor || 'Papelaria,Limpeza,Suprimentos Gerais,EPIs';

  const categoriasUnificadasSet = useMemo(() => {
    const fromParam = categoriasUnificadasStr
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);
    const fromCat = categorias
      .filter(c => Boolean(c.unificada_ciclo))
      .map(c => c.nome.trim().toLowerCase());
    return new Set([...fromParam, ...fromCat]);
  }, [categoriasUnificadasStr, categorias]);

  const materialCategoriaMap = useMemo(() => {
    const catNameById = new Map<string, string>();
    categorias.forEach(c => catNameById.set(c.id, c.nome));
    const map = new Map<string, string>();
    materiais.forEach(m => {
      map.set(m.id, catNameById.get(m.categoria_id) || '');
      map.set(m.codigo.toLowerCase(), catNameById.get(m.categoria_id) || '');
    });
    return map;
  }, [categorias, materiais]);

  const rqsElegiveis = useMemo(() => {
    return mvpState.requisicoes.filter(rq => {
      const st = normalizeComprasStatus(rq.status);
      if (st !== 'EMC' && st !== 'ACI' && st !== 'AOR') return false;
      return rq.itens.some(item => {
        const catNome = (
          (item.materialId && materialCategoriaMap.get(item.materialId)) ||
          materialCategoriaMap.get(item.codigo.toLowerCase()) ||
          item.localEstoque ||
          ''
        )
          .trim()
          .toLowerCase();
        return (
          categoriasUnificadasSet.has(catNome) ||
          Array.from(categoriasUnificadasSet).some(u => catNome.includes(u))
        );
      });
    });
  }, [mvpState.requisicoes, materialCategoriaMap, categoriasUnificadasSet]);

  const itensConsolidados = useMemo(() => {
    const map = new Map<string, { codigo: string; descricao: string; unidade: string; quantidade: number; rqs: string[] }>();
    const alvo = selectedIds.length > 0 ? rqsElegiveis.filter(r => selectedIds.includes(r.id)) : rqsElegiveis;
    alvo.forEach(rq => {
      rq.itens.forEach(it => {
        if (it.atenderPorEstoque) return;
        const key = `${it.codigo}::${it.unidade}`;
        const cur = map.get(key);
        if (cur) {
          cur.quantidade += Number(it.quantidade || 0);
          if (!cur.rqs.includes(rq.numero)) cur.rqs.push(rq.numero);
        } else {
          map.set(key, {
            codigo: it.codigo,
            descricao: it.descricao,
            unidade: it.unidade,
            quantidade: Number(it.quantidade || 0),
            rqs: [rq.numero]
          });
        }
      });
    });
    return Array.from(map.values());
  }, [rqsElegiveis, selectedIds]);

  const toggleId = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-400" />
            <span>C4 • Ciclo do Mês (Unificação)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Agrupa itens elegíveis das categorias unificadas ({categoriasUnificadasStr}) para compra consolidada.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 px-3 py-2 rounded-xl">
          <Calendar className="w-4 h-4 shrink-0" />
          <span>Janela PAR-07: {janelaCiclo}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">RQs Elegíveis ao Ciclo ({rqsElegiveis.length})</h3>
            {rqsElegiveis.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(selectedIds.length === rqsElegiveis.length ? [] : rqsElegiveis.map(r => r.id))
                }
                className="text-xs text-amber-400 hover:underline cursor-pointer"
              >
                {selectedIds.length === rqsElegiveis.length ? 'Limpar seleção' : 'Selecionar todas'}
              </button>
            )}
          </div>

          {rqsElegiveis.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Nenhuma solicitação elegível nas categorias unificadas no momento.
            </p>
          ) : (
            <div className="space-y-2">
              {rqsElegiveis.map(rq => {
                const checked = selectedIds.includes(rq.id);
                return (
                  <label
                    key={rq.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'border-amber-500/50 bg-amber-500/10'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId(rq.id)}
                      className="mt-1 accent-amber-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-amber-300">{rq.numero}</span>
                        <span className="text-xs text-slate-400">{rq.departamento}</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5 truncate">{rq.justificativa}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Itens Consolidados ({itensConsolidados.length})</h3>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => {
                const rqs = rqsElegiveis.filter(r => selectedIds.includes(r.id));
                if (rqs.length > 0) {
                  onGerarCotacaoUnificada(rqs);
                  setSelectedIds([]);
                }
              }}
              className="h-9 px-3.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Gerar Cotação Unificada</span>
            </button>
          </div>

          {itensConsolidados.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Nenhum item consolidado para exibir.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-800">
                    <th className="py-2 pr-2">Código</th>
                    <th className="py-2 pr-2">Descrição</th>
                    <th className="py-2 pr-2">Qtd Total</th>
                    <th className="py-2">RQs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {itensConsolidados.map(it => (
                    <tr key={`${it.codigo}-${it.unidade}`}>
                      <td className="py-2 pr-2 font-mono text-amber-300">{it.codigo}</td>
                      <td className="py-2 pr-2 text-slate-200">{it.descricao}</td>
                      <td className="py-2 pr-2 font-semibold text-white">
                        {it.quantidade} {it.unidade}
                      </td>
                      <td className="py-2 text-slate-400">{it.rqs.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {mvpState.cotacoes.some(c => c.unificadaCiclo) && (
            <div className="pt-2 border-t border-slate-800 text-xs text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {mvpState.cotacoes.filter(c => c.unificadaCiclo).length} cotação(ões) unificada(s) gerada(s) no ciclo.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
