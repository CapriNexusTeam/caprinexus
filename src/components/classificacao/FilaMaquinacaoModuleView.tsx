import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { GuiaRebeneficio, GuiaStatus, ProducaoApontamento, FilaLog, FilaLogAcao, ReorderDetalhe } from './types';
import { loadStoredGuias, saveStoredGuias, isMockGuia } from './mockData';
import { FilaMaquinacaoTab } from './tabs/FilaMaquinacaoTab';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../services/firebaseConfig';
import { getHojeStr, calcularPrevisaoTerminoAutomatica, calcularMetricasApontamentos, calcularMediaProducao30DiasOficial } from './calculations';
import { Layers } from 'lucide-react';

const STORAGE_KEY_PRODUCAO = 'talos_rebeneficio_producao_v2';
const STORAGE_KEY_LOGS = 'talos_rebeneficio_logs_v1';

function loadStoredApontamentos(): ProducaoApontamento[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PRODUCAO);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (_) {}
  return [];
}

function saveStoredApontamentos(apontamentos: ProducaoApontamento[]) {
  try {
    localStorage.setItem(STORAGE_KEY_PRODUCAO, JSON.stringify(apontamentos));
  } catch (_) {}
}

export const FilaMaquinacaoModuleView: React.FC = () => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const isReorderingRef = useRef(false);

  // Usuário ativo no sistema com identificação precisa do login
  const currentUserName = useMemo(() => {
    return user?.username || user?.email?.split('@')[0] || 'Wilianjcr';
  }, [user]);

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

  // Base local oficial de apontamentos da aba Produtividade do Dia
  const [localApontamentos, setLocalApontamentos] = useState<ProducaoApontamento[]>(() => loadStoredApontamentos());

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



  // Sincronização do Firestore para o estado local quando há novos dados remotos
  useEffect(() => {
    if (isReorderingRef.current) return;
    if (firestoreGuias && firestoreGuias.length > 0) {
      const validos = firestoreGuias.filter(g => !isMockGuia(g));
      setLocalGuias(validos);
    }
  }, [firestoreGuias]);

  useEffect(() => {
    if (firestoreApontamentos && firestoreApontamentos.length > 0) {
      setLocalApontamentos(firestoreApontamentos);
      saveStoredApontamentos(firestoreApontamentos);
    }
  }, [firestoreApontamentos]);

  useEffect(() => {
    if (firestoreLogs && firestoreLogs.length > 0) {
      setLocalLogs(firestoreLogs);
    }
  }, [firestoreLogs]);

  // Guias consolidadas: estritamente dados reais ordenados pelo número de ordem da fila (Reação 0ms)
  const guias = useMemo<GuiaRebeneficio[]>(() => {
    const list = localGuias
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
  }, [localGuias]);

  // Apontamentos consolidados (Reação 0ms)
  const apontamentos = localApontamentos;

  // Logs consolidados (Reação 0ms)
  const logs = localLogs;

  // Persistência local de guias reais
  useEffect(() => {
    if (guias.length > 0) {
      saveStoredGuias(guias);
    }
  }, [guias]);

  // Persistência local de apontamentos
  useEffect(() => {
    if (apontamentos.length > 0) {
      saveStoredApontamentos(apontamentos);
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
    const media = calcularMediaProducao30DiasOficial(apontamentos).mediaDiaria || 800;
    let dataInicio = guiaData.dataInicioProcessamento;
    if (guiaData.status === 'Em execução' && !dataInicio) {
      dataInicio = getHojeStr();
    }
    const prevCalculada = guiaData.previsaoTermino || calcularPrevisaoTerminoAutomatica(
      { ...guiaData, ordem: currentMaxOrdem + 1, dataInicioProcessamento: dataInicio },
      guias,
      media
    );

    const newGuia: GuiaRebeneficio = {
      ...guiaData,
      id,
      dataInicioProcessamento: dataInicio,
      previsaoTermino: prevCalculada,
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
          necessarioLimparLinha: gNova.necessarioLimparLinha !== undefined ? gNova.necessarioLimparLinha : guiaExistente.necessarioLimparLinha,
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
    const guiaAnterior = guias.find(g => g.id === updatedGuia.id);
    
    // Se a guia que estava em execução foi alterada para Pausado pelo modal, aciona a lógica de pausa
    if (guiaAnterior && guiaAnterior.status === 'Em execução' && updatedGuia.status === 'Pausado') {
      await handleStatusChange(updatedGuia.id, 'Pausado');
      return;
    }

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

    // =========================================================================
    // REGRA 2: COMPORTAMENTO AO PAUSAR UMA GUIA EM EXECUÇÃO
    // - Passa imediatamente para o status Pausada;
    // - A próxima guia pendente assume automaticamente a execução (#1);
    // - A guia pausada permanece visível logo abaixo da guia que assumiu (#2);
    // - A ordem das demais guias é rigorosamente preservada.
    // =========================================================================
    if (newStatus === 'Pausado' && guiaAlvo.status === 'Em execução') {
      const guiasOrdenadas = [...guias].sort((a, b) => (a.ordem || 999999) - (b.ordem || 999999));
      const idxAlvo = guiasOrdenadas.findIndex(g => g.id === id);

      // Localiza a próxima guia com status 'Pendente'
      const idxProximaPendente = guiasOrdenadas.findIndex((g, i) => i > idxAlvo && g.status === 'Pendente');
      const idxPendenteFinal = idxProximaPendente !== -1 
        ? idxProximaPendente 
        : guiasOrdenadas.findIndex(g => g.id !== id && g.status === 'Pendente');

      if (idxPendenteFinal !== -1) {
        isReorderingRef.current = true;
        const proximaPendente = guiasOrdenadas[idxPendenteFinal];

        const novaEmExecucao: GuiaRebeneficio = {
          ...proximaPendente,
          status: 'Em execução',
          dataInicioProcessamento: proximaPendente.dataInicioProcessamento || getHojeStr(),
          atualizadoEm: new Date().toISOString()
        };

        const novaPausada: GuiaRebeneficio = {
          ...guiaAlvo,
          status: 'Pausado',
          atualizadoEm: new Date().toISOString()
        };

        // Reconstrói a lista posicionando a nova em execução e logo após a pausada
        const novaLista: GuiaRebeneficio[] = [];
        for (let i = 0; i < guiasOrdenadas.length; i++) {
          if (i === idxAlvo) {
            novaLista.push(novaEmExecucao);
            novaLista.push(novaPausada);
          }
          const itemAtual = guiasOrdenadas[i];
          if (itemAtual.id !== guiaAlvo.id && itemAtual.id !== proximaPendente.id) {
            novaLista.push(itemAtual);
          }
        }

        if (novaLista.findIndex(g => g.id === novaEmExecucao.id) === -1) {
          novaLista.unshift(novaPausada);
          novaLista.unshift(novaEmExecucao);
        }

        // Atribui números sequenciais de ordem (1, 2, 3...)
        const listaFinal = novaLista.map((g, idx) => ({
          ...g,
          ordem: idx + 1
        }));

        setLocalGuias(listaFinal);
        saveStoredGuias(listaFinal);

        // Persistência em lote no Firestore
        (async () => {
          try {
            const batch = db.batch();
            const colRef = db.collection('rebeneficio_guias');

            listaFinal.forEach(g => {
              const original = guias.find(orig => orig.id === g.id);
              if (!original || original.ordem !== g.ordem || original.status !== g.status || original.dataInicioProcessamento !== g.dataInicioProcessamento) {
                batch.update(colRef.doc(String(g.id)), {
                  status: g.status,
                  ordem: g.ordem,
                  dataInicioProcessamento: g.dataInicioProcessamento || null,
                  atualizadoEm: g.atualizadoEm || new Date().toISOString()
                });
              }
            });
            await batch.commit();
          } catch (err) {
            console.error('Erro ao sincronizar pausa no Firestore:', err);
          } finally {
            setTimeout(() => {
              isReorderingRef.current = false;
            }, 1200);
          }
        })();

        registrarLog(
          'STATUS',
          `Guia ${guiaAlvo.numeroGuia} pausada • Guia ${proximaPendente.numeroGuia} assumiu a execução da fila (#1)`,
          `Posição #1: Guia ${proximaPendente.numeroGuia} (${proximaPendente.depositante}) | Posição #2: Guia ${guiaAlvo.numeroGuia} (Pausada)`
        );

        notify.info({
          title: 'Guia Pausada',
          message: `Guia ${guiaAlvo.numeroGuia} pausada. Guia ${proximaPendente.numeroGuia} assumiu a execução da fila (#1)!`
        });

        return;
      }
    }

    let updatedDataInicio = guiaAlvo.dataInicioProcessamento;
    let updatedPrevisao = guiaAlvo.previsaoTermino;
    let updatedDataTermino = guiaAlvo.dataTermino;

    // Se mudou para Em execução: define dataInicio se não houver e calcula previsão se não houver
    if (newStatus === 'Em execução') {
      if (!updatedDataInicio) {
        updatedDataInicio = getHojeStr();
      }
      if (!updatedPrevisao) {
        const media = calcularMediaProducao30DiasOficial(apontamentos).mediaDiaria || 800;
        updatedPrevisao = calcularPrevisaoTerminoAutomatica(
          { ...guiaAlvo, status: newStatus, dataInicioProcessamento: updatedDataInicio },
          guias,
          media
        );
      }
    }

    // Se mudou para Concluído: define dataTermino se não houver
    if (newStatus === 'Concluído' && !updatedDataTermino) {
      updatedDataTermino = getHojeStr();
    }

    const updated: GuiaRebeneficio = {
      ...guiaAlvo,
      status: newStatus,
      dataInicioProcessamento: updatedDataInicio,
      previsaoTermino: updatedPrevisao,
      dataTermino: updatedDataTermino,
      atualizadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => prev.map(g => g.id === id ? updated : g));
    try {
      await firestoreUpdateDoc(id, { 
        status: newStatus, 
        dataInicioProcessamento: updatedDataInicio || null,
        previsaoTermino: updatedPrevisao || null,
        dataTermino: updatedDataTermino || null, 
        atualizadoEm: updated.atualizadoEm 
      });
    } catch (_) {}

    registrarLog(
      'STATUS',
      `Status da guia ${guiaAlvo.numeroGuia} alterado para "${newStatus}"`,
      `Depositante: ${guiaAlvo.depositante}${newStatus === 'Concluído' && updatedDataTermino ? ` (Término: ${updatedDataTermino})` : newStatus === 'Em execução' && updatedPrevisao ? ` (Prev. Término: ${updatedPrevisao})` : ''}`
    );

    notify.success({
      title: 'Status Atualizado',
      message: `Guia ${guiaAlvo.numeroGuia} agora está com status "${newStatus}".`
    });
  };

  // Handler Reordenar Fila com persistência atômica ultra-rápida (Reação 0ms instantânea)
  const handleReorderGuias = (reordered: GuiaRebeneficio[], detalheMovimento?: ReorderDetalhe) => {
    isReorderingRef.current = true;
    const updated = reordered.map((g, idx) => ({
      ...g,
      ordem: idx + 1
    }));

    // 1. Atualização instantânea em memória e cache local (0ms - zero delay)
    setLocalGuias(updated);
    saveStoredGuias(updated);

    // 2. Registro imediato de auditoria e notificação visual sem travar a interface
    registrarLog(
      'ORDEM',
      detalheMovimento
        ? `Guia ${detalheMovimento.guiaNumero} movida da posição #${detalheMovimento.fromPos} para #${detalheMovimento.toPos}`
        : 'Sequência da fila de maquinação reordenada',
      detalheMovimento
        ? `Cliente: ${detalheMovimento.depositante} • Responsável: ${currentUserName}`
        : `${updated.length} guias na sequência programada • Responsável: ${currentUserName}`
    );

    notify.success({
      title: 'Sequência Reordenada',
      message: detalheMovimento
        ? `Guia ${detalheMovimento.guiaNumero} agora está na posição #${detalheMovimento.toPos}.`
        : 'A sequência da fila de maquinação foi atualizada com sucesso.'
    });

    // 3. Persistência assíncrona em background: atualiza CIRURGICAMENTE apenas os documentos
    // cuja ordem efetivamente mudou (ao invés de atualizar 989 documentos a cada clique)
    (async () => {
      try {
        const ordemAntigaMap = new Map<string, number>();
        localGuias.forEach(g => {
          if (g.id) ordemAntigaMap.set(String(g.id), g.ordem || 0);
        });

        const docsModificados = updated.filter(g => {
          const ordAntiga = ordemAntigaMap.get(String(g.id));
          return ordAntiga !== g.ordem;
        });

        if (docsModificados.length > 0) {
          const colRef = db.collection('rebeneficio_guias');
          const chunkSize = 400;
          for (let i = 0; i < docsModificados.length; i += chunkSize) {
            const chunk = docsModificados.slice(i, i + chunkSize);
            const batch = db.batch();
            for (const g of chunk) {
              batch.update(colRef.doc(String(g.id)), { 
                ordem: g.ordem,
                atualizadoEm: new Date().toISOString()
              });
            }
            await batch.commit();
          }
        }
      } catch (err) {
        console.error('Erro ao persistir ordem no Firestore:', err);
      } finally {
        setTimeout(() => {
          isReorderingRef.current = false;
        }, 1200);
      }
    })();
  };

  // Handler Limpeza Manual e Definitiva dos Logs de Auditoria
  const handleClearLogs = async () => {
    const idsToDelete = logs.map(l => l.id);
    setLocalLogs([]);
    try {
      localStorage.removeItem(STORAGE_KEY_LOGS);
    } catch (_) {}

    try {
      const chunkSize = 400;
      const colRef = db.collection('rebeneficio_logs');
      for (let i = 0; i < idsToDelete.length; i += chunkSize) {
        const chunk = idsToDelete.slice(i, i + chunkSize);
        const batch = db.batch();
        for (const id of chunk) {
          batch.delete(colRef.doc(String(id)));
        }
        await batch.commit();
      }
    } catch (err) {
      console.error('Erro ao limpar logs no Firestore:', err);
    }

    // Registra o log oficial da própria limpeza
    const cleanLog: FilaLog = {
      id: `log-${Date.now()}-reset`,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      acao: 'EXCLUSAO',
      titulo: 'Histórico de auditoria resetado com autorização',
      detalhes: `Limpeza geral realizada pelo usuário ${currentUserName}`
    };
    setLocalLogs([cleanLog]);
    try {
      await firestoreAddLog(cleanLog, cleanLog.id);
    } catch (_) {}

    notify.success({
      title: 'Logs Limpos',
      message: 'O histórico de logs da fila de maquinação foi limpo no sistema e no banco de dados.'
    });
  };

  // Handlers de Apontamentos de Produtividade Diária
  const handleAddApontamento = async (apontamentoData: Omit<ProducaoApontamento, 'id'>) => {
    const id = `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newApontamento: ProducaoApontamento = {
      ...apontamentoData,
      id,
      criadoEm: new Date().toISOString(),
      criadoPor: currentUserName
    };

    setLocalApontamentos(prev => {
      const updated = [newApontamento, ...prev];
      saveStoredApontamentos(updated);
      return updated;
    });

    try {
      await firestoreAddApontamento(newApontamento, id);
    } catch (_) {}

    registrarLog(
      'PRODUCAO',
      `Apontamento de produção: ${newApontamento.sacasProduzidas} sacas no dia ${newApontamento.data}`,
      `Tipo: ${newApontamento.tipo || 'Própria'} | Guia: ${newApontamento.guiaRef || 'Geral'} | Cliente: ${newApontamento.cliente || newApontamento.depositante || 'CAPRICORNIO'}`
    );

    notify.success({
      title: 'Apontamento Registrado',
      message: `${newApontamento.sacasProduzidas} sacas registradas para o dia ${newApontamento.data}.`
    });
  };

  const handleUpdateApontamento = async (updated: ProducaoApontamento) => {
    const comAtualizacao: ProducaoApontamento = {
      ...updated,
      atualizadoEm: new Date().toISOString()
    };

    setLocalApontamentos(prev => {
      const list = prev.map(item => item.id === updated.id ? comAtualizacao : item);
      saveStoredApontamentos(list);
      return list;
    });

    try {
      await firestoreUpdateApontamento(updated.id, comAtualizacao);
    } catch (_) {}

    registrarLog(
      'PRODUCAO',
      `Apontamento de produção atualizado: ${comAtualizacao.sacasProduzidas} sacas (${comAtualizacao.data})`,
      `Tipo: ${comAtualizacao.tipo || 'Própria'} | Guia: ${comAtualizacao.guiaRef || '-'} | Cliente: ${comAtualizacao.cliente || comAtualizacao.depositante || 'CAPRICORNIO'}`
    );

    notify.success({
      title: 'Apontamento Atualizado',
      message: 'Apontamento de produção atualizado com sucesso.'
    });
  };

  const handleDeleteApontamento = async (id: string) => {
    const itemAlvo = apontamentos.find(item => item.id === id);
    setLocalApontamentos(prev => {
      const list = prev.filter(item => item.id !== id);
      saveStoredApontamentos(list);
      return list;
    });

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
            onClearLogs={handleClearLogs}
            currentUser={currentUserName}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};
