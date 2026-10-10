// src/components/logisticaBalanca/CalculadoraPaletizacaoModuleView.tsx
// Módulo de Operações Balança • Calculadora de Paletização

import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { Box, Lightbulb, FileText } from 'lucide-react';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useAuth } from '../../context/AuthContext';
import { CalculadoraPaletizacaoTab } from './tabs/CalculadoraPaletizacaoTab';

// Extras Padronizados (Padrão Fila de Maquinação)
import { ModuloSugestoesTab } from '../common/moduleExtras/ModuloSugestoesTab';
import { ModuloLogsTab } from '../common/moduleExtras/ModuloLogsTab';
import { ModuloSugestao, ModuloLog, ModuloLogAcao } from '../common/moduleExtras/types';

export type PaletizacaoSubTab = 'calculadora' | 'sugestoes' | 'logs';

const STORAGE_KEY_SUGESTOES = 'talos_paletizacao_sugestoes_v1';
const STORAGE_KEY_LOGS = 'talos_paletizacao_logs_v1';
const STORAGE_KEY_SUBTAB = 'talos_paletizacao_subtab';

const ONDE_SE_APLICA_PRESETS = [
  'Simulador de Cubagem e Altura',
  'Padrão de Paletes (1,20 × 1,00m)',
  'Arranjo e Lastros (30kg / 60kg)',
  'Cálculo de Sacaria a Vácuo',
  'Impressão e Fichas de Paletização',
  'Geral da Paletização'
];

export const CalculadoraPaletizacaoModuleView: React.FC = () => {
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Operador Balança';

  // Sub-aba ativa
  const [activeSubTab, setActiveSubTab] = useState<PaletizacaoSubTab>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SUBTAB);
      if (saved && ['calculadora', 'sugestoes', 'logs'].includes(saved)) {
        return saved as PaletizacaoSubTab;
      }
    } catch {}
    return 'calculadora';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SUBTAB, activeSubTab);
    } catch {}
  }, [activeSubTab]);

  // 1. Sincronização em tempo real das Sugestões
  const {
    data: firestoreSugestoes,
    addDoc: addSugestaoFirestore,
    updateDoc: updateSugestaoFirestore,
    deleteDoc: deleteSugestaoFirestore
  } = useFirestoreCollection<ModuloSugestao>('paletizacao_sugestoes', {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc'
  });

  // 2. Sincronização em tempo real dos Logs de Auditoria
  const {
    data: firestoreLogs,
    addDoc: addLogFirestore,
    deleteDoc: deleteLogFirestore
  } = useFirestoreCollection<ModuloLog>('paletizacao_logs', {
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
      'Nova sugestão registrada na Calculadora de Paletização',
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

    registrarLog('LIMPEZA', 'Histórico de auditoria da Calculadora de Paletização expurgado');
  };

  // Contadores para os badges das sub-abas
  const pendentesSugestoesCount = useMemo(() => {
    return localSugestoes.filter(s => s.status === 'PENDENTE').length;
  }, [localSugestoes]);

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade Homologado) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/logistica_balanca_bg.jpg?v=1" 
          alt="Operações Balança • Calculadora de Paletização" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Top Banner do Módulo Homologado */}
        <ModuleBanner
          title="OPERAÇÕES BALANÇA • CALCULADORA DE PALETIZAÇÃO"
          subtitle="Cálculo e simulação inteligente de cubagem, peso, lastro e arranjo de paletização de café."
          badgeText="Calculadora Operacional"
          icon={<Box size={24} />}
          themeColor="indigo"
          backgroundImage="/logistica_balanca_bg.jpg?v=1"
        />

        {/* Sub-Navegação Interna Padronizada (Padrão Fila de Maquinação) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Sub-Aba 1: Calculadora */}
            <button
              type="button"
              onClick={() => setActiveSubTab('calculadora')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeSubTab === 'calculadora'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Box size={15} />
              <span>Calculadora de Paletes</span>
            </button>

            {/* Sub-Aba 2: Sugestões */}
            <button
              type="button"
              onClick={() => setActiveSubTab('sugestoes')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeSubTab === 'sugestoes'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Lightbulb size={15} />
              <span>Sugestões</span>
              {pendentesSugestoesCount > 0 ? (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  activeSubTab === 'sugestoes' ? 'bg-white/25 text-white' : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                }`}>
                  {pendentesSugestoesCount}
                </span>
              ) : localSugestoes.length > 0 ? (
                <span className={`text-xs font-mono font-bold ${
                  activeSubTab === 'sugestoes' ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                }`}>
                  {localSugestoes.length}
                </span>
              ) : null}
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
          {activeSubTab === 'calculadora' && (
            <CalculadoraPaletizacaoTab />
          )}

          {activeSubTab === 'sugestoes' && (
            <ModuloSugestoesTab
              sugestoes={localSugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateSugestao={handleUpdateSugestao}
              onDeleteSugestao={handleDeleteSugestao}
              onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
              ondeSeAplicaPresets={ONDE_SE_APLICA_PRESETS}
              areaName="Calculadora de Paletização"
              themeColor="indigo"
              onRegistrarLog={registrarLog}
            />
          )}

          {activeSubTab === 'logs' && (
            <ModuloLogsTab
              logs={localLogs}
              onClearLogs={handleClearLogs}
              areaName="Calculadora de Paletização"
              themeColor="indigo"
            />
          )}
        </div>
      </ModuleContainer>
    </div>
  );
};

export default CalculadoraPaletizacaoModuleView;
