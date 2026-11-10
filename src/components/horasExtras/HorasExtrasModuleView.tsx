import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import { ContextualCreateButton } from '../common/GlobalFab/ContextualCreateButton';
import React, { useState, useEffect, useMemo } from 'react';
import { useUI } from '../../context/UIContext';
import { useNotify } from '../../context/NotificationContext';
import { 
  Clock, 
  LayoutDashboard, 
  TableProperties,
  Plus,
  Lightbulb,
  History
} from 'lucide-react';
import { HeTab, Collaborator, OvertimeRecord, DOCUMENT_CODE, DOCUMENT_REV, isRhUser } from './types';
import { 
  loadStoredOvertimeRecords, 
  saveStoredOvertimeRecords,
  sanitizeOvertimeRecord,
} from './mockData';
import { HeDashboardTab } from './tabs/HeDashboardTab';
import { HeRegistroTab } from './tabs/HeRegistroTab';
import { HeLancamentoModal } from './components/HeLancamentoModal';
import { HorasExtrasNotificacoesPopover } from './components/HorasExtrasNotificacoesPopover';
import { ModuloSugestoesTab } from '../common/moduleExtras/ModuloSugestoesTab';
import { ModuloLogsTab } from '../common/moduleExtras/ModuloLogsTab';
import { ModuloSugestao, ModuloLog, ModuloLogAcao } from '../common/moduleExtras/types';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { notificationEngine } from '../../services/notificationEngine';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';

const STORAGE_KEY_SUGESTOES = 'talos_horas_extras_sugestoes_v1';
const STORAGE_KEY_LOGS = 'talos_horas_extras_logs_v1';

const ONDE_SE_APLICA_PRESETS = [
  'Lançamento Individual de Horas Extras',
  'Lançamento em Lote de Horas Extras',
  'Validação e Homologação do RH',
  'Relatórios e Indicadores do Dashboard',
  'Exportação em Excel',
  'Geral do Módulo de Horas Extras'
];

