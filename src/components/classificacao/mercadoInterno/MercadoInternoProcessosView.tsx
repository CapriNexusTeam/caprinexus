import React, { useState, useEffect, useMemo } from 'react';
import { MercadoInternoProcesso, MercadoInternoStageId } from './types';
import { MERCADO_INTERNO_STAGES, STORAGE_KEY_PROCESSO_MI_VIEW_MODE } from './constants';
import { MercadoInternoService } from './mercadoInternoService';
import { MercadoInternoKanbanView } from './components/MercadoInternoKanbanView';
import { MercadoInternoListView } from './components/MercadoInternoListView';
import { NovoProcessoModal } from './components/NovoProcessoModal';
import { ProcessoDetalhesModal } from './components/ProcessoDetalhesModal';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { useNotify } from '../../../context/NotificationContext';
import { 
  Plus, 
  Search, 
  Kanban, 
  ListFilter, 
  Filter, 
  Truck, 
  CheckCircle2, 
  FileText,
  Clock,
  RefreshCw
} from 'lucide-react';

interface MercadoInternoProcessosViewProps {
  currentUser: string;
}

export const MercadoInternoProcessosView: React.FC<MercadoInternoProcessosViewProps> = ({
  currentUser
}) => {
  const { notify } = useNotify();

  // Conexão Firestore Oficial
  const {
    data: firestoreProcessos,
    loading: firestoreLoading,
    addDoc: firestoreAdd,
    updateDoc: firestoreUpdate,
    deleteDoc: firestoreDelete
  } = useFirestoreCollection<MercadoInternoProcesso>('expedicao_mi_processos', {
    orderByField: 'criadoEm',
    orderDirection: 'desc'
  });

  // Base Local com Fallback Imediato e Sincronização
  const [localProcessos, setLocalProcessos] = useState<MercadoInternoProcesso[]>(() => {
    return MercadoInternoService.loadLocalProcessos();
  });

  // Mantém os processos consolidados (prioriza Firestore se disponível, senão LocalStorage)
  const processos = useMemo(() => {
    if (firestoreProcessos && firestoreProcessos.length > 0) {
      return firestoreProcessos;
    }
    return localProcessos;
  }, [firestoreProcessos, localProcessos]);

  // Listener para atualizações locais entre abas
  useEffect(() => {
    const handleLocalUpdate = () => {
      setLocalProcessos(MercadoInternoService.loadLocalProcessos());
    };
    window.addEventListener('capri_mercado_interno_updated', handleLocalUpdate);
    return () => window.removeEventListener('capri_mercado_interno_updated', handleLocalUpdate);
  }, []);

  // Modo de visualização (Kanban por padrão, conforme o fluxo do Trello)
  const [viewMode, setViewMode] = useState<'KANBAN' | 'LISTA'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PROCESSO_MI_VIEW_MODE);
      if (saved === 'LISTA' || saved === 'KANBAN') return saved;
    } catch (_) {}
    return 'KANBAN';
  });

  const handleSetViewMode = (mode: 'KANBAN' | 'LISTA') => {
    setViewMode(mode);
    try {
      localStorage.setItem(STORAGE_KEY_PROCESSO_MI_VIEW_MODE, mode);
    } catch (_) {}
  };

  // Filtros de Busca e Estágio
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('TODOS');

  const filteredProcessos = useMemo(() => {
    return processos.filter(p => {
      // Filtro por texto
      if (searchTerm.trim()) {
        const termo = searchTerm.trim().toLowerCase();
        const matchContrato = p.contrato?.toLowerCase().includes(termo);
        const matchCliente = p.cliente?.toLowerCase().includes(termo);
        const matchGuia = p.numeroGuia?.toLowerCase().includes(termo);
        const matchDestino = p.destinoFinal?.toLowerCase().includes(termo);
        if (!matchContrato && !matchCliente && !matchGuia && !matchDestino) {
          return false;
        }
      }

      // Filtro por estágio
      if (stageFilter !== 'TODOS' && p.current_stage !== stageFilter) {
        return false;
      }

      return true;
    });
  }, [processos, searchTerm, stageFilter]);

  // Modais
  const [isNovoProcessoOpen, setIsNovoProcessoOpen] = useState(false);
  const [selectedProcesso, setSelectedProcesso] = useState<MercadoInternoProcesso | null>(null);

  // Ações de Atualização
  const handleProcessoUpdated = (atualizado: MercadoInternoProcesso) => {
    const index = localProcessos.findIndex(p => p.id === atualizado.id);
    let novaLista: MercadoInternoProcesso[];
    if (index >= 0) {
      novaLista = [...localProcessos];
      novaLista[index] = atualizado;
    } else {
      novaLista = [atualizado, ...localProcessos];
    }
    setLocalProcessos(novaLista);
    MercadoInternoService.saveLocalProcessos(novaLista);

    // Se a modal de detalhes estiver aberta para ele, atualiza
    if (selectedProcesso?.id === atualizado.id) {
      setSelectedProcesso(atualizado);
    }
  };

  const handleMoveStage = async (p: MercadoInternoProcesso, newStage: MercadoInternoStageId) => {
    try {
      const atualizado = await MercadoInternoService.changeStage(p, newStage, currentUser);
      handleProcessoUpdated(atualizado);
      notify.success(`Processo ${p.contrato} movido para ${newStage}!`);
    } catch (err) {
      notify.error('Falha ao mover processo.');
    }
  };

  // Métricas do topo
  const totalProcessos = processos.length;
  const concluidosCount = processos.filter(p => p.current_stage === 'COMPLETED').length;
  const emAndamentoCount = totalProcessos - concluidosCount;

  return (
    <div className="space-y-5">
      {/* ============================================================ */}
      {/* BARRA SUPERIOR DE AÇÕES E CONTROLES (REQUISITOS 1, 13, 33) */}
      {/* ============================================================ */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 sm:p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          {/* Identificação do Fluxo e Contador */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/10 dark:bg-teal-500/20 text-teal-600 dark:text-teal-400 border border-teal-500/30 flex items-center justify-center shrink-0 shadow-xs">
              <Truck size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
                  Processos de Expedição — Mercado Interno
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-300 dark:border-teal-700">
                  {totalProcessos} {totalProcessos === 1 ? 'Processo' : 'Processos'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Fluxo operacional integrado: {emAndamentoCount} em andamento • {concluidosCount} finalizados
              </p>
            </div>
          </div>

          {/* Botão Principal: NOVO PROCESSO (Requisito 1) */}
          <div className="flex items-center gap-2.5 flex-wrap justify-end">
            {/* Alternador Kanban / Lista */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => handleSetViewMode('KANBAN')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'KANBAN'
                    ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Visualização em Colunas Kanban (Fluxo do Trello)"
              >
                <Kanban size={15} />
                <span>Kanban</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetViewMode('LISTA')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'LISTA'
                    ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Visualização em Tabela / Lista"
              >
                <ListFilter size={15} />
                <span>Lista</span>
              </button>
            </div>

            {/* BOTÃO + NOVO PROCESSO (Substitui Nova Guia com destaque) */}
            <button
              type="button"
              onClick={() => setIsNovoProcessoOpen(true)}
              className="px-4 sm:px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-black bg-teal-600 hover:bg-teal-500 text-white shadow-lg shadow-teal-600/30 flex items-center gap-2 transition-all cursor-pointer active:scale-95"
              title="Abrir novo processo a partir do Contrato e Cliente"
            >
              <Plus size={18} />
              <span>Novo Processo</span>
            </button>
          </div>
        </div>

        {/* Linha de Filtros e Busca Rápida */}
        <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Input de Busca */}
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por Contrato, Cliente, Guia ou Destino..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Filtro por Estágio */}
          <div className="flex items-center gap-2 shrink-0">
            <Filter size={14} className="text-slate-400" />
            <select
              value={stageFilter}
              onChange={e => setStageFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              <option value="TODOS">Todos os Estágios ({totalProcessos})</option>
              {MERCADO_INTERNO_STAGES.map(s => {
                const count = processos.filter(p => p.current_stage === s.id).length;
                return (
                  <option key={s.id} value={s.id}>
                    {s.label} ({count})
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* ÁREA DE VISUALIZAÇÃO: KANBAN OU LISTA */}
      {/* ============================================================ */}
      {viewMode === 'KANBAN' ? (
        <MercadoInternoKanbanView
          processos={filteredProcessos}
          onSelectProcesso={p => setSelectedProcesso(p)}
          onMoveStage={handleMoveStage}
        />
      ) : (
        <MercadoInternoListView
          processos={filteredProcessos}
          onSelectProcesso={p => setSelectedProcesso(p)}
          onMoveStage={handleMoveStage}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL DE CRIAÇÃO: NOVO PROCESSO */}
      {/* ============================================================ */}
      <NovoProcessoModal
        isOpen={isNovoProcessoOpen}
        onClose={() => setIsNovoProcessoOpen(false)}
        onSuccess={novo => {
          handleProcessoUpdated(novo);
          notify.success(`Processo [${novo.contrato} - ${novo.cliente}] criado com sucesso!`);
          // Abre imediatamente os detalhes do processo recém-criado
          setSelectedProcesso(novo);
        }}
        currentUser={currentUser}
      />

      {/* ============================================================ */}
      {/* MODAL ÚNICA DE DETALHES DO PROCESSO (REQUISITO 8) */}
      {/* ============================================================ */}
      <ProcessoDetalhesModal
        isOpen={Boolean(selectedProcesso)}
        onClose={() => setSelectedProcesso(null)}
        processo={selectedProcesso}
        onUpdate={handleProcessoUpdated}
        currentUser={currentUser}
      />
    </div>
  );
};
