import React, { useState } from 'react';
import { GuiaRebeneficio, GuiaStatus, FilaSubTab, ProducaoApontamento, FilaLog, ReorderDetalhe } from '../types';
import { PcpDashboardTab } from './PcpDashboardTab';
import { RebeneficioFilaTab } from './RebeneficioFilaTab';
import { ProdutividadeFilaTab } from './ProdutividadeFilaTab';
import { LogsFilaTab } from './LogsFilaTab';
import { ApresentacaoFilaModal } from '../components/ApresentacaoFilaModal';
import { LayoutDashboard, Layers, ListOrdered, TrendingUp, FileText, Tv, Eye } from 'lucide-react';

interface FilaMaquinacaoTabProps {
  guias: GuiaRebeneficio[];
  apontamentos?: ProducaoApontamento[];
  logs?: FilaLog[];
  onAddGuia: (guia: Omit<GuiaRebeneficio, 'id'>) => void;
  onBatchAddGuias: (guias: Omit<GuiaRebeneficio, 'id'>[]) => void;
  onUpdateGuia: (guia: GuiaRebeneficio) => void;
  onDeleteGuia: (id: string) => void;
  onStatusChange: (id: string, newStatus: GuiaStatus) => void;
  onReorderGuias?: (guias: GuiaRebeneficio[], detalheMovimento?: ReorderDetalhe) => void;
  onAddApontamento?: (apontamento: Omit<ProducaoApontamento, 'id'>) => void;
  onUpdateApontamento?: (apontamento: ProducaoApontamento) => void;
  onDeleteApontamento?: (id: string) => void;
  onResetBaseProdutividade?: () => void;
  onClearLogs?: () => void;
  currentUser?: string;
}

export const FilaMaquinacaoTab: React.FC<FilaMaquinacaoTabProps> = ({
  guias,
  apontamentos = [],
  logs = [],
  onAddGuia,
  onBatchAddGuias,
  onUpdateGuia,
  onDeleteGuia,
  onStatusChange,
  onReorderGuias,
  onAddApontamento = () => {},
  onUpdateApontamento = () => {},
  onDeleteApontamento = () => {},
  onResetBaseProdutividade,
  onClearLogs,
  currentUser = 'Operador'
}) => {
  // A dashboard PCP e Simuladores é a primeira visão, conforme especificação
  const [subTab, setSubTab] = useState<FilaSubTab>('pcp_dashboard');
  const [isApresentacaoOpen, setIsApresentacaoOpen] = useState(false);

  const guiasAtivasCount = guias.filter(
    g => g.status === 'Pendente' || g.status === 'Em execução'
  ).length;

  return (
    <div className="space-y-6">
      {/* Sub-Navegação Interna da Fila de Maquinação com 4 Abas Oficiais */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {/* Sub-Aba 1: PCP e Simuladores */}
          <button
            type="button"
            onClick={() => setSubTab('pcp_dashboard')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              subTab === 'pcp_dashboard'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard size={15} />
            <span>PCP e Simuladores</span>
          </button>

          {/* Sub-Aba 2: Sequência de Rebenefício (Fila) */}
          <button
            type="button"
            onClick={() => setSubTab('sequencia_fila')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              subTab === 'sequencia_fila'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ListOrdered size={15} />
            <span>Sequência de Rebenefício (Fila)</span>
            {guiasAtivasCount > 0 && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                subTab === 'sequencia_fila' ? 'bg-amber-900 text-amber-100' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
              }`}>
                {guiasAtivasCount}
              </span>
            )}
          </button>

          {/* Sub-Aba 3: Produtividade Diária */}
          <button
            type="button"
            onClick={() => setSubTab('produtividade')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              subTab === 'produtividade'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingUp size={15} />
            <span>Produtividade Diária</span>
            {apontamentos.length > 0 && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                subTab === 'produtividade' ? 'bg-amber-900 text-amber-100' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}>
                {apontamentos.length}
              </span>
            )}
          </button>

          {/* Sub-Aba 4: Logs de Atividade */}
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              subTab === 'logs'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileText size={15} />
            <span>Logs</span>
            {logs.length > 0 && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                subTab === 'logs' ? 'bg-amber-900 text-amber-100' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}>
                {logs.length}
              </span>
            )}
          </button>
        </div>

        {/* Botão de Modo Apresentação / Painel TV (no local indicado pela marcação vermelha) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setIsApresentacaoOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer bg-slate-900 hover:bg-slate-800 text-white dark:bg-amber-600 dark:hover:bg-amber-500 shadow-md shadow-slate-900/20 dark:shadow-amber-600/20"
            title="Abrir Dashboard de Apresentação em Tela Cheia para TV (ESC para fechar)"
          >
            <Tv size={15} className="text-amber-400 dark:text-white" />
            <span>Modo Apresentação</span>
          </button>
        </div>
      </div>

      {/* Renderização da Sub-Aba Selecionada */}
      <div>
        {subTab === 'pcp_dashboard' && (
          <PcpDashboardTab
            guias={guias}
            apontamentos={apontamentos}
            onNavigateToFila={() => setSubTab('sequencia_fila')}
          />
        )}

        {subTab === 'sequencia_fila' && (
          <RebeneficioFilaTab
            guias={guias}
            apontamentos={apontamentos}
            onAddGuia={onAddGuia}
            onBatchAddGuias={onBatchAddGuias}
            onUpdateGuia={onUpdateGuia}
            onDeleteGuia={onDeleteGuia}
            onStatusChange={onStatusChange}
            onReorderGuias={onReorderGuias}
          />
        )}

        {subTab === 'produtividade' && (
          <ProdutividadeFilaTab
            guias={guias}
            apontamentos={apontamentos}
            onAddApontamento={onAddApontamento}
            onUpdateApontamento={onUpdateApontamento}
            onDeleteApontamento={onDeleteApontamento}
            onResetBaseProdutividade={onResetBaseProdutividade}
            currentUser={currentUser}
          />
        )}

        {subTab === 'logs' && (
          <LogsFilaTab
            logs={logs}
            onClearLogs={onClearLogs}
          />
        )}
      </div>

      {/* Modal Fullscreen de Dashboard de Apresentação para TV */}
      <ApresentacaoFilaModal
        isOpen={isApresentacaoOpen}
        onClose={() => setIsApresentacaoOpen(false)}
        guias={guias}
        apontamentos={apontamentos}
      />
    </div>
  );
};
