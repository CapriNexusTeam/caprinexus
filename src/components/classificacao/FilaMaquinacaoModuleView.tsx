import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { GuiaRebeneficio, GuiaStatus, ProducaoApontamento, FilaLog, FilaLogAcao } from './types';
import { loadStoredGuias, saveStoredGuias } from './mockData';
import { FilaMaquinacaoTab } from './tabs/FilaMaquinacaoTab';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { Layers } from 'lucide-react';

const STORAGE_KEY_PRODUCAO = 'talos_rebeneficio_producao_v1';
const STORAGE_KEY_LOGS = 'talos_rebeneficio_logs_v1';

export const FilaMaquinacaoModuleView: React.FC = () => {
  const { notify } = useNotify();

  // Usuário ativo no sistema
  const currentUserName = useMemo(() => {
    try {
      const savedUser = localStorage.getItem('talos_current_user') || localStorage.getItem('talos_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        return parsed.username || parsed.name || parsed.email?.split('@')[0] || 'Willianjcr';
      }
    } catch (_) {}
    return 'Operador';
  }, []);

  // 1. Conexão Firestore: Guias
  const {
    data: firestoreGuias,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    batchAdd: firestoreBatchAdd,
  } = useFirestoreCollection<GuiaRebeneficio>('rebeneficio_guias', {
    orderByField: 'dataEnvio',
    orderDirection: 'asc'
  });

  // 2. Conexão Firestore: Apontamentos de Produção
  const {
    data: firestoreApontamentos,
    addDoc: firestoreAddApontamento,
    updateDoc: firestoreUpdateApontamento,
    deleteDoc: firestoreDeleteApontamento
  } = useFirestoreCollection<ProducaoApontamento>('rebeneficio_producao', {
    orderByField: 'data',
    orderDirection: 'desc'
  });

  // 3. Conexão Firestore: Logs de Auditoria
  const {
    data: firestoreLogs,
    addDoc: firestoreAddLog
  } = useFirestoreCollection<FilaLog>('rebeneficio_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  // Base local de guias
  const [localGuias, setLocalGuias] = useState<GuiaRebeneficio[]>(() => loadStoredGuias());

  // Base local de apontamentos
  const [localApontamentos, setLocalApontamentos] = useState<ProducaoApontamento[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PRODUCAO);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Base local de logs
  const [localLogs, setLocalLogs] = useState<FilaLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LOGS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Guias consolidadas
  const guias = useMemo<GuiaRebeneficio[]>(() => {
    const list = (firestoreGuias && firestoreGuias.length > 0) ? firestoreGuias : localGuias;
    return [...list].sort((a, b) => {
      const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
      const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
      if (ordA !== ordB) return ordA - ordB;
      return (a.dataEnvio || '').localeCompare(b.dataEnvio || '');
    });
  }, [firestoreGuias, localGuias]);

  // Apontamentos consolidados
  const apontamentos = useMemo<ProducaoApontamento[]>(() => {
    return (firestoreApontamentos && firestoreApontamentos.length > 0) ? firestoreApontamentos : localApontamentos;
  }, [firestoreApontamentos, localApontamentos]);

  // Logs consolidados
  const logs = useMemo<FilaLog[]>(() => {
    return (firestoreLogs && firestoreLogs.length > 0) ? firestoreLogs : localLogs;
  }, [firestoreLogs, localLogs]);

  // Persistência local de guias
  useEffect(() => {
    if (guias.length > 0) {
      saveStoredGuias(guias);
    }
  }, [guias]);

  // Persistência local de apontamentos
  useEffect(() => {
    if (apontamentos.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEY_PRODUCAO, JSON.stringify(apontamentos));
      } catch (_) {}
    }
  }, [apontamentos]);

  // Persistência local de logs
  useEffect(() => {
    if (logs.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs));
      } catch (_) {}
    }
  }, [logs]);

  // Auto-recuperação Firestore de guias
  useEffect(() => {
    if ((!firestoreGuias || firestoreGuias.length === 0) && localGuias.length > 0) {
      if (firestoreBatchAdd) {
        firestoreBatchAdd(localGuias).catch(console.warn);
      }
    }
  }, [firestoreGuias, localGuias, firestoreBatchAdd]);

  // Migração automática de apontamentos pré-existentes nas guias (producaoDia e dataProducao)
  useEffect(() => {
    if (apontamentos.length === 0 && guias.length > 0) {
      const guiasComProducao = guias.filter(g => (Number(g.producaoDia) || 0) > 0 && g.dataProducao);
      if (guiasComProducao.length > 0) {
        const migrados: ProducaoApontamento[] = guiasComProducao.map((g, idx) => ({
          id: `migrado-${g.id}-${idx}`,
          data: g.dataProducao || g.dataEnvio,
          sacasProduzidas: Number(g.producaoDia) || 0,
          guiaRef: g.numeroGuia,
          depositante: g.depositante,
          observacoes: 'Apontamento migrado da fila anterior',
          criadoEm: new Date().toISOString(),
          criadoPor: 'Sistema'
        }));

        setLocalApontamentos(migrados);
        try {
          localStorage.setItem(STORAGE_KEY_PRODUCAO, JSON.stringify(migrados));
        } catch (_) {}

        migrados.forEach(item => {
          try {
            firestoreAddApontamento(item, item.id);
          } catch (_) {}
        });
      }
    }
  }, [guias, apontamentos.length, firestoreAddApontamento]);

  // Função Oficial para Registrar Log de Auditoria
  const registrarLog = (acao: FilaLogAcao, titulo: string, detalhes?: string) => {
    const newLog: FilaLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      acao,
      titulo,
      detalhes
    };

    setLocalLogs(prev => [newLog, ...prev]);
    try {
      firestoreAddLog(newLog, newLog.id);
    } catch (_) {}
  };

  // Handler Adicionar Guia
  const handleAddGuia = async (guiaData: Omit<GuiaRebeneficio, 'id'>) => {
    const id = `guia-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newGuia: GuiaRebeneficio = {
      ...guiaData,
      id,
      ordem: guias.length + 1,
      criadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => [newGuia, ...prev]);
    try {
      await firestoreAddDoc(newGuia, id);
    } catch (_) {}

    registrarLog(
      'CRIACAO',
      `Nova guia ${newGuia.numeroGuia} cadastrada na fila`,
      `${newGuia.depositante} - ${newGuia.quantidadeSacas.toLocaleString('pt-BR')} sacas (${newGuia.certificado || 'Convencional'})`
    );

    notify.success({
      title: 'Guia Cadastrada',
      message: `Guia ${newGuia.numeroGuia} inserida na fila de maquinação!`
    });
  };

  // Handler Importação em Lote
  const handleBatchAddGuias = async (guiasNovas: Omit<GuiaRebeneficio, 'id'>[]) => {
    const currentMaxOrdem = guias.reduce((max, g) => Math.max(max, g.ordem || 0), 0);
    const comId: GuiaRebeneficio[] = guiasNovas.map((g, idx) => ({
      ...g,
      id: `guia-${Date.now()}-${Math.random().toString(36).substr(2, 6)}-${idx}`,
      ordem: currentMaxOrdem + idx + 1,
      criadoEm: new Date().toISOString()
    }));

    setLocalGuias(prev => [...comId, ...prev]);
    try {
      if (firestoreBatchAdd) {
        await firestoreBatchAdd(comId);
      } else {
        for (const g of comId) {
          await firestoreAddDoc(g, g.id);
        }
      }
    } catch (_) {}

    registrarLog(
      'IMPORTACAO',
      `Importação em lote de ${comId.length} guias via planilha Excel`,
      `Sequenciadas a partir da posição #${currentMaxOrdem + 1}`
    );

    notify.success({
      title: 'Importação Concluída',
      message: `${comId.length} guias importadas para a Fila de Maquinação!`
    });
  };

  // Handler Atualizar Guia
  const handleUpdateGuia = async (updatedGuia: GuiaRebeneficio) => {
    setLocalGuias(prev => prev.map(g => g.id === updatedGuia.id ? updatedGuia : g));
    try {
      await firestoreUpdateDoc(updatedGuia.id, updatedGuia);
    } catch (_) {}

    registrarLog(
      'EDICAO',
      `Guia ${updatedGuia.numeroGuia} atualizada`,
      `Depositante: ${updatedGuia.depositante}, Sacas: ${updatedGuia.quantidadeSacas}, Status: ${updatedGuia.status}`
    );

    notify.success({
      title: 'Guia Atualizada',
      message: `Guia ${updatedGuia.numeroGuia} atualizada com sucesso!`
    });
  };

  // Handler Deletar Guia (com confirmação segura prévia)
  const handleDeleteGuia = async (id: string) => {
    const guiaAlvo = guias.find(g => g.id === id);
    setLocalGuias(prev => prev.filter(g => g.id !== id));
    try {
      await firestoreDeleteDoc(id);
    } catch (_) {}

    registrarLog(
      'EXCLUSAO',
      `Guia ${guiaAlvo?.numeroGuia || id} excluída definitivamente da fila`,
      `${guiaAlvo?.depositante || 'Cliente não identificado'} - ${guiaAlvo?.quantidadeSacas || 0} sacas`
    );

    notify.info({
      title: 'Guia Removida',
      message: `A guia ${guiaAlvo?.numeroGuia || ''} foi removida da sequência de rebenefício.`
    });
  };

  // Handler Troca Rápida de Status
  const handleStatusChange = async (id: string, newStatus: GuiaStatus) => {
    const guiaAlvo = guias.find(g => g.id === id);
    if (!guiaAlvo) return;

    const updated: GuiaRebeneficio = {
      ...guiaAlvo,
      status: newStatus,
      atualizadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => prev.map(g => g.id === id ? updated : g));
    try {
      await firestoreUpdateDoc(id, { status: newStatus, atualizadoEm: updated.atualizadoEm });
    } catch (_) {}

    registrarLog(
      'STATUS',
      `Status da guia ${guiaAlvo.numeroGuia} alterado para "${newStatus}"`,
      `Depositante: ${guiaAlvo.depositante}`
    );

    notify.success({
      title: 'Status Atualizado',
      message: `Guia ${guiaAlvo.numeroGuia} agora está com status "${newStatus}".`
    });
  };

  // Handler Reordenar Fila com confirmação
  const handleReorderGuias = async (reordered: GuiaRebeneficio[]) => {
    const updated = reordered.map((g, idx) => ({
      ...g,
      ordem: idx + 1
    }));
    setLocalGuias(updated);
    saveStoredGuias(updated);

    try {
      for (const g of updated) {
        await firestoreUpdateDoc(g.id, { ordem: g.ordem });
      }
    } catch (_) {}

    registrarLog(
      'ORDEM',
      'Ordem da fila de maquinação reordenada',
      `${updated.length} guias na sequência programada de rebenefício`
    );

    notify.success({
      title: 'Sequência Reordenada',
      message: 'A sequência da fila de maquinação foi atualizada com sucesso.'
    });
  };

  // Handlers de Apontamentos de Produtividade
  const handleAddApontamento = async (apontamentoData: Omit<ProducaoApontamento, 'id'>) => {
    const id = `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newApontamento: ProducaoApontamento = {
      ...apontamentoData,
      id,
      criadoEm: new Date().toISOString(),
      criadoPor: currentUserName
    };

    setLocalApontamentos(prev => [newApontamento, ...prev]);
    try {
      await firestoreAddApontamento(newApontamento, id);
    } catch (_) {}

    registrarLog(
      'PRODUCAO',
      `Apontamento de produção: ${newApontamento.sacasProduzidas} sacas no dia ${newApontamento.data}`,
      `Guia: ${newApontamento.guiaRef || 'Geral'} | Cliente: ${newApontamento.depositante || '-'}`
    );

    notify.success({
      title: 'Apontamento Registrado',
      message: `${newApontamento.sacasProduzidas} sacas registradas para o dia ${newApontamento.data}.`
    });
  };

  const handleUpdateApontamento = async (updated: ProducaoApontamento) => {
    setLocalApontamentos(prev => prev.map(item => item.id === updated.id ? updated : item));
    try {
      await firestoreUpdateApontamento(updated.id, updated);
    } catch (_) {}

    registrarLog(
      'PRODUCAO',
      `Apontamento de produção atualizado: ${updated.sacasProduzidas} sacas (${updated.data})`,
      `Guia: ${updated.guiaRef || '-'}`
    );

    notify.success({
      title: 'Apontamento Atualizado',
      message: 'Apontamento de produção atualizado com sucesso.'
    });
  };

  const handleDeleteApontamento = async (id: string) => {
    const itemAlvo = apontamentos.find(item => item.id === id);
    setLocalApontamentos(prev => prev.filter(item => item.id !== id));
    try {
      await firestoreDeleteApontamento(id);
    } catch (_) {}

    registrarLog(
      'EXCLUSAO',
      `Apontamento de ${itemAlvo?.sacasProduzidas || 0} sacas do dia ${itemAlvo?.data || ''} removido`,
      `Guia: ${itemAlvo?.guiaRef || '-'}`
    );

    notify.info({
      title: 'Apontamento Removido',
      message: 'O registro de produção diária foi excluído.'
    });
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Temático Homologado TALOS (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/roasted_coffee_beans.jpg?v=1" 
          alt="Identificação Visual de Fila de Maquinação e PCP" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Banner Oficial do Módulo */}
        <ModuleBanner
          title="FILA DE MAQUINAÇÃO"
          subtitle=""
          icon={<Layers size={24} className="text-white" />}
          themeColor="amber"
          backgroundImage="/roasted_coffee_beans.jpg?v=1"
        />

        {/* Visualização da Fila de Maquinação (PCP, Sequência, Produtividade Diária e Logs) */}
        <div className="w-full">
          <FilaMaquinacaoTab
            guias={guias}
            apontamentos={apontamentos}
            logs={logs}
            onAddGuia={handleAddGuia}
            onBatchAddGuias={handleBatchAddGuias}
            onUpdateGuia={handleUpdateGuia}
            onDeleteGuia={handleDeleteGuia}
            onStatusChange={handleStatusChange}
            onReorderGuias={handleReorderGuias}
            onAddApontamento={handleAddApontamento}
            onUpdateApontamento={handleUpdateApontamento}
            onDeleteApontamento={handleDeleteApontamento}
            currentUser={currentUserName}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};
