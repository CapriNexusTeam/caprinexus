import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { GuiaRebeneficio, GuiaStatus, ProducaoApontamento, FilaLog, FilaLogAcao } from './types';
import { loadStoredGuias, saveStoredGuias, isMockGuia } from './mockData';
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
    orderByField: 'ordem',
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

  // Base local de guias (sem dados de demonstração fictícios)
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

  // Limpeza proativa de qualquer mock antigo residual do Firestore e LocalStorage
  useEffect(() => {
    if (firestoreGuias && firestoreGuias.length > 0) {
      firestoreGuias.forEach(g => {
        if (isMockGuia(g)) {
          firestoreDeleteDoc(g.id).catch(() => {});
        }
      });
    }

    setLocalGuias(prev => {
      const limpo = prev.filter(g => !isMockGuia(g));
      if (limpo.length !== prev.length) {
        saveStoredGuias(limpo);
        return limpo;
      }
      return prev;
    });
  }, [firestoreGuias, firestoreDeleteDoc]);

  // Guias consolidadas: estritamente dados reais ordenados pelo número de ordem da fila
  const guias = useMemo<GuiaRebeneficio[]>(() => {
    const rawList = (firestoreGuias && firestoreGuias.length > 0) ? firestoreGuias : localGuias;
    const list = rawList
      .filter(g => !isMockGuia(g))
      .map(g => ({
        ...g,
        certificado: (g.certificado && g.certificado.trim() !== '' && g.certificado.trim().toLowerCase() !== 'convencional' && g.certificado.trim() !== '-')
          ? g.certificado.trim()
          : undefined
      }));

    return [...list].sort((a, b) => {
      const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
      const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
      if (ordA !== ordB) return ordA - ordB;
      return (a.criadoEm || '').localeCompare(b.criadoEm || '');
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

  // Persistência local de guias reais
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

  // Handler Adicionar Guia: vai SEMPRE para o FINAL da fila com ordem sequencial
  const handleAddGuia = async (guiaData: Omit<GuiaRebeneficio, 'id'>) => {
    const id = `guia-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const currentMaxOrdem = guias.reduce((max, g) => Math.max(max, g.ordem || 0), 0);
    const newGuia: GuiaRebeneficio = {
      ...guiaData,
      id,
      ordem: currentMaxOrdem + 1,
      criadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => [...prev.filter(g => !isMockGuia(g)), newGuia]);
    try {
      await firestoreAddDoc(newGuia, id);
    } catch (_) {}

    registrarLog(
      'CRIACAO',
      `Nova guia ${newGuia.numeroGuia} cadastrada na fila`,
      `${newGuia.depositante} - ${newGuia.quantidadeSacas.toLocaleString('pt-BR')} sacas`
    );

    notify.success({
      title: 'Guia Cadastrada',
      message: `Guia ${newGuia.numeroGuia} inserida no final da fila (Posição #${currentMaxOrdem + 1})!`
    });
  };

  // Handler Importação / Sincronização Inteligente via Excel:
  // Se a guia já existir, sobrescreve/atualiza os dados faltantes mantendo sua ordem original.
  // Se for nova, adiciona no final da fila na ordem em que foi lançada.
  const handleBatchAddGuias = async (guiasNovas: Omit<GuiaRebeneficio, 'id'>[]) => {
    const guiasAtuais = guias.filter(g => !isMockGuia(g));
    let currentMaxOrdem = guiasAtuais.reduce((max, g) => Math.max(max, g.ordem || 0), 0);

    const guiasAtualizadas: GuiaRebeneficio[] = [];
    const guiasNovasParaInserir: GuiaRebeneficio[] = [];
    let countAtualizadas = 0;
    let countNovas = 0;

    // Indexa as guias atuais pelo número da guia normalizado
    const mapaGuias = new Map<string, GuiaRebeneficio>();
    guiasAtuais.forEach(g => {
      mapaGuias.set(g.numeroGuia.trim().toUpperCase(), g);
    });

    for (const gNova of guiasNovas) {
      const numLimpo = gNova.numeroGuia.trim().toUpperCase();
      const guiaExistente = mapaGuias.get(numLimpo);

      if (guiaExistente) {
        // Sobrescreve os dados existentes / preenche os que estavam faltando
        const certFinal = (gNova.certificado && gNova.certificado.trim() !== '' && gNova.certificado.trim().toLowerCase() !== 'convencional')
          ? gNova.certificado.trim()
          : undefined;

        const mesclada: GuiaRebeneficio = {
          ...guiaExistente,
          depositante: gNova.depositante || guiaExistente.depositante,
          certificado: certFinal,
          quantidadeSacas: gNova.quantidadeSacas > 0 ? gNova.quantidadeSacas : guiaExistente.quantidadeSacas,
          dataEnvio: gNova.dataEnvio || guiaExistente.dataEnvio,
          dataInicioProcessamento: gNova.dataInicioProcessamento !== undefined ? gNova.dataInicioProcessamento : guiaExistente.dataInicioProcessamento,
          previsaoTermino: gNova.previsaoTermino !== undefined ? gNova.previsaoTermino : guiaExistente.previsaoTermino,
          dataTermino: gNova.dataTermino !== undefined ? gNova.dataTermino : guiaExistente.dataTermino,
          status: gNova.status || guiaExistente.status,
          observacoes: gNova.observacoes !== undefined ? gNova.observacoes : guiaExistente.observacoes,
          atualizadoEm: new Date().toISOString()
        };
        mapaGuias.set(numLimpo, mesclada);
        guiasAtualizadas.push(mesclada);
        countAtualizadas++;
      } else {
        // Nova guia: insere no final da fila na sequência da planilha
        currentMaxOrdem += 1;
        const novaGuia: GuiaRebeneficio = {
          ...gNova,
          id: `guia-${Date.now()}-${Math.random().toString(36).substr(2, 6)}-${countNovas}`,
          ordem: currentMaxOrdem,
          criadoEm: new Date().toISOString()
        };
        mapaGuias.set(numLimpo, novaGuia);
        guiasNovasParaInserir.push(novaGuia);
        countNovas++;
      }
    }

    const listaFinal = Array.from(mapaGuias.values()).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));

    setLocalGuias(listaFinal);
    saveStoredGuias(listaFinal);

    // Persiste no Firestore
    try {
      for (const g of guiasAtualizadas) {
        await firestoreUpdateDoc(g.id, g);
      }
      for (const g of guiasNovasParaInserir) {
        await firestoreAddDoc(g, g.id);
      }
    } catch (err) {
      console.warn('Erro ao sincronizar com Firestore:', err);
    }

    registrarLog(
      'IMPORTACAO',
      `Sincronização via planilha Excel: ${countAtualizadas} atualizadas, ${countNovas} adicionadas`,
      `Total na fila: ${listaFinal.length} guias ordenadas`
    );

    notify.success({
      title: 'Sincronização Concluída',
      message: `${countAtualizadas} guias sobrescritas/atualizadas e ${countNovas} novas guias adicionadas ao final da fila!`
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

    let updatedDataTermino = guiaAlvo.dataTermino;
    if (newStatus === 'Concluído' && !updatedDataTermino) {
      updatedDataTermino = new Date().toISOString().split('T')[0];
    }

    const updated: GuiaRebeneficio = {
      ...guiaAlvo,
      status: newStatus,
      dataTermino: updatedDataTermino,
      atualizadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => prev.map(g => g.id === id ? updated : g));
    try {
      await firestoreUpdateDoc(id, { 
        status: newStatus, 
        dataTermino: updatedDataTermino || null, 
        atualizadoEm: updated.atualizadoEm 
      });
    } catch (_) {}

    registrarLog(
      'STATUS',
      `Status da guia ${guiaAlvo.numeroGuia} alterado para "${newStatus}"`,
      `Depositante: ${guiaAlvo.depositante}${newStatus === 'Concluído' && updatedDataTermino ? ` (Término: ${updatedDataTermino})` : ''}`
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
