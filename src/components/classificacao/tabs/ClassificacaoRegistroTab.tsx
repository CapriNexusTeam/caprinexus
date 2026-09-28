import React, { useState, useEffect, useMemo } from 'react';
import { 
  QualilabApontamento, 
  QualilabCategoria, 
  QualilabStatus 
} from '../qualilabTypes';
import { 
  loadStoredQualilabApontamentos, 
  saveStoredQualilabApontamentos,
  loadStoredQualilabSubtipos,
  saveStoredQualilabSubtipos,
  loadStoredQualilabResponsaveis,
  saveStoredQualilabResponsaveis,
  SETORES_PADRAO_INICIAIS
} from '../qualilabData';
import { QualilabDashboardTab } from './QualilabDashboardTab';
import { QualilabApontamentoTab } from './QualilabApontamentoTab';
import { QualilabCadastrosTab } from './QualilabCadastrosTab';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { useNotify } from '../../../context/NotificationContext';
import { 
  LayoutDashboard, 
  TableProperties, 
  Settings2, 
  Coffee, 
  Activity, 
  CheckCircle2, 
  Clock, 
  AlertTriangle 
} from 'lucide-react';

export type QualilabSubTab = 'dashboard' | 'apontamento' | 'cadastros';

export const ClassificacaoRegistroTab: React.FC = () => {
  const { notify } = useNotify();

  // Sub-aba ativa (Inicia no Dashboard QUALILAB)
  const [subTab, setSubTab] = useState<QualilabSubTab>('dashboard');

  // Firestore sync para os Apontamentos
  const {
    data: firestoreApontamentos,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    batchAdd: firestoreBatchAdd,
  } = useFirestoreCollection<QualilabApontamento>('qualilab_apontamentos', {
    orderByField: 'dataEntrada',
    orderDirection: 'desc'
  });

  // Base local com fallback
  const [localApontamentos, setLocalApontamentos] = useState<QualilabApontamento[]>(() => 
    loadStoredQualilabApontamentos()
  );

  const apontamentos = useMemo<QualilabApontamento[]>(() => {
    if (firestoreApontamentos && firestoreApontamentos.length > 0) {
      return firestoreApontamentos;
    }
    return localApontamentos;
  }, [firestoreApontamentos, localApontamentos]);

  // Sincroniza fallback local
  useEffect(() => {
    if (apontamentos.length > 0) {
      saveStoredQualilabApontamentos(apontamentos);
    }
  }, [apontamentos]);

  // Auto-recuperação/persistência: se o Firestore estiver vazio mas existirem apontamentos locais válidos, faz upload para o Firestore
  useEffect(() => {
    if ((!firestoreApontamentos || firestoreApontamentos.length === 0) && localApontamentos.length > 0) {
      if (firestoreBatchAdd) {
        firestoreBatchAdd(localApontamentos).catch(console.warn);
      }
    }
  }, [firestoreApontamentos, localApontamentos, firestoreBatchAdd]);

  // Subtipos
  const [subtipos, setSubtipos] = useState<string[]>(() => loadStoredQualilabSubtipos());
  useEffect(() => {
    saveStoredQualilabSubtipos(subtipos);
  }, [subtipos]);

  // Responsáveis
  const [responsaveis, setResponsaveis] = useState<string[]>(() => loadStoredQualilabResponsaveis());
  useEffect(() => {
    saveStoredQualilabResponsaveis(responsaveis);
  }, [responsaveis]);

  // Contadores para os badges das sub-abas
  const totalPendentes = useMemo(() => {
    return apontamentos.filter(a => a.status !== 'Concluído').length;
  }, [apontamentos]);

  // HANDLERS DE APONTAMENTO
  const handleAddApontamento = async (item: Omit<QualilabApontamento, 'id'>) => {
    const id = `apt-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const novo: QualilabApontamento = {
      ...item,
      id,
      criadoEm: new Date().toISOString()
    };

    setLocalApontamentos(prev => [novo, ...prev]);
    try {
      await firestoreAddDoc(novo, id);
    } catch (_) {}

    notify.success({
      title: 'Tarefa Registrada',
      message: `Apontamento de ${novo.categoria} para lote ${novo.loteRef} inserido com sucesso!`
    });
  };

  const handleUpdateApontamento = async (item: QualilabApontamento) => {
    setLocalApontamentos(prev => prev.map(a => a.id === item.id ? item : a));
    try {
      await firestoreUpdateDoc(item.id, item);
    } catch (_) {}

    notify.success({
      title: 'Apontamento Atualizado',
      message: `Lote ${item.loteRef} atualizado (${item.status}).`
    });
  };

  const handleDeleteApontamento = async (id: string) => {
    setLocalApontamentos(prev => prev.filter(a => a.id !== id));
    try {
      await firestoreDeleteDoc(id);
    } catch (_) {}

    notify.info({
      title: 'Apontamento Removido',
      message: 'O registro foi excluído com sucesso.'
    });
  };

  const handleBatchAddApontamentos = async (items: Omit<QualilabApontamento, 'id'>[]) => {
    const comId: QualilabApontamento[] = items.map(item => ({
      ...item,
      id: `apt-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      criadoEm: new Date().toISOString()
    }));

    setLocalApontamentos(prev => [...comId, ...prev]);
    try {
      if (firestoreBatchAdd) {
        await firestoreBatchAdd(comId);
      } else {
        for (const item of comId) {
          await firestoreAddDoc(item, item.id);
        }
      }
    } catch (_) {}

    notify.success({
      title: 'Importação Concluída',
      message: `${comId.length} apontamentos importados para o QUALILAB!`
    });
  };

  // HANDLERS DE CADASTROS (Subtipos e Responsáveis)
  const handleAddSubtipo = (novo: string) => {
    setSubtipos(prev => [...prev, novo]);
    notify.success({
      title: 'Subtipo Adicionado',
      message: `Subtipo "${novo}" disponível para seleção.`
    });
  };

  const handleRemoveSubtipo = (nome: string) => {
    setSubtipos(prev => prev.filter(s => s !== nome));
    notify.info({
      title: 'Subtipo Removido',
      message: `Subtipo "${nome}" removido dos cadastros.`
    });
  };

  const handleAddResponsavel = (novo: string) => {
    setResponsaveis(prev => [...prev, novo]);
    notify.success({
      title: 'Colaborador Cadastrado',
      message: `${novo} integrado à equipe do laboratório.`
    });
  };

  const handleRemoveResponsavel = (nome: string) => {
    setResponsaveis(prev => prev.filter(r => r !== nome));
    notify.info({
      title: 'Colaborador Removido',
      message: `${nome} removido da lista ativa.`
    });
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navegação QUALILAB */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {/* Sub-Aba: Dashboard Qualilab */}
          <button
            type="button"
            onClick={() => setSubTab('dashboard')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
              subTab === 'dashboard'
                ? 'bg-[#0b2545] text-white shadow-md shadow-blue-900/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard size={15} />
            <span>Dashboard QUALILAB</span>
          </button>

          {/* Sub-Aba: Apontamento de Tarefas */}
          <button
            type="button"
            onClick={() => setSubTab('apontamento')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
              subTab === 'apontamento'
                ? 'bg-[#0b2545] text-white shadow-md shadow-blue-900/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <TableProperties size={15} />
            <span>Apontamento (Registro)</span>
            {totalPendentes > 0 && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                subTab === 'apontamento' ? 'bg-amber-400 text-slate-950' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
              }`}>
                {totalPendentes}
              </span>
            )}
          </button>

          {/* Sub-Aba: Cadastros de Apoio */}
          <button
            type="button"
            onClick={() => setSubTab('cadastros')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
              subTab === 'cadastros'
                ? 'bg-[#0b2545] text-white shadow-md shadow-blue-900/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Settings2 size={15} />
            <span>Cadastros de Apoio</span>
          </button>
        </div>

        {/* Indicador de Status do Módulo */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-400">
          <Coffee size={13} className="text-blue-600" />
          <span>7 Categorias Fixas Homologadas</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
        </div>
      </div>

      {/* Renderização da Sub-Aba Selecionada */}
      <div>
        {subTab === 'dashboard' && (
          <QualilabDashboardTab
            apontamentos={apontamentos}
            subtipos={subtipos}
            responsaveis={responsaveis}
            onNavigateToApontamento={() => setSubTab('apontamento')}
          />
        )}

        {subTab === 'apontamento' && (
          <QualilabApontamentoTab
            apontamentos={apontamentos}
            subtipos={subtipos}
            responsaveis={responsaveis}
            onAddApontamento={handleAddApontamento}
            onUpdateApontamento={handleUpdateApontamento}
            onDeleteApontamento={handleDeleteApontamento}
            onBatchAddApontamentos={handleBatchAddApontamentos}
          />
        )}

        {subTab === 'cadastros' && (
          <QualilabCadastrosTab
            subtipos={subtipos}
            responsaveis={responsaveis}
            setores={SETORES_PADRAO_INICIAIS}
            apontamentos={apontamentos}
            onAddSubtipo={handleAddSubtipo}
            onRemoveSubtipo={handleRemoveSubtipo}
            onAddResponsavel={handleAddResponsavel}
            onRemoveResponsavel={handleRemoveResponsavel}
          />
        )}
      </div>
    </div>
  );
};