export const HorasExtrasModuleView: React.FC = () => {
  const { user } = useAuth();
  const { users, logAction } = useData();
  const { notify } = useNotify();

  // Sub-aba ativa (Inicia sempre na primeira aba padrão 'dashboard')
  const [activeTab, setActiveTab] = useState<HeTab>('dashboard');

  // Modal Unificado de Novo Lançamento de Hora Extra acionado pelo Botão Flutuante (+)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Expurgar qualquer preferência legada de sub-aba
  useEffect(() => {
    try {
      localStorage.removeItem('talos_horas_extras_subtab');
    } catch {}
  }, []);

  // Cadastro Central de Colaboradores sincronizado no Firestore
  const {
    data: localCollaborators,
  } = useFirestoreCollection<Collaborator>('horas_extras_colaboradores', {
    orderByField: 'name',
    orderDirection: 'asc'
  });

  // Base fallback caso o cadastro exclusivo ainda não possua registros inseridos
  const fallbackCollaborators = useMemo<Collaborator[]>(() => {
    if (users && users.length > 0) {
      return users.map(u => ({
        id: u.id,
        name: u.username,
        role: u.cargo || u.specialty || 'Colaborador',
        status: 'Ativo',
        department: 'Operações / Armazém',
        email: u.email,
        dataAdmissao: u.dataAdmissao
      }));
    }
    return [];
  }, [users]);

  // Colaboradores efetivos utilizados nos lançamentos de Horas Extras (prioriza os cadastrados localmente)
  const effectiveCollaborators = useMemo<Collaborator[]>(() => {
    if (localCollaborators && localCollaborators.length > 0) {
      return localCollaborators;
    }
    return fallbackCollaborators;
  }, [localCollaborators, fallbackCollaborators]);

  // Registros de horas extras sincronizados em tempo real no Cloud Firestore
  const {
    data: rawRecords,
    loading: loadingRecords,
    error: errorRecords,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    batchAdd: firestoreBatchAdd,
    batchDelete: firestoreBatchDelete,
  } = useFirestoreCollection<OvertimeRecord>('horas_extras', {
    orderByField: 'data',
    orderDirection: 'desc'
  });

  // Base local persistente com contingência somente enquanto carrega
  const [localRecords, setLocalRecords] = useState<OvertimeRecord[]>(() => loadStoredOvertimeRecords());

  // Registros de horas extras efetivos: servidor é a verdade oficial (inclusive quando vazio)
  const records = useMemo(() => {
    const source = (!loadingRecords && !errorRecords)
      ? rawRecords
      : ((rawRecords && rawRecords.length > 0) ? rawRecords : localRecords);
    return source.map(sanitizeOvertimeRecord);
  }, [rawRecords, loadingRecords, errorRecords, localRecords]);

  // Sempre sincroniza cache local com a verdade oficial (inclusive lista vazia)
  useEffect(() => {
    if (!loadingRecords && !errorRecords) {
      setLocalRecords(rawRecords);
      saveStoredOvertimeRecords(rawRecords);
    }
  }, [rawRecords, loadingRecords, errorRecords]);

  // Contagem de pendências para badge
  const pendingCount = useMemo(() => {
    return records.filter(r => !r.validadoRh).length;
  }, [records]);

  // 1. Sincronização em tempo real das Sugestões
  const {
    data: firestoreSugestoes,
    loading: loadingSugestoes,
    error: errorSugestoes,
    addDoc: addSugestaoFirestore,
    updateDoc: updateSugestaoFirestore,
    deleteDoc: deleteSugestaoFirestore
  } = useFirestoreCollection<ModuloSugestao>('horas_extras_sugestoes', {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc'
  });

  // 2. Sincronização em tempo real dos Logs de Auditoria
  const {
    data: firestoreLogs,
    loading: loadingLogs,
    error: errorLogs,
    addDoc: addLogFirestore,
    deleteDoc: deleteLogFirestore
  } = useFirestoreCollection<ModuloLog>('horas_extras_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  // Estados locais com contingência inicial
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
    if (!loadingSugestoes && !errorSugestoes) {
      setLocalSugestoes(firestoreSugestoes);
      try {
        localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(firestoreSugestoes));
      } catch {}
    }
  }, [firestoreSugestoes, loadingSugestoes, errorSugestoes]);

  useEffect(() => {
    if (!loadingLogs && !errorLogs) {
      setLocalLogs(firestoreLogs);
      try {
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(firestoreLogs));
      } catch {}
    }
  }, [firestoreLogs, loadingLogs, errorLogs]);

  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Usuário Operacional';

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

    await registrarLog('SUGESTAO', `Nova sugestão: "${sugestao.sugestao}"`, `Onde se aplica: ${sugestao.ondeSeAplica}`);
    notify.success({
      title: 'Sugestão Registrada',
      message: 'Sua sugestão para o módulo de Horas Extras foi enviada com sucesso!'
    });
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
    const alvo = localSugestoes.find(s => s.id === id);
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

    if (alvo) {
      await registrarLog('EXCLUSAO', `Sugestão excluída: "${alvo.sugestao}"`);
    }
  };

  const handleBatchDeleteSugestoes = async (ids: string[]) => {
    const idsSet = new Set(ids);
    setLocalSugestoes(prev => {
      const updated = prev.filter(s => !idsSet.has(s.id));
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

    await registrarLog('EXCLUSAO', `Exclusão em lote de sugestões`, `${ids.length} sugestão(ões) excluída(s)`);
  };

  const handleClearLogs = async () => {
    const count = localLogs.length;
    setLocalLogs([]);
    try {
      localStorage.removeItem(STORAGE_KEY_LOGS);
    } catch {}

    for (const log of localLogs) {
      try {
        await deleteLogFirestore(log.id);
      } catch (_) {}
    }

    await registrarLog('LIMPEZA', `Limpeza de logs de auditoria`, `${count} logs expurgados`);
  };

  // Sincronizar Notificação Central de Horas Extras Pendentes via NotificationEngine
  useEffect(() => {
    if (pendingCount > 0) {
      notificationEngine.emitEvent({
        deduplicationKey: 'he-pending-batch-global',
        tipo: 'hora_extra',
        prioridade: 'ATENÇÃO',
        titulo: `${pendingCount} hora(s) extra(s) aguardando validação`,
        mensagem: `Existem ${pendingCount} apontamento(s) de horas extras pendentes de validação pelo RH.`,
        modulo: 'horas_extras',
        moduloLabel: 'Horas Extras',
        entityType: 'he',
        entityId: 'he-batch-pending',
        destinatarios: ['admin', 'control'],
        targetView: 'horas_extras',
        targetTab: 'dashboard'
      });
    } else {
      // Se não há pendentes, descarta/remove a notificação do painel
      notificationEngine.dismissNotification('he-pending-batch-global', user?.email || 'system');
    }
  }, [pendingCount, user?.email]);

  const showToast = (msg: string, type: 'success' | 'info' | 'warning' | 'error' = 'success', title?: string) => {
    notify[type]({
      title: title || (type === 'success' ? 'Sucesso' : type === 'error' ? 'Atenção' : type === 'warning' ? 'Aviso' : 'Informação'),
      message: msg
    });
    try {
      window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'horas_extras' } }));
    } catch (_) {}
  };

  // Handlers para Registros de HE no Firestore
  const handleAddRecord = async (recordData: Omit<OvertimeRecord, 'id'>) => {
    const id = `he-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newRecord: OvertimeRecord = {
      ...recordData,
      id,
    };
    setLocalRecords(prev => [newRecord, ...prev]);
    saveStoredOvertimeRecords([newRecord, ...records]);
    await firestoreAddDoc(newRecord, id);
    showToast(`Hora extra registrada para ${newRecord.colaborador}!`, 'success', 'Hora Extra Registrada');
  };

  const handleUpdateRecord = async (updatedRecord: OvertimeRecord) => {
    setLocalRecords(prev => prev.map(r => r.id === updatedRecord.id ? updatedRecord : r));
    saveStoredOvertimeRecords(records.map(r => r.id === updatedRecord.id ? updatedRecord : r));
    await firestoreUpdateDoc(updatedRecord.id, updatedRecord);
    showToast('Lançamento atualizado com sucesso!');
  };

  const handleDeleteRecord = async (id: string) => {
    const previous = records;
    try {
      setLocalRecords(prev => prev.filter(r => r.id !== id));
      saveStoredOvertimeRecords(previous.filter(r => r.id !== id));
      await firestoreDeleteDoc(id);
      showToast('Lançamento excluído definitivamente!', 'info');
    } catch (err) {
      setLocalRecords(previous);
      saveStoredOvertimeRecords(previous);
      console.error('Erro ao excluir lançamento de horas extras:', err);
      showToast('Erro ao excluir o lançamento no servidor.', 'error');
    }
  };

  const handleToggleValidate = async (id: string) => {
    // Permissão restrita exclusivamente a colaboradoras/colaboradores do setor de RH ou Administrador
    if (!isRhUser(user)) {
      showToast('Apenas colaboradoras/colaboradores do setor de Recursos Humanos (RH) possuem permissão para validar horas extras.', 'error');
      return;
    }

    const target = records.find(r => r.id === id);
    if (!target) return;
    const nextVal = !target.validadoRh;
    const validatorName = user?.username || user?.email || 'RH Corporativo';

    await firestoreUpdateDoc(id, {
      validadoRh: nextVal,
      dataValidacao: nextVal ? new Date().toISOString().split('T')[0] : null,
      validadoPor: nextVal ? validatorName : null,
    } as any);

    showToast(nextVal ? 'Lançamento validado pelo RH!' : 'Lançamento retornado para pendente.', nextVal ? 'success' : 'info');
    
    // Registro no Log conforme item 4 e 12: Usuário, data/hora, registro, status anterior e novo status
    await registrarLog(
      'STATUS',
      nextVal ? `Validação de HE: ${target.colaborador}` : `Retorno para Pendente: ${target.colaborador}`,
      `Registro: ${target.colaborador} (${target.data} ${target.horaInicio}-${target.horaFim}) | Status anterior: ${target.validadoRh ? 'VALIDADO' : 'PENDENTE'} | Novo status: ${nextVal ? 'VALIDADO' : 'PENDENTE'} | Validador: ${validatorName}`
    );
  };

  const handleUnvalidateRecord = async (id: string) => {
    if (!isRhUser(user)) {
      showToast('Apenas colaboradoras/colaboradores do setor de Recursos Humanos (RH) possuem permissão para desvalidar horas extras.', 'error');
      return;
    }

    const target = records.find(r => r.id === id);
    if (!target) return;
    const validatorName = user?.username || user?.email || 'RH Corporativo';

    await firestoreUpdateDoc(id, {
      validadoRh: false,
      dataValidacao: null,
      validadoPor: null,
    } as any);

    showToast('Lançamento retornado para Pendente de Validação com sucesso!', 'info');

    // Registrar no Log: Usuário, Data/hora, Registro, Status anterior, Novo status
    await registrarLog(
      'STATUS',
      `Desvalidação de HE: ${target.colaborador}`,
      `Registro: ${target.colaborador} (${target.data} ${target.horaInicio}-${target.horaFim}) | Status anterior: VALIDADO | Novo status: PENDENTE | Usuário: ${validatorName}`
    );
  };

  const handleBatchValidate = async (ids: string[], validate: boolean) => {
    // Permissão restrita exclusivamente a colaboradoras/colaboradores do setor de RH ou Administrador
    if (!isRhUser(user)) {
      showToast('Apenas colaboradoras/colaboradores do setor de Recursos Humanos (RH) possuem permissão para validar horas extras.', 'error');
      return;
    }

    const validatorName = user?.username || user?.email || 'RH Corporativo';
    const todayStr = new Date().toISOString().split('T')[0];

    for (const id of ids) {
      await firestoreUpdateDoc(id, {
        validadoRh: validate,
        dataValidacao: validate ? todayStr : null,
        validadoPor: validate ? validatorName : null,
      } as any);
    }

    logAction(validate ? 'Validação em Lote de HE pelo RH' : 'Revogação em Lote de HE pelo RH', {
      ids,
      quantidade: ids.length,
      validador: validatorName,
      modulo: 'horas_extras'
    });

    showToast(`${ids.length} registro(s) ${validate ? 'validados pelo RH' : 'retornados a pendentes'} com sucesso!`);
  };

  const handleBatchDelete = async (ids: string[]) => {
    const previous = records;
    try {
      const idsSet = new Set(ids);
      setLocalRecords(prev => prev.filter(r => !idsSet.has(r.id)));
      saveStoredOvertimeRecords(previous.filter(r => !idsSet.has(r.id)));
      await firestoreBatchDelete(ids);
      showToast(`${ids.length} registros excluídos definitivamente!`, 'info');
    } catch (err) {
      setLocalRecords(previous);
      saveStoredOvertimeRecords(previous);
      console.error('Erro na exclusão em lote de horas extras:', err);
      showToast('Erro ao excluir registros em lote no servidor.', 'error');
    }
  };

  const handleBatchDateChange = async (ids: string[], newDate: string) => {
    for (const id of ids) {
      await firestoreUpdateDoc(id, { data: newDate });
    }
    showToast(`Data de ${ids.length} registros atualizada para ${newDate.split('-').reverse().join('/')}!`);
  };

  const handleBatchAddRecords = async (newRecords: Omit<OvertimeRecord, 'id'>[]) => {
    const formattedWithIds: OvertimeRecord[] = newRecords.map((r, idx) => ({
      ...r,
      id: `he-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
    }));

    setLocalRecords(prev => [...formattedWithIds, ...prev]);
    saveStoredOvertimeRecords([...formattedWithIds, ...records]);

    if (firestoreBatchAdd) {
      await firestoreBatchAdd(formattedWithIds);
    } else {
      for (const r of formattedWithIds) {
        await firestoreAddDoc(r, r.id);
      }
    }
    showToast(`${newRecords.length} lançamentos de Horas Extras adicionados com sucesso!`, 'success');
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Horas Extras (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/horas_extras_bg.jpg?v=1" 
          alt="Controle de Horas Extras e Turno Estendido" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Breadcrumb Contextual */}
        <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Recursos Humanos e Gestão</span>
          <span>/</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200">Horas Extras</span>
        </nav>

        {/* Standard Top Banner */}
        <ModuleBanner
          title="Controle e Aprovação de Horas Extras"
          subtitle="Gestão de apontamentos e validação de horas extras."
          badgeText={`${DOCUMENT_CODE} • ${DOCUMENT_REV}`}
          icon={<Clock size={24} />}
          themeColor="indigo"
          backgroundImage="/horas_extras_bg.jpg?v=1"
        />

        {/* ModuleTabs Standard Navigation Bar */}
        <ModuleTabs
          tabs={[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: pendingCount > 0 ? pendingCount : undefined },
            { id: 'registro_he', label: 'Registro de Horas Extras', icon: TableProperties, badge: records.length },
            { id: 'sugestoes', label: 'Sugestões', icon: Lightbulb, badge: localSugestoes.filter(s => s.status === 'PENDENTE').length > 0 ? localSugestoes.filter(s => s.status === 'PENDENTE').length : undefined },
            { id: 'logs', label: 'Log', icon: History, badge: localLogs.length > 0 ? localLogs.length : undefined },
          ]}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as HeTab)}
          themeColor="indigo"
          extraActions={
            <HorasExtrasNotificacoesPopover
              records={records}
              onNavigateToTab={(tab) => setActiveTab(tab as HeTab)}
            />
          }
        />

        {/* Render Active Tab Content */}
        <div className="w-full">
          {activeTab === 'dashboard' && (
            <HeDashboardTab
              records={records}
              onNavigateToTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'registro_he' && (
            <HeRegistroTab
              records={records}
              collaborators={effectiveCollaborators}
              onAddRecord={handleAddRecord}
              onBatchAddRecords={handleBatchAddRecords}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onToggleValidate={handleToggleValidate}
              onUnvalidateRecord={handleUnvalidateRecord}
              onBatchValidate={handleBatchValidate}
              onBatchDelete={handleBatchDelete}
              onBatchDateChange={handleBatchDateChange}
              onOpenCreateModal={() => setIsCreateModalOpen(true)}
              showToast={showToast}
            />
          )}

          {activeTab === 'sugestoes' && (
            <ModuloSugestoesTab
              sugestoes={localSugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateSugestao={handleUpdateSugestao}
              onDeleteSugestao={handleDeleteSugestao}
              onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
              ondeSeAplicaPresets={ONDE_SE_APLICA_PRESETS}
              areaName="Controle de Horas Extras"
              themeColor="indigo"
              onRegistrarLog={registrarLog}
            />
          )}

          {activeTab === 'logs' && (
            <ModuloLogsTab
              logs={localLogs}
              onClearLogs={handleClearLogs}
              areaName="Controle de Horas Extras"
              themeColor="indigo"
            />
          )}
        </div>
        {/* FAB Contextual de Criação */}
        <ContextualCreateButton
          label="Novo Lançamento"
          onClick={() => setIsCreateModalOpen(true)}
          options={[
            {
              id: 'novo-lancamento-he',
              label: 'Novo Lançamento de Hora Extra',
              icon: <Clock size={16} />,
              onClick: () => setIsCreateModalOpen(true)
            }
          ]}
          themeColor="indigo"
        />
      </ModuleContainer>

      {/* Modal Unificado de Novo Lançamento de Hora Extra */}
      <HeLancamentoModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSave={(data) => {
          if (Array.isArray(data)) {
            handleBatchAddRecords(data);
          } else {
            handleAddRecord(data);
          }
        }}
        collaborators={effectiveCollaborators}
        existingRecords={records}
      />
    </div>
  );
};
