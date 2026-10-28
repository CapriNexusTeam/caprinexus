// src/components/logisticaBalanca/ControleLotesModuleView.tsx
// Módulo de Operações Balança • Controle de Lotes

import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { Scale, Lightbulb, FileText, Plus } from 'lucide-react';
import { ContextualCreateButton } from '../common';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { ControleLoteRecord } from './types';
import { MOCK_CONTROLE_LOTES } from './mockData';

// Extras Padronizados (Padrão Fila de Maquinação)
import { ModuloSugestoesTab } from '../common/moduleExtras/ModuloSugestoesTab';
import { ModuloLogsTab } from '../common/moduleExtras/ModuloLogsTab';
import { ModuloSugestao, ModuloLog, ModuloLogAcao } from '../common/moduleExtras/types';

// Tabs e Modais
import { ControleLotesTab } from './tabs/ControleLotesTab';
import { NovoControleLoteModal } from './components/NovoControleLoteModal';

export type ControleLotesSubTab = 'controle_lotes' | 'sugestoes' | 'logs';

const STORAGE_KEY_SUGESTOES = 'talos_controle_lotes_sugestoes_v1';
const STORAGE_KEY_LOGS = 'talos_controle_lotes_logs_v1';
const STORAGE_KEY_SUBTAB = 'talos_controle_lotes_subtab';

const ONDE_SE_APLICA_PRESETS = [
  'Aferição de Pesagens (Origem x Balanção)',
  'Pesagem e Tolerância Armazém',
  'Conferência de Quebras / Acréscimos',
  'Cadastro e Grade de Lotes',
  'Exportação e Relatórios de Lotes',
  'Geral do Controle de Lotes'
];

