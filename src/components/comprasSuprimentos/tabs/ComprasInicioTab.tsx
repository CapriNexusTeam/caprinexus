import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Database,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import type { ComprasLocalMvpState } from '../../../types/comprasWorkflow';
import {
  LOCAIS_ALMOXARIFADO_HOMOLOGADOS,
  isComprasDevEnvironment
} from '../../../services/comprasWorkflowService';

interface ComprasInicioTabProps {
  mvpState: ComprasLocalMvpState;
  currentUserName: string;
  onNavigateTab: (tab: 'c1_nova' | 'c2_minhas' | 'c3_aprovacoes' | 'parametros') => void;
  onToggleDevSeed: (populate: boolean) => void;
}

export const ComprasInicioTab: React.FC<ComprasInicioTabProps> = ({
  mvpState,
  currentUserName,
  onNavigateTab,
  onToggleDevSeed
}) => {
  const preAprovacoesPendentes = mvpState.requisicoes.filter(r => r.status === 'AGUARDANDO_PRE_APROVACAO');
  const cotacoesPendentes = mvpState.cotacoes.filter(c => c.status === 'AGUARDANDO_APROVACAO_COMPRA');
  const devolvidas = mvpState.requisicoes.filter(r => r.status === 'DEVOLVIDA');
  const alertasEstoque = mvpState.saldos.filter(s => s.saldoFisico - s.saldoReservado <= s.estoqueMinimo);

  return (
    <div className="space-y-4">
      {/* Barra fina de 1 linha — Simulação Local / DEV */}
      <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 text-xs">
          <Database className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-semibold text-amber-200 truncate">
            Simulação local isolada
          </span>
          <span className="text-slate-400 hidden sm:inline">•</span>
          <span className="text-slate-400 truncate hidden sm:inline">
            Usuário: <strong className="text-slate-200">{currentUserName}</strong>
          </span>
        </div>

        {isComprasDevEnvironment() && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleDevSeed(true)}
              className="h-7 px-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Recarregar Mock</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleDevSeed(false)}
              className="h-7 px-2.5 rounded-lg border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-slate-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3" />
              <span>Limpar</span>
            </button>
          </div>
        )}
      </div>

      {/* KPIs de Pendências */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigateTab('c3_aprovacoes')}
          className="text-left rounded-2xl border border-slate-800 bg-slate-900/60 hover:border-amber-500/40 p-3.5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Pré-Aprovações (&gt; R$ 10 mil)</span>
            <ShieldCheck className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-1.5 tabular-nums">{preAprovacoesPendentes.length}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Aguardando análise</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('c3_aprovacoes')}
          className="text-left rounded-2xl border border-slate-800 bg-slate-900/60 hover:border-emerald-500/40 p-3.5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Compras Cotadas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-1.5 tabular-nums">{cotacoesPendentes.length}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Prontas para aprovação</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('c2_minhas')}
          className="text-left rounded-2xl border border-slate-800 bg-slate-900/60 hover:border-sky-500/40 p-3.5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Minhas Solicitações</span>
            <ClipboardList className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-1.5 tabular-nums">{mvpState.requisicoes.length}</p>
          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">{devolvidas.length} devolvida(s) para ajuste</p>
        </button>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Estoque Mínimo</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-1.5 tabular-nums">{alertasEstoque.length}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Locais: {LOCAIS_ALMOXARIFADO_HOMOLOGADOS.join(', ')}</p>
        </div>
      </div>

      {/* Ações Rápidas + Saldos por Local Homologado */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <span>Ações Rápidas do Fluxo</span>
          </h2>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('c1_nova')}
              className="w-full px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-between cursor-pointer"
            >
              <span>C1 • Abrir Nova Solicitação de Compra</span>
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('c2_minhas')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-slate-200 font-semibold text-xs text-left cursor-pointer"
            >
              C2 • Acompanhar Minhas Solicitações
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('c3_aprovacoes')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-slate-200 font-semibold text-xs text-left cursor-pointer"
            >
              C3 • Acessar Fila de Aprovações
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('parametros')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-slate-200 font-semibold text-xs text-left cursor-pointer"
            >
              E1 • Configurar Parâmetros PAR-01 a PAR-27
            </button>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-emerald-400" />
              <span>Posição Local nos 3 Almoxarifados Iniciais</span>
            </h2>
            <span className="text-[11px] text-slate-400">Sacarias, Papelaria e EPIs</span>
          </div>

          {mvpState.saldos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
              Nenhum saldo em simulação local. Em modo DEV, clique em "Recarregar Mock DEV" para testar checagem de estoque.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[11px] uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Local</th>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3 text-right">Físico</th>
                    <th className="py-2 pr-3 text-right">Reservado</th>
                    <th className="py-2 text-right">Disponível</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {mvpState.saldos.map(s => {
                    const disp = Math.max(0, s.saldoFisico - s.saldoReservado);
                    const baixo = disp <= s.estoqueMinimo;
                    return (
                      <tr key={`${s.local}-${s.codigoMaterial}`} className="text-slate-200">
                        <td className="py-2.5 pr-3">
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[11px] font-semibold">
                            {s.local}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-white">{s.descricaoMaterial}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{s.codigoMaterial} • {s.unidade}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{s.saldoFisico}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-amber-300">{s.saldoReservado}</td>
                        <td className={`py-2.5 text-right font-mono tabular-nums font-bold ${baixo ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {disp} {baixo ? '(Mín.)' : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