export const ControleLotesModuleView: React.FC = () => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Operador Balança';

  // Sub-aba ativa
  const [activeSubTab, setActiveSubTab] = useState<ControleLotesSubTab>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SUBTAB);
      if (saved && ['controle_lotes', 'sugestoes', 'logs'].includes(saved)) {
        return saved as ControleLotesSubTab;
      }
    } catch {}
    return 'controle_lotes';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SUBTAB, activeSubTab);
    } catch {}
  }, [activeSubTab]);

  // Modais de Controle de Lotes
  const [isNovoModalOpen, setIsNovoModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ControleLoteRecord | null>(null);

  // 1. Sincronização em tempo real do Controle de Lotes
  const {
    data: records,
    loading: isLoading,
    addDoc,
    updateDoc,
    deleteDoc
  } = useFirestoreCollection<ControleLoteRecord>('controle_lotes_balanca', {
    orderByField: 'data',
    orderDirection: 'desc',
    initialData: MOCK_CONTROLE_LOTES
  });

  // 2. Sincronização em tempo real das Sugestões
  const {
    data: firestoreSugestoes,
    addDoc: addSugestaoFirestore,
    updateDoc: updateSugestaoFirestore,
    deleteDoc: deleteSugestaoFirestore
  } = useFirestoreCollection<ModuloSugestao>('controle_lotes_sugestoes', {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc'
  });

  // 3. Sincronização em tempo real dos Logs de Auditoria
  const {
    data: firestoreLogs,
    addDoc: addLogFirestore,
    deleteDoc: deleteLogFirestore
  } = useFirestoreCollection<ModuloLog>('controle_lotes_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  // Estados locais com fallback localStorage
  const [localSugestoes, setLocalSugestoes] = useState<ModuloSugestao[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SUGESTOES);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [localLogs, setLocalLogs] = useState<ModuloLog[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_LOGS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (firestoreSugestoes && firestoreSugestoes.length > 0) {
      setLocalSugestoes(firestoreSugestoes);
      try {
        localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(firestoreSugestoes));
      } catch {}
    }
  }, [firestoreSugestoes]);

  useEffect(() => {
    if (firestoreLogs && firestoreLogs.length > 0) {
      setLocalLogs(firestoreLogs);
      try {
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(firestoreLogs));
      } catch {}
    }
  }, [firestoreLogs]);

  // Função central de registro de Logs
  const registrarLog = async (acao: ModuloLogAcao, titulo: string, detalhes?: string) => {
    const id = `log-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    const newLog: ModuloLog = {
      id,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      acao,
      titulo,
      detalhes
    };

    setLocalLogs(prev => {
      const updated = [newLog, ...prev].slice(0, 500);
      try {
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await addLogFirestore(newLog, id);
    } catch (_) {}
  };

  // Handlers CRUD de Lotes
  const handleSaveRecord = async (data: Omit<ControleLoteRecord, 'id'> & { id?: string }) => {
    try {
      if (editingRecord) {
        // Atualizar
        await updateDoc(editingRecord.id, {
          ...data,
          atualizadoEm: new Date().toISOString()
        });
        registrarLog(
          'EDICAO',
          `Lote ${data.lote} atualizado`,
          `Guia: ${data.guia || '-'} | Peso Origem: ${data.pesoOrigemKg}kg | Peso Balanção: ${data.pesoBalancaoKg}kg`
        );
        notify.success(`Lote ${data.lote} atualizado com sucesso!`);
      } else {
        // Criar
        const newId = data.id || `LOTE-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        await addDoc({
          ...data,
          id: newId,
          criadoPor: currentUserName,
          criadoEm: new Date().toISOString()
        }, newId);
        registrarLog(
          'CRIACAO',
          `Novo lote cadastrado: ${data.lote}`,
          `Guia: ${data.guia || '-'} | Sacas: ${data.qtdSacasNfe} | Balanção: ${data.pesoBalancaoKg}kg`
        );
        notify.success(`Lote ${data.lote} cadastrado com sucesso!`);
      }
      setEditingRecord(null);
      setIsNovoModalOpen(false);
    } catch (err: any) {
      console.error('Erro ao salvar lote:', err);
      notify.error(`Erro ao salvar: ${err.message || 'Falha na conexão com banco de dados'}`);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      const alvo = records.find(r => r.id === id);
      await deleteDoc(id);
      registrarLog(
        'EXCLUSAO',
        `Lote excluído: ${alvo?.lote || id}`,
        `Guia: ${alvo?.guia || '-'} | Registro removido do sistema`
      );
      notify.success('Registro de lote excluído com sucesso!');
    } catch (err: any) {
      console.error('Erro ao deletar lote:', err);
      notify.error(`Erro ao excluir lote: ${err.message}`);
    }
  };

  // Handlers de Sugestões
  const handleAddSugestao = async (sugestao: Omit<ModuloSugestao, 'id'> & { id?: string }) => {
    const id = sugestao.id || `sug-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    const nova: ModuloSugestao = {
      ...sugestao,
      id
    };

    setLocalSugestoes(prev => {
      const updated = [nova, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await addSugestaoFirestore(nova, id);
    } catch (_) {}

    registrarLog(
      'SUGESTAO',
      'Nova sugestão registrada no Controle de Lotes',
      `"${sugestao.sugestao.substring(0, 45)}..." | Onde: ${sugestao.ondeSeAplica}`
    );
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<ModuloSugestao>) => {
    setLocalSugestoes(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, ...updates } : s);
      try {
        localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await updateSugestaoFirestore(id, updates);
    } catch (_) {}
  };

  const handleDeleteSugestao = async (id: string) => {
    setLocalSugestoes(prev => {
      const updated = prev.filter(s => s.id !== id);
      try {
        localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await deleteSugestaoFirestore(id);
    } catch (_) {}
  };

  const handleBatchDeleteSugestoes = async (ids: string[]) => {
    const idSet = new Set(ids);
    setLocalSugestoes(prev => {
      const updated = prev.filter(s => !idSet.has(s.id));
      try {
        localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    for (const id of ids) {
      try {
        await deleteSugestaoFirestore(id);
      } catch (_) {}
    }
  };

  const handleClearLogs = async () => {
    const toDelete = [...localLogs];
    setLocalLogs([]);
    try {
      localStorage.removeItem(STORAGE_KEY_LOGS);
    } catch {}

    for (const l of toDelete) {
      try {
        await deleteLogFirestore(l.id);
      } catch (_) {}
    }

    registrarLog('LIMPEZA', 'Histórico de auditoria de Controle de Lotes expurgado');
  };

  // Contadores para os badges das sub-abas
  const pendentesSugestoesCount = useMemo(() => {
    return localSugestoes.filter(s => s.status === 'PENDENTE').length;
  }, [localSugestoes]);

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo Controle de Lotes (35% Opacidade Homologado) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/logistica_balanca_bg.jpg?v=1" 
          alt="Operações Balança • Controle de Lotes" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Top Banner do Módulo Homologado */}
        <ModuleBanner
          title="OPERAÇÕES BALANÇA • CONTROLE DE LOTES"
          subtitle="Aferição de pesagens, conferência de quebras/acréscimos e conciliação entre Origem, Balança Rodoviária e Armazém."
          badgeText="Balança Rodoviária e Armazém"
          icon={<Scale size={24} />}
          themeColor="indigo"
          backgroundImage="/logistica_balanca_bg.jpg?v=1"
        />

        {/* Breadcrumb Contextual */}
        <div className="flex items-center gap-2 text-xs text-slate-400 my-2 font-medium">
          <span>Módulo</span>
          <span>/</span>
          <span className="text-indigo-400 font-semibold">Operações Balança e Controle de Lotes</span>
          <span>/</span>
          <span className="text-slate-200 capitalize">
            {activeSubTab === 'controle_lotes' ? 'Controle de Lotes' :
             activeSubTab === 'sugestoes' ? 'Sugestões' : 'Logs'}
          </span>
        </div>

        {/* Sub-Navegação Interna Padronizada (Padrão Fila de Maquinação) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Sub-Aba 1: Controle de Lotes */}
            <button
              type="button"
              onClick={() => setActiveSubTab('controle_lotes')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeSubTab === 'controle_lotes'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Scale size={15} />
              <span>Controle de Lotes</span>
              {records.length > 0 && (
                <span className={`text-xs font-mono font-bold ${
                  activeSubTab === 'controle_lotes' ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                }`}>
                  {records.length}
                </span>
              )}
            </button>

            {/* Sub-Aba 2: Sugestões */}
            <button
              type="button"
              onClick={() => setActiveSubTab('sugestoes')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeSubTab === 'sugestoes'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 btn-sugestoes-pulse-active'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 btn-sugestoes-pulse'
              }`}
            >
              <Lightbulb size={15} />
              <span>Sugestões</span>
              {pendentesSugestoesCount > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  activeSubTab === 'sugestoes' ? 'bg-white/25 text-white' : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                }`}>
                  {pendentesSugestoesCount}
                </span>
              )}
            </button>

            {/* Sub-Aba 3: Logs */}
            <button
              type="button"
              onClick={() => setActiveSubTab('logs')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeSubTab === 'logs'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FileText size={15} />
              <span>Logs</span>
              {localLogs.length > 0 && (
                <span className={`text-xs font-mono font-bold ${
                  activeSubTab === 'logs' ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                }`}>
                  {localLogs.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Conteúdo Dinâmico das Sub-Abas */}
        <div className="mt-4">
          {activeSubTab === 'controle_lotes' && (
            <ControleLotesTab
              records={records}
              onOpenNovoModal={() => {
                setEditingRecord(null);
                setIsNovoModalOpen(true);
              }}
              onOpenEditarModal={(rec) => {
                setEditingRecord(rec);
                setIsNovoModalOpen(true);
              }}
              onDeleteRecord={handleDeleteRecord}
              isLoading={isLoading}
            />
          )}

          {activeSubTab === 'sugestoes' && (
            <ModuloSugestoesTab
              sugestoes={localSugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateSugestao={handleUpdateSugestao}
              onDeleteSugestao={handleDeleteSugestao}
              onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
              ondeSeAplicaPresets={ONDE_SE_APLICA_PRESETS}
              areaName="Controle de Lotes"
              themeColor="indigo"
              onRegistrarLog={registrarLog}
            />
          )}

          {activeSubTab === 'logs' && (
            <ModuloLogsTab
              logs={localLogs}
              onClearLogs={handleClearLogs}
              areaName="Controle de Lotes"
              themeColor="indigo"
            />
          )}
        </div>

        {/* FAB Contextual de Criação de Lote */}
        <ContextualCreateButton
          label="Novo Lote"
          onClick={() => {
            setEditingRecord(null);
            setIsNovoModalOpen(true);
          }}
          options={[
            {
              id: 'novo-lote',
              label: 'Novo Registro de Lote',
              icon: <Plus size={16} />,
              onClick: () => {
                setEditingRecord(null);
                setIsNovoModalOpen(true);
              }
            }
          ]}
          themeColor="indigo"
        />
      </ModuleContainer>

      {/* Modal de Criação / Edição de Lote */}
      <NovoControleLoteModal
        isOpen={isNovoModalOpen}
        onClose={() => {
          setIsNovoModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSaveRecord}
        editingRecord={editingRecord}
      />
    </div>
  );
};

export default ControleLotesModuleView;
